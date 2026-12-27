// node tools/check-walk.mjs. Check each linear shot, not the cuts between shots.
import assert from 'node:assert/strict'
import { Box3, Triangle, Vector3 } from 'three'
import { city, edge, ground, houseAt, pass, surface } from '../src/geo.js'
import { stationModels } from '../src/station.js'
import { poseAt, shots } from '../src/square.js'

const seconds = 10,
  hz = 30,
  steps = seconds * hz,
  radius = 0.25
// Kind 0 also includes cycleways. The square uses confirmed OSM sidewalks
// 475451618 and 168037095. This test is for geometry only, not access rights.
const paths = city.roads.filter(([kind]) => kind <= 1)
const models = stationModels.map(({ make }) => {
  const g = make()
  g.position.y = ground(g.position.x, g.position.z)
  g.updateMatrixWorld(true)
  return g
})

// Isolate only triangles near the shot. Actual towers and canopies may
// protrude beyond the imported footprints or their estimated heights.
function nearbyFaces(box) {
  const faces = [],
    tri = new Triangle(),
    bounds = new Box3()
  for (const model of models)
    model.traverse((mesh) => {
      if (!mesh.isMesh) return
      const {
        index,
        attributes: { position },
      } = mesh.geometry
      const read = (v, i) =>
        v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld)
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        read(tri.a, i)
        read(tri.b, i + 1)
        read(tri.c, i + 2)
        bounds.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
        if (box.intersectsBox(bounds)) faces.push(tri.clone())
      }
    })
  return faces
}

function check(shot) {
  const air = !!shot.air
  const track = Array.from({ length: steps + 1 }, (_, i) => {
    const pose = poseAt(shot, i / steps)
    assert.ok(pose.length === 6 && pose.every(Number.isFinite), shot.id + ' invalid pose ' + i)
    const [x, z, h] = pose
    if (!air) assert.ok(Math.abs(h - 1.77) < 0.01, shot.id + ' incorrect eye height')
    return new Vector3(x, surface(x, z) + h, z)
  })
  const box = new Box3().setFromPoints(track).expandByScalar(radius)
  const triangles = nearbyFaces(box),
    closest = new Vector3()
  const segments = []
  if (!air)
    for (const [, width, , p] of paths) {
      for (let i = 2; i < p.length; i += 2) {
        const a = p[i - 2],
          b = p[i - 1],
          u = p[i],
          v = p[i + 1]
        if (
          Math.max(a, u) < box.min.x - width ||
          Math.min(a, u) > box.max.x + width ||
          Math.max(b, v) < box.min.z - width ||
          Math.min(b, v) > box.max.z + width
        )
          continue
        segments.push({ a, b, dx: u - a, dz: v - b, margin: Math.min(1, width / 2 - radius) })
      }
    }
  let slow = Infinity,
    fast = 0,
    drift = 0
  for (const [i, pos] of track.entries()) {
    const { x, y, z } = pos
    const where = shot.id + ' ' + (i / hz).toFixed(2) + 's [' + x.toFixed(2) + ', ' + z.toFixed(2) + ']'
    if (i) {
      const speed = pos.distanceTo(track[i - 1]) * hz
      slow = Math.min(speed, slow)
      fast = Math.max(speed, fast)
      // Camera direction is independent of translation. Bound 3D travel speed in m/s.
      assert.ok(
        speed >= (air ? 0.2 : 0.8) && speed <= (air ? 4 : 1.8),
        where + ' speed ' + speed.toFixed(2) + ' m/s',
      )
    }
    for (let j = 0; j <= 8; j++) {
      const a = (Math.PI * j) / 4,
        r = j ? radius : 0,
        X = x + r * Math.cos(a),
        Z = z + r * Math.sin(a)
      if (air) {
        const building = houseAt(X, Z)
        assert.ok(
          Math.max(Math.abs(X), Math.abs(Z)) < edge && y > surface(X, Z) + radius + (building?.[2] ?? 0),
          where + ' aerial obstruction ' + (building?.[0] ?? 'ground'),
        )
      } else assert.ok(pass(X, Z), where + ' blocked ground or water')
    }
    for (const tri of triangles)
      assert.ok(
        tri.closestPointToPoint(pos, closest).distanceTo(pos) > radius,
        where + ' station mesh collision',
      )
    if (air) continue
    let nearest = Infinity,
      inside = false
    for (const { a, b, dx, dz, margin } of segments) {
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
      const d = Math.hypot(x - a - t * dx, z - b - t * dz)
      nearest = Math.min(nearest, d)
      if (d <= margin) inside = true
    }
    assert.ok(inside, where + ' outside walking corridor, nearest axis ' + nearest.toFixed(2) + ' m')
    drift = Math.max(drift, nearest)
  }
  console.log(
    shot.id,
    air ? 'air' : 'walk',
    track.length + ' samples',
    slow.toFixed(3) + '–' + fast.toFixed(3) + ' m/s',
    air ? '' : 'max offset ' + drift.toFixed(3) + ' m',
  )
}
assert.ok(shots.length, 'No shots')
for (const shot of shots) check(shot)
