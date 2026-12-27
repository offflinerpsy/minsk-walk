import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { shots, poseAt, shotImage } from '../src/square.js'
import gallery from '../data/station-gallery.json' with { type: 'json' }
import places from '../data/places.json' with { type: 'json' }

test('Station tour views have distinct URLs and two baked lighting modes', () => {
  assert.equal(new Set(shots.map((s) => s.id)).size, shots.length)
  assert.equal(shots.filter((s) => !s.air).length, 3)
  for (const s of shots) {
    assert.ok(places.some((p) => p.id === s.place))
    assert.match(s.id, /^[a-z-]+$/)
    assert.deepEqual(poseAt(s, 0), s.from)
    assert.equal(s.to.length, 6)
    for (const f of [0, 0.5, 1]) {
      const [x, z, h, a, b, t] = poseAt(s, f)
      assert.ok(Math.hypot(a - x, b - z, t - h) > 5)
      if (!s.air) assert.equal(h, 1.77)
    }
    for (const night of [false, true]) {
      const bytes = readFileSync('public/' + shotImage(s, night))
      assert.equal(bytes.subarray(8, 12).toString(), 'WEBP')
    }
  }
})
test('Station gallery metadata and local JPEGs keep each photograph attributable', () => {
  let size = 0
  assert.equal(new Set(gallery.map((f) => f.source)).size, gallery.length)
  for (const f of gallery) {
    assert.equal(f.photo, 'gallery/' + f.id + '.jpg')
    const file = readFileSync('public/' + f.photo)
    size += file.length
    assert.equal(file.readUInt16BE(0), 0xffd8)
    assert.match(f.source, /^https:\/\/commons.wikimedia.org\/wiki\/File:/)
    if (f.licenseUrl.startsWith(f.source)) {
      assert.equal(f.license, 'Общественное достояние')
      assert.equal(f.licenseUrl, f.source + '#Licensing')
    } else assert.match(f.licenseUrl, /^https:\/\/creativecommons.org\//)
    for (const k of ['alt', 'credit', 'title', 'caption', 'license']) assert.ok(f[k].length > 1)
    assert.ok(f.year === null || (Number.isInteger(f.year) && f.year > 1800))
  }
  assert.ok(size < 1500000)
})
