import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { addLife, runStride, stepPose, pelvis } from '../src/life.js'
import { promenadeTime } from '../src/lifePark.js'
import { city, surface, pass, blockedSurface } from '../src/geo.js'
import { actors, crossingRoad, local } from '../src/additions/kupala-crossing-logic.js'

test('Joggers have a planted stance, toe clearance and a flight interval', () => {
  let flight = false
  for (let k = 0; k <= 100; k++) {
    const t = k / 100, p = stepPose(t, 0, {}, true), q = stepPose(t + .5, 0, {}, true)
    if (t <= .35) assert.ok(Math.abs(p.z + t * runStride - .175 * runStride) < 1e-7)
    assert.ok(Math.abs(p.h - pelvis(t, true, 1) + p.length * (Math.cos(p.upper) + Math.cos(p.lower))) < 1e-7)
    assert.ok(p.h >= .083 && p.upper <= p.lower)
    flight ||= p.h > .1 && q.h > .1
  }
  assert.ok(flight)
})

test('Phone breaks ease to zero, keep feet still and resume deterministically', () => {
  const a = {}
  for (const t of [-5,0,15,15.5,16,17,18,20,20.5,21,36,52]) {
    const at = promenadeTime(t,a), velocity = a.motion
    assert.ok(Math.abs(promenadeTime(t+36,a)-at-31)<1e-8)
    const derivative = (promenadeTime(t+.001,a) - promenadeTime(t-.001,a)) * 500
    assert.ok(Math.abs(velocity-derivative)<1e-5)
  }
  assert.equal(promenadeTime(17,a),promenadeTime(20,a))
  assert.equal(stepPose(.2,0,{},false,a.motion).z,0)
})

function setup() {
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-45,45,45,-45,.1,145)
  const tick = addLife(scene,city,surface)
  function frame(x,z,t,signal=t) {
    camera.position.set(x,surface(x,z)+11,z)
    camera.lookAt(x,surface(x,z),z-.01)
    tick(t,camera,signal)
  }
  const points = name => {
    const m = scene.getObjectByName(name), b = m.instanceMatrix.array
    return Array.from({length:m.count},(_,i)=>[b[16*i+12],b[16*i+14]])
  }
  return {frame,points}
}

test('Shared crossing rigs use the protected clock and hold their stop line', () => {
  const {frame,points} = setup()
  for (const t of [0,11,21,32,42,43,44,51,58]) {
    frame(631,295,t+121,t)
    const sim = actors(t)
    const matches = (list,p) => list.some(([x,z])=>Math.hypot(x-p[0],z-p[1])<.04)
    for (const a of sim.walkers) assert.ok(matches(points('Jackets'),a.p))
    for (const a of sim.cars) {
      assert.ok(matches([...points('Car paint'),...points('Estate paint')],a.p))
      if (a.stop) assert.ok(matches(points('Brake lights'),a.p))
    }
    if (t===42) assert.equal(points('Brake lights').length,4)
  }
})

test('Park approaches stay populated, off the carriageway and clear of buildings after seeking', () => {
  const {frame,points} = setup()
  for (const [x,z] of [[631,295],[620,211],[630,100],[553,115],[585,-18]]) {
    for (let t=0;t<80;t+=4) {
      frame(x,z,t)
      const bodies=points('Jackets')
      assert.ok(bodies.length>=4)
      for (const name of ['Shoes','Thighs','Calves','Upper sleeves','Forearms'])
        assert.equal(points(name).length, bodies.length*2)
      // Occupied hands are a separate mesh in the phone's own frame.
      const holding=points('Phone grips')
      assert.deepEqual(holding,points('Phones'))
      assert.equal(points('Hands').length+holding.length,bodies.length*2)
      for (const [a,b] of bodies) {
        assert.ok(pass(a,b) && !blockedSurface(a,b))
        if (crossingRoad(a,b)) assert.ok(Math.abs(local(a,b)[1])<1)
      }
    }
    const before=points('Shoes')
    frame(x,z,3)
    frame(x,z,76)
    assert.deepEqual(points('Shoes'),before)
  }
})
