import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import hall from '../data/visit-town-hall.json' with { type: 'json' }
import { landmark } from '../src/landmarks.js'
import { blockedSurface, ground, pass } from '../src/geo.js'

const model = landmark('hall')
model.position.set(-58.54, ground(-58.54, 382.75), 382.75)
model.rotation.y = -2.66965
model.updateMatrixWorld(true)

test('City Hall retains the 32 m tower, four dials and three Ionic porticoes within its static mesh budget', () => {
  const size = new T.Box3().setFromObject(model).getSize(new T.Vector3())
  assert.ok(Math.abs(size.y - 32) < 0.05)
  for (const [name, n] of [
    ['hall-clock', 4],
    ['hall-crest', 1],
    ['hall-rear-tower-window', 1],
    ['hall-side-tower-window', 2],
    ['ionic-capital', 12],
    ['hall-poster', 2],
  ]) {
    assert.equal(model.getObjectsByProperty('name', name).length, n)
  }
  let triangles = 0
  model.traverse((o) => {
    if (!o.isMesh) return
    const { position, normal } = o.geometry.attributes
    assert.equal(position.count, normal.count)
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
    triangles += (o.geometry.index?.count ?? position.count) / 3
  })
  assert.ok(triangles < 42000)
})

test('Each visit frames its subject without an intervening column or roof', () => {
  const eyes = (x, z, h) => new T.Vector3(x, ground(x, z) + h, z)
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.18, 1370)
  const sight = (u, y, w, name) => {
    const target = model.localToWorld(new T.Vector3(u, y, w))
    const projected = target.clone().project(camera)
    assert.ok(Math.abs(projected.x) < 0.95 && Math.abs(projected.y) < 0.95 && Math.abs(projected.z) < 1)
    const ray = new T.Raycaster(camera.position, target.clone().sub(camera.position).normalize())
    const hit = ray.intersectObject(model)[0]
    assert.ok(hit && hit.point.distanceTo(target) < 0.3)
    if (name) assert.equal(hit.object.parent.name, name)
  }
  assert.equal(hall.views.length, 4)
  hall.views.forEach(({ pose: [x, z, h, a, b, t] }, index) => {
    assert.ok(pass(x, z) && !blockedSurface(x, z))
    camera.position.copy(eyes(x, z, h))
    camera.lookAt(eyes(a, b, t))
    camera.updateMatrixWorld(true)
    if (index === 0 || index === 3) sight(0, 31.9, 4.72)
    if (index === 0) sight(0, 11, 11.6)
    if (index === 1) {
      sight(0, 1.56, 9.28)
      for (const side of [-1, 1]) sight(side * 4.08, 1.8, 9.35, 'hall-poster')
    }
    if (index === 2) {
      sight(0, 20.31, 8, 'hall-crest')
      sight(0, 24.26, 8, 'hall-clock')
    }
  })
})

test('City Hall pairs a historical drawing with modern photographs, museum notes and a timed TV chapter', () => {
  assert.equal(hall.id, 'town-hall')
  assert.equal(new Set(hall.photos.map((p) => p.year)).size, 3)
  assert.ok(hall.photos.some((p) => p.year === 1800))
  for (const p of hall.photos) {
    assert.equal(p.photo, 'gallery/' + p.id + '.jpg')
    assert.ok(p.credit && p.license && p.alt && p.caption)
    assert.equal(new URL(p.source).host, 'commons.wikimedia.org')
    assert.equal(new URL(p.licenseUrl).protocol, 'https:')
    const jpg = readFileSync('public/' + p.photo)
    assert.equal(jpg.readUInt16BE(0), 0xffd8)
    assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9)
  }
  for (const c of hall.chapters) assert.equal(new URL(hall.sources[c.source].url).protocol, 'https:')
  assert.ok(hall.sources.some((s) => new URL(s.url).hostname === 'minskmuseum.by'))
  assert.equal(new URL(hall.videos[0].url).searchParams.get('t'), '371s')
})
