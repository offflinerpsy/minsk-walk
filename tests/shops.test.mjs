import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, ground, project } from '../src/geo.js'
import { avenueElevation } from '../src/avenueBuildings.js'
import { shopGlassMesh } from '../src/avenueGlass.js'

const models = new Map()
for (const b of city.buildings) {
  const [id, rings, height] = b
  if (id !== 25434675 && id !== 25432666) continue
  const points = rings[0]
  for (let j = 0; j < points.length - 2; j += 2) {
    const [x, z, X, Z] = points.slice(j, j + 4)
    const w = Math.hypot(X - x, Z - z),
      u = (X - x) / w,
      v = (Z - z) / w
    const g = avenueElevation(id, w, u, v, height)
    if (!g) continue
    assert.equal(avenueElevation(id, w, -u, -v, height), null)
    assert.equal(avenueElevation(id, w + 1, u, v, height), null)
    assert.equal(models.has(g.name), false)
    g.updateMatrixWorld(true)
    models.set(g.name, { g, u, v, cx: (x + X) / 2, cz: (z + Z) / 2, base: ground(b.cx, b.cz) })
  }
}
test('Two avenue edges, finite geometry and a bounded display budget', () => {
  assert.deepEqual([...models.keys()].sort(), ['book-shop', 'central-market'])
  let triangles = 0,
    glasses = 0
  for (const { g } of models.values())
    g.traverse((m) => {
      if (!m.isMesh) return
      assert.ok(m.matrixWorld.elements.every(Number.isFinite))
      assert.ok(m.scale.toArray().every((n) => n > 0))
      const geo = m.geometry
      assert.ok(geo.attributes.position.array.every(Number.isFinite))
      assert.ok(geo.attributes.normal.array.every(Number.isFinite))
      triangles += (geo.index?.count ?? geo.attributes.position.count) / 3
      if (m.userData.showcasePane) glasses++
    })
  assert.equal(glasses, 26)
  assert.ok(triangles < 30000, 'shop triangles: ' + triangles)
})

test('Entrances stay at the mapped nodes, with steps above street level', () => {
  for (const [name, lat, lon] of [
    ['book-shop', 53.8994555, 27.5562138],
    ['central-market', 53.9010919, 27.5595168],
    ['central-market', 53.901465, 27.5602954],
  ]) {
    const { g, u, v, cx, cz, base } = models.get(name)
    const [a, b] = project(lat, lon)
    const offset = (cx - a) * u + (cz - b) * v
    // Measure the actual double door at this entrance, including its sill,
    // so moving its geometry or omitting either leaf breaks the test.
    const leaves = g.children.filter(
      (m) =>
        m.isMesh &&
        m.userData.avenueFinish === 248 &&
        m.geometry.type === 'PlaneGeometry' &&
        Math.abs(m.position.x - offset) < 1,
    )
    assert.equal(leaves.length, 2, name)
    const x = (leaves[0].position.x + leaves[1].position.x) / 2
    assert.ok(Math.hypot(cx - u * x - a, cz - v * x - b) < 0.25, name)
    const threshold = new T.Raycaster(
      new T.Vector3(x, 3, 0.17),
      new T.Vector3(0, -1, 0),
    ).intersectObject(g)[0]
    const rise = base + threshold.point.y - ground(a, b)
    assert.ok(rise > 0.19 && rise < 0.54, name + ' threshold ' + rise)
  }
})

test('An unobstructed ray reaches books and the café counter through the glazing', () => {
  for (const [name, x, y] of [
    ['book-shop', 2.2, 2.48],
    ['central-market', 5.86, 0.61 + 0.0145 * 5.86 + 0.02 + 1.01],
  ]) {
    const { g } = models.get(name)
    const ray = new T.Raycaster(new T.Vector3(x, y, 3), new T.Vector3(0, 0, -1))
    const hits = ray.intersectObject(g)
    assert.equal(hits[0].object.userData.showcasePane, true, name)
    assert.ok(
      hits.some((h) => h.point.z < -0.22 && h.point.z > -0.95),
      name + ' display is empty',
    )
    assert.ok(hits.at(-1).point.z < -1, name + ' missing back panel')
  }
})

test('The glass batch shares sky and clock phase and never writes depth', () => {
  const sky = { value: null },
    phase = { value: 0 }
  const mesh = shopGlassMesh(
    { positions: [0, 0, 0, 1, 0, 0, 1, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1] },
    sky,
    phase,
  )
  assert.equal(mesh.material.uniforms.phase, phase)
  assert.equal(mesh.material.uniforms.panorama, sky)
  assert.ok(mesh.material.transparent && !mesh.material.depthWrite && !mesh.castShadow)
  assert.equal(mesh.geometry.attributes.position.count, 3)
})
