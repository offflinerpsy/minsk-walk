import { installAvenueDistance } from './additions/avenue-distance.js'
import { sunDisc } from './solarDisc.js'
import {birdLife} from './cityBirds.js'
import {primeSurfaces,setMaterialSun} from './minskMaterials.js'
import { installKupalaPark } from './additions/kupala-park.js'
import { stepMotion, strideSpeed } from './steps.js'
import { installFountain } from './fountain.js'
import * as T from 'three'
import { surface as ground, city, edge, walkStep, landing, clamp, houseAt } from './geo.js'
import { lighting, shadowWidth, shadowInterval, qualityWindow } from './lighting.js'
import { views } from './views.js'
import { blocks } from './blocks.js'
import { landscape } from './landscape.js'
import {crossingStep} from './additions/kupala-crossing-logic.js'
import { installKupala } from './additions/kupala-crossing.js'
import { crossingBase } from './geo.js'
import { addLife } from './life.js'
const position = (x, z, h) => new T.Vector3(x, ground(x, z) + h, z)
const eye = 1.77
export function startWorld(canvas, frame, ready, offline = false, resumeClock = null, controlled = false) {
  const texturesReady=primeSurfaces()
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.18, 1370)
  camera.rotation.order = 'YXZ'
  const optics = lighting(renderer, camera, offline)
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
  optics.resize()
  main.shadow.normalBias = 0.095
  main.shadow.bias = -0.000105
  main.shadow.radius = 1.45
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
  let solarMode = 0
  const time = { value: 0 },
    parkLight = installKupalaPark(scene,time),
    disc = sunDisc(scene),
    avenueDistance = installAvenueDistance(scene),
    spray = installFountain(scene, time),
    groundLayer = landscape(scene),
    sunset = blocks(scene, skies, time),
    move = addLife(scene, city, ground),
    birds = birdLife(scene),
    crossingLife=installKupala(scene,crossingBase,offline,resumeClock)
  let lastReview=null, crossingSeconds=0, crossingPedestrian=null
  let flying = true,
    trip = null,
    keys = {},
    touch = { x: 0, z: 0 },
    last = 0,
    change = 0
  let shadowTime = -Infinity
  let shadowPos = new T.Vector3(1e5, 0, 0),
    sun = new T.Vector3()
  function light(mode) {
    // The morning preset keeps all daylight materials, changing only
    // the physical sun direction. Its azimuth is illustrative, not ephemeris data.
    const morning = mode === 3
    if (morning) mode = 0
    solarMode = mode
    const dusk = mode === 1,
      night = mode === 2
    scene.background = skies[+!!mode]
    scene.backgroundIntensity = night ? 0.155 : mode ? 0.94 : 1.36
    scene.backgroundRotation.y = mode ? 2.5 : 1.3
    scene.fog = new T.FogExp2(night ? 0x1d2e49 : dusk ? 0xe9b39b : 0xbcd4e9, mode ? 0.00189 : 0.00142)
    haze.material.uniforms.tint.value.copy(scene.fog.color)
    if (morning) sun.set(120, 185, 190)
    else sun.set(-207, night ? 213 : dusk ? 72 : 200, dusk ? 45 : 113)
    setMaterialSun(sun)
    main.color.set(night ? 0x94beff : dusk ? 0xffae66 : 0xffebd1)
    main.intensity = night ? 0.48 : dusk ? 2.25 : 2.63
    sky.color.set(night ? 0x849fdf : dusk ? 0xc7d5ff : 0xd4e7ff)
    sky.intensity = night ? 0.62 : dusk ? 1.08 : 1.44
    sky.groundColor.set(night ? 0x947f93 : 0xe3d1bc)
    parkLight(mode)
    avenueDistance(mode)
    groundLayer.dusk(mode)
    sunset(mode)
    move.dusk?.(mode)
    optics.light(mode)
    shadowPos.x = 1e5
  }
  light(0)
  const stride = stepMotion()
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const quality = qualityWindow()
  let covered = false
  let tier = 0,
    shotId = null
  function fitLens() {
    // Preserve both towers when the phone is held vertically.
    const wide = shotId === 'arrival' || shotId === 'skyline' || shotId === 'return'
    const normal = camera.aspect < 1 ? 68 : 55
    const fov =
      shotId === 'visit'
        ? Math.min(97, Math.max(55, (2 * Math.atan(0.735 / camera.aspect) * 180) / Math.PI))
        : wide
          ? Math.min(102, Math.max(normal, (2 * Math.atan(0.605 / camera.aspect) * 180) / Math.PI))
          : normal
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  }
  function finishShot() {
    shotId = null
    fitLens()
  }
  function resize() {
    const exhibit = controlled || (!offline && document.body.classList.contains('visiting'))
    let w = offline ? 1280 : exhibit ? Math.max(1, canvas.clientWidth) : innerWidth,
      h = offline ? 800 : exhibit ? Math.max(1, canvas.clientHeight) : innerHeight
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (w * h))) * [1, 0.83, 0.7][tier],
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    fitLens()
    camera.updateProjectionMatrix()
    optics.resize(tier < 2)
  }
  resize()
  addEventListener('resize', () => {
    covered = false
    resize()
  })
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
  function present([x, z, h, a, b, t], air, id = null) {
    if (shotId !== id) {
      shotId = id
      fitLens()
    }
    flying = !!air
    go(position(x, z, h), position(a, b, t), true)
  }
  function walkAt({ x, z, heading, pitch, floor }) {
    flying = false
    trip = null
    camera.position.set(x, (floor ?? ground(x, z)) + eye, z)
    camera.rotation.set(pitch, heading, 0, 'YXZ')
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
        if (!crossingStep(p.x,p.z,u,v,crossingSeconds)) continue
        const floor = walkStep(p.x, p.z, p.y - eye, u, v)
        if (floor !== null) p.set(u, floor + eye, v)
        else {
          const stepX = walkStep(p.x, p.z, p.y - eye, u, p.z)
          if (stepX !== null && crossingStep(p.x,p.z,u,p.z,crossingSeconds)) p.set(u, stepX + eye, p.z)
          const stepZ = walkStep(p.x, p.z, p.y - eye, p.x, v)
          if (stepZ !== null && crossingStep(p.x,p.z,p.x,v,crossingSeconds)) p.set(p.x, stepZ + eye, v)
        }
      }
    }
  }
  const axis = (a, b) => Number(!!keys[a]) - Number(!!keys[b])
  // Hold the backdrop once the modal covers it. Keep rAF responsive to closing,
  // a resize or the arrival of a sky texture without drawing the whole city.
  const modal = document.getElementById('dialog')
  function update(now, reviewTime = null) {
    if (!offline) {
      const hold =
        (modal?.open || document.body.classList.contains('photoVisit')) &&
        !trip &&
        !ready &&
        skies.every((t) => t.image)
      if (hold && covered) {
        last = now
        return
      }
      covered = hold
      const next = quality(document.hidden ? 0 : now - last)
      if (next !== null) {
        tier = next
        resize()
      }
    }
    let dt = clamp((now - last) * 0.001, 0, 0.085)
    last = now
    let side = axis('KeyD', 'KeyA') + touch.x,
      forward = axis('KeyW', 'KeyS') + touch.z + axis('ArrowUp', 'ArrowDown')
    let up = flying ? axis('KeyE', 'KeyQ') + axis('Space', 'ControlLeft') : 0
    const { x: oldX, z: oldZ } = camera.position
    const s =
      (dt * strideSpeed(flying, keys.ShiftLeft || keys.ShiftRight)) /
      Math.max(1, Math.hypot(side, forward))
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
    const reach = shadowWidth(cp.y - ground(cp.x, cp.z), flying)
    const shadow = main.shadow.camera
    if (shadowPos.distanceToSquared(cp) > (reach * 0.25) ** 2 || Math.abs(reach - shadow.right) > 12) {
      Object.assign(shadow, { left: -reach, right: reach, bottom: -reach, top: reach })
      shadow.updateProjectionMatrix()
      shadowPos.copy(cp)
      shadowPos.y = ground(cp.x, cp.z)
      main.position.copy(shadowPos).add(sun)
      main.target.position.copy(shadowPos)
      renderer.shadowMap.needsUpdate = true
      shadowPos.y = cp.y
    }
    if(!offline && !still.matches)
      scene.backgroundRotation.y += dt * .00092
    haze.position.copy(cp)
    crossingSeconds=crossingLife(now/1000,cp,crossingPedestrian ?? (!flying&&!trip&&shotId!=='visit'?cp:null),reviewTime)
    move(reviewTime ?? now / 1000, camera, crossingSeconds)
    if(reviewTime!==null && reviewTime!==lastReview)renderer.shadowMap.needsUpdate=true
    if(reviewTime===null && lastReview!==null)renderer.shadowMap.needsUpdate=true
    lastReview=reviewTime
    birds(now/1000,cp,solarMode)
    groundLayer.tick(now / 1000, cp, !!trip)
    if (
      now - shadowTime >=
      shadowInterval(tier, innerWidth < 750, solarMode, flying || !!trip || offline)
    )
      renderer.shadowMap.needsUpdate = true
    if (renderer.shadowMap.needsUpdate) shadowTime = now
    time.value = now / 1000
    spray(camera, canvas.height, solarMode)
    // Apply the step only to the view, never the collision or route position.
    const lift = stride(
      Math.hypot(cp.x - oldX, cp.z - oldZ),
      dt,
      !flying && !trip && !offline && !still.matches,
    )
    cp.y += lift
    scene.userData.updateHallHands?.()
    scene.userData.updateGateHands?.()
    disc(camera,sun,solarMode)
    optics.draw(scene,sun)
    cp.y -= lift
    frame(camera, change, !!trip)
    if (ready) {
      ready()
      ready = null
    }
  }
  if (offline)
    return {
      async renderFrames(list, street, phase) {
        await texturesReady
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
          camera.zoom = p.opticalZoom ?? 1
          camera.updateProjectionMatrix()
          if (p.pose) present(p.pose, p.air)
          else visit(p, true)
          update(Number.isFinite(p.sceneSeconds) ? p.sceneSeconds * 1000 : 4200)
          console.log(
            'FRAME ' +
              p.id +
              ' ' +
              (phase === 2 || p.pose
                ? canvas.toDataURL('image/webp', 0.88)
                : canvas.toDataURL('image/jpeg', 0.81)),
          )
        }
      },
    }
  if (!controlled) renderer.setAnimationLoop(update)
  canvas.addEventListener('webglcontextlost', () => renderer.setAnimationLoop(null))
  return {
    visit,
    resize,
    present,
    walkAt,
    finishShot,
    ...(controlled?{scene,renderer,update}:{}),
    crossingClock:()=>crossingSeconds,
    crossingPedestrian:(pose)=>{crossingPedestrian=pose&&{x:pose.x,z:pose.z}},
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
