import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One radial section, repeated at right angles around the fluted capital.
// The photos and the distinction between surveyed and estimated dimensions
// are documented in docs/avenue-lamp.md. All dimensions here are in metres.
const reach = 1.04
const rim = 9.54

// Allocate more of the limited ring budget to the tight curl by the shade.
class Bracket extends T.CatmullRomCurve3 {
  getPointAt(t, target) {
    return super.getPointAt(t + 0.4 * t * (1 - t), target)
  }
  getTangentAt(t, target) {
    return super.getTangentAt(t + 0.4 * t * (1 - t), target)
  }
}

function turn(profile, sides, x = 0, z = 0) {
  const lathe = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    sides,
  )
  return lathe.translate(x, 0, z)
}

export function createAvenueLamp() {
  const group = new T.Group(),
    metal = [],
    glass = [],
    centres = []
  group.name = 'Проспект Независимости · четырёхрожковый фонарь'
  const paint = (g, hex) => {
    const c = new T.Color(hex)
    const rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    metal.push(g)
  }

  // Square plinth, a weathered lower jacket and the tapered galvanized mast.
  paint(
    turn(
      [
        [0.497, 0],
        [0.497, 0.11],
        [0.455, 0.16],
        [0.443, 0.22],
        [0.394, 0.24],
        [0.37, 1.13],
        [0.415, 1.18],
        [0.415, 1.23],
        [0.36, 1.27],
        [0.23, 1.31],
      ],
      4,
    ).rotateY(Math.PI / 4),
    0x73797a,
  )
  paint(
    turn(
      [
        [0.228, 1.28],
        [0.228, 1.36],
        [0.176, 1.42],
        [0.172, 1.53],
        [0.192, 1.56],
        [0.192, 1.6],
        [0.142, 1.64],
        [0.099, 8.54],
        [0.119, 8.56],
        [0.124, 8.61],
        [0.131, 8.64],
        [0.125, 8.69],
      ],
      12,
    ),
    0xb2b6b5,
  )
  // Alternate raised and recessed longitudinal ribs beneath the four petals.
  const neck = turn(
    [
      [0.115, 8.67],
      [0.116, 8.99],
      [0.139, 9.03],
      [0.163, 9.06],
      [0.147, 9.09],
      [0.151, 9.18],
      [0.203, 9.32],
      [0.132, 9.3],
      [0.004, 9.32],
    ],
    24,
  )
  const p = neck.attributes.position
  for (let i = 0; i < p.count; i++) {
    const rib = Math.floor(i / 9) % 2 === 1
    if (rib) {
      p.setX(i, p.getX(i) * 0.9)
      p.setZ(i, p.getZ(i) * 0.9)
      if (i % 9 === 6) p.setY(i, p.getY(i) - 0.046)
    }
  }
  neck.computeVertexNormals()
  paint(neck, 0xd3d4ce)
  paint(
    turn(
      [
        [0.123, 9.02],
        [0.168, 9.05],
        [0.167, 9.075],
        [0.138, 9.087],
      ],
      12,
    ),
    0x8d9494,
  )
  paint(
    turn(
      [
        [0.079, 9.29],
        [0.059, 9.43],
        [0.083, 9.47],
        [0.068, 9.51],
        [0.088, 9.55],
        [0.049, 9.59],
        [0.005, 9.64],
      ],
      8,
    ),
    0xa5aaa7,
  )

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      u = Math.cos(a),
      v = Math.sin(a)
    function scroll(points, width, steps, sides, color) {
      const curve = new Bracket(points.map(([x, y]) => new T.Vector3(u * x, y, v * x)))
      paint(new T.TubeGeometry(curve, steps, width, sides, false), color)
    }
    scroll(
      [
        [0.077, 9.2],
        [0.29, 9.74],
        [0.59, 10.14],
        [0.9, 10.3],
        [1.13, 10.24],
        [1.2, 10.07],
        [1.14, 9.93],
        [reach, 9.88],
      ],
      0.054,
      17,
      4,
      0xbcc0bd,
    )
    scroll(
      [
        [0.22, 9.58],
        [0.51, 9.92],
        [0.8, 10.05],
        [0.96, 10.02],
        [1.04, 9.88],
        [0.96, 9.87],
        [0.94, 9.92],
      ],
      0.026,
      10,
      4,
      0xd5d5cc,
    )
    scroll(
      [
        [0.03, 9.49],
        [0.138, 9.64],
        [0.237, 9.65],
        [0.31, 9.74],
      ],
      0.021,
      4,
      3,
      0x969c99,
    )
    const x = u * reach,
      z = v * reach
    paint(
      turn(
        [
          [0.224, rim - 0.015],
          [0.297, rim - 0.015],
          [0.313, rim],
          [0.307, rim + 0.032],
          [0.269, rim + 0.055],
          [0.228, rim + 0.162],
          [0.139, rim + 0.227],
          [0.064, rim + 0.246],
          [0.054, rim + 0.35],
          [0.008, rim + 0.368],
        ],
        10,
        x,
        z,
      ),
      0x757f84,
    )
    glass.push(
      turn(
        [
          [0.004, rim - 0.247],
          [0.121, rim - 0.218],
          [0.211, rim - 0.155],
          [0.257, rim - 0.074],
          [0.265, rim + 0.016],
        ],
        12,
        x,
        z,
      ),
    )
    centres.push(new T.Vector3(x, rim - 0.095, z))
  }
  const housing = new T.Mesh(mergeGeometries(metal), new T.MeshLambertMaterial({ vertexColors: true }))
  const lamps = new T.Mesh(
    mergeGeometries(glass),
    new T.MeshLambertMaterial({
      color: 0xf7f8ed,
      emissive: 0xfff3d9,
      emissiveIntensity: 0,
    }),
  )
  housing.name = 'mast'
  housing.castShadow = housing.receiveShadow = true
  lamps.name = 'diffusers'
  group.add(housing, lamps)
  group.userData.globeCenters = centres
  return group
}

