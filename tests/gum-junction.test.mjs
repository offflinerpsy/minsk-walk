import assert from 'node:assert/strict'
import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import { addLife } from '../src/life.js'
import { city,pass,blockedSurface,surface,passages } from '../src/geo.js'
import { createJunctionReplay, guideVehicle, approachAspect } from '../src/junctionControl.js'
import { gumWalker, gumCrossingDuration, demoMouths, stepSupport } from '../src/junctionWalker.js'

function street(x, z, r, speedFactor) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-r, r, r, -r, 0.1, 140)
  const update = addLife(scene, city, surface, { speedFactor })
  cam.position.set(x, surface(x, z) + 32, z)
  cam.lookAt(x, surface(x, z), z - 0.01)
  return { tick: (t) => update(t, cam), get: (name) => scene.getObjectByName(name), snapshot:update.junctionSnapshot }
}

function matrices(mesh) {
  return Array.from({ length: mesh.count }, (_, i) =>
    mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16),
  )
}

// Separating-axis test on the actual rendered vehicle footprints.
function apart(a, b) {
  for (const { u, v } of [a, b]) {
    for (const [x, z] of [
      [u, v],
      [v, -u],
    ]) {
      const radius = (c) =>
        Math.abs(x * c.u + z * c.v) * c.length + Math.abs(x * c.v - z * c.u) * c.width
      if (Math.abs((a.x - b.x) * x + (a.z - b.z) * z) > radius(a) + radius(b)) return true
    }
  }
  return false
}

for(const factor of [.62,1,1.24]) test('Matrix SAT and stair exclusion with speed ×'+factor, t => {
  const { tick, get, snapshot } = street(133, 715, 46, factor)
  let comparisons=0, frames=0, stairProbes=0, heldConflict=0,throughput=[0,0]
  tick(0)
  for (const name of ['Signal housings', 'Signal aspects']) {
    assert.equal(get(name).count, 4)
    for (const m of matrices(get(name))) {
      assert.ok(pass(m[12], m[14]))
      assert.equal(blockedSurface(m[12], m[14]), false)
    }
  }
  let brakes = false,
    estate = false,
    bus = false
  for (let t = 0; t < 144; t += 0.32) {
    tick(t);frames++
    const q=snapshot()
    assert.ok(q.aspects.includes('red'))
    assert.ok(!(q.occupied[0]&&q.occupied[1]),'conflicting reservations at '+t)
    for(let i=0;i<2;i++) if(q.aspects[i]==='green')throughput[i]++
    if(q.aspects.every(s=>s==='red'))heldConflict++
    brakes ||= get('Brake lights').count > 0
    const cars = []
    for (const name of ['Car paint', 'Estate paint', 'MAZ-203 / Paintwork']) {
      const long = name.includes('MAZ')
      for (const m of matrices(get(name))) {
        const x = m[12],
          z = m[14]
        if (Math.hypot(x - 133, z - 715) > 40) continue
        estate ||= name === 'Estate paint'
        bus ||= long
        const scale = Math.hypot(m[8], m[10])
        const u = m[8] / scale,
          v = m[10] / scale
        const width = long ? 1.25 : 0.93,
          length = long ? 6 : scale * 2.21
        for (const s of [-width, width])
          for (const f of [-length, 0, length]) {
            { stairProbes++;assert.ok(!blockedSurface(x+s*v+f*u,z-s*u+f*v),'stairs at '+t) }
          }
        const car = { x, z, u, v, length, width }
        for (const other of cars) { comparisons++;assert.ok(apart(car, other),JSON.stringify({t,factor,car,other})) }
        cars.push(car)
      }
    }
  }
  assert.ok(brakes && estate && bus)
  assert.ok(throughput.every(n=>n>0),'both axes must actually progress')
  t.diagnostic(JSON.stringify({factor,frames,comparisons,stairProbes,heldConflict,greenFrames:throughput}))
})


