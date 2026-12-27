import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advance, ahead, nearest, sample, length, stops, trailView, rotate } from '../src/trail.js'
test('Both walking directions reach every stop at every speed without skipping markers', () => {
  for (let dir of [1, -1])
    for (let rate of [1, 2, 4, 8]) {
      const route = dir === 1 ? stops : [...stops].reverse()
      const visited = [route[0]]
      let d = route[0].at
      let look = trailView(d, dir, null, 0, route[0])
      let time = 0
      for (let i = 0; i < 40000 && d !== route.at(-1).at; i++) {
        const dt = [1 / 30, 0.016, 0.04, 0.12][i % 4]
        const move = advance(d, dir, dt, rate)
        time += dt
        assert.ok((move.d - d) * dir > 0 && Math.abs(move.d - d) <= 1.5 * rate * dt + 1e-10)
        if (move.arrived) visited.push(move.arrived)
        const next = trailView(move.d, dir, look, dt, move.arrived)
        assert.ok(Number.isFinite(next.pitch) && Math.abs(look.heading - next.heading) <= 1.86 * dt)
        assert.ok(Math.hypot(next.x - look.x, next.z - look.z) <= dt * rate * 1.5 + 0.0001)
        look = next
        d = move.d
      }
      assert.deepEqual(visited, route)
      assert.ok(Math.abs(time - length / (rate * 1.5)) < 0.63)
    }
})
test('Station cameras lie at walking coordinates and have local day and night images', () => {
  for (let stop of stops) {
    const { x, z } = trailView(stop.at, 1, null, 0, stop)
    assert.deepEqual([x, z], sample(stop.at))
    assert.equal(nearest(stop.at), stop)
    for (let suffix of ['', '-night']) {
      const b = readFileSync('public/trail/' + stop.id + suffix + '.webp')
      assert.equal(b.subarray(8, 12).toString(), 'WEBP')
    }
  }
  assert.equal(ahead(0, -1), stops[0])
  assert.equal(ahead(length, 1), stops.at(-1))
  assert.ok(rotate(3.13, -3.13, 0.1) > 3.13)
})

import { upcoming } from '../src/trail.js'
test('The first turn has opposite directions on the two approaches', () => {
  const first = upcoming(0, 1),
    back = upcoming(12, -1)
  assert.equal(first.right, false)
  assert.equal(back.right, true)
  assert.ok(Math.abs(first.metres + back.metres - 12) < 1e-8)
  assert.equal(upcoming(length, 1), null)
})
