import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {wheel} from '../src/additions/gorky-wheel.js'
import {gorkyWheelWalk as track} from '../src/trail.js'
import {ground,pass,wet,city,project,blockedSurface} from '../src/geo.js'
import {center,guard,worldAt,wheelYard} from '../src/wheelGround.js'
const g=wheel()
test('OSM 3588199861 matches axis; parked 36 cabin bowls hang upright with constant pitch',()=>{
 assert.ok(Math.hypot(...project(53.9033905,27.5743226).map((v,i)=>v-center[i]))<.001)
 const cars=g.children.filter(o=>o.name.startsWith('cabin-'))
 assert.equal(cars.length,36);g.updateMatrixWorld(true)
 for(const [i,c] of cars.entries()){
  assert.equal(c.rotation.x,0);assert.equal(c.rotation.z,0)
  assert.ok(Math.abs(Math.hypot(c.position.x,c.position.y-26.32)-25.7)<1e-9)
  assert.ok(Math.abs(c.position.distanceTo(cars[(i+1)%36].position)-2*25.7*Math.sin(Math.PI/36))<1e-8)
 }
 const z=new T.Box3().setFromObject(g)
 assert.ok(z.max.y>53.5&&z.max.y<54.5)
})
test('Every 4 cm through mapped public path in both directions; wheel boundary blocks direct and diagonal approach',()=>{
 const step=.04
 let count=0,mx=0
 const edges=city.roads.flatMap(r=>{const a=r[3],out=[];for(let i=2;i<a.length;i+=2)out.push(a.slice(i-2,i+2));return out}).filter(([x,z,u,v])=>Math.max(x,u)>1090&&Math.min(x,u)<1200&&Math.max(z,v)>360&&Math.min(z,v)<450)
 const dist=([x,z],[a,b,c,d])=>{const u=c-a,v=d-b,k=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));return Math.hypot(x-a-k*u,z-b-k*v)}
 for(const dir of [-1,1])for(let i=0;i<=Math.ceil(track.length/step);i++){
  const at=Math.min(track.length,i*step), pos=track.sample(dir===1?at:track.length-at)
  assert.ok(pass(...pos)&&!wet(...pos)&&!blockedSurface(...pos));assert.ok(Math.min(...edges.map(e=>dist(pos,e)))<.03)
  const next=track.sample((dir===1?at:track.length-at)+dir*step)
  mx=Math.max(mx,Math.abs(ground(...next)-ground(...pos)));count++
 }
 assert.deepEqual(track.path[0],[1109.7,423.6]);assert.ok(mx<.002)
 for(let j=0;j<720;j++){
  const t=j*Math.PI/360,dx=Math.cos(t),dz=Math.sin(t),r=Math.min(guard[0]/Math.abs(dx),guard[1]/Math.abs(dz))
  assert.equal(pass(...worldAt(dx*r,dz*r)),false);assert.equal(wheelYard(...worldAt(dx*(r+1),dz*(r+1))),false)
 }
 console.log(JSON.stringify({groundSamples:count,stepMetres:step,worstStepMetres:mx,routeLengthMetres:track.length,perimeterProbes:720,sharedStart:track.path[0]}))
})
test('Isolated #72 handoff: shared point and common street segment in both directions, no transfer displacement',async()=>{
 const data=(await import('../docs/evidence/gorky-wheel/join.json',{with:{type:'json'}})).default
 assert.deepEqual(data.neighborLastThree.at(-1),track.path[0])
 assert.deepEqual(data.neighborLastThree.at(-2),track.path[1])
 const height=p=>ground(...p)+1.77;const pts=data.neighborLastThree.concat(track.path.slice(1,3))
 for(const path of [pts,[...pts].reverse()])for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/.05)
  let previous=a
  for(let j=0;j<=n;j++){const p=a.map((v,k)=>v+(b[k]-v)*j/n);assert.ok(pass(...p)&&!wet(...p)&&!blockedSurface(...p));assert.ok(Math.abs(height(p)-height(previous))<.01);previous=p}
 }
})
test('Regression: empirical pre-fix perimeter overlaps #72 on its last diagonal; amended public edge is free with radius 35cm',async()=>{
 const d=(await import('../docs/evidence/gorky-wheel/join.json',{with:{type:'json'}})).default
 const {localAt}=await import('../src/wheelGround.js')
 const [a,b]=d.neighborLastThree, old=[],current=[]
 for(let j=0;j<=250;j++){
  const p=a.map((v,k)=>v+(b[k]-v)*j/250),[u,v]=localAt(...p).map(Math.abs)
  if(u<=13.2+.24&&v<=9+.24)old.push(p)
  if(u<=guard[0]+.35&&v<=guard[1]+.35)current.push(p)
 }
 assert.equal(old.length,38);assert.equal(current.length,0)
 console.log(JSON.stringify({sampleCount:251,oldFenceHalfExtent:[13.2,9],previousBlockedSamples:old.length,previousFirst:old[0],previousLast:old.at(-1),newFenceHalfExtent:guard,amendedBlockedWithRadius035:current.length}))
})
test('Walk controls integrate a normal 1.5 m/s route in both directions, eye and segment length remain continuous',()=>{
 let samples=0,largest=0,maxTurn=0,countStops=0
 for(const dir of [1,-1]){
  let d=dir===1?0:track.length,pose=track.trailView(d,dir,null,0,null);
  while(Math.abs(d-(dir===1?track.length:0))>1e-8){
   const a=track.advance(d,dir,1/30,1),p=track.trailView(a.d,dir,pose,1/30,a.arrived)
   const shift=Math.hypot(p.x-pose.x,p.z-pose.z,p.floor-pose.floor)
   const turn=Math.abs(Math.atan2(Math.sin(p.heading-pose.heading),Math.cos(p.heading-pose.heading)))
   assert.ok(shift<=.0501);assert.ok(turn<=1.85/30+1e-9);assert.ok(Math.abs(p.floor-ground(p.x,p.z))<1e-8)
   largest=Math.max(largest,shift);maxTurn=Math.max(maxTurn,turn);samples++;if(a.arrived)countStops++
   assert.notEqual(d,a.d);d=a.d;pose=p
  }
 }
 console.log(JSON.stringify({framesAt30fps:samples,stopsHitBothDirections:countStops,maxDisplacementM:largest,maxTurnDegrees:maxTurn*180/Math.PI}))
})
test('The synthetic tree exclusion covers the mechanical volume, not the mapped city trees or surrounding park',async()=>{
 const {wheelCanopyOverlap}=await import('../src/wheelGround.js')
 for(const [x,z] of city.trees)assert.equal(wheelCanopyOverlap(x,z,13),false,'mapped tree in envelope')
 for(let u=-26;u<=26;u+=.2)for(let v=-2.2;v<=2.2;v+=.2)assert.ok(wheelCanopyOverlap(...worldAt(u,v),8))
 assert.ok(wheelCanopyOverlap(...worldAt(8,6),14))
 for(const [u,v] of [[0,26],[49,0],[-35,26]])assert.equal(wheelCanopyOverlap(...worldAt(u,v),11),false)
})

