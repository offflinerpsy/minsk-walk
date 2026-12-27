import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3, Triangle } from 'three'
import { forms, specimen } from '../src/treeModels.js'

test('Tree profiles are distinct, deterministic and fit the nearby triangle budget', () => {
  const sizes = []
  for (const [i] of forms.entries()) {
    const model = specimen(i),
      other = specimen(i)
    const [wood, leaves] = model
    assert.ok((wood.index.count + leaves.index.count) / 3 <= 800)
    for (const [j, g] of model.entries()) {
      g.computeBoundingBox()
      const { position, normal, uv, color } = g.attributes
      assert.deepEqual(position.array, other[j].attributes.position.array)
      for (const a of [normal, position, color, uv]) {
        assert.equal(position.count, a.count)
        assert.ok(a.array.every(Number.isFinite))
      }
      assert.ok(g.index.array.every((v) => v < position.count))
      const v = new Vector3()
      for (let k = 0; k < normal.count; k++) {
        assert.ok(Math.abs(v.fromBufferAttribute(normal, k).length() - 1) < 1e-5)
      }
      const tri = new Triangle()
      for (let k = 0; k < g.index.count; k += 3) {
        tri.setFromAttributeAndIndices(position, ...g.index.array.subarray(k, k + 3))
        assert.ok(tri.getArea() > 1e-9)
      }
    }
    assert.ok(wood.boundingBox.min.y < 0)
    assert.ok(wood.boundingBox.max.y > 0.8)
    assert.ok(leaves.boundingBox.min.y > 0.1)
    assert.ok(leaves.boundingBox.max.y > 0.9 && leaves.boundingBox.max.y < 1.15)
    sizes.push(leaves.boundingBox.getSize(new Vector3()).x)
  }
  assert.ok(sizes[1] < sizes[0] && sizes[0] < sizes[2])
})

test('Each near foliage card stays in one quadrant of its twig atlas', () => {
  for (const [i] of forms.entries()) {
    const uv = specimen(i)[1].attributes.uv
    for (let j = 0; j < uv.count; j += 4) {
      const u = uv.getX(j),
        v = uv.getY(j)
      assert.ok([0, 0.5].includes(u) && [0, 0.5].includes(v))
      for (let k = 0; k < 4; k++) {
        assert.equal(uv.getX(j + k), u + (k % 2) * 0.5)
        assert.equal(uv.getY(j + k), v + (k >> 1) * 0.5)
      }
    }
  }
})
