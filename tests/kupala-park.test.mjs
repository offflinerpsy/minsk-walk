import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Scene, Raycaster, Vector3 } from 'three'
import { installKupalaPark } from '../src/additions/kupala-park.js'
import { statue, piers, lamps, lip, bench, parkBarrier, stairs, treads, treadAt } from '../src/kupalaParkLayout.js'
import { tracks } from '../src/trail.js'
import { pass, ground, surface, project, inRiver } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)))
const dataset=read('data/kupala-park-walk.json'),o=read('docs/evidence/kupala-park/osm-route-extract.json')
const tr=tracks.find(t=>t.key==='kupala-park'),v=visitFor(tr.key), joins=read('docs/evidence/kupala-park-r3/route-sources.json')
test('55 source nodes and 54 adjacent segments on mapped pedestrian ways, no straight-line shortcuts',()=>{
 assert.equal(dataset.sourceWays.length,54);assert.equal(dataset.sourceNodes.length,55)
 for(const [i,id] of dataset.sourceWays.entries()){
  const w=o.ways[id],a=w.nodes.indexOf(dataset.sourceNodes[i]),b=w.nodes.indexOf(dataset.sourceNodes[i+1])
  assert.ok(a>=0&&b>=0&&Math.abs(a-b)===1,id);assert.ok(['footway','path','pedestrian','steps'].includes(w.tags.highway));assert.ok(!['private','no'].includes(w.tags.access));assert.ok(!['no','private'].includes(w.tags.foot))
 }
 assert.deepEqual(tr.path[0],tr.path.at(-1));assert.ok(tr.length>929&&tr.length<930)
 for(const [i,id] of dataset.sourceNodes.entries()){const n=o.nodes[id],p=project(+n.lat,+n.lon);assert.ok(Math.hypot(p[0]-tr.path[i][0],p[1]-tr.path[i][1])<.095)}
 const m=tr.marks[34];assert.ok(new Set(dataset.sourceWays.slice(34)).size>=10);assert.ok(m>350)
})
test('Ordinary walking line with 90 cm swept corridor: both directions, no water, supports or abrupt floor steps',()=>{
 for(const dir of [-1,1])for(let k=0;k<=Math.ceil(tr.length/.1);k++){
  const d=Math.min(tr.length,k*.1),[x,z]=tr.sample(d),q=tr.sample(d+dir*.1),l=Math.hypot(q[0]-x,q[1]-z)
  if(!l)continue;for(const off of [-.45,0,.45]){
   const a=x+off*(q[1]-z)/l,b=z-off*(q[0]-x)/l;assert.ok(pass(a,b)&&!inRiver(a,b),'blocked at '+d+'/'+off)
  }
  assert.ok(Math.abs(surface(...q)-surface(x,z))<.13);assert.ok(Number.isFinite(tr.trailView(d,dir,null,0).floor))
 }
})
test('All camera controls are eye-level on the track; independently named three neighbouring joins are navigable',()=>{
 for(const [i,s] of tr.stops.entries()){assert.deepEqual(tr.focus(s),v.views[i%9].pose);assert.equal(tr.frame(s),'visits/kupala-park-'+(i%9+1));assert.equal(v.views[i%9].pose[2],1.77)}
 for(const j of joins.joins){const i=dataset.sourceNodes.indexOf(j.node);assert.ok(i>=0);assert.deepEqual(j.xz,tr.path[i]);assert.equal(j.level,0);assert.ok(pass(...j.xz))}
 for(const c of joins.cameras){const p=v.views[c.view-1].pose;assert.deepEqual(c.pose,p);assert.ok(Math.hypot(...project(...c.positionWgs84).map((n,i)=>n-p[i]))<.001)}
})
test('Landmarks block trunks, bench and water-side lip; geometry is finite and night lighting is scoped',()=>{
 for(const p of [statue,bench,...piers,...lamps,...lip])assert.ok(parkBarrier(...p)&&!pass(...p))
 const g=new Scene(),light=installKupalaPark(g);assert.ok(g.children.length>4&&g.children.length<18);const mat=g.children.find(m=>m.name==='kupala-park-ffdda0').material;
 light(0);const day=mat.emissiveIntensity;light(1);const dusk=mat.emissiveIntensity;light(2);assert.ok(day<dusk&&dusk<mat.emissiveIntensity);g.traverse(o=>{if(o.geometry){o.geometry.computeBoundingBox();assert.ok(Number.isFinite(o.geometry.boundingBox.min.y))}})
})
test('Photo and per-view reference register links only known originals and matching local bytes',()=>{
 const photos=read('docs/kupala-park-photos.json')
 for(const p of photos){assert.ok(p.original.startsWith('https://'));assert.ok(p.credit&&p.cameraDate&&p.license&&p.processing);assert.equal(p.sha256,createHash('sha256').update(readFileSync(new URL('../public/'+p.photo,import.meta.url))).digest('hex'))}
 for(let i=0;i<v.views.length;i++){assert.ok(photos.some(p=>p.photo===v.views[i].match));assert.equal(joins.cameras[i].offlinePhoto,v.views[i].match)}
})

test('Each mapped stair flight: rendered treads and three footing rays per tread match within 1 mm',()=>{
 const g=new Scene();installKupalaPark(g);g.updateMatrixWorld(true);const r=new Raycaster(),d=new Vector3(0,-1,0); const floor=g.children.filter(m=>m.name==='kupala-park-a99e8e')
 for(const s of stairs){assert.equal(o.ways[s.way].tags.highway,'steps');for(const t of treads(s,ground))for(const off of [-.75,0,.75]){
  const x=t.x+Math.cos(t.yaw)*off,z=t.z-Math.sin(t.yaw)*off;r.set(new Vector3(x,t.top+1,z),d)
  const hit=r.intersectObjects(floor)[0];assert.ok(hit&&Math.abs(hit.point.y-surface(x,z))<.001); assert.ok(treadAt(x,z,ground)!==null)
 }}
})

