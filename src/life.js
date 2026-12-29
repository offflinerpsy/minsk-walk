import { pass, blockedSurface, city as map, islandSpan, spanWidth } from './geo.js'
import { createBus } from './additions/maz203.js'
import * as models from './lifeModels.js'
import { shape } from './lifeModels.js'
import { gumStreams, gumTraffic, gumSignal } from './lifeJunction.js'
import { gumWalker } from './junctionWalker.js'
import { stairFoot, stairStride, visualRoot } from './junctionFeet.js'
import * as T from 'three'

// Some residential ways in the old town are part of the pedestrian precinct.
const pedestrian = /^(Зыбицкая улица|улица Кирилла и Мефодия|улица Герцена|Музыкальный переулок)$/
const tau = Math.PI * 2,
  sides = [-1, 1]
const paint = [0xedece5, 0x516a7e, 0xc1c6c8, 0x883437, 0x374047, 0xf2b830, 0x272f38, 0xa9b1ae]
const coats = [0x48637a, 0xc86947, 0x313e4b, 0xe3d5b9, 0x386d67, 0xa37d51, 0x813345, 0x465247]

// Retain OSM direction for dual carriageways. Split at sharp bends, then
// pair near-tangent continuations through junctions and across bridges.
function routes(roads, car, short = false) {
  const ways = [],
    start = new Map()
  for (const [kind, w, b, f, name, lanes, oneway] of roads) {
    if (
      car
        ? kind !== 4 && !(kind === 3 && w >= 6 && !pedestrian.test(name))
        : !(kind <= 1 || (kind === 3 && pedestrian.test(name)))
    )
      continue
    let way
    for (let i = 2; i < f.length; i += 2) {
      const x = f[i - 2],
        z = f[i - 1],
        dx = f[i] - x,
        dz = f[i + 1] - z,
        len = Math.hypot(dx, dz)
      if (!len) continue
      const edge = {
        x,
        z,
        u: dx / len,
        v: dz / len,
        len,
        deck: f === islandSpan[3],
        w,
        kind,
        lanes,
        oneway,
      }
      if (!way || way.last.u * edge.u + way.last.v * edge.v < 0.72) {
        way = { edges: [], first: edge }
        ways.push(way)
        const key = x + ',' + z
        if (!start.has(key)) start.set(key, [])
        start.get(key).push(way)
      }
      way.edges.push(edge)
      way.last = edge
      way.end = f[i] + ',' + f[i + 1]
    }
  }
  const joins = []
  for (const a of ways)
    for (const b of start.get(a.end) || []) {
      const dot = a.last.u * b.first.u + a.last.v * b.first.v
      if (a !== b && (!car || a.last.oneway === b.first.oneway) && dot > 0.8) joins.push({ a, b, dot })
    }
  for (const { a, b } of joins.sort((a, b) => b.dot - a.dot)) {
    if (!a.next && !b.prev) {
      a.next = b
      b.prev = a
    }
  }
  const result = []
  for (const way of ways) {
    if (way.prev) continue
    const edges = []
    let len = 0,
      minX = Infinity,
      minZ = Infinity,
      maxX = -Infinity,
      maxZ = -Infinity
    for (let p = way; p; p = p.next)
      for (const e of p.edges) {
        len += e.len
        e.end = len
        edges.push(e)
        const x = e.x + e.u * e.len,
          z = e.z + e.v * e.len
        minX = Math.min(minX, e.x, x)
        minZ = Math.min(minZ, e.z, z)
        maxX = Math.max(maxX, e.x, x)
        maxZ = Math.max(maxZ, e.z, z)
      }
    if (len > (car ? 87 : short ? 9 : 33)) result.push({ edges, len, minX, minZ, maxX, maxZ })
  }
  return result
}

// X points east, Z south. Looking along (u,v), the right normal is (-v,u).
// Unmarked centre lanes on odd two-way roads are left clear.
export function laneOffset(edge, lane, dir) {
  const { w, lanes, oneway } = edge
  const count = Math.max(1, Math.min(8, lanes || Math.round(w / 3.45)))
  if (count === 1) return 0
  const choices = oneway ? count : Math.floor(count / 2)
  const i = Math.min(choices - 1, Math.floor(choices * lane))
  return dir * w * ((i + 0.5 + count - choices) / count - 0.5)
}

