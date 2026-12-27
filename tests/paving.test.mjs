import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, ground, R, samples } from '../src/geo.js'
import { installSquare, shadeStreet } from '../src/paving.js'

function fixture() {
  const scene = new T.Scene(),
    globes = [],
    bulbs = []
  const skip = installSquare(scene, globes, (...a) => bulbs.push(a))
  return { skip, globes, bulbs, batches: scene.children }
}

test('station lamps replace 16 mapped pole nodes without orphaned night effects', () => {
  const { skip, bulbs, globes } = fixture()
  assert.equal(skip.size, 16)
  assert.equal(bulbs.length, 2 * skip.size)
  assert.equal(globes.length, 3 * bulbs.length)
  for (const node of skip) {
    assert.ok(city.lamps.includes(node))
    const [x, z] = node
    const pair = bulbs.filter(([a, , b]) => Math.hypot(x - a, z - b) < 3.01)
    assert.equal(pair.length, 2)
    assert.ok(pair.every(([, h]) => h - ground(x, z) > 9.7 && h - ground(x, z) < 9.9))
  }
  for (const [i, [x, y, z]] of bulbs.entries()) {
    assert.equal(x, globes[i * 3])
    assert.equal(z, globes[i * 3 + 2])
    assert.ok(Math.abs(y - globes[i * 3 + 1]) < 0.03)
  }
})

test('station detail stays instanced, bounded and reproducible', () => {
  const { batches } = fixture(),
    again = fixture()
  assert.equal(batches.length, 3)
  let triangles = 0
  for (const [i, mesh] of batches.entries()) {
    assert.ok(mesh.isInstancedMesh && mesh.frustumCulled && mesh.castShadow && mesh.receiveShadow)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    assert.deepEqual(mesh.instanceMatrix.array, again.batches[i].instanceMatrix.array)
    assert.deepEqual(mesh.instanceColor.array, again.batches[i].instanceColor.array)
    const g = mesh.geometry
    triangles += ((g.index?.count ?? g.attributes.position.count) * mesh.count) / 3
  }
  assert.ok(triangles < 21000)
  assert.equal(batches[2].count, 9)
})

// PlaneGeometry splits each height cell at the opposite pair of corners.
// A bilinear DEM sample alone misses a small height difference on sloping kerbs.
function meshHeight(x, z) {
  const step = (2 * R) / (samples - 1)
  const a = Math.floor(x / step) * step,
    b = Math.floor(z / step) * step
  const u = (x - a) / step,
    v = (z - b) / step
  if (u + v <= 1) return ground(a, b) * (1 - u - v) + ground(a + step, b) * u + ground(a, b + step) * v
  return (
    ground(a + step, b + step) * (u + v - 1) +
    ground(a + step, b) * (1 - v) +
    ground(a, b + step) * (1 - u)
  )
}

test('both kerbs sit on the rendered terrain and leave mapped crossings clear', () => {
  const {
    batches: [boxes],
  } = fixture()
  const matrix = new T.Matrix4()
  let kerbs = 0
  for (let i = 0; i < boxes.count; i++) {
    boxes.getMatrixAt(i, matrix)
    const [x, y, z] = matrix.elements.slice(12)
    if (Math.abs(matrix.elements[5] - 0.207) > 0.001) continue
    const height = y + 0.207 / 2 - meshHeight(x, z)
    assert.ok(height > 0.09 && height < 0.18)
    assert.ok(city.crossings.every(([a, b]) => Math.hypot(a - x, b - z) > 2.3))
    kerbs++
  }
  assert.ok(kerbs >= 250 && kerbs % 2 === 0)
})

test('road paint skips unrelated patches and restores canvas state', () => {
  shadeStreet(null, 0, 0, 128)
  let saves = 0,
    restores = 0,
    paths = 0
  const point = (x, y) => assert.ok(Number.isFinite(x) && Number.isFinite(y))
  const pen = {
    save() {
      saves++
    },
    restore() {
      restores++
    },
    lineTo: point,
    moveTo: point,
    beginPath() {},
    stroke() {
      paths++
    },
    translate: point,
    rotate() {},
    fillRect: point,
  }
  shadeStreet(pen, -393, 1766, 128)
  assert.equal(saves, 1)
  assert.equal(restores, saves)
  assert.ok(paths > 24)
})
