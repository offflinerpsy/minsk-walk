import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tracks, avenue, plaza } from '../src/trail.js'
import { tourFor, tours } from '../src/tours.js'
import { poseAt, shotImage } from '../src/square.js'
import { walkStep, surface, pass, points, underpassFloor } from '../src/geo.js'
const webp = (path) =>
  assert.equal(
    readFileSync('public/' + path)
      .subarray(8, 12)
      .toString(),
    'WEBP',
    path,
  )
for (const t of [avenue, plaza]) {
  test(t.key + ' uses a continuous walking surface in both directions, including the stairs', () => {
    for (const dir of [1, -1]) {
      let previous,
        deepest = 0
      for (let i = 0; i <= Math.ceil(t.length * 10); i++) {
        const d = dir === 1 ? Math.min(i * 0.1, t.length) : Math.max(0, t.length - i * 0.1)
        const { x, z, floor, heading, pitch } = t.trailView(d, dir, null, 0)
        assert.ok([x, z, floor, heading, pitch].every(Number.isFinite))
        if (previous) {
          const step = walkStep(...previous, x, z)
          assert.ok(
            step !== null && Math.abs(step - floor) < 0.002,
            'step at ' + d + ' m heading ' + dir,
          )
          assert.ok(Math.abs(floor - previous[2]) < 0.085)
        }
        const depth = surface(x, z) - floor
        if (!t.below(d)) assert.ok(Math.abs(depth) < 1e-6)
        deepest = Math.max(depth, deepest)
        previous = [x, z, floor]
      }
      assert.ok(deepest > 3)
    }
  })
  test(t.key + ' visits each stop at all speeds and has day and night posters', () => {
    assert.equal(t.stops[0].at, 0)
    assert.equal(t.stops.at(-1).at, t.length)
    assert.equal(t.stops.length, t === avenue ? 5 : 2)
    for (const s of t.stops) {
      assert.ok(s.point && s.hint && s.at >= 0)
      for (const suffix of ['', '-night']) webp(t.frame(s) + suffix + '.webp')
    }
    for (const dir of [1, -1])
      for (const speed of [1, 2, 4, 8]) {
        const order = dir === 1 ? t.stops : t.stops.toReversed()
        let d = order[0].at,
          next = 1
        for (let frame = 0; frame < 30000 && next < order.length; frame++) {
          const move = t.advance(d, dir, 0.15, speed)
          assert.ok((move.d - d) * dir > 0)
          d = move.d
          if (move.arrived) assert.equal(move.arrived, order[next++])
        }
        assert.equal(next, order.length)
      }
  })
}
test('The avenue album has documented local photographs and original viewpoints', () => {
  const album = tours.find((t) => t.key === 'avenue')
  assert.equal(album.shots.length, 10)
  assert.equal(album.photos.length, 8)
  assert.equal(new Set(album.photos.map((f) => f.source)).size, album.photos.length)
  assert.equal(new Set(tracks.map((t) => t.key)).size, 9)
  assert.deepEqual(tracks.map(t=>t.key), ['avenue','plaza','old-town','square-theatre','circus-gates','circus','alexander-square','kupala-theatre','gorky-park-gates'])
  for (const f of album.photos) {
    assert.equal(readFileSync('public/' + f.photo).readUInt16BE(0), 0xffd8)
    assert.ok(f.source.startsWith('https://commons.wikimedia.org/wiki/File:'))
    assert.ok(f.credit && f.license && f.licenseUrl && f.alt && f.caption)
  }
  for (const s of album.shots) {
    assert.equal(tourFor(points.find((p) => p.id === s.place)), album)
    for (const night of [true, false]) webp(shotImage(s, night))
    for (let i = 0; i <= 40; i++) {
      const [x, z, h] = poseAt(s, i / 40)
      assert.ok(pass(x, z), s.id)
      const floor = surface(x, z) + h - 1.77
      assert.ok(Math.abs(floor - (s.id === 'tunnel' ? underpassFloor : surface)(x, z)) < 0.04, s.id)
    }
  }
})
