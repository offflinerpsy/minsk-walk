import * as T from 'three'
import { surface as ground, city, edge, pass, landing, clamp, houseAt } from './geo.js'
import { views } from './views.js'
import { blocks } from './blocks.js'
import { landscape } from './landscape.js'
import { addLife } from './life.js'
const position = (x, z, h) => new T.Vector3(x, ground(x, z) + h, z)
const eye = 1.77
export function startWorld(canvas, frame, ready, offline = false) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.18, 1370)
  camera.rotation.order = 'YXZ'
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const main = new T.DirectionalLight(0xfff1d9, 2.02),
    sky = new T.HemisphereLight(0xe0efff, 0xffebd7, 1.67)
  main.castShadow = true
  main.shadow.mapSize.setScalar(innerWidth < 750 ? 1024 : 2048)
  Object.assign(main.shadow.camera, {
    left: -145,
    right: 145,
    top: 145,
    bottom: -145,
    near: 5,
    far: 680,
  })
  main.shadow.camera.updateProjectionMatrix()
  main.shadow.normalBias = 0.14
  main.shadow.bias = -0.00024
  scene.add(sky, main, main.target)
  const loader = new T.TextureLoader()
  const skies = ['sky.jpg', 'evening.jpg'].map((name) => {
    const t = loader.load(ASSETS[name])
    t.mapping = T.EquirectangularReflectionMapping
    t.colorSpace = T.SRGBColorSpace
    return t
  })
  // Feather the far skyline into atmospheric haze, also in the reflected view.
  const haze = new T.Mesh(
    new T.SphereGeometry(1250, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: { tint: { value: new T.Color() } },
      vertexShader:
        'varying float altitude;void main(){altitude=position.y/1250.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 tint;varying float altitude;
    void main(){gl_FragColor=vec4(tint,1.-smoothstep(.002,.175,altitude));
      #include <colorspace_fragment>
    }`,
    }),
  )
  haze.renderOrder = -2
  scene.add(haze)
  const groundLayer = landscape(scene),
    sunset = blocks(scene, skies),
    move = addLife(scene, city, ground)
  let flying = true,
    trip = null,
    keys = {},
    touch = { x: 0, z: 0 },
    last = 0,
    change = 0
  let shadowPos = new T.Vector3(1e5, 0, 0),
    sun = new T.Vector3()
  function light(mode) {
    const dusk = mode === 1,
      night = mode === 2
    scene.background = skies[+!!mode]
    scene.backgroundIntensity = night ? 0.12 : mode ? 0.94 : 1.36
    scene.backgroundRotation.y = mode ? 2.5 : 1.3
    scene.fog = new T.FogExp2(night ? 0x26354f : dusk ? 0xe8baa1 : 0xbad2e1, mode ? 0.0021 : 0.00172)
    haze.material.uniforms.tint.value.copy(scene.fog.color)
    sun.set(-231, night ? 210 : dusk ? 75 : 182, 49)
    main.color.set(night ? 0x94beff : dusk ? 0xffb66f : 0xffefd7)
    main.intensity = night ? 0.55 : dusk ? 2.55 : 2.67
    sky.color.set(night ? 0x849fdf : dusk ? 0xd2dbff : 0xe2f2ff)
    sky.intensity = night ? 0.62 : dusk ? 1.18 : 1.41
    sky.groundColor.set(night ? 0x947f93 : 0xe3d1bc)
    groundLayer.dusk(mode)
    sunset(mode)
    shadowPos.x = 1e5
  }
  light(0)
  function resize() {
    let w = offline ? 1280 : innerWidth,
      h = offline ? 800 : innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w < h ? 68 : 55
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)
  function go(to, target, immediate = false) {
    let dir = target.clone().sub(to).normalize()
    const yaw = Math.atan2(-dir.x, -dir.z),
      pitch = Math.asin(dir.y)
    if (immediate || matchMedia('(prefers-reduced-motion:reduce)').matches) {
      camera.position.copy(to)
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      trip = null
      return
    }
    const length = camera.position.distanceTo(to),
      delta = yaw - camera.rotation.y
    trip = {
      start: performance.now(),
      from: camera.position.clone(),
      to,
      dy: Math.atan2(Math.sin(delta), Math.cos(delta)),
      pitch,
      y: camera.rotation.y,
      p: camera.rotation.x,
      arc: length > 5 ? Math.min(128, Math.max(13, length * 0.4)) : 0,
      ms: clamp(600 + length * 1.8, 720, 2300),
    }
  }
  function visit(p, immediate = false) {
    let [x, z, h, a, b, t, u, v, k] = views[p.id] || [
      p.x - 55,
      p.z + 60,
      44,
      p.x,
      p.z,
      6,
      p.x - 14,
      p.z + 18,
      5,
    ]
    if (!offline && flying && innerWidth / innerHeight < 0.84) {
      x = a + (x - a) * 1.33
      z = b + (z - b) * 1.33
      h *= 1.2
    }
    let [xx, zz] = landing(u, v)
    go(flying ? position(x, z, h) : position(xx, zz, eye), position(a, b, flying ? t : k), immediate)
  }
  function jump(x, z) {
    if (!flying) [x, z] = landing(x, z)
    const to = position(x, z, flying ? Math.max(55, (houseAt(x, z)?.[2] || 0) + 10) : eye)
    go(
      to,
      to
        .clone()
        .add(
          new T.Vector3(-Math.sin(camera.rotation.y), flying ? -0.8 : 0, -Math.cos(camera.rotation.y)),
        ),
    )
  }
  function mode(fly, p) {
    if (flying === fly) return
    flying = fly
    if (p) visit(p)
    else jump(camera.position.x, camera.position.z)
  }
  function key(code, down) {
    keys[code] = down
  }
  function reset() {
    keys = {}
    touch.x = touch.z = 0
  }
  function stop() {
    if (trip && !flying) {
      const [x, z] = landing(camera.position.x, camera.position.z)
      camera.position.copy(position(x, z, eye))
    }
    trip = null
    change++
  }
  function turn(dx, dy) {
    stop()
    camera.rotation.y -= dx * 0.004
    camera.rotation.x = clamp(camera.rotation.x - dy * 0.004, -1.49, 1.38)
  }
  function translate(side, forward, up) {
    stop()
    const a = camera.rotation.y,
      x = camera.position.x,
      z = camera.position.z
    const X = clamp(x + Math.cos(a) * side - Math.sin(a) * forward, -edge + 1, edge - 1),
      Z = clamp(z - Math.sin(a) * side - Math.cos(a) * forward, -edge + 1, edge - 1)
    if (flying)
      camera.position.set(
        X,
        clamp(camera.position.y + up, ground(X, Z) + Math.max(4, (houseAt(X, Z)?.[2] || 0) + 3), 325),
        Z,
      )
    else {
      let count = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / 0.36))
      for (let i = 0; i < count; i++) {
        let p = camera.position,
          u = p.x + (X - x) / count,
          v = p.z + (Z - z) / count
        if (pass(u, p.z)) p.x = u
        if (pass(p.x, v)) p.z = v
      }
      camera.position.y = ground(camera.position.x, camera.position.z) + eye
    }
  }
  const axis = (a, b) => Number(!!keys[a]) - Number(!!keys[b])
  function update(now) {
    let dt = clamp((now - last) * 0.001, 0, 0.085)
    last = now
    let side = axis('KeyD', 'KeyA') + touch.x,
      forward = axis('KeyW', 'KeyS') + touch.z + axis('ArrowUp', 'ArrowDown')
    let up = flying ? axis('KeyE', 'KeyQ') + axis('Space', 'ControlLeft') : 0
    let s =
      (dt * (flying ? 29 : 4.7) * (keys.ShiftLeft ? 2.6 : 1)) / Math.max(1, Math.hypot(side, forward))
    if (side || forward || up) translate(side * s, forward * s, up * s)
    let a = axis('ArrowRight', 'ArrowLeft')
    if (a) turn(dt * a * 440, 0)
    if (trip) {
      const f = clamp((now - trip.start) / trip.ms, 0, 1),
        u = f * f * (3 - 2 * f)
      camera.position.lerpVectors(trip.from, trip.to, u)
      camera.position.y += trip.arc * Math.sin(Math.PI * u)
      camera.rotation.y = trip.y + trip.dy * u
      camera.rotation.x =
        trip.p * (1 - u) + trip.pitch * u - Math.min(0.48, trip.arc * 0.004) * Math.sin(Math.PI * u)
      if (f === 1) trip = null
    }
    let cp = camera.position
    if (shadowPos.distanceToSquared(cp) > 42 ** 2) {
      shadowPos.copy(cp)
      shadowPos.y = ground(cp.x, cp.z)
      main.position.copy(shadowPos).add(sun)
      main.target.position.copy(shadowPos)
      renderer.shadowMap.needsUpdate = true
      shadowPos.y = cp.y
    }
    haze.position.copy(cp)
    move(now / 1000, camera)
    groundLayer.tick(now / 1000, cp, !!trip)
    renderer.render(scene, camera)
    frame(camera, change, !!trip)
    if (ready) {
      ready()
      ready = null
    }
  }
  if (offline)
    return {
      async renderFrames(list, street, phase) {
        await Promise.all(
          skies.map(
            (t) =>
              t.image?.decode() ||
              new Promise((resolve) => {
                const wait = () => (t.image ? resolve() : setTimeout(wait, 30))
                wait()
              }),
          ),
        )
        light(phase)
        flying = !street

        for (const p of list) {
          visit(p, true)
          update(4200)
          console.log('FRAME ' + p.id + ' ' + canvas.toDataURL('image/jpeg', 0.81))
        }
      },
    }
  renderer.setAnimationLoop(update)
  canvas.addEventListener('webglcontextlost', () => renderer.setAnimationLoop(null))
  return {
    visit,
    jump,
    light,
    mode,
    touch,
    key,
    translate,
    turn,
    reset,
    camera,
    get flying() {
      return flying
    },
  }
}
