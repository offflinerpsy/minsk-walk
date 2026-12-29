import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Vector3, PerspectiveCamera } from 'three'
import { kupalaTrail as route } from '../src/trail.js'
import { fromKupala, kupalaOrigin } from '../src/kupalaGround.js'
import { ground, surface, pass, walkStep } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'

const last = route.stops.at(-1), first = route.marks[7], end = route.length
const at = (d,l,dt,s,dir=1) => route.trailView(d,dir,l,dt,s)
const dist = (p,q) => Math.hypot(p.x-q.x,p.z-q.z)
const radDiff = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))

test('The continuous 93.125→98.435 m approach reaches the closed door before the presentation camera glides',()=>{
  assert.equal(first.toFixed(3),'93.125');assert.equal(end.toFixed(3),'98.435')
  assert.deepEqual(route.focus(last).slice(0,2),route.sample(end-8.2))
  assert.deepEqual(route.sample(end),route.path[10])
  let d=first,look=at(d,null,0,null),n=0,prev=look
  while(d<end){
    const m=route.advance(d,1,0.025,1);d=m.d
    // Every physical tween segment belongs to the measured paving and treads.
    look=at(d,look,.025,m.arrived)
    assert.ok(pass(look.x,look.z));assert.ok(walkStep(prev.x,prev.z,prev.floor,look.x,look.z)!==null)
    assert.ok(dist(look,prev)<.11);prev=look;n++
  }
  assert.ok(n>100);assert.equal(d,end);assert.ok(look.cameraMetres>98.2)
  for(let i=0;i<150;i++){
    const q=at(end,look,.02,last);assert.ok(dist(q,look)<.09);assert.ok(pass(q.x,q.z));look=q
  }
  assert.equal(look.cameraMetres,end-8.2);assert.equal(d,end)
  assert.equal(look.floor,surface(look.x,look.z));assert.ok(Math.abs(surface(...route.path[10])-ground(...kupalaOrigin)-.285)<1e-9)
  for(let i=0;i<190;i++){
    const q=at(end,look,.02,null,-1);assert.ok(dist(q,look)<.09);assert.ok(pass(q.x,q.z));look=q
  }
  assert.equal(look.cameraMetres,end);assert.ok(radDiff(look.heading,route.forward(end,-1).heading)<1e-3)
  assert.deepEqual([look.x,look.z],route.path.at(-1));assert.equal(route.advance(end,-1,.10,1).d,end-.15)
})

test('At arrival the portal contour, both outside edges and front tread fit even in the portrait lens',()=>{
  const [x,z,y,a,b,t]=route.focus(last), base=ground(...kupalaOrigin)
  const lens=new PerspectiveCamera(68,390/844,.18,1370);lens.position.set(x,surface(x,z)+y,z);lens.lookAt(a,surface(a,b)+t,b);lens.updateMatrixWorld()
  const check=(u,v,r)=>{const [a,b]=fromKupala(u,v);return new Vector3(a,base+r,b).project(lens)}
  for (const u of [-1.38,+1.38]) for (const r of [.31,3.67]) {
    const p=check(u,.012,r);assert.ok(Math.abs(p.x)<.86 && Math.abs(p.y)<.7)
  }
  for(const u of [-1.62,+1.62]){const p=check(u,1.862,.02);assert.ok(Math.abs(p.x)<.96 && p.y>-.63)}
})

test('Both street perspectives open when the portal is clear, with moving vehicles kept',()=>{
  const v=visitFor('kupala-theatre'), p=JSON.parse(readFileSync('docs/evidence/kupala-theatre/traffic-r2.json'))
  assert.equal(p[0].past.busHits,p[0].portalRays)
  for(const q of p){assert.equal(q.current[0].ms,v.views[q.view-1].trafficMs);assert.ok(q.portalRays>500 && q.current.length>=10);assert.ok(q.current.every(d=>!d.hits && !d.foregroundBoxes));assert.ok(q.current[0].cars>10&&q.vehiclesContinue)}
})
