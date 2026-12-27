import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NoColorSpace, SRGBColorSpace, RepeatWrapping, Vector3 } from 'three'
import { treeFootGeometry } from '../src/treeFoot.js'
import { barkRelief } from '../src/bark.js'
import { shadowWidth, shadowInterval } from '../src/lighting.js'
import { stepMotion, strideSpeed } from '../src/steps.js'
import { streetShots } from '../src/streetShots.js'
import { poseAt, shotImage } from '../src/square.js'
import { tourFor, tours } from '../src/tours.js'
import { points, pass, blockedSurface } from '../src/geo.js'

test('Bark uses a repeatable colour atlas and linear normal data', () => {
  const { map, normalMap } = barkRelief()
  assert.equal(map.colorSpace, SRGBColorSpace)
  assert.equal(normalMap.colorSpace, NoColorSpace)
  for (const m of [map, normalMap]) {
    assert.equal(m.wrapS, RepeatWrapping)
    assert.equal(m.wrapT, RepeatWrapping)
    assert.ok(m.generateMipmaps)
  }
  assert.deepEqual(normalMap.image.data, barkRelief().normalMap.image.data)
  const bytes = normalMap.image.data
  let sloped = 0
  for (let i = 0; i < bytes.length; i += 4) {
    const length = Math.hypot(bytes[i] - 128, bytes[i + 1] - 128, bytes[i + 2] - 128)
    assert.ok(Math.abs(length - 127) < 1)
    if (bytes[i + 2] < 248) sloped++
  }
  assert.ok(sloped > 1000)
})

test('Root collars taper below ground with a bounded per-tree cost', () => {
  const g = treeFootGeometry()
  g.computeBoundingBox()
  assert.ok(g.boundingBox.max.y < 0.4 && g.boundingBox.min.y < 0)
  const { position, normal, color } = g.attributes
  assert.ok(position.count / 3 <= 140)
  assert.equal(position.count, color.count)
  const n = new Vector3()
  for (let i = 0; i < normal.count; i++) assert.ok(n.fromBufferAttribute(normal, i).length() > 0.999)
})

test('Shadow refresh adapts to viewport, quality tier, night and flight', () => {
  const fast = shadowInterval(0, false, 0, false)
  assert.ok(fast > 100 && fast < 200)
  assert.ok(shadowInterval(0, true, 0, false) > fast)
  assert.ok(shadowInterval(2, false, 0, false) > fast)
  assert.ok(shadowInterval(0, false, 2, false) > fast)
  assert.equal(shadowInterval(0, false, 0, true), Infinity)
  assert.ok((2 * shadowWidth(1.77, false)) / 2048 < 0.055)
})

test('Walking stride settles at rest and respects reduced motion', () => {
  const stride = stepMotion()
  assert.equal(strideSpeed(false, false), 1.62)
  assert.equal(strideSpeed(false, true), 4.7)
  assert.equal(strideSpeed(true, false), 29)
  let peak = 0,
    lift = 0
  for (let i = 0; i < 120; i++) peak = Math.max(peak, Math.abs(stride(1.62 / 60, 1 / 60, true)))
  assert.ok(peak > 0.015 && peak <= 0.017)
  for (let i = 0; i < 60; i++) lift = stride(0, 1 / 60, true)
  assert.ok(Math.abs(lift) < 1e-6)
  assert.equal(stride(0.1, 0.06, false), 0)
})

test('Six street views clear the terrain, preserve photo albums and have local fallback pairs', () => {
  const ids = tours.flatMap((t) => t.shots.map((s) => s.id))
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(streetShots.length, 6)
  for (const s of streetShots) {
    const p = points.find((p) => p.id === s.place)
    assert.ok(p)
    assert.equal(tourFor(p)?.key, p.id === 'gum' ? 'avenue' : undefined)
    for (let i = 0; i <= 60; i++) {
      const [x, z, h] = poseAt(s, i / 60)
      assert.ok(pass(x, z) && !blockedSurface(x, z), s.id)
      assert.equal(h, 1.77)
    }
    for (const night of [true, false]) {
      const bytes = readFileSync('public/' + shotImage(s, night))
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
      assert.ok(bytes.length > 10000)
    }
  }
})
