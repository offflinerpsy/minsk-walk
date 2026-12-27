import * as T from 'three'
import { city, ground, R, rand } from './geo.js'
import { drawMap } from './map.js'
import { leafTexture, texture } from './textures.js'
const noise = `
float grain(vec2 p) {vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`
function terrain(scene, image) {
  let g = new T.PlaneGeometry(2 * R, 2 * R, 256, 256).rotateX(-Math.PI / 2)
  let pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)))
  g.computeVertexNormals()
  let material = new T.MeshLambertMaterial({ map: texture(image) })
  material.map.magFilter = T.LinearFilter
  material.map.anisotropy = 1
  let clock = { value: 0 }
  material.onBeforeCompile = (s) => {
    s.uniforms.clock = clock
    s.fragmentShader =
      'uniform float clock;\n' +
      noise +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec2 m=vMapUv*3200.;
    vec3 col=diffuseColor.rgb;
    diffuseColor.rgb*=.95+.1*grain(floor(m*.75));
    float grit=grain(floor(m*65.));
    if(col.g>col.r*1.35&&col.b>col.r*1.4){
      float waves=sin(m.x*.25+m.y*2.3-clock+sin(m.x*.4)*3.+grit*1.4)+sin(m.x*.7+m.y*5.5+clock*.75+sin(.82*m.x)*2.5+grit*2.);
      float glints=smoothstep(1.31,2.,waves)*(.25+grit);
      diffuseColor.rgb+=.075*waves*col+glints*vec3(.07,.11,.12);
    }else if(col.r>.28&&col.r>col.b){
      vec2 tile=m*vec2(2.6,4.8);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 edge=min(fract(tile),1.-fract(tile));
      float seam=smoothstep(.012,.052,min(edge.x,edge.y));
      float falloff=1.-smoothstep(22.,100.,length(vViewPosition));
      diffuseColor.rgb*=1.+falloff*(.12*(grain(floor(tile))-.5)-.26*(1.-seam)+.09*(grit-.5));
    }else diffuseColor.rgb*=.905+.19*grit;
    `,
      )
  }
  const land = new T.Mesh(g, material)
  land.receiveShadow = true
  scene.add(land)
  return (t) => (clock.value = t)
}
export function landscape(scene) {
  let { image, planted } = drawMap(true),
    tick = terrain(scene, image)
  const r = rand(475),
    dummy = new T.Object3D(),
    tint = new T.Color(),
    cube = new T.BoxGeometry(),
    lit = new T.MeshLambertMaterial()
  function instances(geometry, material, count, shadow = true) {
    let mesh = new T.InstancedMesh(geometry, material, count)
    mesh.count = 0
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    scene.add(mesh)
    return (x, y, z, w, h, d, a, color) => {
      dummy.position.set(x, y, z)
      dummy.rotation.y = a
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, tint.set(color))
    }
  }
  const canopy = leafTexture()
  const leaves = new T.MeshLambertMaterial({
    map: canopy,
    alphaTest: 0.42,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
  })
  const plane = new T.PlaneGeometry(1, 1)
  let normals = plane.attributes.normal
  for (let i = 0; i < 4; i++) normals.setXYZ(i, 0, 1, 0)
  const groups = new Map()
  for (let p of planted) {
    const key = Math.floor(p[0] / 400) * 10 + Math.floor(p[1] / 400)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(p)
  }
  for (let plants of groups.values()) {
    const leaf = instances(plane, leaves, plants.length * 3),
      trunk = instances(cube, lit, plants.length)
    for (let [x, z, h] of plants) {
      let y = ground(x, z),
        a = r() * 3,
        w = h * (0.68 + r() * 0.32),
        c = ['#c6ce97', '#bbca96', '#a0b799', '#aac6a4', '#d9ce91'][Math.floor(r() * 5)]
      trunk(x, y + h * 0.21 - 0.08, z, h * 0.034, h * 0.48, h * 0.034, 0, '#6a5846')
      for (let j = 0; j < 3; j++) leaf(x, y + h * 0.55, z, w, h * 0.93, 1, a + (j * Math.PI) / 3, c)
    }
  }
  const add = instances(cube, lit, 26000),
    lamp = new T.MeshLambertMaterial({ emissive: 0xffbd73, emissiveIntensity: 0 })
  const light = instances(new T.SphereGeometry(1, 7, 5), lamp, 4500, false)
  const iron = '#343f42',
    wood = '#976641'
  function pole(x, z) {
    let y = ground(x, z)
    add(x, y + 1.81, z, 0.105, 3.85, 0.105, 0, iron)
    add(x, y + 0.39, z, 0.24, 0.86, 0.24, 0, iron)
    add(x, y + 3.7, z, 0.38, 0.1, 0.38, 0, iron)
    light(x, y + 4, z, 0.23, 0.32, 0.23, 0, '#fff4d6')
    add(x, y + 4.3, z, 0.36, 0.1, 0.36, 0, iron)
  }
  for (let [x, z] of city.lamps) pole(x, z)
  for (let [x, z] of city.benches) {
    const y = ground(x, z),
      a = r() * Math.PI
    add(x, y + 0.48, z, 1.78, 0.1, 0.52, a, wood)
    add(x - 0.22 * Math.sin(a), y + 0.77, z - 0.22 * Math.cos(a), 1.78, 0.43, 0.068, a, wood)
    for (let j of [-0.67, 0.67])
      add(x + j * Math.cos(a), y + 0.22, z - j * Math.sin(a), 0.1, 0.5, 0.44, a, iron)
  }
  for (let [k, width, b, p] of city.roads) {
    if (!b || k !== 0) continue
    for (let i = 2; i < p.length; i += 2) {
      let X = p[i - 2],
        Z = p[i - 1],
        u = p[i] - X,
        v = p[i + 1] - Z,
        L = Math.hypot(u, v)
      if (!L) continue
      const a = Math.atan2(u, v)
      for (let j of [-1, 1]) {
        let x = X + (((j * width) / 2) * v) / L,
          z = Z - (((j * width) / 2) * u) / L
        const y = ground(x + u / 2, z + v / 2)
        for (let h of [0.18, 1.08]) add(x + u / 2, y + h, z + v / 2, 0.09, 0.09, L + 0.02, a, iron)
        for (let d = 0; d < L; d += 1.7)
          add(x + (d * u) / L, y + 0.52, z + (d * v) / L, 0.09, 1.18, 0.09, a, iron)
      }
    }
  }
  return { tick, dusk: (enabled) => (lamp.emissiveIntensity = enabled ? 2 : 0) }
}