test('Recommendations take actual speed, follower gap and conflict occupancy',()=>{
  const car={position:27.4,speed:9,axis:0,half:2.4,line:40,admitted:false,limit:10}
  assert.ok(guideVehicle(15,car,null).acceleration<0)
  assert.equal(guideVehicle(15,car,null).canCross,false)
  assert.ok(guideVehicle(2,{...car,speed:.3},null).acceleration>0)
  assert.ok(guideVehicle(2,{...car,speed:6},{position:34.55,half:2.4}).acceleration<0)
  assert.equal(guideVehicle(2,car,null,[false,true]).canCross,false)
  assert.equal(guideVehicle(15,{...car,admitted:true},null).canCross,true)
  const downstream=guideVehicle(19,{...car,position:96.5,speed:0},null)
  assert.ok(downstream.canCross&&downstream.acceleration>0&&downstream.gap===Infinity)
})

const fixture=[
  {slot:0,stream:0,channel:0,axis:0,d:39.5,half:2.4,line:40,length:145,speed:.4,limit:3.4},
  {slot:1,stream:0,channel:0,axis:0,d:10.5,half:2.4,line:40,length:145,speed:3.2,limit:5},
  {slot:2,stream:1,channel:0,axis:1,d:18,half:2.4,line:40,length:145,speed:3.55,limit:8},
]
test('A slow admitted vehicle postpones conflicting green; deterministic multi-cycle replay',t=>{
  const tape=createJunctionReplay(fixture),other=createJunctionReplay(fixture);
  let clears=0,hold=0,both=0
  const starts=[],previous=[null,null]
  for(let i=0;i<=4320;i++){
    const seconds=i*.1,q=tape.sample(seconds)
    if(i%3===0) assert.deepEqual(other.sample(seconds),q)
    assert.ok(q.aspects[0]==='red'||q.aspects[1]==='red')
    for(let j=0;j<2;j++){if(q.aspects[j]==='green'&&previous[j]!=='green')starts.push({axis:j,seconds});previous[j]=q.aspects[j]}
    if(q.occupied[0]&&q.occupied[1])both++
    if(seconds>=18&&seconds<32&&q.occupied[0]&&q.aspects[1]==='red')hold++
    if(q.aspects[1]==='green')clears++
  }
  assert.equal(both,0);assert.ok(hold>0&&clears>0&&starts.length>=19)
  for(let j=1;j<starts.length;j++)assert.notEqual(starts[j].axis,starts[j-1].axis)
  t.diagnostic(JSON.stringify({fixture:'three vehicles',stepSeconds:.1,frames:4321,starts,conflictingOccupations:both,unclearedAxisHeld:hold,permissiveAxis1:clears}))
})

test('Slow walker really descends and climbs, never uses a surface crossing, and refuses either closed mouth',t=>{
 const c=passages.find(p=>p.name==='gum'), seen=new Set(), ym=[],dt=.085
 assert.deepEqual(c.stairs.map(s=>s.way),demoMouths)
 for(const closed of demoMouths)for(let s=0;s<gumCrossingDuration*2+15;s+=dt)
   assert.equal(gumWalker(s,{closedMouths:[closed]}),null)
 for(const timeFactor of [.63,1,1.42]){
   let n=0,stair=0,hall=0,blocked=0,prev=null,min=Infinity,max=-Infinity
   const complete=gumCrossingDuration/timeFactor
   for(let i=0;i<=(2*(complete+6))/dt;i++){
     const q=gumWalker(i*dt,{timeFactor});if(!q){blocked++;prev=null;continue}
     const [d,r]=c.local(q.x,q.z);assert.ok(Math.abs(r)<.56)
     assert.equal(q.speed,[.82,.51,.72].map(x=>x*timeFactor).find(x=>Math.abs(x-q.speed)<1e-9))
     if(q.kind==='approach')assert.ok(pass(q.x,q.z)&&!blockedSurface(q.x,q.z))
     if(q.kind==='hall'){hall++;assert.ok(q.depth>3.12)}
     if(q.kind==='stair'){stair++;assert.ok(Math.abs(q.y-.012-stepSupport(c,d))<1e-9)}
     if(prev&&q.dir===prev.dir)assert.ok(Math.hypot(q.x-prev.x,q.z-prev.z)<.115&&Math.abs(q.y-prev.y)<.26)
     prev=q;n++;seen.add(q.dir);min=Math.min(min,q.y);max=Math.max(max,q.y)
   }
   ym.push({timeFactor,completeSeconds:complete,samples:n,stairs:stair,hall,offstage:blocked,minFloor_m:min-.012,maxFloor_m:max-.012})
 }
 assert.deepEqual([...seen],[1,-1]);t.diagnostic(JSON.stringify(ym))
})

