import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sculptVianok } from './vianok-sculpture.js'
import { center, radius, heights, jet, jetAngles } from './vianok-layout.js'
const tau = 2 * Math.PI,
  v = (...a) => new T.Vector3(...a)
export function installVianok(scene, ground, skies) {
  const root = new T.Group()
  root.name = 'vianok-fountain'
  root.position.set(center[0], ground(...center), center[1])
  scene.add(root)
  function material(color, r = 0.72, m = 0.05) {
    return new T.MeshStandardMaterial({ color, roughness: r, metalness: m })
  }
  const granite = material(0x986b63, 0.49),
    base = material(0x694c48),
    bronzeMat = material(0x68736c, 0.52, 0.38),
    patina = material(0x576b63, 0.63, 0.31),
    rock = material(0x958879, 0.85, 0.0),
    dark = material(0x4a504b),
    parts = new Map()
  rock.vertexColors = true
  function stash(g, m, component) {
    g.userData.component = component
    const ar = parts.get(m) || []
    ar.push(g)
    parts.set(m, ar)
    return g
  }
  function lathe(profile, m) {
    stash(
      new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        80,
      ),
      m,
    )
  }
  lathe(
    [
      [radius - 0.47, -0.1],
      [radius - 0.47, 0.38],
      [radius - 0.35, 0.48],
      [radius - 0.18, 0.56],
      [radius - 0.08, 0.55],
      [radius, 0.47],
      [radius, 0.29],
      [radius - 0.14, 0.25],
      [radius - 0.14, -0.29],
    ].reverse(),
    granite,
  )
  lathe(
    [
      [radius - 0.1, -0.28],
      [radius - 0.1, 0.12],
      [radius - 0.16, 0.19],
      [radius - 0.18, 0.31],
    ],
    base,
  )
  const flat = new T.CircleGeometry(radius - 0.45, 80)
  flat.rotateX(-Math.PI / 2)
  flat.translate(0, 0.18, 0)
  stash(flat, dark)
  const figParts = []
  sculptVianok({stash,mirror:g=>figParts.push(g),body:bronzeMat,patina,stone:rock})
  for (const [mat, ar] of parts) {
    const g = mergeGeometries(ar)
    const m = new T.Mesh(g, mat)
    m.name =
      mat === granite
        ? 'coping'
        : mat === bronzeMat
          ? 'bronze-poses'
          : mat === patina
            ? 'patina-details'
            : mat === rock
              ? 'figure-supports'
              : mat === base
                ? 'basin-base'
                : 'basin-floor'
    let start=0
    m.userData.components=ar.map(g=>{
      const end=start+g.index.count/3, section={id:g.userData.component??m.name,from:start,to:end}
      start=end
      return section
    })
    root.add(m)
    m.castShadow = true
    m.receiveShadow = true
  }
  // Project the mirrored silhouettes onto the plane along the actual eye rays;
  // mask to the basin. This has no render target and no second full-city render.
  const reflection = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      pond: { value: v(center[0], root.position.y + heights.water, center[1]) },
      fade: { value: 0.3 },
    },
    vertexShader:
      'uniform vec3 pond; varying vec2 q;void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;w.y=2.*pond.y-w.y;float t=clamp((pond.y-cameraPosition.y)/min(-.001,w.y-cameraPosition.y),0.,1.);vec3 p=cameraPosition+t*(w-cameraPosition);p.y=pond.y+.003;q=p.xz-pond.xz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:
      'uniform float fade;varying vec2 q;void main(){if(dot(q,q)>73.9)discard;gl_FragColor=vec4(.11,.15,.125,fade);}',
  })
  const mirrors = figParts.map((g) =>
    new T.BufferGeometry()
      .setAttribute('position', g.getAttribute('position'))
      .setIndex(g.getIndex()),
  )
  const mirrored = new T.Mesh(mergeGeometries(mirrors), reflection)
  mirrored.renderOrder = 3
  root.add(mirrored)
  const water = new T.Mesh(
    new T.CircleGeometry(radius - 0.45, 80),
    new T.MeshPhongMaterial({
      color: 0x526e5f,
      specular: 0xa7b8ac,
      shininess: 65,
      envMap: skies[0],
      combine: T.MixOperation,
      reflectivity: 0.27,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = heights.water
  root.add(water)
  const locations = [],
    phases = []
  for (const a of jetAngles)
    for (let i = 0; i < 52; i++) {
      const p = jet(a, i / 52)
      locations.push(...p)
      phases.push(i / 52 + a * 0.7)
    }
  for (let a = 0; a < 18; a++)
    for (let i = 0; i < 28; i++) {
      const t = i / 28,
        r = 0.03 + 0.36 * t
      locations.push(r * Math.cos((a * tau) / 18), 0.37 + 2.05 * t, r * Math.sin((a * tau) / 18))
      phases.push(i / 28 + a * 0.3)
    }
  // Coarse points first so low quality still shows every arc and all sculptures.
  const ids = [0, 1].flatMap((parity) => phases.map((_, i) => i).filter((i) => i % 2 === parity))
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      ids.flatMap((i) => locations.slice(i * 3, i * 3 + 3)),
      3,
    ),
  )
  g.setAttribute(
    'pulse',
    new T.Float32BufferAttribute(
      ids.map((i) => phases[i]),
      1,
    ),
  )
  const filaments = []
  for (const a of jetAngles)
    for (let i = 0; i < 20; i++) filaments.push(...jet(a, i / 20), ...jet(a, (i + 1) / 20))
  const strands = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(filaments, 3)),
    new T.LineBasicMaterial({
      color: 0xc3d9d9,
      transparent: true,
      opacity: 0.33,
      depthWrite: false,
    }),
  )
  root.add(strands)
  strands.renderOrder = 4
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { seconds: { value: 0 }, screen: { value: 1 }, tone: { value: 1 } },
    vertexShader:
      'attribute float pulse;uniform float screen,seconds;varying float a;void main(){a=.54+.38*sin(pulse*30.-seconds*7.);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(screen*projectionMatrix[1][1]*.024/max(1.,-p.z),1.2,8.);}',
    fragmentShader:
      'uniform float tone;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.84,.92,.94)*tone,a*(1.-smoothstep(.38,1.,r)));}',
  })
  const jets = new T.Points(g, mat)
  jets.renderOrder = 4
  root.add(jets)
  let on = true
  return {
    set(onNow) {
      on = Boolean(onNow)
    },
    tick(camera, h, mode, t, tier = 0) {
      root.visible =
        (camera.position.x - center[0]) ** 2 + (camera.position.z - center[1]) ** 2 < 420 ** 2
      if (!root.visible) return
      jets.visible = on
      strands.visible = on && tier !== 2
      g.setDrawRange(0, tier === 2 ? Math.ceil(ids.length / 2) : ids.length)
      mirrored.visible = true
      reflection.uniforms.fade.value = on ? 0.18 : 0.32
      mat.uniforms.seconds.value = t
      mat.uniforms.tone.value = [1, 0.85, 0.48][mode]
      mat.uniforms.screen.value = h
      water.material.envMap = skies[+!!mode]
      water.material.reflectivity = tier === 2 ? 0.13 : 0.27
      mat.uniforms.screen.value *= tier === 2 ? 0.8 : 1
    },
    group: root,
  }
}
