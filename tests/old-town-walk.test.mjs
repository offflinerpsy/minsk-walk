import { railAxis } from '../src/oldTownRails.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { city, ground, surface, pass, islandSpan, deckAt, inRiver, inside } from '../src/geo.js'
import { stops, marks, length, path, sample } from '../src/trail.js'

function distance(x, z, a, b, u, v) {
  const dx = u - a,
    dz = v - b
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - a - t * dx, z - b - t * dz)
}

test('The old town walk has six linked stops with no repeated vertices or detours', () => {
  assert.deepEqual(
    stops.map((s) => s.id),
    ['town-hall', 'holy-spirit', 'zybitskaya', 'trinity', 'bridge', 'island'],
  )
  assert.equal(stops[0].index, 0)
  assert.equal(stops.at(-1).index, path.length - 1)
  assert.equal(new Set(path.map((p) => p.join(','))).size, path.length)
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i]
    assert.ok(s.point?.title && s.hint?.length)
    if (i) assert.ok(s.index > stops[i - 1].index)
    assert.equal(s.at, marks[s.index])
    const [x, z] = sample(s.at)
    assert.ok(Math.hypot(x - path[s.index][0], z - path[s.index][1]) < 1e-6, s.id)
  }
  assert.ok(Math.abs(length - 1340) < 1)
})

test('Every 20 cm in both directions stays on a mapped path and clears buildings and water', () => {
  const segments = []
  for (const [k, , bridge, p, , , , id] of city.roads) {
    if (k > 1) continue
    for (let i = 2; i < p.length; i += 2) {
      const a = p[i - 2],
        b = p[i - 1],
        u = p[i],
        v = p[i + 1]
      segments.push({ a, b, u, v, bridge, id })
    }
  }
  const pieces = path.slice(1).map(([x, z], i) => {
    const [u, v] = path[i]
    return segments.filter(
      (s) =>
        Math.max(s.a, s.u) >= Math.min(x, u) - 1 &&
        Math.min(s.a, s.u) <= Math.max(x, u) + 1 &&
        Math.max(s.b, s.v) >= Math.min(z, v) - 1 &&
        Math.min(s.b, s.v) <= Math.max(z, v) + 1,
    )
  })
  const clearance = [
    [0, 0],
    [-0.35, 0],
    [0.35, 0],
    [0, -0.35],
    [0, 0.35],
  ]
  for (const dir of [1, -1]) {
    let previous,
      crossed = new Set()
    for (let n = 0; n < pieces.length; n++) {
      const i = dir === 1 ? n : pieces.length - 1 - n
      const d = marks[i + 1] - marks[i]
      const count = Math.ceil(d / 0.2)
      for (let j = 0; j <= count; j++) {
        const at = dir === 1 ? marks[i] + (d * j) / count : marks[i + 1] - (d * j) / count
        const [x, z] = sample(at),
          y = surface(x, z)
        const where = 'at ' + at.toFixed(2) + ' m, heading ' + dir
        for (const [dx, dz] of clearance) assert.ok(pass(x + dx, z + dz), where)
        if (previous) {
          assert.ok(Math.hypot(previous[0] - x, previous[1] - z) < 0.201, where)
          assert.ok(Math.abs(previous[2] - y) < 0.09, where)
        }
        assert.ok(
          pieces[i].some((s) => distance(x, z, s.a, s.b, s.u, s.v) < 0.23),
          where,
        )
        if (inRiver(x, z)) {
          const span = pieces[i].find((s) => s.bridge && distance(x, z, s.a, s.b, s.u, s.v) < 0.01)
          assert.ok(span, where)
          crossed.add(span.id)
        }
        previous = [x, z, y]
      }
    }
    assert.deepEqual(crossed, new Set([1428255315, 1428255316, 258255181]))
  }
})

test('The island section follows the raised deck, from the first post to the last', () => {
  const start = stops.find((s) => s.id === 'bridge').index
  assert.deepEqual([...path[start], ...path[start + 1]], islandSpan[3])
  for (let i = 0; i <= 100; i++) {
    const t = i / 100
    const [x, z] = sample(marks[start] + t * (marks[start + 1] - marks[start]))
    assert.ok(Math.abs(surface(x, z) - deckAt(t)) < 1e-5)
    if (i === 50) assert.ok(surface(x, z) > ground(x, z) + 1.5)
  }
})

test('The walk misses lamps, mapped trunks, benches and ornamental pools', () => {
  const furniture = [
    [city.trees, 0.85],
    [city.lamps, 0.6],
    [city.benches, 1.26],
  ]
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [x, z] = path[i]
    for (const [items, margin] of furniture)
      for (const [u, v] of items) {
        if (
          u < Math.min(a, x) - 2 ||
          u > Math.max(a, x) + 2 ||
          v < Math.min(z, b) - 2 ||
          v > Math.max(z, b) + 2
        )
          continue
        assert.ok(distance(u, v, a, b, x, z) > margin, 'obstacle ' + u + ',' + v)
      }
    for (let d = marks[i - 1]; d < marks[i]; d += 0.5) {
      const [u, v] = sample(d)
      assert.ok(!city.pools.some((r) => inside(u, v, r[0])), 'pool at ' + d)
    }
  }
})

test('Railings cover the water without cutting across the lower promenade', () => {
  const checked = new Set()
  for (const [k, w, br, original, , , , id] of city.roads) {
    if (!br || k !== 0 || ![28473435, 71195993, 1428255315, 1428255316].includes(id)) continue
    checked.add(id)
    const path = railAxis(original, id)
    const [a, b, u, v] = path
    const L = Math.hypot(u - a, v - b),
      dx = (u - a) / L,
      dz = (v - b) / L
    const [sx, sz, ex, ez] = original
    assert.deepEqual(railAxis([ex, ez, sx, sz], id), [u, v, a, b])
    // Test against both installed rails. Even the narrower first footbridge
    // permits a 0.9 m clearance from the centerline to either guardrail.
    for (const side of [-1, 1]) {
      const x = (side * w * dz) / 2,
        z = (-side * w * dx) / 2
      const fullLength = Math.hypot(ex - sx, ez - sz)
      for (let i = 0; i < fullLength; i += 0.1) {
        const px = sx + dx * i + x,
          pz = sz + dz * i + z
        if (inRiver(px, pz))
          assert.ok(distance(px, pz, a + x, b + z, u + x, v + z) < 0.01, id + ' over water')
      }
      for (let d = 0; d < length; d += 0.1) {
        const [px, pz] = sample(d)
        assert.ok(distance(px, pz, a + x, b + z, u + x, v + z) > 0.9, id + ' rail at ' + d + ' m')
      }
    }
  }
  assert.equal(checked.size, 4)
})
