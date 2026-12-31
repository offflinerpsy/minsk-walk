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


import {crossingOccupancy,path,stepShape,crossingRoad,crossingLanding,axis as axisForTest} from '../src/additions/kupala-crossing-logic.js'
import * as T from 'three'
import {installKupala} from '../src/additions/kupala-crossing.js'
import {crossingBase,surface,landing,pass,blockedSurface,walkStep} from '../src/geo.js'
test('a 0.5 mm overshoot cannot freeze the all-red handover at 43 s',()=>{
 for(const dir of [-1,1])for(const lane of [-2.05,0,2.05])for(const delta of [-.001,0,.001]){
  const edge=dir>0?0:length, clock=createSignalClock();
  let p=at(edge-dir*(.8905+delta),lane),cleared=false;
  for(let i=0;i<=100*60;i++){
   const t=clock(20+i/60,crossingOccupancy(...p)), s=local(...p)[0], q=at(s+dir*.027,lane);
   if(crossingStep(...p,...q,t))p=q;
   if(t<88)assert.ok(dir*(local(...p)[0]-edge)<=1e-8);
   if(t>=88&&dir*(local(...p)[0]-edge)>=length)cleared=true;
  }
  assert.ok(cleared,`waiter trapped: ${dir}, ${lane}, ${delta}`);
 }
});
test('lateral approaches from both live lanes do not intersect a vehicle; either bank remains walkable',()=>{
 const hitTime=48.55;
 for(const car of actors(hitTime).cars){
  // Exact reviewer starts, 60 Hz normal W then A; no teleport after rejection.
  const sign=car.dir,outer=sign*46.4579812582,kw=sign>0?427:348;
  let p=sign>0?path[1].slice():at(length+1,outer),min=Infinity,foot=surface(...p);
  const clock=createSignalClock(),yaw=Math.atan2(-axisForTest[0]*sign,-axisForTest[1]*sign);
  let t=clock(0,false);
  for(let i=1;i<=3100;i++){
   const side=i>1030&&i<=2669?-1:0,fwd=i<=kw?1:0;
   const u=p[0]+.027*(Math.cos(yaw)*side-Math.sin(yaw)*fwd),v=p[1]+.027*(-Math.sin(yaw)*side-Math.cos(yaw)*fwd);
   if((side||fwd)&&crossingStep(...p,u,v,t)){
    const y=walkStep(p[0],p[1],foot,u,v);
    if(y!==null){p=[u,v];foot=y}
    else{
     const fx=walkStep(p[0],p[1],foot,u,p[1]);
     if(fx!==null&&crossingStep(...p,u,p[1],t)){p[0]=u;foot=fx}
     const fz=walkStep(p[0],p[1],foot,p[0],v);
     if(fz!==null&&crossingStep(...p,p[0],v,t)){p[1]=v;foot=fz}
    }
   }
   assert.ok(!crossingRoad(...p),'lateral path entered the live lanes');
   t=clock(i/60,crossingOccupancy(...p));
   const [s,n]=local(...p);for(const c of actors(t).cars)if(c.visible){
    const gap=Math.hypot(Math.max(0,Math.abs(s-c.s)-1.02),Math.max(0,Math.abs(n-c.n)-2.45))-.29;
    min=Math.min(min,gap);
   }
  }
  assert.ok(min>2.23,`side-entry body clearance: ${min}`);
  // A visitor admitted on green can always leave straight or diagonally on red.
  for(const [edge,dir]of [[0,1],[length,-1]])for(const n of [-1.75,0,1.75]){
   assert.ok(crossingStep(...at(edge+dir*.1,n),...at(edge-dir*.1,n+.18),hitTime));
   assert.ok(crossingStep(...at(edge-dir*.2,outer),...at(edge-dir*.2,0),hitTime));
  }
 }
});
test('both sides of the single park step close to the walking surface',()=>{
 const g=new T.Scene();installKupala(g,crossingBase);g.updateMatrixWorld(true);
 const mesh=g.getObjectByName('single-park-step'),a=path[11],b=path[10],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;
 const world=(s,n)=>[a[0]+u*s-v*n,a[1]+v*s+u*n];
 for(const sign of [-1,1])for(let i=0;i<11;i++){
  const s=l*.36+.04+i*.12,[X,Z]=world(s,sign*1.08),[x,z]=world(s,sign*1.24);
  const r=new T.Raycaster(new T.Vector3(x,crossingBase(X,Z)+.04,z),new T.Vector3(sign*v,0,-sign*u),0,.30);
  const hit=r.intersectObject(mesh)[0];assert.ok(hit);assert.equal(hit.face.materialIndex,1);assert.ok(Math.abs(hit.distance-.16)<.001);
  const [ix,iz]=world(s,sign*1.07),[ox,oz]=world(s,sign*1.09);
  assert.ok(Math.abs(stepShape(ix,iz)-.085)<1e-9);assert.equal(stepShape(ox,oz),0);
  const top=new T.Raycaster(new T.Vector3(ix,50,iz),new T.Vector3(0,-1,0)).intersectObject(mesh)[0];
  assert.ok(top&&Math.abs(top.point.y-surface(ix,iz))<.012);
 }
 // Moving into the park crosses from the raised tread to the lower surface.
 const A=world(l*.36+.004,0),B=world(l*.36-.004,0),dy=surface(...B)-surface(...A);
 assert.ok(dy<-.080&&dy>-.090);assert.ok(-dy>.080&&-dy<.090);
 const views=JSON.parse(readFileSync('data/visit-kupala-crossing.json','utf8')).views;
 assert.ok(views[3].detail.includes('в парк здесь нужно спуститься'));assert.ok(views[3].detail.includes('к цирку — подняться'));
});

test('map jumps and returning from flight land on dry ground without trapping a visitor in lanes',()=>{
 for(const s of [.01,length*.1,length*.49,length*.51,length-.01])for(const n of [-82,-46.4579812582,-2.05,0,2.05,46.4579812582,82]){
  const p=at(s,n),q=landing(...p);
  assert.ok(crossingRoad(...p));assert.ok(!crossingRoad(...q));assert.ok(pass(...q)&&!blockedSurface(...q));
 }
 for(const [s,n] of [[-3,0],[length+3,0],[-1,47],[length+1,-47],[length/2,82.01],[length/2,-82.01]]){
  const p=at(s,n);assert.deepEqual(crossingLanding(...p),p);
 }
});
