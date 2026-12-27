import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createBus } from '../src/additions/maz203.js'
import { addLife } from '../src/life.js'

const near = (actual, target) => assert.ok(Math.abs(actual - target) < 0.00001, actual + ' vs ' + target)
test('MAZ-203 follows the dimensional drawing, with three doors and four ground contacts', () => {
  const bus = createBus()
  assert.ok(bus.isGroup)
  const bbox = new T.Box3().setFromObject(bus)
  const size = bbox.getSize(new T.Vector3())
  near(size.x, 2.55)
  near(size.y, 3.28)
  near(size.z, 11.978)
  near(bbox.min.y, 0)
  const [back, front] = bus.userData.axles
  near(front - back, 5.9)
  near(back - bbox.min.z, 3.38)
  near(bbox.max.z - front, 2.698)
  const [a, b, c] = bus.userData.doors
  assert.ok(a < back && back < b && b < front && front < c)
  const panes = bus.getObjectByName('Windows').geometry.attributes.position
  const tyres = bus.getObjectByName('Frames and tyres').geometry.attributes.position
  for (const z of [a, b, c]) {
    const leaves = new Set()
    for (let i = 0; i < panes.count; i++)
      if (panes.getX(i) < -1.26 && panes.getY(i) < 0.8 && Math.abs(panes.getZ(i) - z) < 0.72) {
        leaves.add(Math.sign(panes.getZ(i) - z))
      }
    assert.deepEqual([...leaves].sort(), [-1, 1])
  }
  for (const z of [front, back]) {
    const sides = new Set()
    for (let i = 0; i < tyres.count; i++)
      if (tyres.getY(i) < 0.00001 && Math.abs(tyres.getZ(i) - z) < 0.001) {
        sides.add(Math.sign(tyres.getX(i)))
      }
    assert.deepEqual([...sides].sort(), [-1, 1])
  }
})

test('MAZ-203 stays within its triangle and draw budgets, with separate glass, lighting and LED meshes', () => {
  const bus = createBus()
  let triangles = 0,
    calls = 0
  bus.traverse((mesh) => {
    if (!mesh.isMesh) return
    const g = mesh.geometry
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    assert.ok(g.attributes.color.array.every(Number.isFinite))
    for (let i = 0; i < g.attributes.normal.count; i++)
      assert.ok(new T.Vector3().fromBufferAttribute(g.attributes.normal, i).lengthSq() > 0.99)
    triangles += (g.index?.count ?? g.attributes.position.count) / 3
    calls += Array.isArray(mesh.material) ? g.groups.length : 1
  })
  assert.ok(calls > 0 && calls <= 12)
  assert.ok(triangles > 0 && triangles <= 12000)
  assert.notEqual(
    bus.getObjectByName('Windows').material,
    bus.getObjectByName('Headlights and tail lights').material,
  )
  assert.ok(bus.getObjectByName('Destination display').material.isMeshBasicMaterial)
})

test('A moving city bus uses a shared near model and falls back at a distance', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1.6, 0.18, 1370)
  const move = addLife(scene, { roads: [[4, 10, 0, [-4, -300, -4, 340], '', 3, 1]] }, () => 0)
  camera.position.set(-7.33, 2, -100)
  camera.lookAt(-7.33, 2, -140)
  move(4.2, camera)
  const livery = scene.getObjectByName('MAZ-203 / Paintwork')
  assert.ok(livery.isInstancedMesh && livery.visible)
  const z = livery.instanceMatrix.array[14]
  move(4.3, camera)
  assert.ok(livery.instanceMatrix.array[14] > z)
  for (const part of createBus().children) {
    assert.equal(scene.getObjectByName('MAZ-203 / ' + part.name).count, livery.count)
  }
  camera.position.set(-7.33, 2, 60)
  camera.lookAt(-7.33, 2, -140)
  move(4.2, camera)
  assert.ok(scene.getObjectByName('City bus').count > 0)
})
