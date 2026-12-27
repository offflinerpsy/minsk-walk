import { cutStairs } from './underpassTerrain.js'
import { installUnderpasses } from './underpassModel.js'
import { promenade, spill, deckSpill } from './leafLight.js'
import { installSquare, pavingShader } from './paving.js'
import { installAvenueLamps } from './additions/avenue-lamp.js'
import { streetGlow } from './lighting.js'
import * as T from 'three'
import { buildSpan } from './bridge.js'
import { railAxis } from './oldTownRails.js'
import { city, ground, R, rand, samples, islandSpan } from './geo.js'
import { drawMap, canvas, paint } from './map.js'
import { texture } from './textures.js'
import { groves } from './trees.js'
import { river } from './river.js'

function terrain(scene, image, planted, night, wash) {
  const g = new T.PlaneGeometry(2 * R, 2 * R, samples - 1, samples - 1).rotateX(-Math.PI / 2)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)))
  g.computeVertexNormals()
  cutStairs(g)
  const patch = canvas(innerWidth < 750 ? 1024 : 2048),
    anchor = new T.Vector2(1e5, 1e5)
  const map = texture(image),
    detail = texture(patch)
  map.wrapS = map.wrapT = detail.wrapS = detail.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 1
  const material = new T.MeshLambertMaterial({ map, alphaTest: 0.48 })
  const lamps = canvas(512),
    lightMap = texture(lamps)
  lightMap.wrapS = lightMap.wrapT = T.ClampToEdgeWrapping
  wash.map = lightMap
  wash.anchor = anchor
  const fixtures = [...city.lamps, ...promenade, ...spill]
  material.onBeforeCompile = (s) => {
    s.uniforms.lampMap = { value: lightMap }
    s.uniforms.nightGlow = night
    s.uniforms.focus = { value: anchor }
    s.uniforms.nearby = { value: detail }
    s.fragmentShader =
      `
  uniform vec2 focus;
  uniform sampler2D nearby,lampMap; uniform float nightGlow;
  float grain(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float patches(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
  }
  ` +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec2 m=(vMapUv-.5)*${2 * R}.;
    vec2 uv=(m-focus)/256.;
    float rad=max(abs(uv.x),abs(uv.y));
    vec4 texel=mix(texture2D(nearby,uv+.5),texture2D(map,vMapUv),smoothstep(.375,.50,rad));
    diffuseColor*=texel;
    if(nightGlow>.0 && rad<.5){
     float beam=texture2D(lampMap,uv+.5).r*(1.-smoothstep(.409,.5,rad));
     totalEmissiveRadiance+=texel.rgb*vec3(1.,.60,.25)*beam*nightGlow;
    }
    vec3 col=texel.rgb;
    float dist=length(vViewPosition);
    float nearFactor=1.-smoothstep(20.,135.,dist);
    float grit=grain(floor(m*85.))-.5;
    float speck=patches(m*2.)-.5,wear=patches(m*.26)-.5;
    diffuseColor.rgb*=1.+.095*wear+.05*speck+nearFactor*.15*grit;
    ${pavingShader}if(col.g>col.r*1.15 && col.g>col.b*1.32){
      float blades=grain(floor(m*vec2(72.,31.)))-.5;
      diffuseColor.rgb*=vec3(.84,.94,1.08)*(1.+.36*wear+.17*speck+nearFactor*.51*blades);
    }else if(col.r>.29&&col.r>col.b*1.14){
      vec2 tile=m*vec2(1.85,3.7);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 edge=min(fract(tile),1.-fract(tile));
      float seam=smoothstep(.008,.026,min(edge.x,edge.y));
      diffuseColor.rgb*=1.+nearFactor*(.135*(grain(floor(tile))-.5)-.38*(1.-seam));
    }else if(col.r<.295){
      diffuseColor.rgb*=.94+.12*wear+nearFactor*(.19*grit+.08*speck);
    }
  `,
      )
  }
  const land = new T.Mesh(g, material)
  land.receiveShadow = true
  scene.add(land)
  return ({ x, z }, moving) => {
    if (moving || Math.max(Math.abs(anchor.x - x), Math.abs(anchor.y + z)) < 68) return
    const a = Math.round(x / 16) * 16,
      b = Math.round(z / 16) * 16
    anchor.set(a, -b)
    paint(patch, a, b, 128, true, planted)
    lamps.fillStyle = '#000'
    lamps.fillRect(0, 0, 512, 512)
    lamps.globalCompositeOperation = 'lighter'
    for (const [lx, lz, radius = 8.5, strength = 1] of fixtures) {
      const reach = radius * 2
      let px = (lx - a) * 2 + 256,
        py = (lz - b) * 2 + 256
      if (px < -18 || py < -18 || px > 530 || py > 530) continue
      lamps.globalAlpha = strength
      const pool = lamps.createRadialGradient(px, py, 0, px, py, reach)
      pool.addColorStop(0, '#fff')
      pool.addColorStop(0.37, '#aaa')
      pool.addColorStop(0.8, '#404040')
      pool.addColorStop(1, '#000')
      lamps.fillStyle = pool
      lamps.fillRect(px - reach, py - reach, reach * 2, reach * 2)
    }
    lamps.globalAlpha = 1
    lamps.globalCompositeOperation = 'source-over'
    lightMap.needsUpdate = true
    detail.needsUpdate = true
  }
}
export function landscape(scene) {
  const night = { value: 0 },
    wash = { night },
    globes = []
  let { image, planted } = drawMap(true),
    patch = terrain(scene, image, planted, night, wash),
    water = river(scene),
    trees = groves(scene, planted, wash)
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
    globes.push(x, y + 4, z)
    light(x, y + 4, z, 0.23, 0.32, 0.23, 0, '#fff4d6')
    add(x, y + 4.3, z, 0.36, 0.1, 0.36, 0, iron)
  }
  const avenue = installAvenueLamps(scene, city, ground, globes)
  const station = installSquare(scene, globes, light)
  for (const p of city.lamps) if (!avenue.skip.has(p) && !station.has(p)) pole(...p)
  for (const [x, z] of promenade) {
    pole(x, z)
    const y = ground(x, z)
    // Caps and narrow rails around each lantern share the existing street mesh.
    for (const a of [-1, 1])
      for (const b of [-1, 1]) add(x + a * 0.157, y + 4, z + b * 0.157, 0.022, 0.57, 0.022, 0, iron)
    add(x, y + 4.39, z, 0.21, 0.12, 0.21, 0, iron)
    add(x, y + 4.52, z, 0.075, 0.2, 0.075, 0, iron)
    add(x, y + 0.85, z, 0.195, 0.075, 0.195, 0, iron)
  }
  for (let [x, z] of city.benches) {
    const y = ground(x, z),
      a = r() * Math.PI
    add(x, y + 0.48, z, 1.78, 0.1, 0.52, a, wood)
    add(x - 0.22 * Math.sin(a), y + 0.77, z - 0.22 * Math.cos(a), 1.78, 0.43, 0.068, a, wood)
    for (let j of [-0.67, 0.67])
      add(x + j * Math.cos(a), y + 0.22, z - j * Math.sin(a), 0.1, 0.5, 0.44, a, iron)
  }
  installUnderpasses(scene, night)
  const glow = streetGlow(scene, globes)
  scene.add(deckSpill(buildSpan(), wash))
  for (const [k, width, b, path, , , , wayId] of city.roads) {
    if (!b || k !== 0 || path === islandSpan[3]) continue
    const p = railAxis(path, wayId)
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
  return {
    tick(t, pos, moving) {
      patch(pos, moving)
      trees(t, pos)
      water.tick(t, pos)
    },
    dusk(phase) {
      night.value = phase === 2 ? 0.83 : phase === 1 ? 0.39 : 0
      avenue.dusk(phase)
      glow(phase)
      lamp.emissiveIntensity = phase ? 2 : 0
      water.light(phase)
    },
  }
}
