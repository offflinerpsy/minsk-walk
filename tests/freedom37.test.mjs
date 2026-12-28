import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, pass, blockedSurface, inside, surface } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { addLife } from '../src/life.js'
import { stillLens } from '../src/visitSpots.js'
import { front } from '../src/fronts.js'

// Every origin, not just the centre of the postcard, must admit a pedestrian.
test('Freedom Square: five eye-height positions with radial pedestrian clearance', () => {
  const views = visitFor('freedom').views
  assert.equal(views.length, 5)
  for (const {pose: [x,z,h]} of views) {
    assert.equal(h,1.77)
    assert.ok(Number.isFinite(surface(x,z)))
    for(let i=0; i<16; i++) {
      const a = i*Math.PI/8, u=x+0.35*Math.cos(a), w=z+0.35*Math.sin(a)
      assert.ok(pass(u,w) && !blockedSurface(u,w))
    }
    assert.ok(!city.grass.some(([shell,...holes])=>inside(x,z,shell)&&!holes.some(p=>inside(x,z,p))))
  }
})
test('Trade building: two distinct end caps fixed to the principal elevation', () => {
  const caps=front(25387321).children.filter(o=>o.name==='gostiny-end-dome')
  assert.equal(caps.length,2)
  const bounds=caps.map(c=>new T.Box3().setFromObject(c))
  assert.ok(Math.abs(caps[0].position.x-caps[1].position.x)>50)
  for(const b of bounds)assert.ok(b.max.y>15 && b.max.y<17 && b.min.y>13)
})

// Use the real city, MAZ trajectory and instance renderer. Snapshotting the
// entire group afterwards also catches leaked filtering, e.g. on walk return.
test('Only trade-facade comparison hides the near passing MAZ; ordinary traffic resumes at the same city time', () => {
  const views = visitFor('freedom').views, v = views[2]
  assert.deepEqual(views.filter(x => x.clearTrafficWithin), [v])
  const scene = new T.Scene(), tick = addLife(scene, city, surface), lens = stillLens(v.pose)
  const paint = scene.getObjectByName('MAZ-203 / Paintwork')
  const buses = () => Array.from({length:paint.count}, (_,i) => {
    const a = paint.instanceMatrix.array, k = i*16
    return Math.hypot(a[k+12] - v.pose[0], a[k+14] - v.pose[1])
  })
  const instances = mesh => Array.from(mesh.instanceMatrix.array.subarray(0, mesh.count*16))
  const snapshots = () => scene.children[0].children.map(m => [m.name, instances(m)])
  const walkers = () => instances(scene.getObjectByName('Jackets'))
  for (const seconds of [31.8, 139.5]) {
    for (const phase of [0,2]) {
      tick.dusk(phase)
      tick(seconds,lens)
      assert.ok(buses().some(m => m < 12), 'positive control: the original near bus is present')
      const before = snapshots(), people = walkers()
      assert.ok(people.length)
      tick(seconds,lens,v.clearTrafficWithin)
      assert.ok(buses().every(m => m > v.clearTrafficWithin), 'foreground no longer occluded by a MAZ')
      assert.deepEqual(walkers(), people, 'pedestrian instances unaffected')
      tick(seconds,lens)
      assert.deepEqual(snapshots(), before, 'identical unrestricted traffic, shadows and lamps on leaving exhibit')
    }
  }
})
