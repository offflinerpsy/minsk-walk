import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, pass, houseAt } from '../src/geo.js'
import { elevation, studies, makeElevation, museumID } from '../src/oldfront.js'
import { views } from '../src/views.js'

function walls(id) {
  const b = city.buildings.find((b) => b[0] === id)
  const path = b[1][0]
  const matches = []
  for (let i = 0; i < path.length - 2; i += 2) {
    const [x, z, X, Z] = path.slice(i, i + 4),
      width = Math.hypot(X - x, Z - z)
    const u = (X - x) / width,
      v = (Z - z) / width
    const kind = elevation(id, width, u, v)
    if (!kind) continue
    matches.push({ kind, x: (X + x) / 2, z: (Z + z) / 2, width, u, v })
  }
  return matches
}
test('Old Town studies each replace one outward-facing OSM wall and reject stale dimensions', () => {
  for (let [id, targets] of studies) {
    const edges = walls(id)
    assert.deepEqual(edges.map((e) => e.kind).sort(), targets.map((e) => e.kind).sort())
    for (const { x, z, kind, width, u, v } of edges) {
      assert.equal(houseAt(x - v * 0.42, z + u * 0.42)?.[0], id, kind + ' inward')
      assert.equal(pass(x + v * 0.42, z - u * 0.42), true, kind + ' outward')
      assert.equal(elevation(id, width - 1, u, v), undefined)
      assert.equal(elevation(id, width, -u, -v), undefined)
    }
  }
})
test('Museum camera faces the seven-bay elevation and can see the main entrance', () => {
  const [edge] = walls(museumID)
  const [, , , a, b, , x, z] = views.bogdanovich
  assert.ok(Math.hypot(edge.x + 53, edge.z + 118.6) < 0.65)
  assert.ok(Math.hypot(a - edge.x, b - edge.z) < 0.1)
  const len = Math.hypot(x - a, z - b)
  assert.ok(((x - a) * edge.v - (z - b) * edge.u) / len > 0.995)
  for (let i = 1; i < 30; i++) assert.ok(pass(a + ((x - a) * i) / 30, b + ((z - b) * i) / 30))
})
test('Relief geometry stays within a 23,000 triangle budget before batching', () => {
  let triangles = 0
  for (const id of studies.keys())
    for (const { kind, width } of walls(id)) {
      const g = makeElevation(kind, width)
      const box = new T.Box3().setFromObject(g)
      assert.ok(Math.abs(box.max.x - box.min.x - width) < 0.45)
      assert.ok(box.min.y < 0 && box.max.y < 19)
      assert.ok(box.max.z < 4.5)
      let windows = 0
      g.traverse((m) => {
        if (!m.isMesh) return
        if (m.material.color.getHex() === 0x34424a) windows++
        assert.ok(m.matrixWorld.elements.every(Number.isFinite))
        assert.ok(m.scale.x > 0 && m.scale.y > 0 && m.scale.z > 0)
        triangles += (m.geometry.index?.count || m.geometry.attributes.position.count) / 3
      })
      assert.ok(windows >= 4)
    }
  assert.ok(triangles < 23000)
})