export function hipHeight(cycle) {
  return 0.849 - 0.061 * Math.cos(cycle * tau) ** 2
}

// A planted foot travels back in body space at exactly walking speed.
// The swing curve matches that velocity on both sides of heel strike.
// The two equal segments are solved analytically for ankle position.
export const stride = 1.318
export function stepPose(cycle, grade = 0, out = {}) {
  const f = cycle - Math.floor(cycle)
  const q = Math.max(0, 2 * f - 1)
  const z = stride * (0.25 - f + q * q * (3 - 2 * q))
  const h = 0.083 + 0.118 * Math.sin(Math.PI * q) ** 2 + z * grade
  out.z = z
  out.h = h
  out.foot = -Math.atan(grade) + 0.21 * Math.sin(tau * q)
  return solveStep(f,out)
}

function solveStep(f,out) {
  const z=out.z, dy = hipHeight(f) - out.h
  const reach = Math.hypot(z, dy)
  const angle = Math.atan2(-z, dy)
  const bend = Math.acos(Math.min(1, reach / 0.788))
  out.upper = angle - bend
  out.lower = angle + bend
  out.length = Math.max(0.394, reach * 0.5)
  return out
}

export function addLife(scene, city, ground, { speedFactor=1, closedMouths=[] }={}) {
  const group = new T.Group(),
    batches = [],
    dummy = new T.Object3D(),
    tmp = new T.Color()
  group.name = 'Minsk • street life'
  scene.add(group)
  let seed = 819
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  function batch(geo, max, mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })) {
    // A short screen-door fade at segment ends prevents a hard respawn.
    // Keep depth writes and avoid sorting transparent bodies and wheels.
    geo.setAttribute(
      'reveal',
      new T.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(T.DynamicDrawUsage),
    )
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute float reveal; varying float vReveal;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n vReveal = reveal;',
        )
      shader.fragmentShader =
        'varying float vReveal;\n' +
        shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          '#include <alphatest_fragment>\n if (vReveal < 1.0 && vReveal <= fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;',
        )
    }
    const mesh = new T.InstancedMesh(geo, mat, max)
    mesh.receiveShadow = !mat.transparent
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    batches.push(mesh)
    group.add(mesh)
    return mesh
  }
  const nearPeople = 23,
    maxWalkers = 72,
    maxCars = 56
  const gloss = () =>
    new T.MeshPhongMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      specular: 0x737a86,
      shininess: 52,
    })
  const body = batch(shape(models.carBody(false)), maxCars, gloss())
  const estate = batch(shape(models.carBody(true)), maxCars, gloss())
  const trim = batch(shape(models.carTrim), maxCars, gloss())
  const estateTrim = batch(
    shape((...args) => models.carTrim(...args, true)),
    maxCars,
    gloss(),
  )
  const brakes = batch(
    shape(models.brakeLights),
    maxCars,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  const signalCase = batch(shape(models.signalCase), 4)
  const signalLight = batch(new T.CircleGeometry(0.105, 16), 4, new T.MeshBasicMaterial())
  const signalColors = { green: 0x26f29f, amber: 0xffbd28, red: 0xff2f21 }
  const signalHeights = { green: 2.7, amber: 3.01, red: 3.32 }
  const rims = batch(shape(models.spokes), maxCars * 2)
  const bus = batch(shape(models.busBody), maxCars, gloss())
  const busWindows = batch(shape(models.busTrim), maxCars, gloss())
  const nearbyBus = createBus().children.map(({ name, geometry, material }) => {
    const part = batch(geometry, maxCars, material)
    part.name = 'MAZ-203 / ' + name
    return part
  })
  // Instance colours multiply the authored yellow paint only, not the glazing.
  const greenLivery = new T.Color(0.272, 0.809, 3.8)
  const yellowLivery = new T.Color(1, 1, 1)
  const busScale = 11.978 / 10.84
  const lights = batch(
    shape(models.lamps),
    maxCars,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  const farTrim = batch(
    shape((loft, face, box) => {
      loft(0x344c5c, [0.9, 0.85, -1.75, 1.2], [1.39, 0.67, -1.12, 0.49])
      for (let z of [-1.4, 1.39]) box(0x24252b, 0, 0.312, z, 1.84, 0.543, 0.572)
    }),
    maxCars,
  )
  // A radial alpha texture avoids extra spotlights and a full shadow pass per actor.
  const pixels = new Uint8Array(48 * 48 * 4)
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (((i / 4) % 48) - 23.5) / 24,
      z = (Math.floor(i / 192) - 23.5) / 24
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 255
    pixels[i + 3] = 255 * Math.max(0, 1 - x * x - z * z) ** 1.35
  }
  const fade = new T.DataTexture(pixels, 48, 48)
  fade.magFilter = T.LinearFilter
  fade.needsUpdate = true
  const decal = (color, opacity, n, blending = T.NormalBlending) =>
    batch(
      new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      n,
      new T.MeshBasicMaterial({
        color,
        opacity,
        blending,
        transparent: true,
        map: fade,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
  const shadow = decal(0x221d21, 0.55, maxCars + maxWalkers)
  const pools = decal(0xffe2ae, 0.27, 2 * maxCars, T.AdditiveBlending)
  const torso = batch(shape(models.jacket), nearPeople)
  const pack = batch(shape(models.backpack), nearPeople)
  const head = [0, 1, 2, 3].map((i) => batch(shape(models.portrait(i)), nearPeople))
  const sleeve = batch(shape(models.sleeve), nearPeople * 2)
  const cuff = batch(shape(models.cuff), nearPeople * 2)
  const phone = batch(shape(models.phone), nearPeople)
  const hand = batch(shape(models.hand), nearPeople * 2)
  const thigh = batch(shape(models.thigh), nearPeople * 2)
  const calf = batch(shape(models.calf), nearPeople * 2)
  const shoe = batch(shape(models.shoe), nearPeople * 2)
  shoe.geometry.computeBoundingBox()
  const farTorso = batch(
    shape((loft) => {
      loft(0xffffff, [0.77, 0.183, -0.12, 0.12], [1.31, 0.226, -0.13, 0.13], [1.39, 0.115, -0.105, 0.09])
    }),
    maxWalkers,
  )
  const farHead = batch(
    shape((loft) => {
      loft(0xeab698, [1.36, 0.063, -0.049, 0.096], [1.52, 0.097, -0.094, 0.118])
      loft(0x433531, [1.522, 0.101, -0.109, 0.121], [1.63, 0.083, -0.084, 0.078])
    }),
    maxWalkers,
  )
  const farArm = batch(
    shape((loft) => loft(0xffffff, [-0.57, 0.044, -0.041, 0.116], [0.023, 0.067, -0.062, 0.07])),
    maxWalkers * 2,
  )
  const farLeg = batch(
    shape((loft) => loft(0xffffff, [-0.838, 0.062, -0.069, 0.139], [0, 0.079, -0.09, 0.09])),
    maxWalkers * 2,
  )

  const gull = batch(
    shape((loft) => loft(0xeae8dc, [-0.06, 0.04, -0.16, 0.14], [0.01, 0.07, -0.26, 0.24])),
    16,
  )
  const wing = sides.map((s) =>
    batch(
      shape((_, face) => {
        face(0xdadce1, [0, 0, -0.13], [s * 0.37, 0.11, -0.09], [s * 0.32, 0.13, 0.13], [0, 0, 0.08])
        face(0x494b52, [s * 0.37, 0.11, -0.09], [s * 0.66, 0.035, -0.24], [s * 0.32, 0.13, 0.13])
      }),
      16,
    ),
  )
  const paths = []
  const pick = (p) => p[Math.floor(rand() * p.length)]
  for (const car of [true, false]) {
    const lines = routes(city.roads, car)
    const streetLines = lines.length
    if (!car && city === map) {
      // The station forecourt, and paths over open paved areas at Independence Square.
      // Treat these short links separately from the citywide through-routes.
      const plazas = [
        [-385.1, 1759.4, -388.8, 1770.9],
        [-392.4, 1756.7, -396.4, 1768.4],
        [-422, 1757, -356, 1779],
        [-705, 1320, -676, 1357],
        [-689, 1316, -707, 1350],
      ]
      lines.push(
        ...routes(
          plazas.map((p) => [1, 2, 0, p, '']),
          false,
          true,
        ),
      )
    }
    for (const [index, route] of lines.entries()) {
      const first = route.edges[0]
      const reversible = !car || (!first.oneway && first.w >= 5.6)
      const speed = car ? (first.kind === 4 ? 8.3 : 5.8) + rand() * 2.7 : 1.09 + rand() * 0.41
      // Constant speed within a stream maintains spacing over a whole loop.
      const streams = reversible ? 2 : 1
      const spacing = car ? (first.kind === 4 ? 38 : 58) : first.kind === 1 ? 42 : 62
      const n = Math.max(1, Math.round(route.len / spacing))
      // Start walkers beyond the bridge landing so the first view shows the arch.
      const advance = route.edges.some((e) => e.deck) ? 5.2 : 0
      const actors = []
      for (let j = 0; j < streams; j++) {
        const dir = j === 0 ? 1 : -1
        const phase = rand()
        for (let i = 0; i < n; i++) {
          const isBus = car && first.kind === 4 && route.len > 200 && first.w >= 6.6 && rand() < 0.11
          actors.push({
            offset: advance + (((i + phase + rand() * 0.41) % n) * route.len) / n,
            speed: speed * dir,
            dir,
            lane: isBus ? 0.99 : rand(),
            bus: isBus,
            color: isBus ? pick([0xffca24, 0x90b94b, 0xffca24]) : pick(car ? paint : coats),
            scale: isBus ? 1 : car ? 0.94 + rand() * 0.14 : 0.94 + rand() * 0.195,
            style: Math.floor(rand() * 4),
            pack: rand() < 0.32 ? pick([0x71583e, 0x243348, 0x9c4930, 0x625547]) : 0,
            trousers: pick([0x24384c, 0x44433d, 0x54667b, 0x2a2930, 0x453837, 0xac906b]),
            skin: pick([0xf3ebe6, 0xfff5f4, 0xffffff, 0xcba897, 0xa68473]),
            phase: rand(),
          })
        }
      }
      // Preserve the base seed and route speeds. Paired walkers keep their
      // relative positions but have different proportions and step periods.
      if (!car && city === map) {
        // The two wide paved walks along the GUM frontage are drawn
        // as 2 m OSM centrelines; a second walker fits beside the first.
        const shops = (first.x === 47.5 && first.z === 758.7) || (first.x === 122.2 && first.z === 745.4)
        const wide = index >= streetLines || route.edges.every((e) => !e.deck && e.w >= 2.5)
        for (const a of actors.slice()) {
          if ((wide && a.phase < 0.38) || (shops && a.phase > 0.55 && a.phase < 0.76)) {
            a.partner = -1
            actors.push({
              ...a,
              partner: 1,
              offset: a.offset + 0.18 * a.dir,
              lane: 0.82,
              style: (a.style + 1) % 4,
              scale: 2.07 - a.scale,
              color: coats[(coats.indexOf(a.color) + 3) % coats.length],
              pack: 0,
              phase: (a.phase + 0.5) % 1,
              trousers: 0x434b58,
            })
          } else a.phone = a.phase > 0.77
        }
      }
      route.car = car
      route.actors = actors
      paths.push(route)
    }
  }

  const signals = city === map ? gumStreams(paths) : []
  const traffic = signals.length ? gumTraffic(paths,speedFactor) : null
  // Expand the lookup once so each moving walker needs one cell query.
  const posts = new Map()
  const cell = (x, z) => Math.floor(x / 12) * 1000 + Math.floor(z / 12)
  function post(x, z) {
    for (let i = Math.floor((x - 3) / 12); i <= Math.floor((x + 3) / 12); i++)
      for (let j = Math.floor((z - 3) / 12); j <= Math.floor((z + 3) / 12); j++) {
        const id = 1000 * i + j
        if (!posts.has(id)) posts.set(id, [])
        posts.get(id).push({ x, z })
      }
  }
  if (city === map) for (const [x, z] of city.lamps) post(x, z)
  for (const { x, z } of signals) post(x, z)
  let reveal = 1
  function draw(mesh, x, y, z, yaw, pitch = 0, w = 1, h = w, d = w, color = null, roll = 0) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(pitch, yaw, roll, 'YXZ')
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    if (color !== null) mesh.setColorAt(mesh.count, tmp.set(color))
    mesh.geometry.attributes.reveal.setX(mesh.count, reveal)
    mesh.setMatrixAt(mesh.count++, dummy.matrix)
  }
  const cars = [],
    people = [],
    clip = new T.Frustum(),
    m = new T.Matrix4(),
    pos = new T.Vector3()
  const flocks = [
    [-211, -212, 5],
    [65, 5, 4],
    [280, 96, 3],
  ]
  const pose = {}
  const slowActor={scale:1.02,color:0xd09f48,skin:0xeac9a9,trousers:0x4c5061,style:1,pack:0x344759,phase:.13}
  body.name = 'Car paint'
  estate.name = 'Estate paint'
  brakes.name = 'Brake lights'
  signalCase.name = 'Signal housings'
  signalLight.name = 'Signal aspects'
  phone.name = 'Phones'
  bus.name = 'City bus'
  torso.name = 'Jackets'
  thigh.name = 'Thighs'
  calf.name = 'Calves'
  shoe.name = 'Shoes'
  pools.name = 'Headlamp pools'
  farTorso.name = 'Distant pedestrians'
  rims.name = 'Rolling wheels'
  let phase = 0, observedJunction = null
  const update = (seconds, camera) => {
    for (const mesh of batches) mesh.count = 0
    cars.length = people.length = 0
    camera.updateWorldMatrix(true, false)
    clip.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const { x: cx, y: cy, z: cz } = pos.setFromMatrixPosition(camera.matrixWorld)
    reveal = 1
    const junction = observedJunction = traffic?.(seconds)
    for (const { axis, x, z, yaw } of signals) {
      if ((x - cx) ** 2 + (z - cz) ** 2 > 165 ** 2) continue
      const y = ground(x, z),
        aspect = junction?.aspects[axis] ?? gumSignal(seconds, axis)
      draw(signalCase, x, y, z, yaw)
      draw(
        signalLight,
        x + Math.sin(yaw) * 0.11,
        y + signalHeights[aspect],
        z + Math.cos(yaw) * 0.11,
        yaw,
        0,
        1,
        1,
        1,
        signalColors[aspect],
      )
    }
    for (const { car, minX, minZ, maxX, maxZ, edges, len, actors, controlled } of paths) {
      const radius = car ? 340 : 190
      if (cx + radius < minX || cx - radius > maxX || cz + radius < minZ || cz - radius > maxZ) continue
      for (const a of actors) {
        const driver = controlled ? junction.poses[a.junctionSlot] : null
        if (driver) a.braking = driver.braking
        let d = driver ? driver.d : (seconds * a.speed + a.offset) % len
        if (d < 0) d += len
        let i = 0
        while (i < edges.length - 1 && edges[i].end < d) i++
        const e = edges[i],
          t = d - e.end + e.len,
          dir = Math.sign(a.speed)
        // Average tangents across a corner over one wheelbase or one step.
        const neighbor = edges[t < e.len / 2 ? i - 1 : i + 1]
        const blend = neighbor ? Math.max(0, 0.5 - Math.min(t, e.len - t) / (car ? 3.4 : 1.2)) : 0
        let u = e.u,
          v = e.v
        if (blend) {
          u += blend * (neighbor.u - u)
          v += blend * (neighbor.v - v)
          const norm = Math.hypot(u, v)
          u /= norm
          v /= norm
        }
        let side = car
          ? laneOffset(e, a.lane, dir)
          : dir *
            (0.343 + a.lane * 0.211) *
            (e.deck
              ? 1 + (spanWidth / 4) * Math.min(1, t / 5, (e.len - t) / 5)
              : Math.min(1, e.w / 1.58))
        if (a.partner) side = dir * (a.partner === 1 ? 1.005 : 0.321)
        if (controlled && neighbor) {
          // Smooth lane shifts near the change in carriageway width.
          const f = Math.max(0, 0.5 - Math.min(t, e.len - t) / 12)
          if (f) side += f * (laneOffset(neighbor, a.lane, dir) - side)
        }
        let x = e.x + t * e.u - side * v,
          z = e.z + t * e.v + side * u
        if (!car) {
          const fixtures = posts.get(cell(x, z))
          if (fixtures)
            for (const pole of fixtures) {
              const along = (x - pole.x) * u + (z - pole.z) * v
              const across = (z - pole.z) * u - (x - pole.x) * v
              if (Math.abs(along) > 2.6 || Math.abs(across) >= 0.84) continue
              const weight = 0.5 + 0.5 * Math.cos((Math.PI * along) / 2.6)
              const step = ((across < 0 ? -0.84 : 0.84) - across) * weight
              x -= v * step
              z += u * step
            }
        }
        const flat = (x - cx) ** 2 + (z - cz) ** 2
        if (flat > radius * radius) continue
        const y = ground(x, z) + 0.025
        const dist = flat + (y + 0.8 - cy) ** 2
        if (dist > radius * radius) continue
        pos.set(x, y + 0.8, z)
        if (clip.planes.some((p) => p.distanceToPoint(pos) < (a.bus ? -6 : car ? -3 : -1.1))) continue
        a.dist = dist
        a.x = x
        a.y = y
        a.z = z
        a.u = u * dir
        a.v = v * dir
        a.d = d
        const distance = Math.sqrt(dist)
        a.reveal = Math.max(
          0,
          Math.min(
            1,
            Math.min(d, len - d) / (car ? 7 : 1.4),
            (radius - distance) / 20,
            (distance - (a.bus ? 4.5 : car ? 2.2 : 0.95)) * 2,
          ),
        )
        if (!a.reveal || (city === map && (!pass(x, z) || (!car && blockedSurface(x, z))))) continue
        if (car) cars.push(a)
        else people.push(a)
      }
    }
    if (junction && Math.hypot(cx-120,cz-711)<120) {
      const slow=gumWalker(seconds,{closedMouths})
      if(slow&&slow.reveal){
        const dist=(slow.x-cx)**2+(slow.y+.8-cy)**2+(slow.z-cz)**2
        pos.set(slow.x,slow.y+.8,slow.z)
        if(dist>1 && !clip.planes.some(p=>p.distanceToPoint(pos)< -1.1))
          people.push(Object.assign(slowActor,slow,{dist,slow:true}))
      }
    }
    for (const list of [cars, people]) {
      const car = list === cars
      list.sort((a, b) => a.dist - b.dist)
      for (let i = 0; i < Math.min(list.length, car ? maxCars : maxWalkers); i++) {
        const actor = list[i]
        const { x, y, z, u, v, d, scale: s, color, bus: isBus, dir, dist } = actor
        const angle = Math.atan2(u, v)
        reveal = actor.reveal
        const grade = actor.slow ? actor.grade : (ground(x + u, z + v) - ground(x - u, z - v)) * 0.5
        const pitch = -Math.atan(grade)
        draw(
          shadow,
          x,
          y + 0.006,
          z,
          angle,
          pitch,
          isBus ? 1.86 : car ? 1.43 : 0.65,
          1,
          isBus ? 7.52 : car ? 3.27 : 0.717,
        )
        if (car) {
          const detailedBus = isBus && dist < 145 ** 2
          if (detailedBus) {
            const livery = color === 0x90b94b ? greenLivery : yellowLivery
            for (const section of nearbyBus) {
              draw(section, x, y, z, angle, pitch, 1, 1, 1, section === nearbyBus[0] ? livery : null)
            }
          } else if (isBus) {
            draw(bus, x, y, z, angle, pitch, 1.016, 1, busScale, color)
            draw(busWindows, x, y, z, angle, pitch, 1.016, 1, busScale)
          } else {
            const longRoof = dist < 110 ** 2 && actor.style === 2
            draw(longRoof ? estate : body, x, y, z, angle, pitch, 1, s, s, color)
            draw(
              longRoof ? estateTrim : dist < 110 ** 2 ? trim : farTrim,
              x,
              y,
              z,
              angle,
              pitch,
              1,
              s,
              s,
            )
            if (actor.braking) draw(brakes, x, y, z, angle, pitch, 1, s, s)
            if (dist < 53 ** 2)
              for (const offset of [-1.4, 1.39]) {
                const f = s * (Math.cos(pitch) * offset + Math.sin(pitch) * 0.33)
                const h = s * (Math.cos(pitch) * 0.33 - Math.sin(pitch) * offset)
                draw(rims, x + f * u, y + h, z + f * v, angle, pitch + (dir * d) / (s * 0.33), 1, s, s)
              }
          }
          if (!detailedBus)
            draw(
              lights,
              x,
              y,
              z,
              angle,
              pitch,
              isBus ? 1.42 : 1,
              isBus ? 1.145 : s,
              isBus ? 2.481 * busScale : s,
            )
          if (phase && dist < 110 ** 2)
            for (const sign of sides) {
              const forward = isBus ? 8.9 : 5.83,
                off = sign * 0.844
              const X = x + u * forward + v * off,
                Z = z + v * forward - u * off
              const slope = (ground(X + u * 3, Z + v * 3) - ground(X - u * 3, Z - v * 3)) / 6
              draw(pools, X, ground(X, Z) + 0.067, Z, angle, -Math.atan(slope), 1.541, 1, 4.056)
            }
          continue
        }
        const cycle = actor.phase + (dir * d) / (actor.slow ? stairStride : stride * s)
        const swing = Math.cos(tau * cycle)
        const bodyY=actor.slow?visualRoot(actor):y
        const hip = bodyY + hipHeight(cycle) * s
        if (i >= nearPeople || dist > 58 ** 2) {
          draw(farTorso, x, hip - 0.83 * s, z, angle, 0, s, s, s, color)
          draw(farHead, x, hip - 0.83 * s, z, angle, 0, s, s, s, actor.skin)
          for (const sign of sides) {
            const dx = v * s * sign,
              dz = -u * s * sign
            draw(
              farArm,
              x + dx * 0.221,
              hip + s * 0.478,
              z + dz * 0.221,
              angle,
              sign * swing * 0.402,
              s,
              s,
              s,
              color,
            )
            draw(
              farLeg,
              x + dx * 0.088,
              hip,
              z + dz * 0.088,
              angle,
              -sign * swing * 0.399,
              s,
              s,
              s,
              actor.trousers,
            )
          }
          continue
        }
        const turn = Math.sin(seconds * 0.87 + actor.phase * 10)
        const talk = actor.partner ? 0.5 + 0.5 * turn : 0
        const tilt = actor.phone ? 0.4 + 0.09 * turn : talk * 0.025
        const twist = swing * 0.09 + (actor.partner || 0) * talk * 0.115
        const look = actor.phone
          ? -0.26
          : actor.partner
            ? actor.partner * (0.08 + talk * 0.62)
            : 0.19 * turn
        const lean = actor.phone ? 0.105 : 0.042
        // Transfer weight over the planted foot; foot placement stays fixed.
        const sway = 0.023 * s * Math.sin(tau * cycle)
        const tx = x + v * sway,
          tz = z - u * sway
        draw(torso, tx, hip, tz, angle + twist, lean, s, s, s, color)
        if (actor.pack) draw(pack, tx, hip, tz, angle + twist, lean, s, s, s, actor.pack)
        draw(
          head[actor.style],
          tx + u * 0.55 * lean * s,
          hip + 0.557 * s,
          tz + v * 0.55 * lean * s,
          angle + look,
          tilt + 0.018 * Math.sin(cycle * tau * 2),
          s,
          s,
          s,
          actor.skin,
        )
        for (const sign of sides) {
          const dx = v * s * sign,
            dz = -u * s * sign
          const footCycle=cycle + (sign === 1 ? 0 : 0.5)
          const leg = actor.slow
            ? solveStep(footCycle,stairFoot(actor,footCycle,sign,shoe.geometry.boundingBox,bodyY,pose))
            : stepPose(footCycle, grade, pose)
          const kx = x + dx * 0.093,
            kz = z + dz * 0.093
          const knee = -leg.length * Math.sin(leg.upper) * s
          const limbLength = (s * leg.length) / 0.394
          draw(thigh, kx, hip, kz, angle, leg.upper, s, limbLength, s, actor.trousers)
          draw(
            calf,
            kx + u * knee,
            hip - leg.length * s * Math.cos(leg.upper),
            kz + v * knee,
            angle,
            leg.lower,
            s,
            limbLength,
            s,
            actor.trousers,
          )
          draw(shoe, kx + u * leg.z * s, bodyY + leg.h * s, kz + v * leg.z * s, angle, leg.foot, s)
          // Shoulder and elbow counter-swing. The elbow always bends forwards.
          const reading = actor.phone && sign === -1
          const gesture = actor.partner === sign ? talk * talk : 0
          const upper = reading ? -0.41 + 0.028 * swing : 0.121 + sign * 0.355 * swing - 0.31 * gesture
          const lower = reading ? -2.22 + 0.05 * swing : upper - 0.34 - 1.18 * gesture
          const aX = tx + dx * 0.211,
            aZ = tz + dz * 0.211,
            shoulderY = hip + 0.461 * s
          const shoulderZ = s * (0.461 * lean - 0.211 * twist * sign)
          const elbowZ = shoulderZ - 0.293 * s * Math.sin(upper),
            elbowY = shoulderY - 0.293 * s * Math.cos(upper)
          const wristZ = elbowZ - 0.241 * s * Math.sin(lower)
          const wristY = elbowY - 0.241 * s * Math.cos(lower)
          if (reading) {
            const f = wristZ + 0.084 * s
            draw(phone, aX + u * f, wristY + 0.087 * s, aZ + v * f, angle + 0.27, 0.56, s)
          }
          draw(sleeve, aX + u * shoulderZ, shoulderY, aZ + v * shoulderZ, angle, upper, s, s, s, color)
          draw(cuff, aX + u * elbowZ, elbowY, aZ + v * elbowZ, angle, lower, s, s, s, color)
          draw(hand, aX + u * wristZ, wristY, aZ + v * wristZ, angle, lower, s, s, s, actor.skin)
        }
      }
    }

    reveal = 1
    for (const [ox, oz, n] of flocks) {
      if ((ox - cx) ** 2 + (oz - cz) ** 2 + (cy - 14) ** 2 > 390 ** 2) continue
      for (let i = 0; i < n; i++) {
        const t = seconds * 0.23 + i * 0.19 + oz,
          r = 23 + i * 2.8
        const x = ox + Math.sin(t) * r,
          z = oz + Math.cos(t) * r,
          y = 12 + 1.2 * i + Math.sin(t * 2)
        const yaw = t + Math.PI / 2,
          flap = 0.51 * Math.sin(17 * seconds + i) * Math.max(0, Math.sin(t * 4))
        draw(gull, x, y, z, yaw)
        draw(wing[0], x, y, z, yaw, 0, 1, 1, 1, null, -flap)
        draw(wing[1], x, y, z, yaw, 0, 1, 1, 1, null, flap)
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      // Each frame rewrites only the visible prefix of each buffer.
      for (const buffer of [mesh.instanceMatrix, mesh.geometry.attributes.reveal, mesh.instanceColor]) {
        if (!buffer) continue
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(0, mesh.count * buffer.itemSize)
        buffer.needsUpdate = true
      }
    }
  }
  // Diagnostic readback from exactly the same frame the scene rendered.
  update.junctionSnapshot = () => observedJunction
  update.dusk = (mode) => {
    phase = mode
    pools.material.opacity = mode === 2 ? 0.33 : 0.17
  }
  return update
}
