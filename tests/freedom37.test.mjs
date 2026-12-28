import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, pass, blockedSurface, inside, surface } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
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