test('Parked cars clear the ground mesh at all their vertices and are separated from the side legs and cross braces',async()=>{
 const {localAt}=await import('../src/wheelGround.js')
 const model=wheel();model.position.y=ground(...center);model.updateMatrixWorld(true)
 const v=new T.Vector3();let cabinHalfWidth=0,sideInner=Infinity,minGround=Infinity,vertexCount=0,supportVertices=0
 function vertices(mesh,f){const p=mesh.geometry.attributes.position;for(let j=0;j<p.count;j++)f(v.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld))}
 // Each named split-colour bowl is followed by its second panel, six window-frame
 // members, four hangers and, only for enclosed cars, one roof.
 for(let i=0;i<model.children.length;i++){
  const m=model.children[i];if(!m.name.startsWith('cabin-')) continue
  const car=Number(m.name.slice(6));for(const piece of model.children.slice(i,i+(car%9?13:12)))vertices(piece,p=>{
   vertexCount++;minGround=Math.min(minGround,p.y-ground(p.x,p.z));cabinHalfWidth=Math.max(cabinHalfWidth,Math.abs(localAt(p.x,p.z)[1]))
  })
 }
 // Four inclined structural legs and six horizontal ties are outside the rotor.
 // Separation of these Z intervals is a conservative lower bound on 3-D clearance.
 const sides=model.children.filter(m=>Math.abs(m.position.z)>4.4&&Math.abs(m.position.z)<6.2 && m.material.color.getHex()===0xf0eee0 && m.scale.x>=.22)
 assert.equal(sides.length,10)
 for(const s of sides)vertices(s,p=>{supportVertices++;sideInner=Math.min(sideInner,Math.abs(localAt(p.x,p.z)[1]))})
 const clearance=sideInner-cabinHalfWidth;assert.equal(vertexCount,19712);assert.ok(minGround>.20);assert.ok(clearance>2.9)
 console.log(JSON.stringify({parkedCabinVertices:vertexCount,sideSupportVertices:supportVertices,minimumVertexAboveTerrainMetres:minGround,cabinToSideSupportSeparationLowerBoundMetres:clearance}))
})

test('The 2026 front plate keeps the original oval face without a rear duplicate',()=>{
 const model=wheel(),caps=model.children.filter(m=>m.name==='2026 front axle plaque');assert.equal(caps.length,1)
 const cap=caps[0];assert.equal(cap.material.color.getHex(),0xbd4b33);assert.deepEqual(cap.scale.toArray(),[3.05,.16,1.23]);assert.deepEqual(cap.position.toArray(),[0,28,5.11]);assert.equal(cap.rotation.x,Math.PI/2)
})

