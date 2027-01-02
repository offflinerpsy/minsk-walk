import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { landmark } from '../src/landmarks.js'

const hall = landmark('hall')
hall.updateMatrixWorld(true)
const named = (name, root = hall) => root.getObjectsByProperty('name', name)

test('R11 plaster apertures expose glazing recessed 18 cm on every elevation', () => {
  const recesses = named('hall-recess')
  assert.equal(recesses.length, 29)
  for (const bay of recesses) {
    const origin = bay.localToWorld(new T.Vector3(0.21, 0.31, 0.4))
    const direction = new T.Vector3(0, 0, -1).transformDirection(bay.matrixWorld)
    const hit = new T.Raycaster(origin, direction).intersectObject(hall)[0]
    assert.equal(hit.object.name, 'hall-glass')
    assert.ok(Math.abs(hit.distance - 0.58) < 0.001)
  }
})

test('R11 garden wing has seven full-height upper windows, two small lights and a vent', () => {
  const rear = hall.getObjectByName('hall-rear')
  const lights = named('hall-recess', rear)
  assert.equal(lights.filter(o => o.position.y < 8).length, 7)
  assert.equal(lights.filter(o => o.position.y > 8).length, 2)
  assert.equal(named('hall-louvre', rear).length, 1)
  assert.equal(named('hall-urn', rear).length, 4)
  assert.equal(named('hall-portal', rear).length, 2)
  for (const end of named('hall-end')) assert.equal(named('hall-portal', end).length, 1)
  assert.equal(named('hall-portal').length, 5)
  assert.equal(named('door-field-panel').length, 30)
})

test('R11 metal seams and chimney stacks have valid world-space transforms', () => {
  assert.equal(named('hall-flue').length, 6)
  assert.ok(named('hall-fold').length > 200)
  hall.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
})
