import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import services from '../data/bus18.json' with {type:'json'}
import {local,travellers,vehicleState,toWorld,checkRun,shareLane} from '../tools/network/stopMotion18.js'
import {createBusService,stopObstacle} from '../tools/network/busService18.js'
import {createDistrictWalkers} from '../tools/network/districtWalkers11.js'
import {sightChoices} from '../tools/network/virtual-sights.js'
import {tourIndex} from '../tools/network/tourIndex18.js'
import {parkWalk} from '../tools/network/stops12.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {parkAnchors,splitParkSegments} from '../tools/network/parkRoute12.mjs'
import {walkingTargets} from '../tools/network/busRoute18.mjs'
const {runs}=services

test('No numeric gallery dependency on city, hall, buses and park shortcuts',()=>{
 const groups=sightChoices()
 for(const menu of [groups,[...groups].reverse(),[['New',[['extra']]],...groups]]){
  const index=tourIndex(menu)
  for(const [key,id,count] of [['hall','hall-front',7],['city','station',25],['parks','loshitsa',9],['buses','bus-grekova',8]]){
   assert.equal(index.first(key),id)
   assert.equal(index.entries.get(id).rows.length,count)
  }
  assert.equal(index.entries.get('sq-garden').key,undefined)
  assert.equal(index.entries.get('annex-east').key,undefined)
 }
 assert.throws(()=>tourIndex([...groups,groups[0]]))
})

test('Two timed segments are continuous to 10 ms and neither door nor ramp moves in traffic',()=>{
 for(const r of runs){
  checkRun(r)
  let last=vehicleState(r,-vehicleState(r,0).approach)
  let open=0,closed=0
  for(let t=-last.approach+.01;t<last.departure+10.2;t+=.01){
   const s=vehicleState(r,t)
   assert.ok(s.d>=last.d-1e-7&&s.d<=r.length)
   assert.ok(Math.abs((s.speed-last.speed)/.01)<1.76)
   assert.ok(Math.abs((s.d-last.d)/.01-(last.speed+s.speed)*.5)<.0002)
   if(s.doors>0){open++;assert.equal(s.speed,0);assert.equal(s.d,r.at)}
   if(s.speed>0){closed++;assert.equal(s.doors,0)}
   if(s.doors===1)assert.ok(s.braking)
   last=s
  }
  assert.ok(open>890&&closed>1300)
  assert.equal(vehicleState(r,4.2).doors,1)
  assert.ok(Math.abs(vehicleState(r,4.2+last.period).d-r.at)<1e-8)
 }
})

test('One person enters and one exits through separate clear apertures during dwell',()=>{
 for(const r of runs){
  const cross=new Set()
  for(let tick=-100;tick<1380;tick++){
   const b=vehicleState(r,tick*.01),cast=travellers(r,b)
   for(const person of cast){
    const {x,z}=person.pose,[along,side]=local(r,x,z)
    assert.ok(Number.isFinite(person.support(x,z)))
    assert.ok(!stopObstacle(r,x,z,null,.24))
    if(side>1.1&&side<1.5){
     assert.equal(b.doors,1);assert.equal(b.speed,0)
     assert.ok(Math.abs(along-(person.style===0?4.815:-4.33))<.001)
     cross.add(person.style)
    }
    if(person.onBus){
     assert.ok(side<.6)
     assert.ok(Math.abs(along+r.at-b.d-(person.style===0?4.815:-4.33))<.001)
    }
   }
  }
  assert.deepEqual([...cross].sort(),[0,2])
 }
})

test('Same lane occupied, opposite lane free, intersecting lane blocked, group unloads on exit',()=>{
 const scene=new T.Scene(),service=createBusService(scene)
 const walkers=createDistrictWalkers(scene,null)
 for(const r of runs){
  const car=(a,l,across=false)=>{
    const [x,z]=toWorld(r,a,l)
    return {x,z,length:22,u:across?-r.v:r.u,v:across?r.u:r.v}
  }
  assert.ok(shareLane(car(0,.55),r))
  assert.ok(shareLane(car(r.at,-12,true),r))
  assert.ok(!shareLane(car(r.at,-4.1),r))
  assert.ok(!shareLane(car(r.length+16,0),r))
  const state=service.update(r.sx,r.sz,4.2,0)
  assert.equal(state.stop.id,r.id)
  assert.equal(walkers(r.sx,r.sz,4.2,state.people),2)
  assert.ok(service.blocked(...toWorld(r,r.at)))
  assert.ok(!service.blocked(...toWorld(r,r.at,2)))
  service.replay('bus-'+r.id)
  assert.equal(service.update(r.sx,r.sz,4.2,0).bus.state,'approach')
  service.update(0,0,5,0)
  assert.ok(!scene.getObjectByName('Stop '+r.id))
 }
 walkers.dispose();service.dispose()
 assert.equal(scene.children.length,0)
})

test('Grekova is a split on segment 201567, no 58 m shortcut at Parnikovaya, original paths preserved',()=>{
 const bytes=fs.readFileSync('data/outdoor.bin'),graph=createFootGraph(bytes)
 const targets=walkingTargets(graph,parkWalk,runs)
 assert.deepEqual(targets.slice(0,9),parkAnchors(graph,parkWalk))
 assert.equal(targets.length,10)
 const t=targets.at(-1)
 assert.deepEqual([t.key,t.edge,t.bus],['bus-grekova',201567,true])
 const revised=createFootGraph(splitParkSegments(bytes,targets))
 const a=revised.route(t.a,t.node),b=revised.route(t.node,t.b)
 assert.ok(Math.abs(a.meters+b.meters-graph.route(t.a,t.b).meters)<.01)
 assert.ok(revised.route(targets[0].node,t.node).meters>0)
 assert.throws(()=>walkingTargets(graph,parkWalk,[{...runs[0],walk:{...runs[0].walk,segment:0}}]))
})
