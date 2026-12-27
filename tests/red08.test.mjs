import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import visit from '../data/visit-red-church.json' with { type: 'json' }
import { avenueModels } from '../src/avenue.js'
import { ground, pass } from '../src/geo.js'

const church = avenueModels.find((m) => m.id === visit.id).make()
church.position.y = ground(church.position.x, church.position.z)
church.updateMatrixWorld(true)
const nave = church.getObjectByName('red-nave')

test('All four exterior views have a sightline to the church from outside its collision volume', () => {
  const outside = visit.views.filter((v) => !v.interior)
  assert.equal(outside.length, 4)
  for (const {
    pose: [x, z, h, tx, tz, th],
    title,
  } of outside) {
    assert.ok(pass(x, z), title)
    const eye = new T.Vector3(x, ground(x, z) + h, z)
    const target = new T.Vector3(tx, ground(tx, tz) + th, tz)
    const [hit] = new T.Raycaster(eye, target.sub(eye).normalize()).intersectObject(church, true)
    assert.ok(hit && hit.distance > 3, title)
    assert.notEqual(hit.object.parent.name, 'red-nave', title)
  }
})

test('The fixed camera in the central aisle can see the entrance rose, vault and sanctuary', () => {
  const views = visit.views.filter((v) => v.interior)
  assert.equal(views.length, 2)
  assert.deepEqual(views[0].pose.slice(0, 3), views[1].pose.slice(0, 3))
  assert.match(views[1].detail, /Реконструкция/)
  assert.match(views[0].detail, /Реконструкция/)
  const [x, z, h] = views[0].pose
  assert.equal(pass(x, z), false)
  const eye = new T.Vector3(x, ground(x, z) + h, z)
  function first(dx, dy, dz) {
    const d = new T.Vector3(dx, dy, dz).applyQuaternion(church.quaternion).normalize()
    const [hit] = new T.Raycaster(eye, d).intersectObject(church, true)
    assert.equal(hit?.object.parent.name, 'red-nave')
    return hit
  }
  assert.ok(Math.abs(first(0, -1, 0).distance - 1.76) < 0.01)
  const rose = first(0, 0.45, 1)
  assert.equal(rose.object.userData.avenueFinish, 242)
  assert.ok(rose.distance > 23)
  assert.equal(first(0, 1, 0).object.userData.avenueFinish, 243)
  assert.ok(first(0, 0, -1).distance > 8)
  for (const s of [-1, 1]) assert.ok(first(s, 0, 0).distance > 4)
})

test('Nave uses finite geometry and the four finishes supported by the landmark shader', () => {
  const finishes = new Set()
  let triangles = 0
  for (const { geometry, userData } of nave.children) {
    const { position, normal } = geometry.attributes
    assert.equal(position.count, normal.count)
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
    triangles += (geometry.index?.count ?? position.count) / 3
    finishes.add(userData.avenueFinish)
  }
  assert.deepEqual(finishes, new Set([241, 242, 243, 244]))
  assert.ok(triangles < 10000, triangles + ' triangles')
})

test('Archive image and both nave photos are local JPEGs with their individual credits', () => {
  assert.deepEqual(visit.photos.map((p) => p.year).sort(), [1910, 2016, 2022])
  for (const { photo, credit, license, licenseUrl, source } of visit.photos) {
    const data = readFileSync(new URL('../public/' + photo, import.meta.url))
    assert.equal(data.readUInt16BE(0), 0xffd8)
    assert.equal(data.readUInt16BE(data.length - 2), 0xffd9)
    assert.ok(credit && license)
    assert.equal(new URL(licenseUrl).hostname, 'creativecommons.org')
    assert.equal(new URL(source).hostname, 'commons.wikimedia.org')
  }
  for (const { source } of visit.chapters)
    assert.equal(new URL(visit.sources[source].url).protocol, 'https:')
  assert.ok(visit.videos.some((v) => new URL(v.url).searchParams.get('v') === 'O6TkBZrCvZ8'))
})
