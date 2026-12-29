import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { planetarium, createPlanetarium } from '../src/additions/minsk-planetarium.js'
import { planetariumWalk as route } from '../src/trail.js'
import { city, ground, pass } from '../src/geo.js'
import { locations } from '../src/visitSpots.js'
import plan from '../data/visit-minsk-planetarium.json' with {type:'json'}
const shape=createPlanetarium();shape.position.y=ground(shape.position.x,shape.position.z);shape.updateMatrixWorld(true)
const meshes=[];shape.traverse(o=>{if(o.isMesh)meshes.push({o,box:new T.Box3().setFromObject(o)})})
test('both mapped objects are replaced separately, tower rises above a distinct dome',()=>{
 assert.deepEqual(planetarium.skip,[25326649,25326653])
 for(const id of planetarium.skip) assert.ok(city.buildings.some(b=>b[0]===id))
 const [h,t]=shape.children.map(o=>new T.Box3().setFromObject(o));assert.ok(t.max.y>h.max.y && t.max.z<h.min.z)
 for(const s of [h,t]) for(const a of [s.min,s.max]) assert.ok(a.toArray().every(Number.isFinite))
})
test('two-way eye/foot and path clearance against both final object meshes',()=>{
 const eye=new T.Vector3(),down=new T.Vector3(0,-1,0),ray=new T.Raycaster();let checks=0,maxSlope=0,minEdge=Infinity,bad=[]
 for(let dir of [1,-1]){let prev=null;
 for (let i=0;i<=Math.ceil(route.length/.10);i++) {
  const d=Math.min(route.length,i*.10),k=dir===1?d:route.length-d,[x,z]=route.sample(k),floor=route.floorAt(k,x,z);
  const [ax,az]=route.sample(Math.max(0,k-.1)),[bx,bz]=route.sample(Math.min(route.length,k+.1)),span=Math.hypot(bx-ax,bz-az);
  for(const w of [-.23,0,.23]){let X=x+w*(bz-az)/span,Z=z-w*(bx-ax)/span;
   if(!pass(X,Z))bad.push(['footprint',k,X,Z])
   eye.set(X,floor+1.78,Z);ray.set(eye,down);ray.near=0;ray.far=1.66;
   const candidates=meshes.filter(m=>m.box.min.x<=X&&m.box.max.x>=X&&m.box.min.z<=Z&&m.box.max.z>=Z&&m.box.max.y>=floor+.12&&m.box.min.y<=floor+1.78).map(m=>m.o)
   if(ray.intersectObjects(candidates,false).length) bad.push(['mesh',k,X,Z]);
   checks++
  }
  if(prev!==null)maxSlope=Math.max(maxSlope,Math.abs(floor-prev));prev=floor
 }}
 console.log(JSON.stringify({length:route.length,checks,maxFloorDeltaPer10cm:maxSlope,problemCount:bad.length,examples:bad.slice(0,4)}));assert.equal(bad.length,0);assert.ok(maxSlope<.1)
})
test('continuous park junction and camera directions are reproducible without neighbouring code',()=>{
 assert.deepEqual(route.path[0],[1081.4,248.8])
 const d=Math.hypot(route.path[0][0]-1087.7,route.path[0][1]-244.1)
 assert.ok(d>7&&d<8)
 for(const [i,s] of plan.views.entries()){const [x,z,e,a,b,h]=s.pose;assert.ok(pass(x,z));assert.equal(e,1.77);assert.ok(Math.hypot(a-x,b-z)>3);assert.ok(Number.isFinite(h));}
})

test('walkStep refuses diagonal and straight approaches through the hall or sealed tower', async()=>{
 const {planetariumWallAt}=await import('../src/additions/planetarium-footprint.js'),{walkStep,surface}=await import('../src/geo.js')
 let runs=0;for(const [cx,cz] of [[1088.4,273.15],[1086.8,309.6]]){
  for(let i=0;i<36;i++){const t=i*Math.PI/18,a=Math.sin(t),b=Math.cos(t);let x=cx+24*a,z=cz+24*b, y=surface(x,z),seen=false
   for(let j=0;j<160;j++){let X=x-.2*a,Z=z-.2*b;if(!pass(x,z)){x=X;z=Z;continue}
    const f=walkStep(x,z,y,X,Z);if(f===null){seen=true;break}
    x=X;z=Z;y=f;assert.ok(!planetariumWallAt(x,z))
   }
   if(seen)runs++
  }
 }
 console.log('blocked object-bound free walks:',runs);assert.ok(runs>=60)
})

