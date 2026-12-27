import test from 'node:test'
import assert from 'node:assert/strict'
import { city, ground, pass, surface, islandSpan, deckAt, lengthOfSpan, spanWidth } from '../src/geo.js'
import { railing } from '../src/bridge.js'

test('The bridge is tied to its OSM way and the full deck can be walked above water', () => {
  assert.equal(islandSpan[7], 258255181)
  assert.ok(city.roads.includes(islandSpan))
  assert.equal(islandSpan[3].length, 4)
  assert.ok(lengthOfSpan > 51 && lengthOfSpan < 55)
  const [x, z, u, v] = islandSpan[3]
  let prev = ground(x, z)
  for (let j = 0; j <= 240; j++) {
    const t = j / 240,
      a = x + (u - x) * t,
      b = z + (v - z) * t
    assert.ok(pass(a, b), 'walk interrupted at ' + t)
    const y = surface(a, b)
    assert.ok(Math.abs(y - prev) < 0.08, 'abrupt step')
    if (j && j < 240) assert.ok(Math.abs(deckAt(t) - y) < 0.0001)
    prev = y
  }
  assert.ok(deckAt(0.5) > ground((x + u) / 2, (z + v) / 2) + 2)
  for (const sign of [-1, 1]) {
    const d = sign * (spanWidth / 2 + 0.4)
    assert.ok(
      !pass((x + u) / 2 - (d * (v - z)) / lengthOfSpan, (z + v) / 2 + (d * (u - x)) / lengthOfSpan),
    )
  }
})

test('The precomputed Sculta railing has finite nondegenerate closed triangles', () => {
  const mesh = railing(),
    { position: p, normal: n } = mesh.attributes
  assert.ok(p.count > 300 && p.count < 6000)
  assert.ok(p.array.every(Number.isFinite) && n.array.every(Number.isFinite))
  const edges = new Map()
  for (let i = 0; i < p.count; i += 3) {
    const key = (j) => [p.getX(j), p.getY(j), p.getZ(j)].join()
    for (let j = 0; j < 3; j++) {
      assert.ok(Math.hypot(n.getX(i + j), n.getY(i + j), n.getZ(i + j)) > 0.999)
      const edge = [key(i + j), key(i + ((j + 1) % 3))].sort().join('/')
      edges.set(edge, (edges.get(edge) || 0) + 1)
    }
  }
  assert.ok([...edges.values()].every((n) => n === 2))
  mesh.computeBoundingBox()
  const { min, max } = mesh.boundingBox
  assert.ok(min.x === -1 && max.x === 1 && min.y === 0 && max.y > 1 && max.y < 1.3)
})
