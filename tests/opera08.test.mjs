import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { extra } from '../src/extra.js'
import { ground, pass } from '../src/geo.js'
import visit from '../data/visit-opera.json' with { type: 'json' }

const model = extra('opera')
model.position.y = ground(model.position.x, model.position.z)
model.updateMatrixWorld(true)

test('Opera portico has three entrances, two box offices, bronze group and warm lamps within the bake budget', () => {
  let triangles = 0
  const geometries = new Set(),
    paints = new Set()
  model.traverse((o) => {
    if (!o.isMesh) return
    triangles += o.geometry.index.count / 3
    geometries.add(o.geometry)
    paints.add(o.material.color.getHex())
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
  })
  assert.ok(triangles < 64000)
  for (const geo of geometries) {
    for (const attr of ['position', 'normal'])
      assert.ok(geo.attributes[attr].array.every(Number.isFinite))
    assert.ok(geo.index.array.every((i) => i < geo.attributes.position.count))
  }
  assert.ok(paints.has(0xf9c772) && paints.has(0x38474e))
  for (const [name, count] of Object.entries({
    'main-door': 3,
    'box-office': 2,
    lantern: 2,
    apollo: 1,
    herald: 2,
    score: 2,
    muse: 2,
    dancer: 2,
  })) {
    assert.equal(model.getObjectsByProperty('name', 'opera-' + name).length, count, name)
  }
})

test('Opera cameras see the landmarks described in their captions through the actual portico geometry', () => {
  for (const {
    pose: [x, z],
  } of visit.views)
    assert.ok(pass(x, z))
  for (const [angle, name] of [
    [1, 'box-office'],
    [1, 'lantern'],
    [2, 'apollo'],
    [2, 'herald'],
  ]) {
    const [x, z, h] = visit.views[angle].pose
    const eye = new T.Vector3(x, ground(x, z) + h, z)
    for (const part of model.getObjectsByProperty('name', 'opera-' + name)) {
      const sight = new T.Box3().setFromObject(part).getCenter(new T.Vector3()).sub(eye).normalize()
      let hit = new T.Raycaster(eye, sight).intersectObject(model, true)[0]?.object
      while (hit && hit !== part) hit = hit.parent
      assert.ok(hit, visit.views[angle].title + ' / ' + name)
    }
  }
})
