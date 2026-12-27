import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rand, ground } from './geo.js'
import { canvas } from './map.js'
import { texture, leafTexture } from './textures.js'

// A single textured cluster. Different planes overlap in depth, not at the trunk.
function sprays() {
  const c = canvas(384),
    r = rand(3207)
  const clusters = []
  for (let j = 0; j < 82; j++) {
    const a = r() * 6.283,
      d = Math.sqrt(r())
    clusters.push([188 + Math.sin(a) * d * 132, 197 + Math.cos(a) * d * 127, 19 + r() * 38])
  }
  clusters.sort((a, b) => b[1] - a[1])
  for (const [x, y, size] of clusters) {
    c.beginPath()
    c.moveTo(192, 282)
    c.quadraticCurveTo(x, 260, x, y)
    c.strokeStyle = '#403c26'
    c.lineWidth = 1.65
    c.stroke()
    const shade = 30 + 18 * (1 - y / 384) + r() * 15
    for (let i = 0; i < 180; i++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()),
        u = Math.sin(a) * d,
        v = Math.cos(a) * d
      c.fillStyle = 'hsl(' + (75 + 23 * r()) + ',39%,' + (shade + 21 * r() - 13 * v - 15) + '%)'
      c.beginPath()
      c.ellipse(x + u * size, y + v * size, 2.5 + r() * 5, 1.4 + 2 * r(), a, 0, Math.PI * 2)
      c.fill()
    }
  }
  const map = texture(c)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 1
  return map
}
function specimen(seed, narrow) {
  const r = rand(seed),
    wood = [],
    clusters = [],
    up = new T.Vector3(0, 1, 0)
  function branch(a, b, width, tip) {
    const d = b.clone().sub(a)
    const g = new T.CylinderGeometry(tip, width, d.length(), 6, 1, true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()))
    const m = a.clone().lerp(b, 0.5)
    g.translate(m.x, m.y, m.z)
    wood.push(g)
  }
  const base = new T.Vector3(0, -0.045, 0),
    fork = new T.Vector3(0.014, 0.31, 0.004)
  branch(base, fork, 0.027, 0.015)
  branch(fork, new T.Vector3(-0.023, 0.82, 0.013), 0.016, 0.004)
  const width = narrow ? 0.56 : 0.93
  for (let i = 0; i < 19; i++) {
    const h = 0.37 + (0.53 * i) / 18,
      a = 2.4 * i + r() * 0.28
    const d = width * (0.17 + r() * 0.13) * Math.sqrt(1 - ((h - 0.58) / 0.37) ** 2)
    const end = new T.Vector3(d * Math.sin(a), h, d * Math.cos(a))
    const start = new T.Vector3(0, h * 0.64, 0)
    const tmp = start.clone().lerp(end, 0.58)
    tmp.y -= r() * 0.065
    branch(start, tmp, 0.008, 0.004)
    branch(tmp, end, 0.0045, 0.0018)
    const size = 0.31 + r() * 0.19
    for (let j = 0; j < 3; j++) {
      const geo = new T.PlaneGeometry(size * width, size * 0.86)
      geo.rotateX((r() - 0.5) * 1.4 + (j === 2 ? 1.15 : 0))
      geo.rotateY(a + j * 1.35)
      geo.translate(end.x, h, end.z)
      const { position, normal } = geo.attributes
      for (let k = 0; k < 4; k++) {
        const v = new T.Vector3().fromBufferAttribute(position, k)
        v.y = (v.y - 0.39) * 1.15
        v.normalize()
        normal.setXYZ(k, v.x, v.y, v.z)
      }
      clusters.push(geo)
    }
  }
  return [mergeGeometries(wood), mergeGeometries(clusters)]
}
export function groves(scene, planted) {
  const r = rand(7403),
    dummy = new T.Object3D(),
    tint = new T.Color()
  const bark = new T.MeshLambertMaterial(),
    wind = { value: 0 }
  const leaf = new T.MeshLambertMaterial({
    map: sprays(),
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
    alphaTest: 0.39,
  })
  leaf.onBeforeCompile = (s) => {
    s.uniforms.breeze = wind
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.x+=.005*position.y*sin(1.5*breeze+instanceMatrix[3].x*.26+position.y*4.7);
    transformed.z+=.0028*sin(2.3*breeze+instanceMatrix[3].z+position.x*6.1);
  `,
      )
    // Treat both sides as lit by the same outward crown normal.
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
    #include <normal_fragment_begin>
    normal *= faceDirection;
  `,
    )
  }
  const distant = new T.MeshLambertMaterial({ map: leafTexture(), side: T.DoubleSide, alphaTest: 0.38 })
  const branches = new T.CylinderGeometry(0.013, 0.022, 0.5, 5, 1, true).translate(0, 0.21, 0)
  const far = new T.PlaneGeometry(0.97, 0.98).translate(0, 0.56, 0)
  for (let i = 0; i < 4; i++) far.attributes.normal.setXYZ(i, 0, 1, 0)
  const crossed = mergeGeometries([
    far,
    far.clone().rotateY(Math.PI / 2),
    far.clone().rotateX(Math.PI * 0.39),
  ])
  const variants = [specimen(112, false), specimen(845, true)]
  const tiles = new Map()
  for (const [x, z, h] of planted) {
    const i = Math.floor(x / 112),
      j = Math.floor(z / 112),
      key = i * 1000 + j
    if (!tiles.has(key)) tiles.set(key, { x: i * 112 + 56, z: j * 112 + 56, items: [] })
    tiles
      .get(key)
      .items.push({
        x,
        z,
        h,
        y: ground(x, z),
        a: r() * Math.PI * 2,
        w: 0.81 + 0.26 * r(),
        n: r() < 0.24 ? 1 : 0,
        color: ['#c9d19b', '#bcca9c', '#93af94', '#a3b696', '#dcd593', '#a9c9aa', '#adc284'][
          Math.floor(r() * 7)
        ],
      })
  }
  function plant(items, [trunk, crown], near) {
    const trees = [
      new T.InstancedMesh(trunk, bark, items.length),
      new T.InstancedMesh(crown, near ? leaf : distant, items.length),
    ]
    for (let i = 0; i < items.length; i++) {
      const { x, z, y, w, h, n, a, color } = items[i]
      dummy.position.set(x, y, z)
      dummy.rotation.y = a
      for (let m = 0; m < 2; m++) {
        const d = h * w * (!near && m && n ? 0.56 : 1)
        dummy.scale.set(d, h, d)
        dummy.updateMatrix()
        trees[m].setMatrixAt(i, dummy.matrix)
        trees[m].setColorAt(i, tint.set(m ? color : n ? '#726047' : '#604d3c'))
      }
    }
    for (const tree of trees) {
      tree.castShadow = near
      tree.receiveShadow = near
      scene.add(tree)
    }
    return trees
  }
  // Build detail only on approach. Release instance buffers once a tile is far behind.
  return (t, { x, z }) => {
    wind.value = t
    for (const tile of tiles.values()) {
      const d = (x - tile.x) ** 2 + (z - tile.z) ** 2
      const lod = d < (tile.lod === 2 ? 215 : 182) ** 2 ? 2 : d < 950 ** 2 ? 1 : 0
      if (lod === tile.lod) continue
      for (const mesh of tile.meshes || []) {
        scene.remove(mesh)
        mesh.dispose()
      }
      tile.lod = lod
      tile.meshes = []
      if (lod === 1) tile.meshes = plant(tile.items, [branches, crossed], false)
      if (lod === 2)
        for (let n = 0; n < 2; n++) {
          const items = tile.items.filter((v) => v.n === n)
          if (items.length) tile.meshes.push(...plant(items, variants[n], true))
        }
    }
  }
}
