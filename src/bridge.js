import * as T from 'three'
import { islandSpan, spanWidth, lengthOfSpan, deckAt, rand, apronLength, approachY, spanPoint, terrainStep, R } from './geo.js'
import { texture } from './textures.js'
import { canvas } from './map.js'
import rail from '../models/island-rail.json' with { type: 'json' }

// Sculta supplied the rail section. Duplicate shared edges for crisp flat normals.
export function railing() {
  const p = new Float32Array(rail.index.length * 3)
  rail.index.forEach((at, i) => {
    for (let j = 0; j < 3; j++) p[3 * i + j] = rail.verts[3 * at + j] / 1000
  })
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.BufferAttribute(p, 3))
  mesh.computeVertexNormals()
  return mesh
}
function paving() {
  const c = canvas(512),
    r = rand(75)
  // The dated axial photographs show broad transverse joints, not a brick bond.
  c.fillStyle = '#aca29a'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 22000; i++) {
    const v = 109+Math.floor(r()*55)
    c.fillStyle = 'rgba('+v+','+(v-6)+','+(v-10)+',.26)'
    c.fillRect(r()*512,r()*512,1+r()*3,1+r()*2)
  }
  c.fillStyle = 'rgba(47,40,39,.60)'
  c.fillRect(0,0,2,512)
  const map = texture(c)
  map.repeat.set(.33, 1)
  return map
}
export function buildSpan() {
  const [x, z, x1, z1] = islandSpan[3],
    g = new T.Group(),
    n = 26,
    L = lengthOfSpan
  g.position.set(x, 0, z)
  g.rotation.y = -Math.atan2(z1 - z, x1 - x)
  g.name = 'Humpback Bridge'
  const panels = new T.InstancedMesh(railing(), new T.MeshLambertMaterial({ color: 0x3f4441 }), n * 2)
  const border = spanWidth / 2 - 0.07
  for (let i = 0; i < n; i++) {
    const a = deckAt(i / n),
      b = deckAt((i + 1) / n)
    for (let j = 0; j < 2; j++) {
      // Shear only the horizontal axis, leaving the posts plumb.
      const m = new T.Matrix4().makeScale(L / n / 2, 1, 1)
      m.elements[1] = (b - a) / 2
      m.setPosition(((i + 0.5) * L) / n, (a + b) / 2 + 0.118, j ? border : -border)
      panels.setMatrixAt(i * 2 + j, m)
    }
  }
  panels.name = 'Railing – two rows'
  panels.castShadow = panels.receiveShadow = true
  g.add(panels)
  function ribbon(left, right, yTop, yBottom, material) {
    const pos = [],
      uv = [],
      index = []
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        y = deckAt(t)
      for (const [u, d] of [
        [left, yTop],
        [right, yTop],
        [right, yBottom],
        [left, yBottom],
      ]) {
        pos.push(t * L, y + d, u)
        uv.push(t * L, (u - left) / (right - left))
      }
      if (!i) continue
      for (let j = 0; j < 4; j++) {
        const a = 4 * (i - 1) + j,
          b = 4 * (i - 1) + ((j + 1) % 4)
        index.push(a, b, a + 4, a + 4, b, b + 4)
      }
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geom.setIndex(index)
    const flat = geom.toNonIndexed()
    flat.computeVertexNormals()
    const mesh = new T.Mesh(flat, material)
    mesh.castShadow = mesh.receiveShadow = true
    g.add(mesh)
    return mesh
  }
  const stone = new T.MeshLambertMaterial({ color: 0xd4d0c4 })
  ribbon(-2.46, 2.46, -0.03, -0.44, stone)
  const deck = new T.MeshLambertMaterial({ map: paving() })
  ribbon(-2.24, 2.24, 0, -0.035, deck).name = 'Walking surface'
  for (const s of [-1, 1]) {
    ribbon(s * border - 0.115, s * border + 0.115, 0.118, -0.085, stone)
    ribbon(
      s * 2.22 - 0.11,
      s * 2.22 + 0.11,
      -0.43,
      -0.68,
      new T.MeshLambertMaterial({ color: 0x545454 }),
    )
  }
  // Visible inclined members below the edge. The contact with the bed, inner
  // cross-section and exact number of members are not measurable from these photos.
  // Their exposed line, not their foundations, is the object of the reconstruction.
  const pier = new T.MeshLambertMaterial({color:0xbab8ab})
  const cross = new T.BoxGeometry(1,1,1)
  for (const [base,heads] of [[.33,[.19,.44]],[.69,[.57,.83]]]) {
    // Banks carry the feet on either side of the channel, not a pier at midspan.
    for (const side of [-1.52,1.52]) for (const head of heads) {
      const toe = new T.Vector3(base*L,-.80,side)
      const lip = new T.Vector3(head*L,deckAt(head)-.455,side)
      const length = toe.distanceTo(lip), mesh = new T.Mesh(cross,pier)
      mesh.name = 'Visible inclined support'
      mesh.position.copy(toe).lerp(lip,.5)
      mesh.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),lip.clone().sub(toe).normalize())
      mesh.scale.set(length+.10,.44,.66)
      mesh.castShadow=mesh.receiveShadow=true; g.add(mesh)
    }
  }
  // Triangulate the transition across its full width; at the shore edge it
  // shares terrain height, at the beam it shares the paved deck, with no riser.
  for(const end of [0,L]){
    const sign=end ? 1 : -1, p=[], uv=[], indices=[]
    // At the outer edge split exactly at DEM cell edges and b–d diagonals.
    const [x0,z0]=spanPoint(end+sign*apronLength,-2.24), [x1,z1]=spanPoint(end+sign*apronLength,2.24)
    const cuts=Array.from({length:9},(_,j)=>j/8)
    for(const [a,b] of [[x0+R,x1+R],[z0+R,z1+R],[x0+z0+2*R,x1+z1+2*R]]){
      for(let k=Math.ceil(Math.min(a,b)/terrainStep);k<=Math.floor(Math.max(a,b)/terrainStep);k++){
        const f=(k*terrainStep-a)/(b-a); if(f>0 && f<1) cuts.push(f)
      }
    }
    const slices=Array.from(new Set(cuts.sort((a,b)=>a-b))), m=slices.length
    for(let i=0;i<=10;i++) for(let j=0;j<m;j++){
      const s=end+sign*apronLength*i/10, z=-2.24+4.48*slices[j]
      p.push(s,approachY(s,z),z); uv.push(s,slices[j])
      if(i&&j){const a=i*m+j, b=a-1,c=a-m,d=c-1
        if(sign===1) indices.push(d,c,b,b,c,a); else indices.push(d,b,c,b,a,c)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); geo.setIndex(indices);geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,deck);mesh.name=end?'Island transition':'Mainland transition';mesh.receiveShadow=true;g.add(mesh)
  }
  return g
}
