import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { stationModels } from '../src/station.js'
import { ground, pass } from '../src/geo.js'
import visit from '../data/visit-gates.json' with { type: 'json' }

const gates = stationModels.find((m) => m.id === 'gates').make()
gates.position.y = ground(gates.position.x, gates.position.z)
gates.updateMatrixWorld(true)
function aim(pose) {
  const [x, z, h, u, v, t] = pose
  const from = new Vector3(x, ground(x, z) + h, z)
  const to = new Vector3(u, ground(u, v) + t, v)
  const ray = new Raycaster(from, to.sub(from).normalize())
  const hit = ray.intersectObject(gates, true)[0]
  return hit && gates.worldToLocal(hit.point.clone())
}

test('Gates visits leave the street axis open and put the dial, figures and arms in view', () => {
  const targets = [
    null,
    [-28.82, 39.13, 11.29],
    [-18.81, 27.91, 12.16],
    [28.79, 38.93, 9.06],
    [38.8, 27.91, 10.13],
    null,
  ]
  for (const [index, target] of targets.entries()) {
    const { pose, title } = visit.views[index]
    assert.ok(pass(pose[0], pose[1]), title)
    const p = aim(pose)
    if (target) assert.ok(p && p.distanceTo(new Vector3(...target)) < 0.5, title)
    else assert.equal(p, undefined, title)
  }
})

test('Each corner has a separate cast figure with a head, hands and a foot on its pedestal', () => {
  for (const [u, y, v] of [
    [-28.82, 0.07, 1.18],
    [28.79, -0.13, -0.85],
  ]) {
    const counts = []
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = u + a * 10.01,
          z = v + b * 10.98
        const base = y + 26.37
        let n = 0,
          feet = 0,
          head = 0,
          hands = 0
        for (const { geometry, material } of gates.children) {
          const colour = material.color.getHex()
          if (![0x383b39, 0x736f62, 0x575857, 0x716e65, 0x454540].includes(colour)) continue
          const p = geometry.attributes.position
          for (let i = 0; i < p.count; i++) {
            if (Math.abs(p.getX(i) - x) > 0.9 || Math.abs(p.getZ(i) - z) > 0.9) continue
            const height = p.getY(i) - base
            if (height < -0.001 || height > 3.2) continue
            n++
            if (height < 0.01) feet++
            if (colour === 0x736f62) {
              if (height > 2.46) head++
              else if (height < 2.25) hands++
            }
          }
        }
        assert.ok(feet > 8 && head > 60 && hands > 20, 'incomplete statue near ' + x + ', ' + z)
        counts.push(n)
      }
    assert.equal(new Set(counts).size, 4, 'four different silhouettes per tower')
  }
})

test('No zero-area faces after conversion of the Gates reliefs to Float32', () => {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (const { geometry } of gates.children) {
    const {
      index,
      attributes: { position: p },
    } = geometry
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(p, index.getX(i))
      b.fromBufferAttribute(p, index.getX(i + 1))
      c.fromBufferAttribute(p, index.getX(i + 2))
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-13)
    }
  }
})
