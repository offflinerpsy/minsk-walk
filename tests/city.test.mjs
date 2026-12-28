import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { city, points, pass, landing, ground, houseAt, wet, edge } from '../src/geo.js'
import { views } from '../src/views.js'
import { landmark } from '../src/landmarks.js'
import { extra } from '../src/extra.js'
import { makeJoseph } from '../src/additions/joseph.js'
import { front } from '../src/fronts.js'
import * as T from 'three'
test('Map data has local buildings, roads, water, terrain and pitched roofs', () => {
  assert.ok(city.buildings.length > 1800 && city.roads.length > 8000)
  assert.ok(city.buildings.filter((b) => b[5]).length > 1000)
  assert.equal(houseAt(-58, 383)[0], 25387231)
  assert.ok(ground(-58, 383) > ground(-140, -313) + 4)
  assert.ok(wet(-175, -32))
  assert.ok(!pass(-175, -32))
  assert.ok(pass(-95, -305))
  assert.ok(!pass(0, edge + 1))
})
test('All stops, image credits, URL schemes, authored scenes and landing points', () => {
  assert.equal(new Set(points.map((p) => p.id)).size, points.length)
  for (const p of points) {
    assert.match(p.id, /^[a-z0-9-]+$/)
    assert.ok(
      p.text && p.photoTitle && p.photoCredit && p.photoAlt && p.address && p.title && p.sources.length,
    )
    assert.match(p.photo, /^photos\/[a-z0-9-]+\.jpg$/)
    for (let u of [...p.sources, p.photoLicense, p.photoPage])
      assert.ok(['https:', 'http:'].includes(new URL(u).protocol))
    for (let f of [
      p.photo,
      ...(views[p.id] ? ['views/' + p.id + '.jpg', 'street/' + p.id + '.jpg'] : []),
    ])
      assert.ok(fs.statSync('public/' + f).size > 8000)
    assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < edge)
    const [x, z, h, a, b, t, u, v] = views[p.id] || [
      p.x - 55,
      p.z + 60,
      44,
      p.x,
      p.z,
      6,
      ...landing(p.x - 14, p.z + 18),
    ]
    assert.ok(Math.hypot(a - p.x, b - p.z) < 65, p.id)
    assert.ok(pass(u, v), p.id + ' street')
    assert.ok((houseAt(x, z)?.[2] || 0) < h, p.id + ' air')
    assert.ok(pass(...landing(p.x, p.z)), p.id + ' fallback')
  }
})
test('Static models have finite bounds and real geometry', () => {
  for (const g of [
    landmark('hall', 38.91, 25.04),
    landmark('spirit', 21.37, 32.77),
    landmark('mary', 30.78, 46.2),
    extra('opera'),
    extra('island'),
    makeJoseph(),
    ...[25387321, 25327517, 25327511].map(front),
  ]) {
    const dims = new T.Box3().setFromObject(g).getSize(new T.Vector3())
    assert.ok(dims.x > 5 && dims.y > 4 && dims.z > 0.4 && dims.x < 140 && dims.z < 140 && dims.y < 50)
  }
})
test('Reach every pedestrian camera from Minsk station on a 2 m grid without crossing walls or the river', () => {
  const targets = Object.entries(views).map(([id, v]) => [id, v[6], v[7]])
  const xs = targets.map((t) => t[1]),
    zs = targets.map((t) => t[2])
  const left = Math.floor(Math.min(...xs) / 2) * 2 - 145,
    top = Math.floor(Math.min(...zs) / 2) * 2 - 130
  const w = Math.ceil((Math.max(...xs) - left + 145) / 2),
    h = Math.ceil((Math.max(...zs) - top + 130) / 2)
  const key = (x, z) => Math.round((z - top) / 2) * w + Math.round((x - left) / 2)
  const visited = new Uint8Array(w * h),
    queue = new Int32Array(w * h)
  const [, sx, sz] = targets.find((a) => a[0] === 'station')
  const start = key(sx, sz)
  assert.ok(pass(left + 2 * (start % w), top + 2 * Math.floor(start / w)))
  queue[0] = start
  visited[start] = 1
  let end = 1
  const steps = [
    [2, 0, 1],
    [-2, 0, -1],
    [0, 2, w],
    [0, -2, -w],
  ]
  for (let i = 0; i < end; i++) {
    const current = queue[i],
      col = current % w,
      row = Math.floor(current / w)
    if (!col || !row || col === w - 1 || row === h - 1) continue
    const x = left + 2 * col,
      z = top + 2 * row
    for (const [dx, dz, offset] of steps) {
      const k = current + offset
      if (visited[k]) continue
      if (!pass(x + dx, z + dz)) {
        visited[k] = 2
        continue
      }
      if (!pass(x + dx / 2, z + dz / 2)) continue
      visited[k] = 1
      queue[end++] = k
    }
  }
  for (const [id, x, z] of targets) {
    const k = key(x, z)
    assert.ok(
      [0, 1, -1, w, -w].some((d) => visited[k + d] === 1),
      id,
    )
  }
})

test('Every authored view has a daytime JPEG and a nighttime WebP for the fallback', () => {
  for (const p of points)
    if (views[p.id])
      for (const folder of ['views', 'street']) {
        const jpg = fs.readFileSync('public/' + folder + '/' + p.id + '.jpg')
        const night = fs.readFileSync('public/night/' + folder + '/' + p.id + '.webp')
        assert.equal(jpg.readUInt16BE(0), 0xffd8)
        assert.equal(night.toString('ascii', 8, 12), 'WEBP')
        assert.equal(night.readUInt32LE(4) + 8, night.length)
      }
})
