import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector2, Vector3, Raycaster, PerspectiveCamera } from 'three'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  at,
  origin,
  yaw,
  dimensions as d,
  way,
  createTradeUnions,
  triangleCount,
  columnCenters,
  tradeUnionsSpots,
} from '../src/additions/trade-unions.js'
import { city, pass, inside, ground } from '../src/geo.js'
import parts from '../models/trade-unions.json' with { type: 'json' }
import visit from '../data/trade-unions-visit.json' with { type: 'json' }
const near = createTradeUnions(),
  far = createTradeUnions({ detail: 'far' })
const local = (g) => {
  g.position.set(0, 0, 0)
  g.rotation.y = 0
  g.updateMatrixWorld(true)
  return g
}
local(near)
local(far)
const objects = (g, n) => {
  let a = []
  g.traverse((m) => {
    if (m.name === n) a.push(m)
  })
  return a
}
test('Trade-unions geometry uses the square edge of OSM 25327558 and metric +Y-up coordinates', () => {
  const p = city.buildings.find((b) => b[0] === way)
  assert.equal(p[6], 'праспект Незалежнасці 25')
  assert.deepEqual(p[1][0].slice(0, 2), [373.9, 416])
  assert.ok(Math.hypot(...at(-d.width / 2, 0).map((x, i) => x - [373.9, 416][i])) < 1e-8)
  const box = new Box3().setFromObject(near, true)
  assert.ok(box.max.y > 24 && box.max.y < 25)
  assert.ok(d.depth > 83 && d.depth < 84)
  assert.equal(box.min.y, -2.25)
  assert.equal(objects(near, 'side pediment').length, 6)
})
test('Ten detached shafts, attached wall pilasters and three independent arched central transoms', () => {
  for (const g of [near, far]) {
    const cs = objects(g, 'colonnade / column')
    assert.deepEqual(
      cs.map((c) => c.position.x),
      columnCenters,
    )
    assert.equal(cs.length, 10)
    assert.ok(cs.every((c) => c.position.z === d.columnZ && c.position.y === d.floor))
    const aps = objects(g, 'door and round-headed transom')
    assert.equal(aps.length, 3)
    assert.equal(objects(g, 'attached pilaster').length, 10)
    for (const a of aps) {
      assert.equal(a.position.z, d.arcadeZ)
      assert.equal(
        a.getObjectByName('archive').position.y,
        a.getObjectByName('lunette glazing').position.y,
      )
    }
    assert.ok(d.columnZ - d.arcadeZ > 6 && d.columnZ - d.arcadeZ < 7)
  }
  assert.equal(objects(near, 'acanthus').length, 240)
  assert.equal(objects(near, 'corner volute').length, 40)
})
test('The rear arches are visible along actual rays through all nine outer-column gaps', () => {
  for (let i = 0; i < 9; i++) {
    const x = (columnCenters[i] + columnCenters[i + 1]) / 2
    for (const y of [2.8, 4.0, 5.6, 6.2]) {
      const ray = new Raycaster(new Vector3(x, y, 7), new Vector3(0, 0, -1))
      const hit = ray.intersectObject(near)[0]
      assert.ok(hit, JSON.stringify({ x, y }))
      assert.ok(
        hit.point.z < d.columnZ - 5 && hit.point.z > d.arcadeZ - 1,
        JSON.stringify({ x, y, z: hit.point.z, name: hit.object.name }),
      )
    }
  }
})
test('Watertight winding survives mm conversion for all six pinned Sculta parts', () => {
  for (const [name, { verts, index }] of Object.entries(parts)) {
    const edges = new Set()
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3).map((v) => new Vector3().fromArray(verts, v * 3))
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 0, name)
      for (let j = 0; j < 3; j++) {
        const s = [index[i + j], index[i + ((j + 1) % 3)]].join('/')
        assert.ok(!edges.has(s), name)
        edges.add(s)
      }
    }
    for (const s of edges) assert.ok(edges.has(s.split('/').reverse().join('/')), name)
  }
})
test('Near and far LOD share scale and extents; full GLBs have a stable identity', () => {
  assert.equal(triangleCount(near), 48686)
  assert.equal(triangleCount(far), 9684)
  assert.ok(triangleCount(far) < 0.2 * triangleCount(near))
  assert.equal(d.farDistance, 150)
  assert.deepEqual(new Box3().setFromObject(near, true), new Box3().setFromObject(far, true))
  for (const [n, sha] of [
    ['near', '7db8f4c7a86d5f472ca38271fb9463c74fdbf1d663cdc10b9a99cedbc4aa5a9b'],
    ['far', 'a07744fcc28dac9a3834d6f6d1b58f2d46c1819dca41bf6c45b15330a579a68d'],
  ]) {
    const b = readFileSync(new URL('../models/trade-unions-' + n + '.glb', import.meta.url))
    assert.equal(b.subarray(0, 4).toString(), 'glTF')
    assert.equal(createHash('sha256').update(b).digest('hex'), sha)
  }
})
const st = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
const crossing = (a, b, c, d) => st(a, b, c) * st(a, b, d) < 0 && st(c, d, a) * st(c, d, b) < 0
const segDist = (p, a, b) => {
  let x = b[0] - a[0],
    y = b[1] - a[1],
    u = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)))
  return Math.hypot(p[0] - a[0] - u * x, p[1] - a[1] - u * y)
}
test('Conservative oriented envelope including steps, pediment and eaves is disjoint from all other OSM buildings', (t) => {
  const b = new Box3().setFromObject(near, true),
    h = [
      [b.min.x, b.min.z],
      [b.max.x, b.min.z],
      [b.max.x, b.max.z],
      [b.min.x, b.max.z],
    ].map(([x, z]) => at(x, z))
  let nearest = Infinity,
    nearestId = null,
    n = 0
  for (const [id, pol] of city.buildings) {
    if (id === way) continue
    n++
    const ring = pol[0],
      p = []
    for (let i = 0; i < ring.length - 2; i += 2) p.push([ring[i], ring[i + 1]])
    if (h.some((q) => inside(...q, ring)) || p.some((q) => inside(...q, h.flat())))
      assert.fail('containment ' + id)
    for (let j = 0; j < p.length; j++)
      for (let i = 0; i < 4; i++) {
        const a = h[i],
          b = h[(i + 1) % 4],
          c = p[j],
          d = p[(j + 1) % p.length]
        assert.ok(!crossing(a, b, c, d), 'overlapping footprint ' + id)
        const g = Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b))
        if (g < nearest) {
          nearest = g
          nearestId = id
        }
      }
  }
  assert.ok(nearest > 0.1)
  t.diagnostic(
    n + ' footprints; closest conservative gap ' + nearest.toFixed(3) + ' m to ' + nearestId,
  )
})
test('Six eye-level exterior cameras, external field photos and in-frustum pointers on both device ratios', () => {
  assert.equal(visit.views.length, 6)
  for (const [i, v] of visit.views.entries()) {
    const [x, z, y, X, Z, H] = v.pose
    assert.equal(y, 1.77)
    assert.ok(pass(x, z), 'inaccessible ' + i)
    assert.match(v.fieldSource, /^https:\/\/commons.wikimedia.org\/wiki\/File:/)
    assert.equal(v.match, 'photos/trade-unions.jpg')
    for (const size of [
      [390, 844],
      [1350, 875],
    ]) {
      const aspect = size[0] / size[1],
        fov = Math.min(97, Math.max(55, (2 * Math.atan(0.735 / aspect) * 180) / Math.PI)),
        c = new PerspectiveCamera(fov, aspect, 0.18, 1370)
      c.position.set(x, ground(x, z) + y, z)
      c.lookAt(X, ground(X, Z) + H, Z)
      c.updateMatrixWorld(true)
      for (const s of tradeUnionsSpots[i + 1]) {
        const [sx, sz, sy] = s.at,
          p = new Vector3(sx, ground(sx, sz) + sy, sz).project(c)
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1, JSON.stringify({ i, p }))
        assert.ok(s.to >= 1 && s.to <= 6)
      }
    }
  }
})
