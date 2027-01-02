import * as T from 'three'
import { crossingBase as height, rand } from '../geo.js'
import { createAvenueLamp } from './avenue-lamp.js'

// OSM divided roadway, both chains ordered uphill from the Kupala junction.
// Distance is measured along each carriageway. Gaps accommodate crossings,
// driveways and the boarding area. See docs/avenue-distance.md for estimates.
export const margins = [
  {
    axis: [[623.5,310.4],[560.8,362.3],[514.3,402.1]],
    side: 1, runs: [[18,76],[85,134]], lights: [40,72,104,131],
  },
  {
    axis: [[616.2,300.9],[605.1,311],[504.9,395.5],[409.7,475.3]],
    side: -1, runs: [[19,71],[83,133]], lights: [40,72,104,131,166,197,230],
  },
]

export function marginPoint({ axis, side }, s, inset = 0) {
  for (let i = 1; i < axis.length; i++) {
    const [x,z] = axis[i-1], dx = axis[i][0]-x, dz = axis[i][1]-z
    const len = Math.hypot(dx,dz)
    if (s <= len) {
      const lateral = side * (6.9 + inset)
      return [x + (s*dx+lateral*dz)/len, z + (s*dz-lateral*dx)/len]
    }
    s -= len
  }
  throw new RangeError('Outside the avenue segment')
}

function point([x,z], h = 0) {
  return new T.Vector3(x,height(x,z)+h,z)
}

// Stone backs, bevels, joints, posts and hanging chains share one static buffer.
function masonry() {
  const vertices = [], colors = [], index = [], tint = new T.Color()
  function face(a,b,c,d,color,gain = 1) {
    const i = vertices.length/3
    tint.set(color).multiplyScalar(gain)
    for (const v of [a,b,c,d]) {
      vertices.push(v.x,v.y,v.z)
      colors.push(tint.r,tint.g,tint.b)
    }
    index.push(i,i+1,i+2,i,i+2,i+3)
  }
  function edge(at, from, to, width, rise) {
    const count = Math.ceil(to-from)
    function section(s) {
      const a = at(s,0), b = at(s,width)
      const h = rise * Math.min(1,s-from,to-s)
      return [point(a,-.045),point(a,h*.8),point(at(s,.026),h),point(b,h),point(b,-.045)]
    }
    for (let i = 0; i < count; i++) {
      const a = section(from+(to-from)*i/count+.006)
      const b = section(from+(to-from)*(i+1)/count-.006)
      const shade = .93 + .07*Math.sin(i*4.3)
      for (let j = 0; j < 4; j++) {
        face(a[j],b[j],b[j+1],a[j+1],[0x827d77,0xd6cec0,0xbab7ae,0x98958c][j],shade)
      }
      for (const end of [a,b]) face(end[0],end[1],end[3],end[4],0x726d65)
    }
  }
  function barrier() {
    // The bollards follow the street-facing edge of the triangular lawn.
    let previous
    for (let i = 0; i <= 6; i++) {
      const t = i/6
      const foot = point([621.9+12.9*t,335.5+14.8*t])
      const rings = [[-.06,.166],[.08,.166],[.51,.103],[.55,.076]].map(([h,r]) =>
        Array.from({length:8},(_,j) => foot.clone().add(new T.Vector3(
          r*Math.cos(j*Math.PI/4),h,r*Math.sin(j*Math.PI/4)))))
      for (let j = 0; j < 8; j++) {
        const k = (j+1)%8
        for (let b = 0; b < 3; b++) face(rings[b][j],rings[b][k],rings[b+1][k],rings[b+1][j],
          [0x814f3e,0xad6c51,0xd39471][b])
      }
      for (let j = 1; j < 7; j += 2) face(rings[3][0],rings[3][j],rings[3][j+1],rings[3][j+2],0xbc7956)
      const hook = foot.clone()
      hook.y += .44
      if (previous) {
        const curve = new T.QuadraticBezierCurve3(previous,
          previous.clone().lerp(hook,.5).add(new T.Vector3(0,-.48,0)),hook)
        const pipe = new T.TubeGeometry(curve,14,.019,5)
        const p = pipe.attributes.position
        const read = j => new T.Vector3().fromBufferAttribute(p,j)
        for (let j = 0; j < 14; j++) for (let k = 0; k < 5; k++) {
          const a = j*6+k
          face(read(a),read(a+1),read(a+7),read(a+6),0x383633)
        }
        pipe.dispose()
      }
      previous = hook
    }
  }
  for (const m of margins) for (const [a,b] of m.runs) edge((s,d)=>marginPoint(m,s,d),a,b,.21,.145)
  // Edges of the two mapped planting beds, leaving the diagonal path open.
  for (const [x,z,X,Z] of [[620.9,335.2,599.1,350.5],[599.1,350.5,634.8,351.2],
    [634.8,351.2,620.9,335.2],[636.2,357,606.9,357.5]]) {
    const dx = X-x, dz = Z-z, len = Math.hypot(dx,dz)
    edge((s,d)=>[x+(dx*s+dz*d)/len,z+(dz*s-dx*d)/len],0,len,.15,.105)
  }
  barrier()
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}

function planting() {
  const random = rand(25431870)
  const leaves = new T.IcosahedronGeometry(1,0)
  const bushes = new T.InstancedMesh(leaves,new T.MeshLambertMaterial(),32*12)
  const dummy = new T.Object3D(), color = new T.Color()
  for (let i = 0; i < 32; i++) {
    const x = 609.4+i*.735, z = 359.1+random()*.7
    const base = height(x,z)
    const h = 1.25+.65*Math.sin(i*.29)+.36*random()
    for (let j = 0; j < 12; j++) {
      const a = j*2.4, r = j === 0 ? 0 : .28+random()*.5
      const y = j === 0 ? .34 : .18+.59*random()
      const w = j === 0 ? .98 : .34+.24*random()
      dummy.position.set(x+r*Math.cos(a),base+h*y,z+r*Math.sin(a))
      dummy.scale.set(w,h*w*.58,w*.83)
      dummy.rotation.set(0,a,.22*random())
      dummy.updateMatrix()
      bushes.setMatrixAt(i*12+j,dummy.matrix)
      bushes.setColorAt(i*12+j,color.set(j%3 ? 0x557333 : 0x70833f).multiplyScalar(.28+y*y))
    }
  }
  return bushes
}

export function installAvenueDistance(scene) {
  const group = new T.Group()
  group.name = 'Независимости · подъём от Купалы'
  const lamp = createAvenueLamp()
  const anchors = margins.flatMap(m=>m.lights.map(s=>point(marginPoint(m,s,1.05),-.055)))
  for (const part of lamp.children) {
    const batch = new T.InstancedMesh(part.geometry,part.material,anchors.length)
    batch.name = part.name
    anchors.forEach((p,i)=>batch.setMatrixAt(i,new T.Matrix4().makeRotationY(-.08).setPosition(p)))
    group.add(batch)
  }
  group.add(masonry(),planting())
  for (const mesh of group.children) mesh.receiveShadow = mesh.castShadow = true
  scene.add(group)
  const glass = group.getObjectByName('diffusers').material
  return phase => { glass.emissiveIntensity = phase === 0 ? 0 : phase === 1 ? 1.45 : 2.05 }
}
