import test from 'node:test'
import assert from 'node:assert/strict'
import { passages, underpassPaths, underpassFloor, walkStep, surface, landing } from '../src/geo.js'
import { halfWidth } from '../src/underpasses.js'

function walk(way, level = underpassFloor, step = 0.36) {
  let [x, z] = way[0],
    y = surface(x, z),
    depth = 0
  for (const [a, b] of way.slice(1)) {
    const n = Math.ceil(Math.hypot(a - x, b - z) / step)
    for (let i = 0; i < n; i++) {
      const X = x + (a - x) / (n - i),
        Z = z + (b - z) / (n - i)
      const Y = walkStep(x, z, y, X, Z)
      assert.notEqual(Y, null, `blocked at ${x},${z} → ${X},${Z}`)
      assert.ok(Math.abs(Y - y) < (step <= 0.11 ? 0.18 : 0.35))
      assert.ok(Math.abs(Y - level(X, Z)) < 0.005)
      depth = Math.max(depth, surface(X, Z) - Y)
      x = X
      z = Z
      y = Y
    }
  }
  assert.equal(y, surface(x, z))
  return depth
}

for (const [id, p] of Object.entries(underpassPaths))
  test(`${id} descends, traverses and climbs in both directions`, () => {
    for (const step of [0.36, 0.11])
      for (const way of [p, p.slice().reverse()]) assert.ok(walk(way, underpassFloor, step) > 4)
  })

test('street and tunnel retain distinct heights and solid walls', () => {
  for (const c of passages) {
    const d = c.down + 2.4
    assert.equal(walk([c.xy(d, -4), c.xy(d, 4)], surface), 0)
    for (const s of c.stairs) {
      const mid = s.edge + (s.sign * s.run) / 2
      for (const sign of [-1, 1]) {
        const p = c.xy(mid, (halfWidth - 0.3) * sign),
          q = c.xy(mid, (halfWidth - 0.1) * sign)
        assert.equal(walkStep(...p, underpassFloor(...p), ...q), null)
        const outside = c.xy(mid, (halfWidth + 0.6) * sign)
        assert.equal(
          walkStep(...outside, surface(...outside), ...c.xy(mid, (halfWidth + 0.32) * sign)),
          null,
        )
      }
      const point = c.xy(mid)
      assert.notDeepEqual(landing(...point), point)
    }
  }
})

test('all branches of the GUM junction can be reached on foot', () => {
  const { gum, avenue, lenina } = underpassPaths
  const route = [...gum.slice(0, 4), avenue[4], ...lenina.slice(4)]
  assert.ok(walk(route) > 4)
  assert.ok(walk(route.reverse()) > 4)
})

test('OSM stair counts, unbroken landings and ramp rails', () => {
  const counts = new Map([
    [253492984, 38],
    [160913411, 40],
    [53039877, 31],
    [28473428, 30],
    [281771022, 28],
  ])
  const ramps = new Set([253492984, 160913411, 53039877, 28473428, 109372948, 25444973])
  const stairs = passages.flatMap((p) => p.stairs)
  assert.equal(stairs.length, 9)
  for (const s of stairs) {
    if (counts.has(s.way)) assert.equal(s.count, counts.get(s.way))
    assert.equal(Boolean(s.ramp), ramps.has(s.way))
    assert.ok(Math.abs(s.depth(s.count) - s.run) < 1e-6)
    assert.ok(Math.abs(s.height(s.depth(s.split)) - s.height(s.depth(s.split + 1) - s.tread)) < 1e-6)
  }
})

test('terrain actually opens over each stair and retains the street above the halls', async () => {
  const T = await import('three')
  const { R, samples, ground } = await import('../src/geo.js')
  const { cutStairs } = await import('../src/underpassTerrain.js')
  const g = new T.PlaneGeometry(2 * R, 2 * R, samples - 1, samples - 1).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
  const old = g.index.count
  cutStairs(g)
  assert.ok(g.index.count - old < old * 0.005)
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial())
  function covered([x, z]) {
    const ray = new T.Raycaster(new T.Vector3(x, 40, z), new T.Vector3(0, -1, 0))
    return ray.intersectObject(mesh).length > 0
  }
  for (const c of passages) {
    assert.ok(covered(c.xy((c.down + c.length - c.up) / 2)))
    for (const s of c.stairs) {
      for (const part of [0.05, 0.47, 0.95]) {
        const d = s.edge + s.sign * part * s.run
        assert.equal(covered(c.xy(d)), false, `stair ${s.way}`)
      }
      assert.ok(covered(c.xy(s.edge + s.sign * s.run * 0.5, halfWidth + 0.12)))
    }
  }
})
