import test from 'node:test'
import assert from 'node:assert/strict'
import { gateClock } from '../src/gateClock.js'

test('only the minute counterweight extends further, and its block still joins both rails', () => {
  const bars = {}
  gateClock({
    face() {}, disk() {},
    clockHand(name) {
      bars[name] = []
      return { bar(_, x, y, u, v, z, w, depth) { if (depth) bars[name].push({ x, y, u, v, w }) } }
    },
  })
  for (const name of ['hour', 'minute']) {
    const [left, tip, right, , , weight] = bars[name]
    assert.equal(weight.y, left.y)
    assert.equal(weight.y, right.y)
    assert.ok(weight.w / 2 > Math.max(Math.abs(left.x), Math.abs(right.x)))
    assert.ok(Math.abs(weight.v - weight.y - .178) < 1e-8)
    assert.equal(tip.v, name === 'minute' ? 1.69 : 1.22)
    if (name === 'minute') assert.ok(-weight.y / tip.v > .32 && -weight.y / tip.v < .48)
    else assert.equal(weight.y, -.475)
  }
})
