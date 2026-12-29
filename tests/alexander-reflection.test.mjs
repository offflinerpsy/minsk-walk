import { strict as assert } from 'node:assert'
import test from 'node:test'
import { refreshBasinReflection as due } from '../src/additions/alexander-square.js'

test('fixed-time postcards refresh the water texture for every camera and repeat', () => {
  assert.equal(due(true, 0, 90), true)
  assert.equal(due(true, 0, 0), true)
  assert.equal(due(true, 0.002, 25), true)
})

test('interactive water retains the effective refresh throttle', () => {
  assert.equal(due(false, 0, 90), false)
  assert.equal(due(false, 0.06, 0), false)
  assert.equal(due(false, 0.06, 1), true)
  assert.equal(due(false, 0.19, 0), true)
})
