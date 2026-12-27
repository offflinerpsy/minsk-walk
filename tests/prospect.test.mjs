import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, points, ground, edge, R, samples, pass, houseAt } from '../src/geo.js'
import { prospect } from '../src/prospect.js'
import { views } from '../src/views.js'
import heights from '../data/heights.json' with { type: 'json' }

// Each outer contour of a multipolygon has its own record with the same OSM ID.
const buildings = Map.groupBy(city.buildings, ([id]) => id)
const finite = (a) => a.every(Number.isFinite)
const bit = (n) => n === 0 || n === 1

test('Every replacement resolves to mapped geometry and belongs to one scene', () => {
  assert.ok(prospect.length)
  assert.equal(new Set(prospect.map((m) => m.id)).size, prospect.length)
  const owners = new Map()
  for (const { id, skip, make } of prospect) {
    assert.match(id, /^[a-z0-9-]+$/)
    assert.equal(typeof make, 'function', id)
    assert.ok(Array.isArray(skip), id)
    for (const osm of skip) {
      assert.ok(Number.isSafeInteger(osm) && buildings.has(osm), `${id} missing OSM ${osm}`)
      assert.ok(!owners.has(osm), `${id} and ${owners.get(osm)} both replace OSM ${osm}`)
      owners.set(osm, id)
    }
  }
  assert.ok(owners.size)
})

for (const { id, make, skip, view } of prospect) {
  test(`${id} has a georeferenced stop and two valid cameras`, () => {
    const stop = points.find((p) => p.id === id)
    assert.ok(stop?.district?.trim(), id)
    assert.deepEqual(views[id], view)
    assert.ok(Array.isArray(view) && view.length === 9 && finite(view))
    const [x, z, h, tx, tz, aim, u, v, gaze] = view
    for (const [a, b] of [
      [x, z],
      [tx, tz],
      [u, v],
    ]) {
      assert.ok(Math.max(Math.abs(a), Math.abs(b)) < edge && Number.isFinite(ground(a, b)))
    }
    assert.ok(Math.hypot(tx - stop.x, tz - stop.z) < 65, 'target too far from the stop')
    assert.ok(h > (houseAt(x, z)?.[2] ?? 0) && h < 350, 'aerial camera height')
    assert.ok(aim > 0 && aim < h && gaze > 0 && gaze < 100)
    assert.ok(Math.hypot(tx - x, tz - z) > 1)
    assert.ok(pass(u, v) && Math.hypot(tx - u, tz - v) > 1, 'pedestrian camera')
  })

  test(`${id} has finite triangles near the replaced footprints`, () => {
    const model = make()
    assert.ok(model?.isObject3D)
    const { x, z } = model.position
    model.position.y = ground(x, z)
    model.updateMatrixWorld(true)
    let triangles = 0
    const checked = new Set()
    model.traverse((o) => {
      if (!o.isMesh) return
      assert.ok(finite(o.matrixWorld.elements), 'non-finite transform')
      const g = o.geometry
      if (checked.has(g)) return
      checked.add(g)
      const { position, normal } = g.attributes
      assert.ok(position?.count > 0 && normal?.count === position.count)
      assert.ok(finite(position.array) && finite(normal.array))
      const count = g.index?.count ?? position.count
      assert.ok(count > 0 && count % 3 === 0)
      if (g.index) assert.ok(g.index.array.every((i) => i >= 0 && i < position.count))
      triangles += count / 3
    })
    assert.ok(triangles > 0)
    const bounds = new T.Box3().setFromObject(model, true)
    const size = bounds.getSize(new T.Vector3())
    assert.ok(finite([...bounds.min, ...bounds.max]))
    assert.ok(size.x > 2 && size.z > 2 && size.x < 600 && size.z < 600)
    assert.ok(size.y > 3 && size.y < 200 && bounds.max.y > ground(x, z))
    const footprint = new T.Box2(
      new T.Vector2(bounds.min.x, bounds.min.z),
      new T.Vector2(bounds.max.x, bounds.max.z),
    )
    assert.ok(footprint.distanceToPoint(new T.Vector2(view[3], view[4])) < 25, 'camera misses model')
    for (const osm of skip) {
      for (const { cx, cz } of buildings.get(osm)) {
        assert.ok(footprint.distanceToPoint(new T.Vector2(cx, cz)) < 10, `misplaced OSM ${osm}`)
      }
    }
  })
}

