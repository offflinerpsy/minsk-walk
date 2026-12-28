import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { city, pass, ground, inside } from '../src/geo.js'
import { churchWay, josephPoint, makeJoseph } from '../src/additions/joseph.js'
import { josephNeighbour } from '../src/additions/joseph-neighbours.js'
import { visitFor, pairedView } from '../src/visitData.js'
import { locations } from '../src/visitSpots.js'
const v = visitFor('joseph')
test('Joseph has seven public, eye-height exterior camera positions; contact points stay on OSM outlines', () => {
  assert.equal(v.views.length, 7)
  for (const { pose, interior } of v.views) {
    assert.equal(interior, undefined)
    assert.ok(pass(pose[0], pose[1]))
    assert.ok(pose[2] >= 1.55 && pose[2] <= 1.85)
  }
  const b = city.buildings.find((b) => b[0] === churchWay),
    r = b[1][0]
  for (const x of [-11.6, 11.6]) {
    const [X, Z] = josephPoint(x, 0)
    assert.ok(
      Math.min(...r.filter((_, i) => i % 2 === 0).map((a, i) => Math.hypot(a - X, r[i * 2 + 1] - Z))) <
        0.18,
    )
  }
  assert.ok(inside(...josephPoint(0, -35), r))
})
test('Joseph silhouette rises from lower aisles to nave and pediment; portal viewing ray meets the wooden door', () => {
  const g = makeJoseph()
  g.position.y = ground(g.position.x, g.position.z)
  g.updateMatrixWorld(true)
  const ray = new T.Raycaster()
  function roofAt(x, z) {
    const [a, b] = josephPoint(x, z)
    ray.set(new T.Vector3(a, 70, b), new T.Vector3(0, -1, 0))
    return ray.intersectObject(g, true)[0].point.y - g.position.y
  }
  assert.ok(roofAt(0, -14) > roofAt(9, -14) + 9)
  assert.ok(roofAt(0, 0) > roofAt(0, -14) + 4)
  const [a, b, h] = v.views[4].pose,
    [x, z] = josephPoint(0, -0.175)
  const from = new T.Vector3(a, ground(a, b) + h, b)
  ray.set(from, new T.Vector3(x, g.position.y + 1.6, z).sub(from).normalize())
  const hit = ray.intersectObject(g, true)[0]
  assert.ok(hit)
  assert.ok([0x6a4936, 0x5b3e31, 0x503627].includes(hit.object.material.color.getHex()))
  assert.deepEqual(locations.joseph[5], undefined)
})
test('Joseph does not conflate monastery front or the arched street-facing market row with the church', () => {
  const v2 = (a, b) => new T.Vector2(a, b)
  assert.ok(josephNeighbour(25327547, v2(-7.9, 239.6), v2(-22.6, 235.5)))
  assert.equal(josephNeighbour(25327525, v2(43.3, 264.7), v2(-11, 285.6)), null)
  assert.equal(josephNeighbour(churchWay, v2(43.3, 264.7), v2(-11, 285.6)), null)
})
test('Close portal uses an attributed derivative, not a new invented photograph or a new viewing position', () => {
  const i = 4,
    photo = v.photos.findIndex((p) => p.photo === v.views[i].match)
  assert.equal(pairedView(v, photo, i), i)
  assert.equal(v.photos[photo].credit, 'Ludvig14')
  assert.equal(
    readFileSync('public/' + v.views[i].compareCrop)
      .subarray(0, 3)
      .toString('hex'),
    'ffd8ff',
  )
})
test('Joseph approach starts near the lower Herzen junction; hipped arcades have a stepped frontage',async()=>{
  const {raisedBay,josephMarket}=await import('../src/additions/joseph-market.js')
  assert.ok(v.views[0].pose[1]<120)
  assert.ok(raisedBay(-20,284)); assert.ok(!raisedBay(-29,266))
  const b=city.buildings.find(w=>w[0]===25327525),g=josephMarket(b,0)
  const ray=new T.Raycaster()
  function height(x,z){ray.set(new T.Vector3(x,30,z),new T.Vector3(0,-1,0));return ray.intersectObject(g,true)[0].point.y}
  assert.ok(height(-24.5,280)>height(-27,265)+1)
  for(const view of [2,3,4])assert.equal(locations.joseph[view][0].guide,true)
})
test('Herzen uses the mapped northern corner: street gable and contiguous lower right wing', async () => {
  const { splitHerzenWing, herzenGable } = await import('../src/additions/herzen-approach.js')
  const [low, rest] = splitHerzenWing(city.buildings.find(b => b[0] === 25327505))
  assert.equal(low[3], 1)
  assert.ok(rest[2] > low[2] * 2)
  const edgeZ = b => b[1][0].filter((_,i)=>i%2)
  assert.equal(Math.max(...edgeZ(low)), Math.min(...edgeZ(rest)))
  for(const section of [low,rest]) {
    assert.ok(section[5][1].length > 0)
    assert.ok(section[5][0].every(p=>p.length===3 && p.every(Number.isFinite)))
  }
  assert.ok(herzenGable(new T.Vector2(76.9,142.9),new T.Vector2(86.8,122.6)))
})

test('guide buttons keep WCAG AA text at rest, hover and press, with a two-tone keyboard ring', () => {
  const css = readFileSync('src/visits.css', 'utf8')
  const props = (suffix = '') => {
    const key = '#vDetailSlot .vSpotLink' + suffix
    const rule = css.match(new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]+)\\}'))
    assert.ok(rule, key)
    return Object.fromEntries(rule[1].trim().split(';').filter(s => s.trim()).map(s => s.split(':').map(t => t.trim())))
  }
  const luminance = hex => {
    let s = hex.slice(1)
    if (s.length === 3) s = Array.from(s, c => c + c).join('')
    return [0.2126, 0.7152, 0.0722].reduce((v, weight, i) => {
      const channel = parseInt(s.slice(i * 2, i * 2 + 2), 16) / 255
      return v + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    }, 0)
  }
  const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05)
  const normal = props()
  for (const state of [normal, {...normal, ...props(':hover')}, {...normal, ...props(':active')}, {...normal, ...props(':focus-visible')}]) {
    assert.ok(contrast(state.color, state.background) >= 4.5)
  }
  const focus = props(':focus-visible')
  assert.match(focus.outline, /^[3-9]px solid #/)
  assert.ok(contrast(focus.outline.split(' ').at(-1), focus['box-shadow'].split(' ').at(-1)) >= 3)
})