test('all three steps and the landing rest on ground across their full width',()=>{
 const ground0=ground(shape.position.x,shape.position.z)
 const [hall]=shape.children
 let contacts=0, minClear=Infinity,maxHover=-Infinity
 for(let k=0;k<=3;k++){let stone=hall.getObjectByName('threshold-tread-'+k);assert.ok(stone)
  let reach=stone.position.y-stone.scale.y/2+ground0,top=stone.position.y+stone.scale.y/2+ground0
  for(let i=0;i<=32;i++)for(const edge of [-1,1]){
   const P=stone.localToWorld(new T.Vector3(edge*.5,.5,-.5+i/32)),floor=ground(P.x,P.z)
   minClear=Math.min(minClear,top-floor);maxHover=Math.max(maxHover,reach-floor);contacts++
   assert.ok(top-floor>.03&&reach-floor<0)
  }
 }
 console.log(JSON.stringify({stepContacts:contacts,minVisibleTreadM:minClear,highestFoundationVsGroundM:maxHover}))
})
test('all lenses hit their intended building; entrance sightlines reach a leaf or its separate frame',()=>{
 const sequence=[0,1,0,0,0,0,1,1,0,1]
 plan.views.forEach((v,i)=>{
  const [x,z,h,a,b,t]=v.pose,p=new T.Vector3(x,ground(x,z)+h,z),q=new T.Vector3(a,ground(a,b)+t,b)
  const ray=new T.Raycaster(p,q.sub(p).normalize()),hit=ray.intersectObjects(shape.children,true)[0]
  assert.ok(hit,'line of sight missed '+v.title);assert.equal(hit.object.parent,shape.children[sequence[i]],v.title)
  if(i===5)assert.equal(hit.object.material.color.getHex(),0xe5e5da,'Rounded drum must obscure the farther glass');
  if([3,4,8].includes(i))assert.ok(/^entrance-leaf-/.test(hit.object.name)||hit.object.material.color.getHex()===0xa9adaa,v.title)
 })
})
test('the entire walk tracks source footways and joins the perpendicular main alley',()=>{
 const ways=[6519,5188,5419],segments=ways.flatMap(ix=>{
  const r=city.roads[ix];assert.equal(r[0],0);return r[3].filter((_,i)=>i>=2&&i%2===0).map((_,i)=>r[3].slice(2*i,2*i+4))
 })
 function gap(x,z,[a,b,A,B]){let u=A-a,v=B-b,k=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));return Math.hypot(x-a-k*u,z-b-k*v)}
 const join=city.roads[5168][3].slice(-4),miss=gap(...route.path[0],join);assert.ok(miss<.02)
 let max=0,checks=0;for(let d=0;d<=Math.ceil(route.length/.05);d++){const [x,z]=route.sample(d*.05);max=Math.max(max,Math.min(...segments.map(s=>gap(x,z,s))));checks++}
 assert.ok(max<.01);console.log(JSON.stringify({ways,courseSamples:checks,maxPathCentreErrorM:max,joinErrorM:miss}))
})
test('the exposed last tread reaches a real two-sided lookout landing; second bay is physically separate',()=>{
 const [_,tower]=shape.children,L=tower.getObjectByName('observatory-stair-landing'),B=tower.getObjectByName('observatory-upper-balcony'),T0=tower.getObjectByName('last-observatory-stair')
 assert.ok(L&&B&&T0);const E=L.userData
 let delta=0;for(let i=0;i<15;i++){const r=3.64+i*.06,t=E.t0+.015
  const h=new T.Raycaster(new T.Vector3(tower.position.x+shape.position.x+r*Math.sin(t),tower.position.y+shape.position.y+E.level+1,tower.position.z+shape.position.z+r*Math.cos(t)),new T.Vector3(0,-1,0)).intersectObject(L)[0]
  assert.ok(h);delta=Math.max(delta,Math.abs(h.point.y-(shape.position.y+tower.position.y+T0.position.y+T0.scale.y/2)))
 };assert.ok(delta<.00001);assert.ok(B.userData.level-E.level>1 && B.userData.t0>E.t1)
 console.log(JSON.stringify({exteriorLandingRays:15,maxLastTreadToLandingMetres:delta,bays:2,roofEaveRadiusM:4.56}))
})