// The side of the avenue by GUM between Sverdlova and Engelsa. Require
// both a mapped lamp and a close match to a kerb of the named roadway.
function locations(city) {
  const segments = []
  for (const [type, width, bridge, xy, name] of city.roads) {
    if (name !== 'проспект Независимости' || type < 3 || bridge) continue
    for (let j = 2; j < xy.length; j += 2) {
      const x = xy[j - 2],
        z = xy[j - 1],
        dx = xy[j] - x,
        dz = xy[j + 1] - z
      const l2 = dx * dx + dz * dz
      if (l2 > 0) segments.push({ x, z, dx, dz, l2, width })
    }
  }
  const result = new Map()
  for (const coords of city.lamps) {
    const [x, z] = coords
    if (x < -445 || x > 257 || z < 590 || z > 1196) continue
    let best = Infinity,
      yaw
    for (const s of segments) {
      const u = x - s.x,
        v = z - s.z
      const t = T.MathUtils.clamp((u * s.dx + v * s.dz) / s.l2, 0, 1)
      const d = Math.hypot(u - t * s.dx, v - t * s.dz)
      if (d >= best) continue
      best = d
      const offset = d - s.width / 2
      yaw = offset >= -0.5 && offset <= 4 ? Math.PI / 4 - Math.atan2(s.dz, s.dx) : undefined
    }
    if (yaw !== undefined) result.set(coords, yaw)
  }
  return result
}

export function installAvenueLamps(scene, city, ground, globes) {
  const plan = locations(city),
    model = createAvenueLamp()
  const batches = new Map(),
    matrix = new T.Matrix4(),
    pos = new T.Vector3()
  for (const [coords, yaw] of plan) {
    const [x, z] = coords,
      y = ground(x, z)
    matrix.makeRotationY(yaw).setPosition(x, y, z)
    for (const centre of model.userData.globeCenters) {
      pos.copy(centre).applyMatrix4(matrix)
      globes.push(pos.x, pos.y, pos.z)
    }
    const key = Math.floor(x / 240)
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(matrix.clone())
  }
  for (const instances of batches.values()) {
    for (const part of model.children) {
      const mesh = new T.InstancedMesh(part.geometry, part.material, instances.length)
      mesh.name = 'avenue-lamp-' + part.name
      for (const [i, m] of instances.entries()) mesh.setMatrixAt(i, m)
      mesh.castShadow = part.castShadow
      mesh.receiveShadow = part.receiveShadow
      scene.add(mesh)
    }
  }
  return {
    skip: new Set(plan.keys()),
    dusk(phase) {
      model.getObjectByName('diffusers').material.emissiveIntensity =
        phase === 0 ? 0 : phase === 1 ? 1.45 : 2.05
    },
  }
}
