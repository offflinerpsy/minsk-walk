import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, surface, pass, landing } from '../src/geo.js'
import { views } from '../src/views.js'
import { addLife, hipHeight, laneOffset, stepPose, stride } from '../src/life.js'

test('Vehicles use the centre of each permitted lane, including one-way roads', () => {
  for (const n of [2, 3, 4, 5, 6, 7, 8]) {
    const edge = { lanes: n, w: 3.3 * n, oneway: 0 }
    for (const dir of [-1, 1])
      for (const lane of [0, 0.25, 0.51, 0.99]) {
        const pos = laneOffset(edge, lane, dir)
        assert.ok(pos * dir > 0)
        assert.ok(Math.abs(pos) + 1.24 < edge.w / 2)
      }
    edge.oneway = 1
    for (let i = 0; i < n; i++) {
      const pos = laneOffset(edge, (i + 0.5) / n, 1)
      assert.ok(Math.abs(pos - 3.3 * (i + 0.5 - n / 2)) < 1e-6)
    }
  }
})

test('Knees bend and shoes stay planted in stance on flat ground and sloping bridge', () => {
  for (const grade of [-0.17, 0, 0.17]) {
    for (let i = 0; i <= 100; i++) {
      const t = i * 0.01
      const p = stepPose(t, grade)
      const z = -p.length * (Math.sin(p.upper) + Math.sin(p.lower))
      const h = hipHeight(t) - p.length * (Math.cos(p.upper) + Math.cos(p.lower))
      assert.ok(Math.abs(z - p.z) < 0.00001)
      assert.ok(Math.abs(h - p.h) < 0.00001)
      assert.ok(p.upper <= p.lower && p.length < 0.44)
      if (t <= 0.5) {
        assert.ok(Math.abs(z + t * stride - stride * 0.25) < 1e-5)
        assert.ok(Math.abs(h - 0.083 - grade * z) < 1e-5)
      } else assert.ok(h - 0.083 - grade * z > -1e-5)
    }
  }
})

test('All stops have bounded crowds, valid matrices and no placements inside mapped buildings', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1.6, 0.18, 1400)
  const tick = addLife(scene, city, surface)
  const group = scene.children[0]
  const get = (name) => group.getObjectByName(name)
  const seen = new Set()
  for (const part of group.children) {
    assert.ok(part.isInstancedMesh)
    for (const attr of ['position', 'normal'])
      assert.ok(part.geometry.attributes[attr].array.every(Number.isFinite))
  }
  for (const view of Object.values(views)) {
    for (const walk of [false, true]) {
      const [x, z, h] = walk ? [...landing(view[6], view[7]), 1.77] : view
      camera.position.set(x, surface(x, z) + h, z)
      camera.lookAt(view[3], surface(view[3], view[4]) + view[walk ? 8 : 5], view[4])
      for (const mode of [0, 2]) {
        tick.dusk(mode)
        tick(4.2 + mode, camera)
        if (!mode) assert.equal(get('Headlamp pools').count, 0)
        for (const part of group.children) {
          assert.ok(part.count <= part.instanceMatrix.count)
          if (!part.count) continue
          seen.add(part.name)
          const m = part.instanceMatrix.array
          assert.ok(m.subarray(0, part.count * 16).every(Number.isFinite))
          if (['Jackets', 'Distant pedestrians', 'City bus', 'Car paint'].includes(part.name)) {
            for (let i = 0; i < part.count; i++) assert.ok(pass(m[16 * i + 12], m[16 * i + 14]))
          }
        }
        assert.equal(get('Jackets').count * 2, get('Shoes').count)
        assert.equal(get('Jackets').count * 2, get('Calves').count)
      }
    }
  }
  for (const p of [
    'Car paint',
    'Jackets',
    'Distant pedestrians',
    'Headlamp pools',
    'Rolling wheels',
    'City bus',
  ])
    assert.ok(seen.has(p), p)
  camera.position.set(-6000, 25, -6000)
  tick(4.2, camera)
  assert.ok(group.children.every((part) => !part.visible))
})