test('the north and south door views show both leaves and an independent raised sill',()=>{
 const [hall]=shape.children,sill=hall.getObjectByName('door-sill'),floor=hall.getObjectByName('door-recess-landing')
 const platform=hall.getObjectByName('threshold-tread-0')
 assert.ok(sill&&floor&&platform)
 assert.ok(Math.abs(floor.position.y+floor.scale.y/2-(platform.position.y+platform.scale.y/2))<1e-7)
 assert.ok(floor.position.x+floor.scale.x/2 >= platform.position.x-platform.scale.x/2)
 const depth=4.935-hall.getObjectByName('entrance-leaf-0').position.x
 const readings=[]
 for(const i of [4,5,9]){
  const [x,z,y]=plan.views[i-1].pose,eye=new T.Vector3(x,ground(x,z)+y,z)
  const hits={}
  for(const u of [4.48,4.50,4.57])for(let j=0;j<30;j++)for(let r=0;r<15;r++){
   const end=hall.localToWorld(new T.Vector3(u,sill.position.y+r*.12,4.55+j*.075))
   const hit=new T.Raycaster(eye,end.sub(eye).normalize()).intersectObjects(shape.children,true)[0]
   const name=hit?.object.name
   if(name)hits[name]=(hits[name]??0)+1
  }
  assert.ok(hits['entrance-leaf-1']>300 && hits['door-sill']>35)
  if(i!==4) assert.ok(hits['entrance-leaf-0']>300)
  readings.push({view:i,rays:1350,leaf0:hits['entrance-leaf-0']??0,leaf1:hits['entrance-leaf-1'],sill:hits['door-sill']})
 }
 console.log(JSON.stringify({representationalRecessM:depth,landingSeamM:0,readings}))
})
test('glass panel passes stay translucent and all stair treads have air between them',()=>{
 const tower=shape.children[1],panes=tower.children.filter(o=>o.name==='observatory-guard-glass')
 const stair=tower.children.filter(o=>o.name.startsWith('observatory-tread-')||o.name==='last-observatory-stair').sort((a,b)=>a.position.y-b.position.y)
 assert.equal(panes.length,66);assert.equal(stair.length,37)
 assert.ok(panes.every(o=>o.userData.preserveAlpha&&o.material.transparent&&o.material.opacity<=.20&&!o.material.depthWrite&&o.geometry.type==='PlaneGeometry'))
 assert.equal(tower.children.filter(o=>o.name==='observatory-stair-post').length,19)
 assert.equal(tower.children.filter(o=>o.name==='observatory-stair-handrail').length,36)
 const minAir=Math.min(...stair.slice(1).map((o,i)=>o.position.y-o.scale.y/2-(stair[i].position.y+stair[i].scale.y/2)))
 assert.ok(minAir>.047)
 console.log(JSON.stringify({panes:panes.length,treads:stair.length,minRiseGapM:minAir,opacity:panes[0].material.opacity,stencilIsOpaque:false}))
})
test('the labelled ground-view pin actually intersects the observatory dome',()=>{
 const spot=locations[plan.id][8].find(s=>s.label==='Купол'),[x,z,y]=plan.views[7].pose
 const eye=new T.Vector3(x,ground(x,z)+y,z),target=new T.Vector3(spot.at[0],ground(...spot.at.slice(0,2))+spot.at[2],spot.at[1])
 const sample=new T.Raycaster(eye,target.clone().sub(eye).normalize()).intersectObjects(shape.children,true)[0]
 assert.equal(sample.object.name,'observatory-dome')
 const error=sample.point.distanceTo(target)
 assert.ok(error<.025);assert.ok(spot.at[2]>9.44)
 console.log(JSON.stringify({domePin:spot.at,rayHit:sample.point.toArray(),pinRayErrorM:error}))
})
test('each changed view has its own corroboration, a documented archival marker and no construction claim',()=>{
 const relevant=[3,4,5,6,7,8,9].map(n=>plan.views[n-1])
 assert.equal(new Set(relevant.map(v=>v.reference.url)).size,relevant.length)
 assert.ok(relevant.every(v=>v.referenceOnly&&v.comparisonNote&&v.photoFocus.every(n=>n>0&&n<1)&&v.reference.label.includes('нужна сеть')))
})
