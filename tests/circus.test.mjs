import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
import * as T from 'three'
import shapes from '../data/circus-shapes.json' with { type: 'json' }
import workbook from '../data/circus-walk.json' with { type: 'json' }
import visit from '../data/visit-circus.json' with { type: 'json' }
import credits from '../docs/circus-photos.json' with { type: 'json' }
import { circus, makeCircus } from '../src/additions/circus.js'
import {
  center,
  xy,
  ring,
  porticoColumns,
  circusBlocked,
  circusFloor,
} from '../src/circusGround.js'
import { ground, pass, walkStep, points, city, inside } from '../src/geo.js'
import { circusTrail as t } from '../src/trail.js'
import { locations } from '../src/visitSpots.js'
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
test('OSM: only the surface exception, not all buried city footprints', () => {
  assert.equal(shapes[1118730334].tags.layer, '-1')
  assert.equal(shapes[1118730334].tags.location, 'surface')
  assert.equal(ring(1118730334).length, 60)
  assert.equal(shapes[654161109].tags.height, '25')
  const xx = ring(654161109).map((p) => p[0])
  assert.ok(Math.max(...xx) - Math.min(...xx) < 6.8)
  assert.equal(shapes[1147373329].tags.height, '20')
  assert.equal(shapes[155145676].tags['addr:housenumber'].replace(/\s/g, ''), '32к1')
  assert.deepEqual(circus.skip, [155145676])
  assert.equal(city.buildings.filter((b) => b[0] === 155145676).length, 1)
  assert.equal(points.filter((p) => p.id === 'circus').length, 1)
  assert.equal(porticoColumns.length, 10)
})
test('Mapped pillars, end piers, recessed doors, drum and ticket office stop eyes outside stone and glass', () => {
  const g = makeCircus()
  g.position.y = ground(...center)
  g.updateMatrixWorld(true)
  for (let i = 0; i < 10; i++) {
    const [x, z] = porticoColumns[i]
    assert.ok(g.getObjectByName('Колонна OSM ' + (1147371544 + i)))
    assert.ok(circusBlocked(x, z))
  }
  for (const a of [-178, -99.8]) assert.ok(circusBlocked(...xy(31, a)))
  let sampled = 0
  g.traverse((o) => {
    if (o.geometry?.type !== 'BoxGeometry') return
    const bounds = new T.Box3().setFromObject(o)
    if (bounds.max.y < 2 || bounds.min.y > 12) return
    const inv = o.matrixWorld.clone().invert()
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const p = new T.Vector3(i * 0.22, 0, j * 0.22).applyMatrix4(o.matrixWorld),
          x = p.x,
          z = p.z,
          y = (circusFloor(x, z, ground) ?? ground(x, z)) + 1.77
        const q = new T.Vector3(x, y, z).applyMatrix4(inv)
        if (Math.max(Math.abs(q.x), Math.abs(q.z), Math.abs(q.y)) > 0.495) continue
        sampled++
        assert.ok(!pass(x, z), 'accessible solid at ' + [x, y, z])
      }
  })
  assert.ok(sampled > 2700)
})
test('Every stop and both directions of the 1.17 km walk: no cut-through; approach within 1 m of a real door', () => {
  assert.ok(t.length > 1170 && t.length < 1180)
  assert.deepEqual(
    t.stops.map((s) => s.angle),
    [2, 3, 4, 6, 7, 8, 9, 10, 11],
  )
  for (const sign of [1, -1]) {
    let p
    for (let i = 0; i <= Math.ceil(t.length * 10); i++) {
      const d = Math.min(i / 10, t.length),
        { x, z, floor } = t.trailView(sign === 1 ? d : t.length - d, sign, null, 0)
      assert.ok(pass(x, z), 'path blocked at ' + d)
      if (p) {
        const h = walkStep(...p, x, z)
        assert.notEqual(h, null)
        assert.ok(Math.abs(h - floor) < 0.009)
        assert.ok(Math.abs(h - p[2]) < 0.27)
      }
      p = [x, z, floor]
    }
  }
  const door = xy(25.48, -139.4),
    s = t.stops.find((s) => s.angle === 4),
    approach = workbook.path[s.index]
  assert.ok(Math.hypot(door[0] - approach[0], door[1] - approach[1]) < 0.9)
  assert.ok(!pass(...door))
  assert.ok(pass(...approach))
  const east = t.stops.find((s) => s.angle === 7),
    west = t.stops.find((s) => s.angle === 6)
  assert.ok(workbook.path[east.index][0] > 800 && workbook.path[west.index][0] < 665)
})
test('Real sight lines: building 32A к4 occludes the park footbridge, but does not intersect the avenue bridge ray', () => {
  const block = city.buildings.find((b) => b[0] === 342737718)
  assert.ok(block)
  const cast = (x, z) => {
    const D = Math.hypot(x - center[0], z - center[1])
    let pts = []
    for (let i = 1; i < D * 10; i++) {
      const f = i / 10 / D,
        X = x * (1 - f) + center[0] * f,
        Z = z * (1 - f) + center[1] * f,
        Y = (ground(x, z) + 1.7) * (1 - f) + (ground(...center) + 25) * f
      if (
        inside(X, Z, block[1][0]) &&
        !block[1].slice(1).some((h) => inside(X, Z, h)) &&
        ground(X, Z) + block[2] > Y
      )
        pts.push(i / 10)
    }
    return pts
  }
  const p = cast(901.2, 290)
  assert.ok(p.length > 300)
  assert.equal(p[0], 52.6)
  assert.equal(p.at(-1), 83.3)
  assert.deepEqual(cast(930.45, 52.8), [])
})
test('Every camera offers the documented comparison (ten photos, one explicit locator), actual day and night frames and a licensed source', () => {
  const pic = (path) => {
    const b = fs.readFileSync('public/' + path)
    assert.equal(b.subarray(8, 12).toString(), 'WEBP')
    return sha(b)
  }
  assert.deepEqual(
    visit.views.flatMap((v, i) => (v.kind === 'locator' ? [i + 1] : [])),
    [7],
  )
  assert.equal(visit.views.length, 11)
  assert.equal(new Set(visit.views.map((v) => v.match)).size, 11)
  for (const [i, v] of visit.views.entries()) {
    const p = credits.find((p) => p.photo === v.match)
    assert.ok(p?.author && p.date && p.license && p.original && p.page)
    assert.equal(sha(fs.readFileSync('public/' + v.match)), p.resultSHA256)
    assert.ok(v.pose.every(Number.isFinite))
    assert.ok(pass(v.pose[0], v.pose[1]))
    assert.equal(v.pose[2], 1.7)
    assert.ok(locations.circus[i + 1].length >= 1)
    assert.notEqual(
      pic('visits/circus-' + (i + 1) + '.webp'),
      pic('visits/circus-' + (i + 1) + '-night.webp'),
    )
  }
  for (const s of t.stops) for (const night of ['', '-night']) pic(t.frame(s) + night + '.webp')
})
test('All five front doors have passable, bidirectional access by the aisle behind the ten columns', () => {
  for (const d of [-173, -156.2, -139.4, -122.6, -105.8]) {
    const path = [xy(40, -139.4)]
    for (let k = 1; k <= 220; k++) path.push(xy(40 - 0.05 * k, -139.4))
    const n = Math.ceil(Math.abs(d + 139.4) * 10)
    for (let k = 1; k <= n; k++) path.push(xy(29, -139.4 + ((d + 139.4) * k) / n))
    for (let k = 1; k <= 53; k++) path.push(xy(29 - 0.05 * k, d))
    for (const raw of [path, [...path].reverse()]) {
      let [x, z] = raw[0],
        y = ground(x, z)
      y = circusFloor(x, z, ground) ?? y
      for (const [X, Z] of raw.slice(1)) {
        const next = walkStep(x, z, y, X, Z)
        assert.notEqual(next, null, 'blocked aisle for ' + d)
        x = X
        z = Z
        y = next
      }
    }
  }
})
