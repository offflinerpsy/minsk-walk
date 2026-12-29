import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { examine } from '../tools/check-gorky-alleys-path.mjs'
import {gorkyAlleys} from '../src/trail.js'
import {visitFor,readVisit} from '../src/visitData.js'
import {walkStep,surface} from '../src/geo.js'
import {parkBench,alleyBlocked,rememberAlleyTrunks,seamKerb,vergeTrees} from '../src/parkAlleys.js'
const plan=visitFor('gorky-alleys')
const evidence=JSON.parse(readFileSync(new URL('../docs/gorky-alleys-photos.json',import.meta.url)))
test('All 34 real footway legs, including the asphalt and bench detours, pass in both directions',()=>{
 const r=examine();assert.equal(r.vertices,35);assert.equal(r.length,622.249512)
 for(const p of r.passes){assert.deepEqual([p.water,p.roof],[0,0]);if(Math.abs(p.offset)<=.35)assert.equal(p.blocked,0);assert.ok(p.maxDelta<.12)}
 assert.ok(r.clearanceByDesign);assert.ok(r.benchDistance>2&&r.benchDistance<2.15);assert.ok(parkBench(1040.5,182.3))
})
test('Both transfer points and the accepted gate comparison are independent of neighbouring PRs',()=>{
 assert.deepEqual(gorkyAlleys.path[0],[1025.09949,50.06185]);assert.deepEqual(gorkyAlleys.path[21],[1081.4,248.8]);assert.deepEqual(gorkyAlleys.path.at(-1),[1109.7,423.6])
 for(const j of examine().joins){assert.equal(j.cases,400);assert.equal(j.blocked,0)}
 assert.equal(plan.views.length,9);assert.equal(gorkyAlleys.stops.length,7)
})
test('Every camera is at eye level, opens by its own deep link and has rights information for its photo',()=>{
 for(const [i,v] of plan.views.entries()){
  assert.equal(v.pose[2],1.77)
  assert.equal(readVisit(new URLSearchParams('visit=gorky-alleys&angle='+(i+1))).angle,i)
  const p=evidence.find(p=>p.photo===v.match);assert.ok(p&&p.original&&p.credit&&p.year&&p.licenseUrl&&p.processing)
  if(p.sha256)assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p.photo,import.meta.url))).digest('hex'),p.sha256)
 }
})

test('Park seats, lamp bases and the actual stable tree positions cannot be walked through',()=>{
 for(const p of [[1040.5,182.3],[1037.8,185],[1079.5,214]]){assert.equal(alleyBlocked(...p),true);assert.equal(walkStep(p[0]+1,p[1],surface(...p),...p),null)}
 const p=[1031.1,153.1];rememberAlleyTrunks([[...p,12]]);assert.equal(alleyBlocked(...p),true)
 assert.equal(alleyBlocked(p[0]+1,p[1]+1),false);rememberAlleyTrunks([])
})

test('Dusk uses its own real independent WebP for all nine visitor cameras',()=>{
 const all=new Set()
 for(const [i] of plan.views.entries())for(const phase of ['', '-dusk', '-night']){
  const b=readFileSync(new URL('../public/visits/gorky-alleys-'+(i+1)+phase+'.webp', import.meta.url))
  assert.equal(b.toString('ascii',8,12),'WEBP')
  assert.ok(b.length>12000)
  const hash=createHash('sha256').update(b).digest('hex')
  assert.ok(!all.has(hash),'Duplicate postcard '+i+phase);all.add(hash)
 }
})

test('The two views meet at the same low target without moving the survey axis',()=>{
 const a=plan.views[1].pose,b=plan.views[8].pose
 assert.deepEqual(a.slice(3),b.slice(3))
 const ax=a[0]-a[3],az=a[1]-a[4],bx=b[0]-b[3],bz=b[1]-b[4]
 const cosine=(ax*bx+az*bz)/Math.hypot(ax,az)/Math.hypot(bx,bz)
 assert.ok(cosine<-.8)
 const kerb=seamKerb()
 assert.ok(kerb.length>65)
 for(const [u,v] of kerb)assert.ok(Math.abs(Math.hypot(u[0]-v[0],u[1]-v[1])-.14)<1e-10)
 const trees=vergeTrees()
 assert.deepEqual(vergeTrees(),trees)
 assert.ok(trees.length>=32)
})

test('The park markers compare their own evidence instead of skipping to the next landmark',async()=>{
 const {locations}=await import('../src/visitSpots.js')
 for(const n of [2,4,6,7,8]){
  const [pin]=locations['gorky-alleys'][n]
  assert.equal(pin.to,n)
  assert.equal(pin.action,'compare')
  assert.ok(plan.views[n-1].match)
  if(n!==8)assert.ok(plan.views[n-1].reference?.url)
 }
})
