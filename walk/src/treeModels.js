import * as T from 'three'
import { rand, clamp } from './geo.js'

// Height-normalized street trees. Dimensions and species are artistic estimates.
export const forms = [
  {
    seed: 102,
    radius: 0.21,
    bole: 0.018,
    start: 0.285,
    incline: 1,
    green: ['#d8e7c1', '#c7daa7', '#bed0ad'],
  },
  {
    seed: 237,
    radius: 0.079,
    bole: 0.016,
    start: 0.211,
    incline: 0.59,
    green: ['#c3dac2', '#b9d8c7', '#d3dfb4'],
  },
  {
    seed: 791,
    radius: 0.247,
    bole: 0.021,
    start: 0.312,
    incline: 1.17,
    green: ['#bcd5b8', '#c8d8a8', '#e0e6b6'],
  },
]

function buffers() {
  const vertices = [],
    normals = [],
    uv = [],
    colors = [],
    index = []
  return {
    vertex(p, n, s, t, lum) {
      vertices.push(...p)
      normals.push(...n)
      uv.push(s, t)
      colors.push(lum, lum, lum)
      return vertices.length / 3 - 1
    },
    strip(i, k) {
      index.push(i, i + 1, i + k, i + k, i + 1, i + k + 1)
    },
    build() {
      const g = new T.BufferGeometry()
      for (const [name, list, stride] of [
        ['position', vertices, 3],
        ['normal', normals, 3],
        ['uv', uv, 2],
        ['color', colors, 3],
      ])
        g.setAttribute(name, new T.Float32BufferAttribute(list, stride))
      g.setIndex(index)
      return g
    },
  }
}

const vec = (x, y, z) => new T.Vector3(x, y, z)

export function specimen(type) {
  const { seed, radius, bole, start, incline } = forms[type],
    r = rand(seed)
  const wood = buffers(),
    leaves = buffers()
  function limb(points, radii, sides) {
    const axis = points.at(-1).clone().sub(points[0]).normalize()
    const right = axis
      .clone()
      .cross(Math.abs(axis.z) < 0.88 ? vec(0, 0, 1) : vec(1, 0, 0))
      .normalize()
    const dir = right.clone().cross(axis)
    let v = r()
    for (let i = 0; i < points.length; i++) {
      if (i) v += points[i].distanceTo(points[i - 1]) * 3.5
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * 2 * Math.PI
        const normal = right.clone().multiplyScalar(Math.sin(a)).addScaledVector(dir, Math.cos(a))
        const p = points[i].clone().addScaledVector(normal, radii[i] * (1 + 0.075 * Math.cos(5 * a)))
        const ao = clamp(0.56 + 2 * p.y, 0.49, 1) - clamp(p.y - 0.26, 0, 0.37)
        const id = wood.vertex(p, normal, (j / sides) * Math.min(radii[0] * 35, 1), v, ao)
        if (i && j) wood.strip(id - sides - 2, sides + 1)
      }
    }
  }
  // Continuous leader, buttressed root collar and a gentle lean.
  const trunk = [vec(0, -0.048, 0), vec(0, 0.012, 0), vec(0, 0.064, 0)]
  for (let i = 0; i < 6; i++) {
    const y = start + (i * (0.836 - start)) / 5
    trunk.push(vec((r() - 0.48) * 0.037, y, (r() - 0.52) * 0.038))
  }
  limb(
    trunk,
    [2.1, 1.55, 1.1, 1, 0.83, 0.69, 0.51, 0.34, 0.15].map((k) => k * bole),
    9,
  )

  function spray(point, yaw, tilt, width, height, slot) {
    const up = vec(Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt))
    const across = vec(Math.cos(yaw), 0, -Math.sin(yaw))
    const roll = (r() - 0.5) * 2.6
    across.applyAxisAngle(up, roll)
    const back = up.clone().cross(across)
    const lum = 0.71 + r() * 0.37
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const p = point
          .clone()
          .addScaledVector(up, (i - 0.3) * height)
          .addScaledVector(across, (j - 0.5) * width)
          .addScaledVector(back, (j === i ? 0.08 : -0.08) * width)
        const n = vec(p.x, (p.y - 0.48) * 1.22, p.z)
          .normalize()
          .addScaledVector(up, 0.37)
          .normalize()
        const light = clamp(
          0.24 + 1.13 * (p.y - 0.25) + (0.43 * Math.hypot(p.x, p.z)) / radius,
          0.28,
          1.28,
        )
        const id = leaves.vertex(p, n, ((slot % 2) + j) * 0.5, ((slot >> 1) + i) * 0.5, light * lum)
        if (i && j) leaves.strip(id - 3, 2)
      }
  }

  for (let j = 0; j < 18; j++) {
    const f = j / 17,
      a = 2.4 * j + r() * 0.56
    const t = f * 4.6,
      k = Math.floor(t)
    const origin = trunk[3 + k].clone().lerp(trunk[4 + k], t - k)
    const y = origin.y + 0.064 + r() * 0.045
    const d = radius * (0.68 + r() * 0.42) * Math.sqrt(1 - ((f - 0.37) / 0.73) ** 2)
    const end = vec(Math.sin(a) * d, y, Math.cos(a) * d)
    const elbow = origin.clone().lerp(end, 0.53)
    elbow.x += r() * 0.035 - 0.017
    elbow.y += r() * 0.068 - 0.034
    elbow.z += r() * 0.035 - 0.017
    limb([origin, elbow, end], [0.011 * (1 - f * 0.61), 0.0058 * (1 - f * 0.59), 0.0018], 3)
    const side = a + 1.28 * (j % 2 ? -1 : 1)
    const fork = elbow
      .clone()
      .add(vec(0.49 * radius * Math.sin(side), 0.034 + r() * 0.057, 0.49 * radius * Math.cos(side)))
    limb([elbow, fork], [0.004, 0.0014], 3)
    const scale = (0.87 + r() * 0.21) * (1 - 0.23 * f ** 4)
    for (let i = 0; i < 9; i++) {
      const outer = i < 5
      const anchor = elbow
        .clone()
        .lerp(outer ? end : fork, i === 0 ? 0.22 : Math.min(1, (i % 5) * 0.39 + r() * 0.35))
      const yaw = (outer ? a : side) + (i - 2) * 1.25 + 0.7 * r()
      const tilt = incline * (0.4 + 1.06 * r() - 0.31 * f)
      spray(
        anchor,
        yaw,
        tilt,
        scale * (0.206 + 0.057 * r()) * (type === 1 ? 0.72 : 1),
        scale * (0.206 + 0.074 * r()),
        Math.floor(r() * 4),
      )
    }
  }
  return [wood.build(), leaves.build()]
}
