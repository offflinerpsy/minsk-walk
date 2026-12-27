import * as T from 'three'
import { passages, R, samples } from './geo.js'
import { halfWidth } from './underpasses.js'

// Clip just the indexed PlaneGeometry cells touched by a stairwell. The
// original triangles are convex. At each of the four sides, keep the outer
// piece and continue clipping the inner piece. The final inner piece is the hole.
function subtract(poly, planes) {
  const pieces = []
  for (const plane of planes) {
    const outside = [],
      inside = []
    let a = poly.at(-1),
      u = plane(a)
    for (const b of poly) {
      const v = plane(b)
      if (u < 0 !== v < 0) {
        const mid = a.map((n, i) => n + ((b[i] - n) * u) / (u - v))
        inside.push(mid)
        outside.push(mid)
      }
      ;(v < 0 ? outside : inside).push(b)
      a = b
      u = v
    }
    if (outside.length >= 3) pieces.push(outside)
    if (inside.length < 3) break
    poly = inside
  }
  return pieces
}
export function cutStairs(geo) {
  const { position, normal, uv } = geo.attributes,
    index = geo.index.array
  const changed = new Map()
  const vertex = (i) => {
    const n = index[i]
    return [
      position.getX(n),
      position.getY(n),
      position.getZ(n),
      normal.getX(n),
      normal.getY(n),
      normal.getZ(n),
      uv.getX(n),
      uv.getY(n),
    ]
  }
  const cell = (v) => Math.floor(((v + R) * (samples - 1)) / (2 * R))
  for (const c of passages)
    for (const { edge, run, sign } of c.stairs) {
      const ends = [c.xy(edge), c.xy(edge + sign * run)]
      const planes = [
        ([x, , z]) => (c.local(x, z)[0] - edge) * sign,
        ([x, , z]) => run - (c.local(x, z)[0] - edge) * sign,
        ([x, , z]) => halfWidth + c.local(x, z)[1],
        ([x, , z]) => halfWidth - c.local(x, z)[1],
      ]
      const [x, z] = ends[0],
        [X, Z] = ends[1]
      for (let j = cell(Math.min(z, Z) - halfWidth); j <= cell(Math.max(z, Z) + halfWidth); j++)
        for (let i = cell(Math.min(x, X) - halfWidth); i <= cell(Math.max(x, X) + halfWidth); i++) {
          const k = (j * (samples - 1) + i) * 6
          const old = changed.get(k) ?? [
            [vertex(k), vertex(k + 1), vertex(k + 2)],
            [vertex(k + 3), vertex(k + 4), vertex(k + 5)],
          ]
          changed.set(
            k,
            old.flatMap((p) => subtract(p, planes)),
          )
        }
    }
  const vertices = [],
    extra = []
  for (const [start, parts] of changed) {
    const indices = []
    for (const p of parts) {
      const first = position.count + vertices.length
      vertices.push(...p)
      for (let n = 2; n < p.length; n++) indices.push(first, first + n - 1, first + n)
    }
    index.fill(0, start, start + 6)
    index.set(indices.slice(0, 6), start)
    extra.push(...indices.slice(6))
  }
  for (const [name, attr, offset] of [
    ['position', position, 0],
    ['normal', normal, 3],
    ['uv', uv, 6],
  ]) {
    const n = attr.itemSize
    const data = new Float32Array(attr.array.length + n * vertices.length)
    data.set(attr.array)
    vertices.forEach((v, i) => data.set(v.slice(offset, offset + n), attr.array.length + n * i))
    geo.setAttribute(name, new T.BufferAttribute(data, n))
  }
  const indices = new Uint32Array(index.length + extra.length)
  indices.set(index)
  indices.set(extra, index.length)
  geo.setIndex(new T.BufferAttribute(indices, 1))
}
