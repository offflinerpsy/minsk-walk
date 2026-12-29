import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Raycaster, Vector3 } from 'three'
import { ground, city, pass, walkStep, project } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { installVianok } from '../src/additions/vianok-fountain.js'
import {
  atBasin,
  center,
  radius,
  ringPose,
  ringLength,
  loop,
  jetAngles,
  jet,
  nearFigures,
  figures,
  cameraViews,
  parkJoin,
  getWgs,
} from '../src/additions/vianok-layout.js'
test('park to bowl: exact captured road intersection; each direction and entire lip', () => {
  assert.ok(
    city.roads.filter((r) =>
      r[3].some((x, i) => i % 2 === 0 && x === parkJoin[0] && r[3][i + 1] === parkJoin[1]),
    ).length >= 2,
  )
  assert.deepEqual(ringPose(0).slice(0, 2), parkJoin)
  assert.deepEqual(ringPose(ringLength).slice(0, 2), parkJoin)
  for (const dir of [1, -1]) {
    let prev = ringPose(dir === 1 ? 0 : ringLength)
    for (let i = 0; i <= 2000; i++) {
      const p = ringPose(((dir === 1 ? i : 2000 - i) / 2000) * ringLength),
        floor = ground(...prev)
      assert.ok(pass(...p))
      const next = walkStep(...prev.slice(0, 2), floor, ...p.slice(0, 2))
      assert.notEqual(next, null)
      assert.ok(Math.abs(next - floor) < 0.01)
      prev = p
    }
  }
  for (let i = 0; i < 720; i++) {
    let a = (i * Math.PI) / 360,
      pt = (r) => [center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)]
    assert.ok(pass(...pt(radius + 0.35)))
    assert.ok(!pass(...pt(radius + 0.13)))
    assert.equal(
      walkStep(...pt(radius + 0.35), ground(...pt(radius + 0.35)), ...pt(radius + 0.13)),
      null,
    )
  }
  for (const [, p] of cameraViews) {
    assert.ok(pass(...p))
    assert.ok(Math.hypot(...project(...getWgs(p)).map((x, i) => x - p[i])) < 1e-7)
  }
})
test('every jet sample misses both bronzes and returns inside the bowl', () => {
  for (const a of jetAngles)
    for (let i = 0; i <= 100; i++) {
      const p = jet(a, i / 100)
      assert.ok(Math.hypot(p[0], p[2]) < radius - 0.4)
      assert.ok(!nearFigures(p[0], p[2], 1.5))
    }
  assert.ok(jetAngles.length > 50)
  let signs = cameraViews.slice(2, 4).map(([, p]) => {
    const [a, b] = figures
    return Math.sign(
      Math.hypot(p[0] - center[0] - a[0], p[1] - center[1] - a[1]) -
        Math.hypot(p[0] - center[0] - b[0], p[1] - center[1] - b[1]),
    )
  })
  assert.notEqual(signs[0], signs[1])
})
test('stopping jets keeps the basin, poses, water and projected reflection in low-quality mode', () => {
  const scene = new Scene(),
    f = installVianok(scene, ground, [null, null])
  const cam = { position: { x: center[0], z: center[1] } }
  const jetObj = f.group.children.find((o) => o.isPoints)
  for (const v of [true, false]) {
    f.set(v)
    f.tick(cam, 600, 2, 1, 2)
    assert.equal(jetObj.visible, v)
    assert.equal(
      jetObj.geometry.drawRange.count,
      Math.ceil(jetObj.geometry.attributes.position.count / 2),
    )
    assert.equal(f.group.children.find((o) => o.isLineSegments).visible, false)
    assert.equal(f.group.children.filter((o) => o.isMesh && !o.visible).length, 0)
  }
  assert.deepEqual(
    visitFor('vianok-fountain').views.map((s) => s.pose),
    cameraViews.map((s) => s[1]),
  )
})

test('top of the real final coping is front-facing all around; skirt is below terrain', () => {
  const scene = new Scene(),
    f = installVianok(scene, ground, [null, null])
  scene.updateMatrixWorld(true)
  const stone = f.group.children[0],
    waterY = ground(...center) + 0.36
  for (let i = 0; i < 360; i++) {
    const a = (i * Math.PI) / 180,
      x = center[0] + (radius - 0.22) * Math.cos(a),
      z = center[1] + (radius - 0.22) * Math.sin(a)
    const hit = new Raycaster(new Vector3(x, waterY + 2, z), new Vector3(0, -1, 0)).intersectObject(
      stone,
    )[0]
    assert.ok(
      hit && hit.point.y > waterY + 0.13 && hit.face.normal.y > 0.8,
      'coping top absent at ' + i,
    )
    const terrain = ground(x, z)
    assert.ok(terrain > ground(...center) - 0.29 && terrain < hit.point.y, 'seam ' + i)
  }
})

test('RU/BE aliases and radius follow the independently retained OSM node geometry', async () => {
  const { readFileSync } = await import('node:fs')
  const j = JSON.parse(readFileSync(new URL('../docs/proof-77/osm-way.json', import.meta.url)))
  assert.equal(j.way.id, 487106827)
  assert.deepEqual([j.way.tags['name:ru'], j.way.tags['name:be']], ['Венок', 'Вянок'])
  const ids = new Set(j.way.nodes)
  assert.equal(ids.size, j.geometry.length)
  for (const n of j.geometry) {
    assert.ok(ids.has(n.id))
    const [x, z] = project(n.lat, n.lon)
    assert.ok(Math.abs(Math.hypot(x - center[0], z - center[1]) - radius) < 0.15)
  }
  const pool = city.pools
    .map(([p]) => p)
    .find(
      (p) =>
        p.length === j.way.nodes.length * 2 && p.every((v, i) => Math.abs(v - center[i % 2]) < 10),
    )
  assert.ok(pool)
  for (const n of j.geometry) {
    const [a, b] = project(n.lat, n.lon)
    let best = Infinity
    for (let i = 0; i < pool.length; i += 2)
      best = Math.min(best, Math.hypot(pool[i] - a, pool[i + 1] - b))
    assert.ok(best < 0.11, best)
  }
})
