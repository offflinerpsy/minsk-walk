import * as T from 'three'

// Some residential ways in the old town are part of the pedestrian precinct.
const pedestrian = /^(Зыбицкая улица|улица Кирилла и Мефодия|улица Герцена|Музыкальный переулок)$/
const tau = Math.PI * 2,
  sides = [-1, 1]
const paint = [0xedece5, 0x516a7e, 0xc1c6c8, 0x883437, 0x374047, 0xf2b830, 0x272f38, 0xa9b1ae]
const coats = [0x48637a, 0xc86947, 0x313e4b, 0xe3d5b9, 0x386d67, 0xa37d51, 0x813345, 0x465247]

// Retain OSM direction for dual carriageways. Split at sharp bends, then
// pair near-tangent continuations through junctions and across bridges.
function routes(roads, car) {
  const ways = [],
    start = new Map()
  for (const [kind, w, b, f, name] of roads) {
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
      const edge = { x, z, u: dx / len, v: dz / len, len, b, w }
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
      if (a !== b && dot > 0.8) joins.push({ a, b, dot })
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
    if (len > (car ? 120 : 64)) result.push({ edges, len, minX, minZ, maxX, maxZ })
  }
  return result
}

// Low-poly surfaces with baked vertex colours. +Z points forward.
// A section describes [height, half-width, back, front, bevel].
function shape(make) {
  const pos = [],
    col = [],
    color = new T.Color()
  function face(c, a, b, d, e) {
    color.set(c)
    for (const p of e ? [a, b, d, a, d, e] : [a, b, d]) {
      pos.push(...p)
      col.push(color.r, color.g, color.b)
    }
  }
  function loft(c, ...sections) {
    let prev
    for (const [y, w, b, f, d = 0] of sections) {
      const ring = d
        ? [
            [-w + d, y, b],
            [w - d, y, b],
            [w, y, b + d],
            [w, y, f - d],
            [w - d, y, f],
            [-w + d, y, f],
            [-w, y, f - d],
            [-w, y, b + d],
          ]
        : [
            [-w, y, b],
            [w, y, b],
            [w, y, f],
            [-w, y, f],
          ]
      if (prev)
        ring.forEach((p, i) => {
          const j = (i + 1) % ring.length
          face(c, prev[i], p, ring[j], prev[j])
        })
      prev = ring
    }
    for (let i = 2; i < prev.length; i++) face(c, prev[0], prev[i], prev[i - 1])
  }
  make(loft, face)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

function carTrim(loft, face) {
  const glass = 0x384e5b,
    black = 0x20232a
  loft(glass, [0.88, 0.85, -1.75, 1.2], [1.39, 0.67, -1.12, 0.49])
  face(0x688493, [-0.72, 1.29, 0.65], [0.72, 1.29, 0.65], [0.676, 1.38, 0.515], [-0.676, 1.38, 0.515])
  for (const s of sides) {
    face(
      black,
      [s * 0.86, 0.88, -0.43],
      [s * 0.86, 0.88, -0.33],
      [s * 0.68, 1.4, -0.33],
      [s * 0.68, 1.4, -0.43],
    )
    face(
      0x849096,
      [s * 0.87, 0.898, -1.7],
      [s * 0.87, 0.898, 1.2],
      [s * 0.87, 0.922, 1.16],
      [s * 0.87, 0.922, -1.68],
    )
    for (const a of [-1.39, -0.2]) {
      face(
        0xaab3b8,
        [s * 0.88, 0.778, a],
        [s * 0.88, 0.778, a + 0.18],
        [s * 0.88, 0.812, a + 0.18],
        [s * 0.88, 0.812, a],
      )
    }
    face(
      black,
      [s * 0.77, 0.953, 0.89],
      [s * 1.035, 0.934, 0.85],
      [s * 1.019, 1.04, 0.83],
      [s * 0.9, 1.035, 0.9],
    )
    face(
      0x445460,
      [s * 0.9, 1.035, 0.9],
      [s * 1.019, 1.04, 0.83],
      [s * 1.035, 0.934, 0.85],
      [s * 0.86, 0.937, 1.06],
    )
    for (const z of [-1.4, 1.39]) {
      const pt = (x, r, t) => [
        s * x,
        0.33 + r * Math.cos((t * tau) / 8),
        z + r * Math.sin((t * tau) / 8),
      ]
      for (let i = 0; i < 8; i++) {
        face(black, pt(0.923, 0.33, i), pt(0.923, 0.33, i + 1), pt(0.7, 0.33, i + 1), pt(0.7, 0.33, i))
        face(
          black,
          pt(0.924, 0.33, i),
          pt(0.924, 0.33, i + 1),
          pt(0.924, 0.18, i + 1),
          pt(0.924, 0.18, i),
        )
        face(0xb3b4b1, pt(0.924, 0.18, i), pt(0.924, 0.18, i + 1), pt(0.924, 0, 0))
      }
    }
    for (const z of [2.19, -2.19]) {
      face(
        z > 0 ? 0xfff4cd : 0xcb2825,
        [s * 0.39, 0.63, z],
        [s * 0.704, 0.63, z],
        [s * 0.704, 0.79, z],
        [s * 0.41, 0.76, z],
      )
    }
    face(
      0x31373b,
      [-0.7, 0.275, s * 2.16],
      [0.7, 0.275, s * 2.16],
      [0.7, 0.322, s * 2.17],
      [-0.7, 0.322, s * 2.17],
    )
    face(
      black,
      [-0.43, 0.37, s * 2.19],
      [0.43, 0.37, s * 2.19],
      [0.47, 0.58, s * 2.19],
      [-0.47, 0.58, s * 2.19],
    )
    face(
      0xf4f2de,
      [-0.24, 0.42, s * 2.2],
      [0.24, 0.42, s * 2.2],
      [0.24, 0.53, s * 2.2],
      [-0.24, 0.53, s * 2.2],
    )
  }
}

export function addLife(scene, city, ground) {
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
  const maxCars = 16,
    maxWalkers = 24
  const body = batch(
    shape((loft) => {
      loft(
        0xffffff,
        [0.19, 0.82, -2.1, 2.08, 0.15],
        [0.42, 0.91, -2.18, 2.18, 0.13],
        [0.9, 0.865, -2.13, 2.09, 0.16],
      )
      loft(0xffffff, [1.38, 0.69, -1.15, 0.5], [1.46, 0.64, -1.1, 0.46])
    }),
    maxCars,
  )
  const trim = batch(shape(carTrim), maxCars)
  const torso = batch(
    shape((loft) =>
      loft(0xffffff, [0.77, 0.18, -0.12, 0.12], [1.35, 0.216, -0.13, 0.13], [1.43, 0.115, -0.105, 0.09]),
    ),
    maxWalkers,
  )
  const head = batch(
    shape((loft, face) => {
      loft(
        0xcc9575,
        [1.42, 0.074, -0.05, 0.098],
        [1.52, 0.112, -0.105, 0.138],
        [1.65, 0.103, -0.095, 0.11],
      )
      loft(0x402f2b, [1.61, 0.117, -0.124, 0.12], [1.72, 0.095, -0.095, 0.09])
      face(
        0x402f2b,
        [-0.112, 1.51, -0.114],
        [0.112, 1.51, -0.114],
        [0.117, 1.62, -0.125],
        [-0.117, 1.62, -0.125],
      )
      for (const s of sides) {
        face(
          0x402f2b,
          [s * 0.04, 1.552, 0.134],
          [s * 0.065, 1.552, 0.134],
          [s * 0.065, 1.57, 0.134],
          [s * 0.04, 1.57, 0.134],
        )
      }
    }),
    maxWalkers,
  )
  const arm = batch(
    shape((loft) =>
      loft(
        0xffffff,
        [-0.58, 0.043, -0.047, 0.07],
        [-0.08, 0.065, -0.07, 0.07],
        [0.01, 0.046, -0.056, 0.055],
      ),
    ),
    maxWalkers * 2,
  )
  const leg = batch(
    shape((loft) => {
      loft(0x2b3742, [-0.765, 0.058, -0.06, 0.06], [0, 0.078, -0.09, 0.09])
      loft(0x2c2825, [-0.82, 0.063, -0.073, 0.158], [-0.746, 0.06, -0.065, 0.108])
    }),
    maxWalkers * 2,
  )
  const shadow = batch(
    new T.CircleGeometry(1, 10).rotateX(-Math.PI / 2),
    maxCars + maxWalkers,
    new T.MeshBasicMaterial({
      color: 0x251e1a,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  const gull = batch(
    shape((loft) => loft(0xeae8dc, [-0.06, 0.04, -0.16, 0.14], [0.01, 0.07, -0.26, 0.24])),
    12,
  )
  const wing = sides.map((s) =>
    batch(
      shape((_, face) => {
        face(0xdadce1, [0, 0, -0.13], [s * 0.37, 0.11, -0.09], [s * 0.32, 0.13, 0.13], [0, 0, 0.08])
        face(0x494b52, [s * 0.37, 0.11, -0.09], [s * 0.66, 0.035, -0.24], [s * 0.32, 0.13, 0.13])
      }),
      12,
    ),
  )
  const paths = []
  for (const car of [true, false])
    for (const route of routes(city.roads, car)) {
      const palette = car ? paint : coats
      const n = Math.ceil(route.len / (car ? 56 : 74)),
        speed = car ? 8 + rand() * 3 : 1.15 + rand() * 0.32
      route.car = car
      route.actors = Array.from({ length: n }, (_, i) => ({
        offset: ((i + rand() * 0.52) * route.len) / n,
        speed: !car && rand() < 0.5 ? -speed : speed,
        side: car ? (rand() < 0.5 ? -0.93 : 1.04) : 0.28,
        color: palette[Math.floor(rand() * palette.length)],
        scale: 0.92 + rand() * 0.16,
      }))
      paths.push(route)
    }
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
  return (seconds, camera) => {
    for (const mesh of batches) mesh.count = 0
    cars.length = people.length = 0
    camera.updateWorldMatrix(true, false)
    clip.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const { x: cx, y: cy, z: cz } = pos.setFromMatrixPosition(camera.matrixWorld)
    for (const { car, minX, minZ, maxX, maxZ, edges, len, actors } of paths) {
      const radius = car ? 340 : 190
      if (cx + radius < minX || cx - radius > maxX || cz + radius < minZ || cz - radius > maxZ) continue
      for (const a of actors) {
        let d = (seconds * a.speed + a.offset) % len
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
        const side = dir * a.side * Math.min(1, e.w / (car ? 4.7 : 1.5))
        const x = e.x + t * e.u - side * v,
          z = e.z + t * e.v + side * u
        const flat = (x - cx) ** 2 + (z - cz) ** 2
        if (flat > radius * radius) continue
        const y = ground(x, z) + (e.b ? 0.135 : 0.075)
        const dist = flat + (y + 0.8 - cy) ** 2
        if (dist > radius * radius) continue
        pos.set(x, y + 0.8, z)
        if (clip.planes.some((p) => p.distanceToPoint(pos) < (car ? -3 : -1.1))) continue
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
            (distance - (car ? 2.2 : 0.95)) * 2,
          ),
        )
        if (car) cars.push(a)
        else people.push(a)
      }
    }
    for (const list of [cars, people]) {
      const car = list === cars
      list.sort((a, b) => a.dist - b.dist)
      for (let i = 0; i < Math.min(list.length, car ? maxCars : maxWalkers); i++) {
        const { x, y, z, u, v, d, scale: s, color } = list[i],
          angle = Math.atan2(u, v)
        reveal = list[i].reveal
        const pitch = -Math.atan2(ground(x + u, z + v) - ground(x - u, z - v), 2)
        draw(shadow, x, y + 0.006, z, angle, pitch, car ? 1.12 : 0.37, 1, car ? 2.52 : 0.44)
        if (car) {
          draw(body, x, y, z, angle, pitch, 1, s, s, color)
          draw(trim, x, y, z, angle, pitch, 1, s, s)
        } else {
          const swing = Math.sin(d * 4.44),
            hip = y + s * (0.82 - 0.033 * swing * swing)
          draw(torso, x, hip - 0.82 * s, z, angle, 0, s, s, s, color)
          draw(head, x, hip - 0.82 * s, z, angle, 0, s)
          for (const sign of sides) {
            const dx = v * s * sign,
              dz = -u * s * sign
            draw(
              arm,
              x + dx * 0.227,
              hip + s * 0.535,
              z + dz * 0.227,
              angle,
              sign * swing * 0.36,
              s,
              s,
              s,
              color,
            )
            draw(leg, x + dx * 0.088, hip, z + dz * 0.088, angle, -sign * swing * 0.34, s)
          }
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
      mesh.instanceMatrix.needsUpdate = true
      mesh.geometry.attributes.reveal.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
