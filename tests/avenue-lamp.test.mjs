import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, ground } from '../src/geo.js'
import { createAvenueLamp, installAvenueLamps } from '../src/additions/avenue-lamp.js'

test('Four pendant shades sit over a grounded mast within 3,000 triangles', () => {
  const lamp = createAvenueLamp()
  assert.ok(lamp.isGroup)
  const { min, max } = new T.Box3().setFromObject(lamp)
  assert.equal(min.y, 0)
  assert.ok(max.y > 10 && max.y < 10.5)
  for (const axis of ['x', 'z']) assert.ok(max[axis] - min[axis] > 2.6 && max[axis] - min[axis] < 2.8)
  let triangles = 0
  for (const { geometry: g } of lamp.children) {
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    triangles += g.index.count / 3
    const tri = new T.Triangle()
    for (let j = 0; j < g.index.count; j += 3) {
      tri.setFromAttributeAndIndices(g.attributes.position, ...g.index.array.subarray(j, j + 3))
      assert.ok(tri.getArea() > 1e-10)
    }
  }
  assert.ok(triangles > 0 && triangles <= 3000)
  const centres = lamp.userData.globeCenters
  assert.equal(centres.length, 4)
  const p = lamp.getObjectByName('diffusers').geometry.attributes.position
  const lensBoxes = centres.map(() => new T.Box3())
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(p, i)
    const j = centres.findIndex((c) => v.distanceTo(c) < 0.32)
    assert.notEqual(j, -1)
    lensBoxes[j].expandByPoint(v)
  }
  for (const [j, c] of centres.entries()) assert.ok(lensBoxes[j].containsPoint(c))
})

test('Avenue lamp instancing preserves mapped positions, glow centres and twilight state', () => {
  const scene = new T.Scene(),
    globes = []
  const kit = installAvenueLamps(scene, city, ground, globes)
  assert.equal(kit.skip.size, 22)
  for (const v of kit.skip) assert.ok(city.lamps.includes(v))
  assert.ok(kit.skip.has(city.lamps.find(([x, z]) => x === 70.9 && z === 749.2)))
  assert.equal(globes.length, 12 * kit.skip.size)
  const lamps = scene.children.filter((m) => m.name === 'avenue-lamp-diffusers')
  assert.ok(lamps.length > 0 && lamps.length <= 4)
  assert.equal(
    lamps.reduce((sum, m) => sum + m.count, 0),
    kit.skip.size,
  )
  const matrix = new T.Matrix4(),
    base = new T.Vector3()
  const nearby = new Set()
  for (const m of lamps) {
    assert.ok(m.isInstancedMesh)
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix)
      base.setFromMatrixPosition(matrix)
      const pair = [...kit.skip].find(([x, z]) => Math.hypot(x - base.x, z - base.z) < 0.001)
      assert.ok(pair && Math.abs(base.y - ground(...pair)) < 0.001)
      nearby.add(pair)
      let count = 0
      for (let j = 0; j < globes.length; j += 3) {
        if (Math.hypot(globes[j] - base.x, globes[j + 2] - base.z) > 1.1) continue
        assert.ok(Math.abs(globes[j + 1] - base.y - 9.445) < 0.001)
        count++
      }
      assert.equal(count, 4)
    }
  }
  assert.equal(nearby.size, kit.skip.size)
  for (const phase of [0, 1, 2, 0]) {
    kit.dusk(phase)
    for (const { material } of lamps) assert.equal(material.emissiveIntensity > 0, phase > 0)
  }
})

test('Only kerb-side lamps on the named avenue can replace a generic pole', () => {
  const scene = new T.Scene(),
    globes = []
  const candidate = [55, 747],
    outside = [55, 770],
    roadCentre = [55, 739]
  const fixture = {
    lamps: [candidate, outside, roadCentre],
    roads: [
      [4, 13.8, 0, [40, 739, 70, 739], 'проспект Независимости'],
      [4, 13.8, 0, [40, 762, 70, 762], 'улица Ленина'],
    ],
  }
  const result = installAvenueLamps(scene, fixture, () => 2, globes)
  assert.deepEqual([...result.skip], [candidate])
  assert.equal(globes.length, 12)
})