test('Ground fence route retains the northeast canopy as a distinct stop and uses real photo variants',async()=>{
 const {visitFor,pairedView}=await import('../src/visitData.js'), {locations}=await import('../src/visitSpots.js')
 const v=visitFor('gorky-wheel'),L=locations[v.id]
 assert.equal(L[5][0].to,8);assert.equal(v.views[5].pose[5],30)
 for(const n of [8,9]){const s=v.views[n-1],i=v.photos.findIndex(p=>p.photo===s.match)
  assert.ok(s.pose[5]<=1.18&&pass(...s.pose.slice(0,2)));assert.ok(i>=0&&s.locator.photo.endsWith('-fence.jpg'))
  assert.equal(pairedView(v,i,n-1),n-1);assert.match(s.reference.url,/belnovosti/)}
 assert.notEqual(v.views[1].match,v.views[3].match);assert.ok(v.views[6].locator.photo.endsWith('-hub.jpg'))
 for(const j of [1,6,7]){const i=v.photos.findIndex(p=>p.photo===v.views[j].match);assert.ok(i>=0);assert.equal(pairedView(v,i,j),j)}
 const fans=g.children.filter(o=>o.name==='public-facing fence fan');assert.equal(fans.length,4*Math.ceil(guard[0]*2/1.8))
 assert.ok(fans.every(o=>Math.abs(o.position.z-guard[1])<1e-8));assert.ok(g.children.find(o=>o.name==='front boundary-panel'))
})

test('Both approach views arrive along the mapped public path, face the actual front rail from opposite angles',async()=>{
 const {localAt}=await import('../src/wheelGround.js'),{visitFor}=await import('../src/visitData.js')
 const v=visitFor('gorky-wheel'),ret=[]
 for(const i of [7,8]){
  const [x,z,h,tx,tz,th]=v.views[i].pose, [cu,cv]=localAt(x,z),[tu,tv]=localAt(tx,tz)
  const [a,b]=[track.path[6],track.path[7]],dx=b[0]-a[0],dz=b[1]-a[1],k=((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)
  const e=Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz);assert.ok(e<.001&&k>=0&&k<=1.00001)
  assert.ok(Math.abs(tv-guard[1])<.006&&Math.abs(tu)<guard[0]&&cv>guard[1]&&!wheelYard(x,z))
  assert.ok(th>=1&&th<=1.18&&h===1.77);ret.push({view:i+1,alongOffsetM:cu-tu,normalClearanceM:cv-tv,routingAxisErrorM:e})
 }
 assert.ok(ret[0].alongOffsetM*ret[1].alongOffsetM<0);console.log(JSON.stringify({fenceApproaches:ret}))
})

test('Wheel axle and fence pins are anchored to the first actual mesh hit at each camera',async()=>{
 const {inspectWheelPins}=await import('../tools/wheel-spot-hits.mjs')
 const a=inspectWheelPins()
 assert.ok(a.maxSurfaceErrorM<1e-4)
 assert.deepEqual(a.corrected.map(x=>[x.view,x.target]),[[2,3],[5,8],[8,9],[9,8]])
})

test('The separated north-east view clearly distinguishes an open locator from network-only angle evidence',async()=>{
 const {visitFor}=await import('../src/visitData.js')
 const v=visitFor('gorky-wheel'),a=v.views[0],b=v.views[5]
 assert.notEqual(a.match,b.match)
 assert.match(a.locator.photo,/tree-arc/)
 assert.match(b.locator.photo,/northeast-hub/)
 assert.match(b.reference.note,/права не установлены/)
 assert.match(b.comparisonNote,/почти спереди/)
 assert.notEqual(a.reference.url,b.reference.url)
})

test('Both actual rotor planes seat all 72 tie caps into the axis node without enlarging the shaft',async()=>{
 const {inspectWheelJoints}=await import('../tools/wheel-joints.mjs')
 const a=inspectWheelJoints()
 assert.equal(a.tiesSeated,72);assert.equal(a.central.length,2)
 for(const z of a.tiePlanes)assert.equal(a.rows.filter(r=>r.planeZ===z&&r.minimumCapInteriorM>.06).length,36)
 assert.equal(g.children.find(m=>m.name==='central shaft').scale.x,.55)
 console.log(JSON.stringify({...a,rows:undefined}))
})


test('The unmodified front plaque makes positive geometric contact with the existing shaft',async()=>{
 const {inspectWheelPlaque}=await import('../tools/wheel-plaque-contact.mjs')
 const a=inspectWheelPlaque()
 assert.equal(a.parts,1254);assert.deepEqual(a.components.map(c=>c.parts),[988,266])
 assert.equal(a.plaqueMeshContacts[0].other,'central shaft')
 assert.ok(a.sharedInterior.minSharedInteriorM>.0089)
 console.log(JSON.stringify(a))
})
