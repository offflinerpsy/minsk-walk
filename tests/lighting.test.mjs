import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { qualityWindow, cameraRayScale, shadowWidth, streetGlow, useDepthPass } from '../src/lighting.js'
test('Depth reconstruction matches portrait and landscape projections', () => {
  for (const [fov, aspect] of [
    [55, 16 / 9],
    [68, 9 / 16],
  ]) {
    const camera = new T.PerspectiveCamera(fov, aspect, 0.18, 1370)
    const [u, v] = cameraRayScale(camera)
    for (const d of [2, 40, 180]) {
      const q = new T.Vector3(-0.25 * u * d, 0.4 * v * d, -d).project(camera)
      assert.ok(Math.abs(q.x + 0.5) < 1e-6 && Math.abs(q.y - 0.8) < 1e-6)
      const linear =
        (camera.near * camera.far) / (camera.near + (1 - (q.z + 1) / 2) * (camera.far - camera.near))
      assert.ok(Math.abs(linear - d) < 1e-7)
    }
  }
})
test('Walking gets finer shadows and modest devices use the direct path', () => {
  assert.equal(useDepthPass(1280, 800, 4, false), true)
  for (const x of [
    [1280, 800, 4, true],
    [0, 800, 8, false],
    [1280, 800, 2, false],
    [3840, 2160, 8, false],
  ])
    assert.equal(useDepthPass(...x), false)
  assert.ok(shadowWidth(2, false) < shadowWidth(28, true))
  assert.ok(shadowWidth(28, true) < shadowWidth(170, true))
  assert.ok(shadowWidth(375, true) <= 254)
})
test('Lamp halos share one depth-tested layer and switch off in daytime', () => {
  const scene = new T.Scene()
  const toggle = streetGlow(scene, [0, 4, 0, 1, 4, 1])
  assert.equal(scene.children.length, 1)
  const [batch] = scene.children
  assert.equal(batch.geometry.getAttribute('position').count, 2)
  assert.ok(batch.material.depthTest && !batch.material.depthWrite)
  toggle(0)
  assert.equal(batch.visible, false)
  toggle(1)
  assert.equal(batch.visible, true)
  const dusk = batch.material.uniforms.brightness.value
  toggle(2)
  assert.ok(batch.material.uniforms.brightness.value > dusk)
})
test('Frame budget ignores pauses, tolerates one stall and recovers gradually', () => {
  const quality = qualityWindow()
  const run = (t, n = 64) => Array.from({ length: n }, () => quality(t)).filter((v) => v !== null)
  assert.deepEqual(run(81, 39), [])
  assert.equal(quality(2400), null)
  assert.deepEqual(run(12, 63), [])
  assert.equal(quality(900), null)
  assert.deepEqual(run(53), [1])
  assert.deepEqual(run(63), [2])
  assert.deepEqual(run(56), [])
  assert.deepEqual(run(26), [])
  assert.deepEqual(run(16, 128), [1, 0])
})
