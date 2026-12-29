import { ovalRadius, capRadius, walkClearance, fountainCentre } from '../src/alexanderGeometry.js'
import { ground, walkStep } from '../src/geo.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { measure } from '../tools/alexander-audit.mjs'
import { alexanderSquare as a } from '../src/trail.js'
import { visitFor, pairedView, readVisit } from '../src/visitData.js'
import { locations } from '../src/visitSpots.js'
const q = measure()
test('Alexander Square route uses exact mapped nodes, the complete loop and independently connects to the theatre',()=>{
  assert.ok(q.routeError<.00008)
  assert.equal(q.mappedPoints,53)
  assert.ok(Math.abs(q.lengthM-260.6946)<.001)
  assert.deepEqual(a.path.at(-1),[409.2716,657.4936])
  assert.equal(a.stops.length,6)
  assert.ok(a.stops.every((s,i)=>i===0||s.at>a.stops[i-1].at))
  assert.equal(new Set(a.stops.map(a.frame)).size,6)
})
test('Centreline plus both offsets are passable in both directions, never into the fountain',()=>{
  assert.equal(q.routes.reduce((n,x)=>n+x.steps,0),31416)
  for(const s of q.routes){
    assert.equal(s.blocked,0)
    assert.ok(s.minCentreDistanceM>8.69)
    assert.ok(s.maxGroundJumpM<.003)
  }
  assert.equal(q.blocked.radial,q.rimChecks)
  assert.equal(q.blocked.diagonal,q.rimChecks)
  assert.ok(q.bottomMarginM>.12)
})
test('Separate grounded stone profile and different wings; six frogs and seven seasonal streams',()=>{
  assert.ok(q.wingVerticalSpanM[1]-q.wingVerticalSpanM[0]>.05)
  assert.equal(q.frogs,6)
  assert.equal(q.dayDemoJetCount,7)
  assert.ok(q.triangulation>1000&&q.triangulation<100000)
})
test('All eight external views are safely above public ground with paired licensed material',()=>{
 const v=visitFor('alexander-square')
 assert.equal(v.views.length,8)
 assert.ok(q.views.every((s,i)=>s.valid&&s.eyeM===1.77&&s.minimumR>([2,4].includes(i)?capRadius+walkClearance+.05:5.9)))
 for(const [i,s] of v.views.entries()){
   assert.ok(v.photos.some(p=>p.photo===s.match&&p.license&&p.licenseUrl))
   assert.equal(pairedView(v,v.photos.findIndex(p=>p.photo===s.match),i),i)
   assert.ok(locations[v.id][i+1]?.every(a=>a.to>0&&a.to<=v.views.length))
   assert.equal(readVisit(new URLSearchParams('visit=alexander-square&angle='+(i+1))).angle,i)
 }
})

test('the rim callout does not obstruct the western swan silhouette', () => {
  const p = locations['alexander-square'][3][0].at
  const vertex = ovalRadius(p[0], p[1])
  assert.ok(vertex > 3.96 && vertex < 4.34, vertex)
  assert.ok(p[1] < 614 && p[2] < .72)
})

test('both closer rim views remain reachable from outside, 5 cm beyond the protected envelope', () => {
 const v=visitFor('alexander-square')
 for(const i of [2,4]){
   const [x,z]=v.views[i].pose,[cx,cz]=fountainCentre
   assert.ok(ovalRadius(x,z)<5)
   let prev
   for(let k=0;k<=50;k++){
     const r=1+.5*(1-k/50),X=cx+r*(x-cx),Z=cz+r*(z-cz)
     const y=prev?walkStep(prev.X,prev.Z,prev.y,X,Z):ground(X,Z)
     assert.ok(Number.isFinite(y), `view ${i+1}: step ${k}`)
     prev={X,Z,y}
   }
 }
})