function line(path, limit = R) {
  assert.ok(path.length >= 4 && path.length % 2 === 0)
  assert.ok(path.every((v) => Number.isFinite(v) && Math.abs(v) <= limit))
  assert.ok(
    path.some((v, i) => v !== path[i % 2]),
    'collapsed polyline',
  )
}

test('Building tags, outlines, roof skeletons and surface polygons are well formed', () => {
  for (const [osm, rings, height, levels, old, roof, address, tags] of city.buildings) {
    assert.ok(Number.isSafeInteger(osm) && osm > 0 && rings.length)
    assert.ok(Number.isFinite(height) && height > 0 && Number.isInteger(levels) && levels > 0)
    assert.ok(bit(old) && typeof address === 'string' && tags.kind.trim())
    for (const key of ['roof', 'paint', 'material']) {
      if (key in tags) assert.ok(typeof tags[key] === 'string' && tags[key].trim(), `${osm} ${key}`)
    }
    if (!roof) continue
    const [vertices, faces] = roof
    assert.ok(vertices.length && faces.length)
    for (const p of vertices) assert.ok(p.length === 3 && finite(p) && p[2] >= 0)
    for (const f of faces) {
      assert.ok(f.length >= 3 && f.every((i) => Number.isInteger(i) && i >= 0 && i < vertices.length))
    }
  }
  // Building outlines are kept whole even if a corner extends outside the map.
  const footprints = city.buildings.map((b) => b[1])
  for (const layer of [footprints, city.paved, city.grass, city.water, city.pools]) {
    assert.ok(layer.length)
    for (const polygon of layer) {
      assert.ok(polygon.length)
      for (const p of polygon) {
        line(p, layer === footprints ? Infinity : R)
        assert.ok(p.length >= 8 && p[0] === p.at(-2) && p[1] === p.at(-1))
      }
    }
  }
})

test('Street markings, crossings and rail lines use local metre coordinates', () => {
  let marked = false
  for (const [k, width, bridge, p, name, lanes, oneWay] of city.roads) {
    line(p)
    assert.ok(Number.isInteger(k) && k >= 0 && k <= 4)
    assert.ok(Number.isFinite(width) && width <= 25 && width > 0)
    assert.ok(bit(bridge) && bit(oneWay) && Number.isInteger(lanes) && lanes >= 0)
    assert.equal(typeof name, 'string')
    if (k === 4 && /независимост|незалежнасц/i.test(name) && lanes >= 2) marked = true
  }
  assert.ok(marked, 'missing lane metadata on Independence Avenue')
  assert.ok(city.crossings.length)
  for (const p of city.crossings)
    assert.ok(p.length === 2 && finite(p) && p.every((n) => Math.abs(n) <= R))
  const station = points.find((p) => p.id === 'station')
  let nearby = false
  for (const p of city.rails) {
    line(p)
    for (let i = 0; i < p.length; i += 2) {
      if (Math.hypot(p[i] - station.x, p[i + 1] - station.z) < 150) nearby = true
    }
  }
  assert.ok(nearby, 'missing tracks at Minsk-Passenger')
})

test('Terrain uses the full square grid and bilinear interpolation in metres', () => {
  assert.ok(Number.isInteger(samples) && samples > 2 && heights.length === samples ** 2)
  assert.ok(finite(heights))
  const step = (2 * R) / (samples - 1)
  for (const u of [0, 0.23, 0.5, 0.79, 0.99]) {
    const col = Math.floor(u * (samples - 1)),
      row = Math.floor((1 - u) * (samples - 2))
    const i = row * samples + col
    const mean = (heights[i] + heights[i + 1] + heights[i + samples] + heights[i + samples + 1]) / 40
    assert.ok(Math.abs(ground((col + 0.5) * step - R, (row + 0.5) * step - R) - mean) < 1e-6)
  }
})
