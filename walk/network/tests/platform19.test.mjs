import {strict as assert} from 'node:assert'
import test from 'node:test'
import {Scene} from 'three'
import {createBusService,playsArrival} from '../tools/network/busService18.js'
import access from '../data/access19.json' with {type:'json'}
import bus from '../data/bus18.json' with {type:'json'}
import {sightChoices} from '../tools/network/virtual-sights.js'
import {frames19} from '../tools/network/stops19.js'

test('A walking destination without a modelled run clears the previous bus and cannot replay a trip',()=>{
 const scene=new Scene(),api=createBusService(scene)
 const {sx,sz}=access.site
 const begin=bus.runs[0]
 assert.equal(api.update(begin.sx,begin.sz,4.2,0).people.length,2)
 assert.ok(playsArrival('bus-grekova'))
 for(let i=0;i<3;i++){
  const near=api.update(sx,sz,4+i,0)
  assert.equal(near.stop.id,'rail95')
  assert.equal(near.bus,null)
  assert.equal(near.people.length,0)
  assert.equal(scene.children.length,1)
  assert.ok(!playsArrival('bus-rail95'))
  assert.equal(api.blocked(...access.target),false)
  assert.ok(api.blocked(sx-.7*access.site.v,sz+.7*access.site.u))
  api.replay('bus-rail95')
 }
 const away=api.update(0,0,9,1)
 assert.equal(away.stop,null);assert.equal(scene.children.length,0)
 assert.equal(api.update(begin.sx,begin.sz,4.2,0).bus.state,'open')
 api.dispose()
 assert.equal(scene.children.length,0)
})
test('Seven new cameras and two views with the original bus poses',()=>{
 const choices=sightChoices().flatMap(v=>v[1])
 assert.equal(frames19.length,9)
 for(const frame of frames19)assert.deepEqual(choices.find(row=>row[0]===frame[0]),frame)
 const rail=frames19.filter(r=>r[7]==='bus-rail95')
 assert.equal(rail.length,2)
 assert.ok(rail.every(([, ,p])=>Math.hypot(p[0]-access.site.sx,p[1]-access.site.sz)<16))
})