test('The slow walker body has support and headroom on actual stair instances', async t => {
  const {installUnderpasses}=await import('../src/underpassModel.js')
  const prev=globalThis.document
  const noop=()=>{}
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{
    get(target,key){return target[key]??noop},
  })})}
  const s=new T.Scene()
  try {installUnderpasses(s,{value:0})}
  finally {if(prev===undefined)delete globalThis.document;else globalThis.document=prev}
  s.updateMatrixWorld(true)
  const mesh=s.getObjectByName('underpass-gum'),ray=new T.Raycaster()
  const which=mesh.geometry.getAttribute('finishType')
  let rays=0,headroom=Infinity,max=0,ceiling=0
  for(let sec=0;sec<2*gumCrossingDuration+12;sec+=.097){
    const p=gumWalker(sec)
    if(!p||p.kind==='approach')continue
    ray.set(new T.Vector3(p.x,p.y+.075,p.z),new T.Vector3(0,-1,0))
    const foot=ray.intersectObject(mesh,false).find(h=>[1,3,4].includes(which.getX(h.instanceId)))
    assert.ok(foot&&Math.abs(p.y-.012-foot.point.y)<.0005,JSON.stringify({p,y:foot?.point.y}))
    max=Math.max(max,Math.abs(p.y-.012-foot.point.y));rays++
    ray.set(new T.Vector3(p.x,p.y+1.70,p.z),new T.Vector3(0,1,0))
    const gap=ray.intersectObject(mesh,false).find(h=>[2,4,5].includes(which.getX(h.instanceId)))
    if(gap){ceiling++;headroom=Math.min(headroom,gap.distance)}
  }
  assert.ok(rays>1700&&ceiling>800&&headroom>.62)
  t.diagnostic(JSON.stringify({rays,peakSupportResidual_mm:max*1000,headTests:ceiling,minFromHead_m:headroom}))
})

test('PR66: the visible upper tread still supports the walker across every sub-mm overlap', t => {
  const script=fileURLToPath(new URL('../docs/gum-junction-checks/stairs-r2/scan.mjs',import.meta.url))
  const proof=JSON.parse(execFileSync(process.execPath,[script,'--check'],{encoding:'utf8'}))
  assert.equal(proof.blocks,124)
  assert.equal(proof.timed.samples,9036)
  assert.equal(proof.edges.samples,3912)
  assert.equal(proof.joins.samples,48)
  assert.equal(proof.timed.penetrations+proof.edges.penetrations+proof.joins.penetrations,0)
  for(const snapshot of proof.reviewerTimes){
    assert.ok(Math.abs(snapshot.clearanceMm-12)<.001)
  }
  t.diagnostic(JSON.stringify({timed:proof.timed.samples,edgeCases:proof.edges.samples,
    joints:proof.joins.samples,maxClearanceError_mm:Math.max(proof.timed.maxErrorMm,
      proof.edges.maxErrorMm,proof.joins.maxErrorMm),beforeMeshUnchanged:proof.instanceSHA256}))
})

test('Both actual Shoes clear the GUM treads during stance and swing in both directions',t=>{
  const script=fileURLToPath(new URL('../docs/gum-junction-checks/soles-r3/scan.mjs',import.meta.url))
  const p=JSON.parse(execFileSync(process.execPath,[script,'--check'],{encoding:'utf8'}))
  assert.deepEqual([p.frames,p.instances,p.deep40,p.under],[940,1880,0,0])
  assert.equal(Object.keys(p.groups).length,4)
  assert.ok(p.vertexRays>=86480 && p.edgeRays>=94000)
  assert.ok(p.swing.transferFeet>400 && p.swing.supportFrames===p.frames)
  t.diagnostic(JSON.stringify({vertices:p.vertexRays,edges:p.edgeRays,swing:p.swing}))
})
