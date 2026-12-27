import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { city, pass, blockedSurface, surface } from '../src/geo.js'
import { addLife } from '../src/life.js'
import { gumSignal, gumDistance } from '../src/lifeJunction.js'

test('Nezavisimosti and Lenina have exclusive greens, amber and a clearance interval', () => {
  for (let t = -36; t < 108; t += 0.125) {
    const a = gumSignal(t, 0),
      b = gumSignal(t, 1)
    assert.ok(a === 'red' || b === 'red')
    assert.equal(a, gumSignal(t + 18, 1))
    assert.equal(a, gumSignal(t + 36, 0))
  }
  assert.deepEqual(
    [0, 14, 17, 18].map((t) => gumSignal(t, 0)),
    ['green', 'amber', 'red', 'red'],
  )
})

test('Approach, dwell and release are continuous and reproducible after a time jump', () => {
  const a = { length: 1944, lap: 216, speed: 1944 / (216 - 17.6), stop: 500, release: 18 }
  const at = (t) => gumDistance(t, a)
  assert.equal(at(4), 500)
  assert.equal(a.braking, true)
  assert.equal(at(17.99), 500)
  assert.equal(at(18), 500)
  assert.equal(a.braking, false)
  assert.ok(at(19) > 500)
  assert.equal(at(17.99), 500)
  for (const t of [0.4, 4, 18, 21.6]) {
    const before = (at(t) - at(t - 0.001)) * 1000
    const after = (at(t + 0.001) - at(t)) * 1000
    assert.ok(Math.abs(before - after) < 0.004)
    assert.ok(Math.abs(at(t) - at(t + 216)) < 1e-9)
  }
})

function street(x, z, r) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-r, r, r, -r, 0.1, 140)
  const update = addLife(scene, city, surface)
  cam.position.set(x, surface(x, z) + 32, z)
  cam.lookAt(x, surface(x, z), z - 0.01)
  return { tick: (t) => update(t, cam), get: (name) => scene.getObjectByName(name) }
}

function matrices(mesh) {
  return Array.from({ length: mesh.count }, (_, i) =>
    mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16),
  )
}

// Separating-axis test on the actual rendered vehicle footprints.
function apart(a, b) {
  for (const { u, v } of [a, b]) {
    for (const [x, z] of [
      [u, v],
      [v, -u],
    ]) {
      const radius = (c) =>
        Math.abs(x * c.u + z * c.v) * c.length + Math.abs(x * c.v - z * c.u) * c.width
      if (Math.abs((a.x - b.x) * x + (a.z - b.z) * z) > radius(a) + radius(b)) return true
    }
  }
  return false
}

test('GUM vehicle footprints clear other vehicles and the stair openings for three cycles', () => {
  const { tick, get } = street(133, 715, 46)
  tick(0)
  for (const name of ['Signal housings', 'Signal aspects']) {
    assert.equal(get(name).count, 4)
    for (const m of matrices(get(name))) {
      assert.ok(pass(m[12], m[14]))
      assert.equal(blockedSurface(m[12], m[14]), false)
    }
  }
  let brakes = false,
    estate = false,
    bus = false
  for (let t = 0; t < 108; t += 0.5) {
    tick(t)
    brakes ||= get('Brake lights').count > 0
    const cars = []
    for (const name of ['Car paint', 'Estate paint', 'MAZ-203 / Paintwork']) {
      const long = name.includes('MAZ')
      for (const m of matrices(get(name))) {
        const x = m[12],
          z = m[14]
        if (Math.hypot(x - 133, z - 715) > 40) continue
        estate ||= name === 'Estate paint'
        bus ||= long
        const scale = Math.hypot(m[8], m[10])
        const u = m[8] / scale,
          v = m[10] / scale
        const width = long ? 1.25 : 0.93,
          length = long ? 6 : scale * 2.21
        for (const s of [-width, width])
          for (const f of [-length, 0, length]) {
            assert.ok(!blockedSurface(x + s * v + f * u, z - s * u + f * v), 'stairs at ' + t)
          }
        const car = { x, z, u, v, length, width }
        for (const other of cars) assert.ok(apart(car, other), 'traffic at ' + t)
        cars.push(car)
      }
    }
  }
  assert.ok(brakes && estate && bus)
})

test('Walkers pass the avenue lamp, use a phone, and walk in pairs at the shopfront', () => {
  const { tick, get } = street(51, 759, 20)
  tick(4.2)
  assert.ok(get('Phones').count)
  const walkers = matrices(get('Jackets'))
  const atShop = walkers.filter((m) => Math.hypot(m[12] - 56, m[14] - 751) < 1)
  assert.equal(atShop.length, 2)
  const separation = Math.hypot(atShop[0][12] - atShop[1][12], atShop[0][14] - atShop[1][14])
  assert.ok(separation > 0.6 && separation < 0.8)
  let close = false
  for (let t = 2; t < 7; t += 0.125) {
    tick(t)
    for (const m of matrices(get('Jackets'))) {
      const d = Math.hypot(m[12] - 45.8, m[14] - 770.4)
      close ||= d < 1.0
      assert.ok(d > 0.72)
    }
  }
  assert.ok(close)
})
