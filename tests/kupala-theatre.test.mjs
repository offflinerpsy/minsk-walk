import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import {
  city,
  ground,
  surface,
  pass,
  project,
  walkStep,
  wet,
} from '../src/geo.js'
import { kupalaTrail as trail } from '../src/trail.js'
import {
  kupalaOrigin,
  kupalaParts,
  kupalaSteps,
  fromKupala,
  toKupala,
} from '../src/kupalaGround.js'
import {
  makeKupalaTheatre,
  kupalaTheatre,
} from '../src/additions/kupala-theatre.js'
import { visitFor, pairedView } from '../src/visitData.js'
import { locations, stillLens, projectSpot } from '../src/visitSpots.js'
import { Box3, Raycaster, Vector3 } from 'three'
const e = JSON.parse(
  gunzipSync(readFileSync('docs/evidence/kupala-theatre/osm-survey.json.gz')),
).elements
const nodes = new Map(e.filter((x) => x.type === 'node').map((x) => [x.id, x]))
const ways = new Map(e.filter((x) => x.type === 'way').map((x) => [x.id, x]))
const xy = (id) => {
  const node = nodes.get(id)
  return project(node.lat, node.lon)
}
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const trace = (a, b) => {
  let blocked = 0,
    step = 0,
    y = surface(...a),
    p = a
  const N = Math.ceil(d(a, b) / 0.05)
  for (let i = 1; i <= N; i++) {
    const q = a.map((x, j) => x + ((b[j] - x) * i) / N),
      h = walkStep(...p, y, ...q)
    if (h == null) blocked++
    else {
      step = Math.max(step, Math.abs(h - y))
      y = h
    }
    assert.ok(!wet(...q))
    p = q
  }
  return { step, blocked }
}
test('Independent OSM handoff, wing and main door at exact map provenance', () => {
  assert.ok(d(trail.path[0], xy(457364563)) < 0.00003)
  assert.equal(ways.get(382864840).nodes.at(-1), 457364563)
  assert.ok(ways.get(38617865).nodes.includes(457364563))
  assert.ok(ways.get(261703254).nodes.includes(457364574))
  assert.ok(ways.get(396836616).nodes.includes(5168750670))
  assert.deepEqual(ways.get(532685997).nodes, [5168750669, 5168750670])
  assert.notDeepEqual(xy(5168750669), xy(5168750668))
  assert.ok(d(trail.path.at(-1), xy(5168750669)) < 0.7)
  assert.ok(trail.length > 98 && trail.length < 99)
  assert.equal(trail.exactReturn, true)
})
test('Walk through both sides of each turn on public pavement; close before doors; no shortcut', () => {
  for (const dir of [-1, 1])
    for (const offset of [-0.31, 0, 0.31]) {
      const path = dir < 0 ? [...trail.path].reverse() : trail.path
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i],
          l = d(a, b),
          u = (b[1] - a[1]) / l,
          v = (a[0] - b[0]) / l
        const m = trace(
          [a[0] + offset * u, a[1] + offset * v],
          [b[0] + offset * u, b[1] + offset * v],
        )
        assert.equal(m.blocked, 0)
        assert.ok(m.step < 0.17)
      }
    }
  for (const x of [-1.05, -0.53, 0, 0.53, 1.05]) {
    assert.ok(pass(...fromKupala(x, 0.3)))
    assert.ok(!pass(...fromKupala(x, -0.11)))
  }
  // Camera-width pass cannot enter the measured projecting facade fittings.
  for (const u of [-1.6, -1.48, -1.23, 1.23, 1.48, 1.6]) {
    assert.ok(!pass(...fromKupala(u, 0.39)))
    assert.ok(pass(...fromKupala(u, 0.45)))
  }
  assert.ok(pass(...fromKupala(0, 0.30)))
  assert.ok(!pass(...fromKupala(0, -19)))
})
test('Model uses only the theatre parts; actual 3D rises agree with walking surface across treads', () => {
  assert.deepEqual(
    city.buildings
      .filter((v) => kupalaTheatre.skip.includes(v[0]))
      .map((v) => v[0]),
    [25327619],
  )
  assert.ok(city.buildings.some((v) => v[0] === 38613542))
  assert.ok(!kupalaTheatre.skip.includes(38613542))
  assert.equal(kupalaParts[401636925].levels, '5')
  const world = makeKupalaTheatre()
  world.position.y = ground(...kupalaOrigin)
  world.updateMatrixWorld(true)
  const box = new Box3().setFromObject(world)
  assert.ok(
    box.max.y - world.position.y > 21.9 && box.max.y - world.position.y < 22.1,
  )
  const treads = []
  world.traverse((n) => {
    if (n.name === 'tread-top') treads.push(n)
  })
  const r = new Raycaster()
  for (const t of kupalaSteps)
    for (let u = -1.45; u <= 1.45; u += 0.05)
      for (let v = Math.max(0.262, t.from + 0.002); v < t.to; v += 0.06) {
        const [x, z] = fromKupala(u, v),
          y = surface(x, z)
        r.set(new Vector3(x, y + 1, z), new Vector3(0, -1, 0))
        const h = r.intersectObjects(treads, false)[0]
        assert.ok(h && Math.abs(h.point.y - y) < 1e-6)
      }
  // Lower support is embedded in the terrain and does not hover over the sidewalk joint.
  assert.ok(world.getObjectByName('tread-support').position.y < 0)
  assert.ok(world.getObjectByName('01-main-door').userData.kind)
})
test('All eight eye views, marked details, board geometry and comparison assets are mapped and licensed', () => {
  const v = visitFor('kupala-theatre'),
    attrib = JSON.parse(readFileSync('docs/kupala-theatre-photos.json'))
  assert.equal(v.views.length, 8)
  for (const [i, s] of v.views.entries()) {
    assert.equal(s.pose[2], 1.77)
    assert.ok(pass(...s.pose.slice(0, 2)))
    const k = v.photos.findIndex((p) => p.photo === s.match)
    assert.ok(k >= 0, s.title)
    assert.equal(pairedView(v, k, i), i)
    const a = attrib.find((p) => p.photo === s.match)
    assert.ok(
      a.licenseUrl && a.original && a.retrievedDimensions.every((x) => x > 0),
    )
    assert.equal(
      createHash('sha256')
        .update(readFileSync('public/' + a.photo))
        .digest('hex'),
      a.retrievedSHA256,
    )
    const pins = locations[v.id][i + 1]
    assert.ok(pins?.length)
    for (const pin of pins) {
      const q = projectSpot(v, pin, stillLens(s.pose, surface, s.lens ?? 1))
      assert.ok(Number.isFinite(q.z))
    }
  }
  assert.deepEqual(v.views.at(-1).pose.slice(0, 2), trail.path[0])
  assert.ok(toKupala(...v.views[3].pose.slice(0, 2))[0] < -12)
})

