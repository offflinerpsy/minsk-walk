import {test} from 'node:test';import assert from 'node:assert/strict'
import {certify} from '../tools/kupala-crossing-check.mjs'
import {gumSignal} from '../src/lifeJunction.js'
import {owns,actors,signals,period,local} from '../src/additions/kupala-crossing-logic.js'
import {crossingWalk} from '../src/trail.js'
test('mapped clockwise street approach, four original OSM nodes/kerbs, 2 cycles, 6 swept traversals, curb raycasts',()=>{const r=certify();assert.equal(r.inConflict,0);assert.equal(r.seam.xz[0],620.24742);assert.equal(r.frames,9601);assert.equal(r.kerbRaycast.length,2);assert.deepEqual([...new Set(r.sourcesByEdge)],[1460497222,25484008,1460497230,689916467,689916468,689916466,689916464]);assert.equal(crossingWalk.stops.length,5)})
test('Kupala signal ownership is local; old GUM has its own independent clock',()=>{assert.equal(owns(120,600,true),false);assert.equal(owns(...at(-5.5,0),false),true);assert.equal(owns(...at(-5.5,4.1),false),false);for(let t=0;t<160;t+=.5){let a=gumSignal(t,0),b=gumSignal(t,1);actors(t);assert.equal(gumSignal(t,0),a);assert.equal(gumSignal(t,1),b);assert.notEqual(a+b,'greengreen');assert.deepEqual(signals(t),signals(t+period))}})

import {at,length,crossingStep,createSignalClock} from '../src/additions/kupala-crossing-logic.js'
test('both kerbs admit walkers on green and allow exit on red; diagonal shortcuts do not bypass a red',()=>{
 for(const [rim,dir] of [[0,1],[length,-1]])for(const skew of [-.16,0,.16])for(const n of [-1.85,0,1.85]){
  const near=at(rim-dir*.09,n),inRoad=at(rim+dir*.09,n+skew);
  for(const t of [1,7.999,12,42,44,70])assert.equal(crossingStep(...near,...inRoad,t),false);
  assert.equal(crossingStep(...near,...inRoad,9),true);assert.equal(crossingStep(...inRoad,...near,44),true);
 }
 assert.equal(crossingStep(...at(0,0),...at(.1,0),1),false);assert.equal(crossingStep(...at(length,0),...at(length-.1,0),1),false);
 assert.equal(crossingStep(...at(-.1,5),...at(.1,5.1),9),false)
})
test('a lingering visitor holds both lanes at all-red; no teleport or missed pre-clearance',()=>{
 const update=createSignalClock();let t;for(let i=0;i<70*60;i++){t=update(i/60,i>9*60);if(i>43*60)assert.equal(t,43)}
 const stop=actors(t).cars.map(v=>v.n);for(let j=0;j<120;j++)t=update(70+j/60,false);assert.ok(t>44.9&&t<45.1);assert.ok(Math.abs(actors(t).cars[0].n-stop[0])<.55)
});
import {simulate} from '../tools/kupala-visitor-cycles.mjs'
test('both directions: late entry, slow/fast visitors and minute-long stops preserve vehicle clearance',()=>{
 const r=simulate();assert.equal(r.successful,48);assert.ok(r.totalBodyComparisons>260000);assert.ok(r.minimumClearanceM>4.3)
})

import {prospect,prospectScenery} from '../src/prospect.js'
import {views} from '../src/views.js'
import {points} from '../src/geo.js'
test('the accepted circus is genuine surrounding scenery, not a second selectable visit in the independent crossing',()=>{
 const circus=prospectScenery.find(m=>m.id==='circus');assert.ok(circus)
 assert.equal(prospectScenery.filter(m=>m.id==='circus').length,1)
 assert.deepEqual(prospectScenery.filter(m=>m!==circus),prospect)
 assert.ok(points.some(p=>p.id==='kupala-crossing'));assert.equal(points.some(p=>p.id==='circus'),false)
 assert.deepEqual(views.circus,circus.view)
})


import {safeSeekDistance,permittedDistance} from '../src/additions/kupala-crossing-logic.js'
test('seek and deep links cannot spawn in traffic, even if facing back; dry banks remain selectable',()=>{
 const m=crossingWalk.marks,a=m[4]-.9,b=m[7]+.9;
 for(const lane of [74,87])for(const dir of [-1,1]){
  assert.equal(safeSeekDistance(lane,65,dir,m),a);
  assert.equal(safeSeekDistance(lane,99,dir,m),b);
  assert.equal(safeSeekDistance(lane,null,dir,m),dir>0?a:b);
  assert.equal(safeSeekDistance(99,65,dir,m),99);
  assert.ok(crossingWalk.stops.every(q=>q.at<=a||q.at>=b),'a designated stop must not be inside the protected lanes');
 }
})
test('pause just inside the waiting margin, then continue only on green at the physical kerb',()=>{
 const m=crossingWalk.marks;
 for(const [dir,edge] of [[1,m[4]],[-1,m[7]]]){
  assert.ok(Math.abs(permittedDistance(edge-dir*.1,edge+dir*.1,dir,m,47)-(edge-dir*.001))<1e-8);
  assert.equal(permittedDistance(edge-dir*.1,edge+dir*.1,dir,m,9),edge+dir*.1);
  assert.equal(permittedDistance(edge-dir*.0004,edge+dir*.1,dir,m,47),edge-dir*.001);
  assert.equal(permittedDistance(edge+dir*.033,edge+dir*.133,dir,m,43),edge+dir*.133);
 }
})
test('clock suspension, backward timestamp and resumption do not move the queue backwards or across several seconds',()=>{
 const clock=createSignalClock();assert.equal(clock(47,false),47);
 assert.equal(clock(46,true),47);
 assert.ok(Math.abs(clock(112,false)-47.085)<1e-8);
 assert.ok(Math.abs(clock(112.02,false)-47.105)<1e-8);
})


import { readFileSync } from 'node:fs'
test('the park eye sees the riser without moving route stop 4 or reusing the wrong evidence',()=>{
 const v=JSON.parse(readFileSync('data/visit-kupala-crossing.json','utf8')).views;
 const r=JSON.parse(readFileSync('docs/evidence/kupala-crossing/riser-visibility-r3.json','utf8'));
 assert.deepEqual(v[3].pose.slice(0,3),[626,258.270,1.77]);
 assert.equal(r.old.riserFirstHits,0);assert.equal(r.parkApproach.riserFirstHits,133);
 assert.equal(r.spotFirstMaterialIndex,1);assert.deepEqual(v[3].spot.at,r.spot);
 assert.equal(v[3].spot.labelSide,'above');
 assert.deepEqual(crossingWalk.focus(crossingWalk.stops[3]).slice(0,3),[633.0195,266.55237,1.77]);
 assert.notEqual(v[1].reference.url,v[2].reference.url);
 assert.notEqual(v[1].match,v[2].match);
 assert.notEqual(v[3].match,v[5].match);
 for(const i of [1,2,3])assert.equal(v[i].photoFocus,undefined);
})
