import test from 'node:test'
import assert from 'node:assert/strict'
import { roads } from '../src/map.js'
import { city, clamp, pass, passages } from '../src/geo.js'
import { tracks } from '../src/trail.js'
import { boarding, curbSections, curbGeometry, roadHeight, paintCurbs } from '../src/curbs.js'

const plan = curbSections(roads)
const geos = curbGeometry(plan)

function distance(x, z, a, b, X, Z) {
  const u = X - a,
    v = Z - b,
    t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1)
  const dx = x - a - t * u,
    dz = z - b - t * v
  return dx * dx + dz * dz
}

test('every new curb follows the outer road edge and leaves driveways and walking lines open', () => {
  const stairs = passages.flatMap((p) =>
    p.stairs.map(({ edge, sign, run }) => [...p.xy(edge), ...p.xy(edge + sign * run)]),
  )
  const trails = []
  for (const t of tracks)
    for (let i = 1; i < t.path.length; i++) {
      if (!t.below((t.marks[i - 1] + t.marks[i]) / 2)) trails.push([...t.path[i - 1], ...t.path[i]])
    }
  let prospect = 0,
    freedom = 0
  // Include paths whose centreline crosses a block with both ends outside.
  const ways = []
  for (const [k, w, , p] of roads)
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        z = p[i - 1],
        X = p[i],
        Z = p[i + 1]
      if (Math.min(x, X) > 580 || Math.max(x, X) < -760 || Math.min(z, Z) > 1510 || Math.max(z, Z) < 170)
        continue
      ways.push({ x, z, X, Z, clear: k < 2 ? 1.44 : w / 2 + 0.13 })
    }
  for (const e of plan) {
    const nearby = ways.filter((w) => distance(e.x, e.z, w.x, w.z, w.X, w.Z) < (e.len + 27) ** 2)
    for (const { start, step, count } of e.runs) {
      if (e.avenue) prospect += count
      else freedom += count
      for (let i = 0; i < count; i++) {
        const t = start + (i + 0.5) * step
        const x = e.x + t * e.u - (e.r + 0.14) * e.v,
          z = e.z + t * e.v + (e.r + 0.14) * e.u
        assert.ok(pass(x, z))
        for (const w of nearby) assert.ok(distance(x, z, w.x, w.z, w.X, w.Z) >= w.clear ** 2)
        for (const [a, b] of boarding) assert.ok((x - a) ** 2 + (z - b) ** 2 > 10 ** 2)
        for (const [a, b] of city.crossings) assert.ok((x - a) ** 2 + (z - b) ** 2 > 2.9 ** 2)
        for (const edge of stairs) assert.ok(distance(x, z, ...edge) > 3.4 ** 2)
        for (const edge of trails) assert.ok(distance(x, z, ...edge) > 1.39 ** 2)
      }
    }
  }
  assert.ok(prospect > 2250 && freedom > 310)
})

test('bevels, dropped ends and ironwork follow the terrain in a bounded set of batches', () => {
  let tris = 0,
    drains = 0,
    covers = 0,
    lowered = 0,
    full = 0
  assert.ok(geos.length <= 22)
  for (const g of geos) {
    const { position: p, normal: n, uv } = g.attributes
    assert.ok(p.array.every(Number.isFinite) && n.array.every(Number.isFinite))
    tris += g.index.count / 3
    for (let j = 0; j < p.count; j += 4) {
      const h = p.getY(j) - roadHeight(p.getX(j), p.getZ(j))
      if (uv.getX(j) > 0.5 || uv.getY(j) < 0.5) {
        assert.ok(h > 0.01 && h < 0.016 && n.getY(j) > 0.96)
        if (uv.getX(j) > 0.5) drains++
        else covers++
      } else if (n.getY(j) > 0.95) {
        if (h < 0.04) lowered++
        if (h > 0.12) full++
      }
    }
  }
  assert.ok(tris <= 27000 && drains > 75 && covers > 45 && lowered > 25 && full > 2150)
})

test('both paint passes preserve map transforms and avoid unrelated ground patches', () => {
  let depth = 0,
    rects = 0
  const c = {
    save() {
      depth++
    },
    restore() {
      depth--
    },
    transform(...args) {
      assert.ok(args.every(Number.isFinite))
    },
    fillRect(...args) {
      assert.ok(args.every(Number.isFinite))
      rects++
    },
  }
  for (const ribbon of [true, false]) {
    paintCurbs(null, roads, -390, 1766, 128, ribbon)
    const before = rects
    paintCurbs(c, roads, 40, 773, 128, ribbon)
    assert.equal(depth, 0)
    assert.ok(rects > before)
  }
})
