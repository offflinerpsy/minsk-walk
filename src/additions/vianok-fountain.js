import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { center, radius, heights, bronze, jet, jetAngles } from './vianok-layout.js'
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
    bronzeMat = material(0x586253, 0.51, 0.49),
    patina = material(0x697763, 0.62, 0.37),
    rock = material(0x5b5950),
    dark = material(0x4a504b),
    parts = new Map()
  function stash(g, m) {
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
  function ell(pos, size, m, rot = 0) {
    const tiny = Math.max(...size) < 0.11,
      g = new T.SphereGeometry(1, tiny ? 7 : 12, tiny ? 4 : 8)
    g.scale(...size)
    g.rotateZ(rot)
    g.translate(...pos)
    stash(g, m)
    if (m === bronzeMat || m === patina) figParts.push(g)
  }
  function tube(a, b, r, R, m) {
    const A = v(...a),
      B = v(...b),
      d = B.clone().sub(A),
      mid = A.clone().lerp(B, 0.5)
    const g = new T.CylinderGeometry(R, r, d.length(), 10)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()))
    g.translate(...mid.toArray())
    stash(g, m)
    if (m === bronzeMat) figParts.push(g)
  }
  function wf(pos, normal, rx, ry) {
    const C = v(...pos),
      n = v(...normal).normalize(),
      u = v(0, 1, 0).cross(n).normalize(),
      w = n.clone().cross(u)
    let prior
    for (let i = 0; i <= 18; i++) {
      let a = (i * tau) / 18
      const p = C.clone()
        .addScaledVector(u, Math.cos(a) * rx)
        .addScaledVector(w, Math.sin(a) * ry)
      if (prior) tube(prior, p.toArray(), 0.045, 0.05, bronzeMat)
      if (i < 18) ell(p.toArray(), [0.074, 0.055, 0.045], patina)
      prior = p.toArray()
    }
  }
  for (const [i, U] of [-1.12, 1.12].entries()) {
    const P = (u, h, b) => {
      const [x, z] = bronze(U + u, b)
      return [x, h, z]
    }
    const limb = (a, b, r, R) => tube(P(...a), P(...b), r, R, bronzeMat)
    ell(P(0, 0.52, 0.01), [1.02, 0.32, 0.75], rock)
    // Original low-poly pose studies, not scans: one seated, one raised on the knees.
    const hi = i === 0,
      hip = hi ? 1.13 : 1.0,
      chest = hi ? 2.01 : 1.66,
      head = hi ? 2.43 : 2.02
    for (const side of [-1, 1]) {
      limb([0.17 * side, hip, 0.12], [0.27 * side, 0.79, -0.29], 0.22, 0.15)
      limb([0.27 * side, 0.8, -0.29], [0.28 * side, 0.69, 0.48], 0.15, 0.09)
      ell(P(0.28 * side, 0.67, 0.55), [0.14, 0.085, 0.21], bronzeMat)
    }
    ell(P(0, hip, 0.11), [0.36, 0.34, 0.32], bronzeMat)
    // A single continuous, leaning volume joins pelvis to shoulders; the
    // same profile reads differently with the raised and the lowered pose.
    const spine = new T.LatheGeometry(
      [
        [0.29, 0],
        [0.3, 0.12],
        [0.22, 0.41],
        [0.255, 0.66],
        [0.319, 0.87],
        [0.33, 1],
      ].map(([r, t]) => new T.Vector2(r, t)),
      16,
    )
    const spinePos = spine.getAttribute('position')
    for (let j = 0; j < spinePos.count; j++) {
      const t = spinePos.getY(j),
        back = 0.1 + (hi ? -0.13 : -0.39) * t
      spinePos.setXYZ(
        j,
        ...P(spinePos.getX(j), hip + t * (chest - hip), back - 0.76 * spinePos.getZ(j)),
      )
    }
    spine.computeVertexNormals()
    stash(spine, bronzeMat)
    figParts.push(spine)
    ell(P(0, chest, hi ? -0.03 : -0.29), [0.37, 0.24, 0.27], bronzeMat)
    limb([0, chest, hi ? -0.03 : -0.29], [0, head - 0.12, hi ? -0.07 : -0.47], 0.14, 0.13)
    ell(P(0, head, hi ? -0.1 : -0.49), [0.205, 0.245, 0.2], bronzeMat)
    ell(P(0, head + 0.045, hi ? 0.04 : -0.37), [0.208, 0.23, 0.16], patina)
    for (const side of [-1, 1]) {
      const s = [0.27 * side, chest, hi ? -0.03 : -0.3],
        e = hi ? [0.44 * side, 2.63, -0.18] : [0.38 * side, 1.48, -0.58],
        hand = hi ? [0.29 * side, 2.99, -0.35] : [0.22 * side, 1.34, -0.91]
      limb(s, e, 0.128, 0.1)
      ell(P(...e), [0.104, 0.099, 0.101], bronzeMat)
      limb(e, hand, 0.105, 0.069)
      ell(P(...hand), [0.073, 0.094, 0.077], bronzeMat)
    }
    wf(
      hi ? P(0, 3.04, -0.35) : P(0, 1.25, -0.94),
      hi ? [0.34, 0.55, 0.76] : [0.3, 0.87, 0.38],
      hi ? 0.33 : 0.27,
      hi ? 0.25 : 0.23,
    )
  }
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
