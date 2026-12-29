import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {visitFor,visits,readVisit} from '../src/visitData.js'
import {stationGum} from '../src/trail.js'
import {inPlazaFixture,skylights} from '../src/plazaFootprints.js'
import {surface,walkStep,pass} from '../src/geo.js'
import {stationStopState,stationStop,stationXYZ} from '../src/additions/station-stop.js'
import {boardingClock} from '../src/previewTransit.js'
const artifact=JSON.parse(fs.readFileSync('geometry-transit-receipt.json'))
test('surface chain submits no jumps, unique stops, no unverified exits, entire polyline preserves physical steps',()=>{
 assert.equal(stationGum.tunnel,undefined)
 assert.deepEqual(stationGum.stops.map(s=>s.id),['station','station-stop-preview','gates','independence','post-office','gum'])
 assert.equal(stationGum.length,artifact.routes.at(-1).metres)
 const n=Math.ceil(10*stationGum.length)
 for(const dir of [1,-1]){
  let last
  for(let i=0;i<=n;i++){
   const d=(dir===1?i:n-i)*stationGum.length/n,q=stationGum.trailView(d,dir,null,0,null)
   assert.equal(stationGum.below(d),false)
   assert.ok(pass(q.x,q.z))
   assert.equal(q.floor,surface(q.x,q.z))
   if(last){assert.ok(Math.hypot(last.x-q.x,last.z-q.z)<=.1000001);assert.equal(walkStep(last.x,last.z,last.floor,q.x,q.z),q.floor)}
   last=q
  }
 }
})
test('five baseline and three accepted visits remain, each preserves exact sources and two offline profiles',()=>{
 assert.deepEqual(visits.map(v=>v.id),['station','gates','red-church','town-hall','opera','independence','post-office','gum'])
 for(const v of visits)for(let i=1;i<=v.views.length;i++) {
  const u=new URL('file:///preview/index.html?visit='+v.id+'&angle='+i)
  assert.equal(readVisit(u.searchParams).angle,i-1)
 }
 for(const stop of stationGum.stops)for(const night of ['', '-night'])assert.ok(fs.existsSync('public/'+stationGum.frame(stop)+night+'.webp'))
})
test('all 17 cupolas and bowl remain solid under composed collision test',()=>{
 assert.equal(skylights.length,17)
 for(const [x,z] of skylights) {assert.ok(inPlazaFixture(x,z));assert.equal(pass(x,z),false)}
})
test('two complete cycles for each queue and hidden visit keeps identical accepted clock state',()=>{
 for(const queue of [0,6]){
  const q=boardingClock(queue),first=q.read(),cycles=new Map()
  for(let i=0;i<Math.ceil(first.duration*240);i++){
   const t=q.tick(1/120,false);if(t.cycle>1)break
   if(!cycles.has(t.cycle))cycles.set(t.cycle,{max:0,ended:false})
   const summary=cycles.get(t.cycle);summary.max=Math.max(t.boarded,summary.max);summary.ended ||= t.phase==='headway'
   if(t.opening>0)assert.equal(t.speed,0)
   if(i===1000){
    for(let j=0;j<120;j++)assert.deepEqual(q.tick(1/120,true),t)
    assert.deepEqual(q.read(),t)
   }
  }
  assert.deepEqual([...cycles.values()],[{max:queue,ended:true},{max:queue,ended:true}])
 }
 assert.deepEqual(stationXYZ(stationStop.curb,stationStop.door),artifact.curbXZ)
})
test('the composed Three scene opens both MAZ door leaves and retains the exact clock under a visit',async()=>{
 const T=await import('three'), {stationScene}=await import('../src/previewTransit.js')
 const camera=new T.PerspectiveCamera(), world=new T.Scene(), actor=stationScene(world,surface)
 camera.position.set(-446.7,19.436,1732.605)
 for(let i=0;i<110;i++)actor.update(.085,camera,true,false)
 const open=actor.clock.read(),domain=world.children[0],bus=domain.children.find(x=>x.name==='MAZ-203')
 const doors=bus.getObjectByName('Middle boarding doors')
 assert.equal(open.phase,'boarding');assert.equal(open.speed,0);assert.equal(open.opening,1)
 const clearOpening=Math.abs(doors.children[1].position.z-doors.children[0].position.z)-(.5*stationStop.width-.018)
 assert.ok(Math.abs(clearOpening-stationStop.clearOpenWidth)<1e-10)
 for(let i=0;i<70;i++)actor.update(.085,camera,false,true)
 assert.deepEqual(actor.clock.read(),open);assert.equal(domain.visible,false)
 actor.update(0,camera,true,false)
 assert.equal(domain.visible,true);assert.deepEqual(actor.clock.read(),open)
})

test('the two accepted GUM detail crops retain their exact source and view-specific caption',async()=>{
 const {createHash}=await import('node:crypto')
 const v=visitFor('gum')
 for(const [i,name,sha] of [
  [4,'entry','51c4d569dd8d202ec65f2fb4a04d9a77a76f6249522136ea2a7e4f33bd7eaa01'],
  [5,'oculi','d9024373a4c8b5675c508173b3b0e8867ae178cac648a389ea5c82edef14ddc9'],
 ]){
  const shot=v.views[i], key='gallery/gum-'+name+'-crop.jpg'
  assert.equal(shot.compareCrop,key)
  assert.ok(shot.compareAlt&&v.photos.some(photo=>photo.photo===shot.match))
  assert.equal(createHash('sha256').update(fs.readFileSync('public/'+key)).digest('hex'),sha)
 }
})
