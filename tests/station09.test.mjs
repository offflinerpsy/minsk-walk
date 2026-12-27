import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DoubleSide, Raycaster, Vector3 } from 'three'
import { stationModels } from '../src/station.js'
import { ground, pass } from '../src/geo.js'
import visit from '../data/visit-station.json' with { type: 'json' }

const station = stationModels.find((s) => s.id === 'station').make()
const hall = station.getObjectByName('station-hall')
station.position.y = ground(station.position.x, station.position.z)
station.updateMatrixWorld(true)
// The landmark batch uses DoubleSide; exercise both sides of every surface.
station.traverse((o) => {
  if (o.isMesh) o.material.side = DoubleSide
})
const at = (x, z, h) => new Vector3(x, ground(x, z) + h, z)
function sight({ pose }) {
  const eye = at(...pose)
  return new Raycaster(
    eye,
    at(...pose.slice(3))
      .sub(eye)
      .normalize(),
  ).intersectObject(station, true)[0]
}
const outside = visit.views.filter((v) => !v.interior)
const inside = visit.views.filter((v) => v.interior)
test('The station facade, portal and roof occlude the interior from the square', () => {
  assert.ok(outside.length >= 3)
  for (const v of outside) {
    const [x, z, h] = v.pose
    if (h <= 5) assert.ok(pass(x, z), v.title)
    assert.equal(sight(v)?.object.parent, station, v.title)
  }
})
test('The visitor stands on the atrium floor and sees stairs, trusses and departures', () => {
  assert.ok(inside.length >= 3)
  const eye = at(...inside[0].pose)
  assert.equal(pass(eye.x, eye.z), false)
  const cast = (dir) => new Raycaster(eye, dir).intersectObject(station, true)[0]
  const floor = cast(new Vector3(0, -1, 0))
  assert.ok(Math.abs(floor.distance - 1.77) < 0.01)
  assert.equal(floor.object.userData.avenueFinish, 236)
  // The old canopy had a vertical face through the overhead trusses.
  for (let x = -15; x < 17; x += 3) {
    const target = station.localToWorld(new Vector3(x, 13.4, 4.53))
    assert.equal(cast(target.sub(eye).normalize())?.object.parent, hall)
  }
  for (const v of inside) {
    assert.deepEqual(v.pose.slice(0, 3), inside[0].pose.slice(0, 3))
    assert.match(v.detail, /Реконструкция/)
    assert.equal(sight(v)?.object.parent, hall, v.title)
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    const hit = cast(new Vector3(Math.sin(a), 0, Math.cos(a)))
    assert.equal(hit?.object.parent, hall)
    assert.ok(hit.distance > 1.2)
  }
})
test('The station interior stays within the shared geometry and surface budget', () => {
  const codes = new Set()
  let triangles = 0
  for (const mesh of hall.children) {
    const { position, normal } = mesh.geometry.attributes
    assert.equal(position.count, normal.count)
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
    triangles += mesh.geometry.index.count / 3
    codes.add(mesh.userData.avenueFinish)
  }
  assert.deepEqual([...codes].sort(), [235, 236, 237, 238, 239, 240])
  assert.ok(triangles < 25000, 'atrium mesh budget')
})
