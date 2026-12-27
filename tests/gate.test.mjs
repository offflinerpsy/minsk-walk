import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import parts from '../models/gate.json' with { type: 'json' }
import { stationModels } from '../src/station.js'
import { detail } from '../src/gateDetails.js'

test('Sculta stonework retains closed, outward-facing solids after rounding to mm', () => {
  assert.deepEqual(Object.keys(parts).sort(), [
    'corbel',
    'finial',
    'globe',
    'leaf',
    'merlon',
    'pendant',
    'swag',
  ])
  for (const [name, { verts, index }] of Object.entries(parts)) {
    assert.ok(verts.length >= 12 && verts.length % 3 === 0 && verts.every(Number.isSafeInteger), name)
    assert.ok(
      index.length >= 12 &&
        index.length % 3 === 0 &&
        index.every((k) => Number.isSafeInteger(k) && k >= 0 && k < verts.length / 3),
      name,
    )
    const edges = new Set()
    for (let i = 0; i < index.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const a = index[i + j],
          b = index[i + ((j + 1) % 3)]
        assert.notEqual(a, b, name)
        assert.ok(!edges.has(a + ':' + b), name)
        edges.add(a + ':' + b)
      }
    for (const e of edges) assert.ok(edges.has(e.split(':').reverse().join(':')), name)
    let volume = 0
    detail(
      {
        face(tint, a, b, c) {
          const p = new Vector3(...a),
            q = new Vector3(...b),
            r = new Vector3(...c)
          const n = q.sub(p).cross(r.sub(p))
          assert.ok(n.lengthSq() > 1e-14, name)
          volume += p.dot(n) / 6
        },
      },
      name,
      0,
      0,
      0,
      0,
    )
    assert.ok(volume > 0.0001 && volume < 2, name + ' volume ' + volume)
  }
})

test('Both Gates have a sculpted crown and the ensemble stays within the triangle budget', () => {
  const gates = stationModels.find((s) => s.id === 'gates').make()
  let n = 0
  const crowns = [0, 0]
  gates.traverse((m) => {
    if (!m.isMesh) return
    const {
      attributes: { position },
      index,
    } = m.geometry
    n += (index?.count || position.count) / 3
    for (let j = 0; j < position.count; j++)
      if (position.getY(j) > 43.65) crowns[position.getX(j) < 0 ? 0 : 1]++
  })
  assert.ok(n < 85000, 'triangle budget: ' + n)
  assert.ok(
    crowns.every((k) => k > 100),
    String(crowns),
  )
})