test('R3: five- and four-level mapped sections share a height convention; 3 triangular surrounds only on photographed return', () => {
  const g=makeKupalaTheatre()
  g.updateMatrixWorld(true)
  assert.equal(kupalaParts[401636922].levels,'4')
  assert.equal(kupalaParts[401636925].levels,'5')
  const hoods=[]
  g.traverse(n=>{if(n.name.startsWith('east-return-pediment-'))hoods.push(n)})
  assert.equal(hoods.length,3)
  for(const h of hoods){
    assert.equal(h.parent.name,'perimeter-3')
    assert.equal(h.parent.parent.name,'OSM 401636933')
  }
})
test('R3: both view cameras on surveyed pedestrian paths; focal magnification changes neither eye nor position', () => {
  const [stage,trim]=visitFor('kupala-theatre').views
  assert.ok(d(stage.pose,xy(980269348))<.00003)
  assert.ok(ways.get(261703286).nodes.includes(980269348))
  const a=xy(2673014365),b=xy(6468106254),len=d(a,b)
  assert.ok(d(trim.pose,a.map((x,i)=>x+(b[i]-x)*13/len))<.001)
  assert.ok(ways.get(396836616).nodes.includes(2673014365))
  const orig=stillLens(stage.pose,surface),zoomed=stillLens(stage.pose,surface,stage.lens)
  assert.deepEqual(orig.position.toArray(),zoomed.position.toArray())
  assert.ok(Math.abs(zoomed.projectionMatrix.elements[0]/orig.projectionMatrix.elements[0]-3.4)<1e-10)
})
