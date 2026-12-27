import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, pass } from '../src/geo.js'
import { postOffice, createPostOffice } from '../src/additions/post-office.js'
import parts from '../models/post-office.json' with { type: 'json' }

test('Post office faces the avenue and fits the original entrance projections', () => {
  const g = createPostOffice()
  assert.ok(g.isGroup)
  const contour = city.buildings.find((b) => b[0] === postOffice.skip[0])[1][0]
  const direction = new T.Vector3(0, 0, 1).applyQuaternion(g.quaternion)
  const width = Math.hypot(17, 13.8)
  for (const sign of [-1, 1]) {
    const p = g.localToWorld(new T.Vector3((sign * width) / 2, 0, 0))
    assert.ok(contour.some((x, i) => i % 2 === 0 && Math.hypot(x - p.x, contour[i + 1] - p.z) < 0.12))
  }
  const [, , , , , , x, z] = postOffice.view
  const ray = new T.Vector3(x, 0, z).sub(g.position)
  assert.ok(
    pass(x, z) && Math.abs(ray.length() - 40.38) < 0.15 && ray.normalize().dot(direction) > 0.999,
  )
  g.position.set(0, 0, 0)
  g.rotation.y = 0
  const b = new T.Box3().setFromObject(g, true),
    size = b.getSize(new T.Vector3())
  assert.ok(size.x > 107 && size.x < 114 && size.z > 49 && size.z < 54 && b.max.y > 23 && b.max.y < 26)
  let count = 0
  g.traverse((m) => {
    if (m.isMesh) count += (m.geometry.index?.count || m.geometry.attributes.position.count) / 3
  })
  assert.ok(count > 10000 && count < 32000, 'triangle count ' + count)
})

test('The five Sculta arch parts have no open edges and transom sits within reveal', () => {
  assert.deepEqual(Object.keys(parts).sort(), ['inner', 'keystone', 'outer', 'reveal', 'transom'])
  const bounds = {}
  for (const [name, { verts, index }] of Object.entries(parts)) {
    assert.ok(verts.every(Number.isSafeInteger) && index.every((i) => i >= 0 && i < verts.length / 3))
    const edges = new Set()
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3).map((k) => new T.Vector3().fromArray(verts, 3 * k))
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 0)
      for (let j = 0; j < 3; j++) {
        const edge = [index[i + j], index[i + ((j + 1) % 3)]].join()
        assert.ok(!edges.has(edge), name)
        edges.add(edge)
      }
    }
    for (const edge of edges) assert.ok(edges.has(edge.split(',').reverse().join()), name)
    bounds[name] = new T.Box3().setFromArray(verts)
  }
  assert.ok(bounds.reveal.containsBox(bounds.transom))
  assert.ok(bounds.inner.max.z - bounds.transom.max.z > 2500)
})