test('All six retaining runs are solid at straight and oblique approaches, and the fountain interior is not a walkable shortcut',async()=>{
 const {retaining}=await import('../src/kupalaParkLayout.js')
 const {walkStep}=await import('../src/geo.js')
 const rim=retaining.find(s=>s.way==='487106828')
 assert.ok(rim&&parkBarrier(639.9,39.8)&&!pass(639.9,39.8))
 let attempted=0
 for(const w of retaining)for(let i=1;i<w.xz.length;i++){
  const [x,z]=w.xz[i-1],[X,Z]=w.xz[i],dx=X-x,dz=Z-z,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len
  for(const fraction of [.05,.25,.5,.75,.95])for(const sign of [-1,1])for(const skid of [-.14,0,.14]){
   const tx=x+fraction*dx,tz=z+fraction*dz
   const px=tx+nx*sign*.6-skid*dx/len,pz=tz+nz*sign*.6-skid*dz/len
   if(!pass(px,pz))continue
   let p=[px,pz],hit=false
   for(let n=1;n<=6;n++) {
    const f=n/6,target=[px+f*(tx-px),pz+f*(tz-pz)]
    if(walkStep(...p,surface(...p),...target)===null){hit=true;break}; p=target
   }
   assert.ok(hit,w.way+': '+i);attempted++
  }
 }
 assert.ok(attempted>600)
})

test('Continuous ordinary 1.5-m/s walk in both directions reaches all ten stops without teleporting',()=>{
 for(const dir of [1,-1]){
  let d=dir===1?0:tr.length,seen=[tr.nearest(d)],lastMark=d, steps=0
  for(let i=0;i<50000;i++){
   const m=tr.advance(d,dir,1/60,1)
   assert.ok((m.d-d)*dir>=0&&Math.abs(m.d-d)<=.0250001)
   d=m.d;steps++
   if(m.arrived){
    assert.ok((d-lastMark)*dir>0);seen.push(m.arrived);lastMark=d
    if(Math.abs(d-(dir===1?tr.length:0))<1e-7)break
   }
  }
  assert.equal(seen.length,10);assert.deepEqual(seen.map(s=>s.index),(dir===1?tr.stops:[...tr.stops].reverse()).map(s=>s.index));assert.ok(steps>=37190)
 }
})

test('Museum junction sights the two-storey southeast front; its mapped way is not a generic office block', async()=>{
 const {kupalaMuseum}=await import('../src/additions/kupala-museum.js')
 const {world}=await import('../src/kupalaThreshold.js')
 assert.deepEqual(kupalaMuseum.skip,[25327481])
 const m=kupalaMuseum.make();m.updateMatrixWorld(true)
 const windows=new Set(),doors=[]
 m.traverse(n=>{ if(n.name==='recessed-window'){const p=n.getWorldPosition(new Vector3());windows.add(p.y.toFixed(2))} if(n.name==='oak-leaf')doors.push(n) })
 assert.deepEqual([...windows].sort(),['2.98','7.51']);assert.equal(doors.length,2)
 const view=v.views[7].pose;assert.deepEqual(view.slice(0,2),[564.1,118.5])
 const [x,z]=world(0,0),dx=x-view[0],dz=z-view[1],ax=view[3]-view[0],az=view[4]-view[1]
 assert.ok((ax*dx+az*dz)/(Math.hypot(ax,az)*Math.hypot(dx,dz))>.998)
})

test('Park detail pins hit a wooden seat slat and the back of the bronze cloak rather than empty air', async()=>{
 const {locations,stillLens}=await import('../src/visitSpots.js')
 const g=new Scene();installKupalaPark(g);g.updateMatrixWorld(true)
 for(const [number,name] of [[4,'kupala-park-515449'],[6,'kupala-park-955f3a']]){
  const pin=locations[tr.key][number][0]
  assert.equal(pin.detail,true);assert.equal(pin.to,undefined)
  const [x,z,h]=pin.at,p=new Vector3(x,ground(x,z)+h,z)
  const eye=stillLens(v.views[number-1].pose).position
  const ray=new Raycaster(eye,p.clone().sub(eye).normalize())
  const hit=ray.intersectObjects(g.children)[0]
  assert.equal(hit.object.name,name);assert.ok(hit.point.distanceTo(p)<.004)
 }
 assert.equal(v.views[5].match,'gallery/kupala-bench.jpg')
 assert.match(v.sources[v.views[5].source].url,/14098215175$/)
})

test('The right-hand cane fits all 12 granite contact faces and two hands remain visible from the mapped approach', async()=>{
 const {execFileSync}=await import('node:child_process')
 const r=JSON.parse(execFileSync(process.execPath,['tools/kupala-park-cane-qa.mjs'],{encoding:'utf8'}))
 assert.ok(Math.abs(r.baselineGapMM-37.75)<.01)
 assert.ok(r.frontCameraScreenNDC.nowRightHandStem<r.frontCameraScreenNDC.axis)
 assert.equal(r.contact.samples,121);assert.ok(r.contact.maxAbsErrorMM<.05)
 assert.equal(r.approach.way,689916462);assert.ok(r.approach.walkSamples>=2000)
 assert.deepEqual(r.view10FirstSurfaces.map(k=>k.part),['kupala-right-hand','kupala-left-hand','kupala-cane','kupala-park-8c7365'])
 assert.ok(r.visibleFoldPoints.length)
})
