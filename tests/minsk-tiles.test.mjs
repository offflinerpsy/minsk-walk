import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {TileWalk,heightOf,validate,insidePoly,restoreView,shareView,viewState} from '../src/minsk-tiles/core.js';
const root=new URL('../data/minsk-tiles/',import.meta.url),load=name=>fs.readFileSync(new URL(name,root)),m=JSON.parse(load('manifest.json'));
const tiles=m.tiles.map(r=>JSON.parse(load(r.file))),boot=async(read=r=>Promise.resolve(tiles[r.id]))=>{const w=new TileWalk(m,read);w.schedule();await w.settle();return w;};
test('3 disjoint boxes, fixed OSM/DEM, actual shared OSM node chain, no remote tiles',()=>{assert.equal(m.tiles.length,3);assert.equal(m.tiles[0].box[2],m.tiles[1].box[0]);assert.equal(m.tiles[1].box[2],m.tiles[2].box[0]);
 for(const [i,r] of m.tiles.entries()){assert.match(r.file,/^tile-[0-2]\.json$/);assert.equal(createHash('sha256').update(load(r.file)).digest('hex'),r.sha256);validate(tiles[i],r,m.version);}
 assert(m.route[0].p[0]<2260&&m.route.at(-1).p[0]>2680);assert.equal(m.route.filter(r=>r.way===42991370).length,9);assert(m.skyline.find(f=>f.id==='w25528665'));});
test('2 seams x 981 height probes, one geometry/collision footprint per OSM object',async()=>{const w=await boot();
 for(let i=1;i<3;i++){const a=tiles[i-1],b=tiles[i],x=b.box[0];for(let z=b.box[1];z<=b.box[3];z++)assert(Math.abs(heightOf(a,x,z)-heightOf(b,x,z))<1e-8);}
 w.loaded.set(1,tiles[1]);w.loaded.set(2,tiles[2]);const both=tiles[1].features.find(f=>f.id==='w25528665');assert.deepEqual(both,tiles[2].features.find(f=>f.id===both.id));assert.equal([...w.features().values()].filter(f=>f.id===both.id).length,1);
 const px=both.p.map(p=>p[0]),pz=both.p.map(p=>p[1]);for(const x of [2679.9,2680.1]){let found=false;for(let z=Math.min(...pz);z<Math.max(...pz);z+=.1)if(insidePoly(x,z,both.p)){assert(w.blocked(x,z));found=true;break;}assert(found);} });
test('round trip x2 in 0.4 m footsteps, pause/yaw/eviction and centreline contacts',async()=>{const w=await boot();const first=w.pose();for(let n=0;n<2;n++)for(const dir of [1,-1]){let prev=w.pose();for(let k=0;k<=Math.ceil(w.line.length/.4);k++){w.schedule(dir);await w.settle();assert(w.step(.4*dir),JSON.stringify({pose:w.pose(),barrier:w.barrier}));const p=w.pose();assert(p.y!==null);assert(Math.hypot(p.x-prev.x,p.z-prev.z)<.401);assert(Math.abs(p.y-prev.y)<.13);prev=p;if(k%91===0){w.yaw+=180;const before=w.pose();w.schedule(-dir);await w.settle();assert.deepEqual(w.pose(),before);w.yaw-=180;}}}assert.deepEqual(w.pose(),first);assert(w.events.filter(x=>x[0]==='evict').length>=4);});
test('delayed data, reverse during read, failed and malformed non-current tiles leave pose valid',async()=>{for(const mode of ['delay','missing','bad']){let release;const w=await boot(async r=>{if(r.id===1){if(mode==='delay')await new Promise(ok=>release=ok);else if(mode==='missing')throw Error('404');else return {...tiles[1],v:'damaged'};}return tiles[r.id];});for(let i=0;i<1200;i++){if(!w.step(.4))break;await Promise.resolve();}const old=w.pose();assert(old.x<2400&&2400-old.x<.5);assert.equal(w.step(.4),false);assert.deepEqual(w.pose(),old);for(let k=0;k<300;k++)assert(w.step(-.4));if(release)release();await w.settle();assert(w.pose().x<old.x-80);assert(!w.loaded.has(1));}});
test('same world-space feature, versioned ground textures and no duplicate renderer identity',async()=>{for(const r of m.tiles){const bytes=load(r.surface.file);assert.equal(bytes.length,r.surface.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),r.surface.sha256);assert.equal(bytes.toString('ascii',1,4),'PNG');}const w=await boot();for(const edge of [2400,2680]){const q=w.line.seg.find(q=>(q.a[0]-edge)*(q.b[0]-edge)<=0),s=q.s+(edge-q.a[0])/q.u;w.s=s;w.schedule();await w.settle();let a=w.pose();assert(Math.abs(a.x-edge)<1e-7);const tile=w.tileAt(a.x);w.yaw+=180;w.schedule(-1);await w.settle();let b=w.pose();assert(Math.abs(a.y-b.y)<1e-8);assert(Math.abs((b.heading-a.heading+360)%360-180)<1e-7);assert.equal(w.tileAt(b.x),tile);assert.equal(a.x,b.x);assert.equal(a.z,b.z);}});
test('OSM academy entablature is above the eye, mapped colonnade meets soffit',()=>{const merged=new Map(tiles.flatMap(t=>t.features.map(f=>[f.id,f]))),e=merged.get('w89831250');assert.equal(e.levels,5);assert.equal(e.minH,12.8);const cols=[...merged.values()].filter(f=>Number.isFinite(f.top));assert.equal(cols.length,28);assert(cols.every(f=>f.kind==='column'&&Math.abs(f.top-e.base-e.minH)<.0006));});
test('true vertical triangle rays along the sidewalk in both directions at left/centre/right soles',async()=>{const {Ray,Vector3}=await import('three'),w=await boot(),shoot=(t,x,z)=>{const i=Math.min(t.nx-2,Math.floor((x-t.box[0])/10)),j=Math.min(t.nz-2,Math.floor((z-t.z0)/10)),vertex=(a,b)=>new Vector3(t.box[0]+a*10,t.heights[b*t.nx+a]/1000,t.z0+b*10),A=vertex(i,j),B=vertex(i+1,j),C=vertex(i+1,j+1),D=vertex(i,j+1),ray=new Ray(new Vector3(x,300,z),new Vector3(0,-1,0));return (ray.intersectTriangle(A,B,C,false,new Vector3())||ray.intersectTriangle(A,C,D,false,new Vector3()))?.y;};let count=0;
 for(const dir of [1,-1])for(let ix=0;ix<=Math.ceil(w.line.length/.125);ix++){const s=clampForTest(dir>0?ix*.125:w.line.length-ix*.125,0,w.line.length);for(const off of [-.18,0,.18]){const a=w.line.at(s,off),t=tiles[w.tileAt(a.x)],actual=shoot(t,a.x,a.z);assert(Number.isFinite(actual));assert(Math.abs(actual-heightOf(t,a.x,a.z))<1e-8);count++;}}assert(count>41000);
 function clampForTest(v,a,b){return Math.max(a,Math.min(b,v));}});

test('both sides of both seams: equal resident set, ordered scene and collision under direct links or approach',async()=>{
 const snap=w=>({pose:w.pose(),tiles:[...w.residentTiles()].map(t=>t.id),ids:[...w.features().keys()]});
 const direct=async(s,offset,yaw=110)=>{const w=new TileWalk(m,r=>tiles[r.id]);restoreView(w,new URLSearchParams({s,offset,yaw}));w.schedule(w.facing());await w.settle();return w;};
 for(const [edge,s0] of [[2400,311.721875],[2680,643.87418]])for(const side of [-1,1]){
  const s=s0+side*5,dir=-side;
  const reference=await direct(s,side*.6),w=await direct(s+side*105,side*.6);
  while(Math.abs(w.s-s)>.000001){assert(w.step(Math.sign(dir)*Math.min(2,Math.abs(s-w.s))));await w.settle();}
  assert.deepEqual(snap(w),snap(reference));
  assert.equal(reference.loaded.size,2);
  for(const x of [edge-.11,edge+.11]){
   const z=w.pose().z;for(let k=-20;k<=20;k++)assert.equal(w.blocked(x,z+k*2.5),reference.blocked(x,z+k*2.5));
  }
  w.yaw+=180;w.schedule(w.facing());await w.settle();w.yaw-=180;
  assert.deepEqual(snap(w),snap(reference));
 }
 const old=await direct(650,0);assert.equal(old.features().size,1031);
});
test('share/restore uses exact sideways pose and light; old and malformed links are safe',async()=>{
 for(const offset of [-1.6,1.6]){
  const w=await boot();restoreView(w,new URLSearchParams({s:454.882,offset,yaw:'110',light:'night'}));w.schedule();await w.settle();
  assert.equal(w.offset,offset);
  const r=await boot();const q=new URLSearchParams(shareView(w,true));restoreView(r,q);r.schedule();await r.settle();
  assert.deepEqual(r.pose(),w.pose());assert.equal(r.day,false);assert.equal(q.get('nogl'),'1');
 }
 const w=await boot();restoreView(w,new URLSearchParams('s=650&yaw=110'));w.schedule();await w.settle();assert.equal(w.offset,0);assert.equal(w.features().size,1031);
 restoreView(w,new URLSearchParams('s=NaN&yaw=Infinity&offset=-Infinity'));assert.equal(w.s,0);assert.equal(w.yaw,0);assert.equal(w.offset,0);assert.equal(w.day,true);
 restoreView(w,new URLSearchParams('s=-4&yaw=-180&offset=999'));assert.equal(w.s,0);assert.equal(w.yaw,180);assert(w.offset<=1.6);
});
test('forward and lateral movement share the view direction and can retreat on both sides of each seam',async()=>{
 for(const [edge,n] of [[2400,1],[2680,2]])for(const before of [2.5,-2.5]){
  const forbidden=before>0?n-1:n,seed=before>0?edge+2:edge-2;
  const w=new TileWalk(m,r=>r.id===forbidden?Promise.reject(Error('unavailable')):tiles[r.id]);
  let s=0;while(w.line.at(s).x<seed)s+=.1;
  w.s=s;w.yaw=before>0?180:0;w.schedule();await w.settle();
  for(let i=0;i<22;i++)w.move(.22);const p=w.pose();
  assert.equal(w.move(.22),false);assert.deepEqual(w.pose(),p);
  w.yaw+=180;assert(w.move(.22));assert((w.s-p.s)*Math.sign(before)>0);
  assert(Math.abs(w.s-p.s-.22*Math.sign(before))<1e-8);
 }
});

test('a missing current strip retains the exact saved link and offers only a verified explicit boundary',async()=>{
 for(const [s,tile,neighbor,dir,offset] of [[306,0,1,1,1.6],[324,1,0,-1,-1.6],[630,1,2,1,.7],[650,2,1,-1,-.7]])for(const kind of ['404','invalid']){
  let ok=false;
  const w=new TileWalk(m,r=>{
   if(r.id!==tile||ok)return tiles[r.id];
   if(kind==='404')throw Error('HTTP 404');
   return {...tiles[r.id],v:'wrong'};
  });
  const q=new URLSearchParams({s,offset,yaw:110,light:'night'});
  restoreView(w,q);w.schedule();await w.settle();
  const original=viewState(w),saved=w.preserveLink(),blocked=w.pose();
  assert.equal(saved.tile,tile);assert.deepEqual([...w.loaded.keys()],[neighbor]);assert.equal(blocked.y,null);assert.equal(w.usable(),false);
  assert.equal(w.step(dir*4),false);assert.equal(w.move(2,.1),false);assert.deepEqual(w.pose(),blocked);
  const boundary=w.availableBoundary();assert.equal(boundary.dir,dir);assert.equal(boundary.tile,neighbor);
  assert.equal(w.goToAvailable(),true);assert.equal(w.usable(),true);assert.equal(w.tileAt(w.pose().x),neighbor);
  assert.equal(w.pose().s,boundary.s);assert.equal(w.day,false);assert(Math.abs(w.pose().x-boundary.seam)<4);
  assert.equal(w.goToAvailable(),false);const boundaryS=w.s;
  assert(w.move(1.1));assert((w.s-boundaryS)*dir>1.09);const last=viewState(w);
  assert.equal(await w.retrySaved(),false);assert.deepEqual(viewState(w),last);assert(w.usable());assert.equal(w.savedFailure,saved);
  ok=true;assert.equal(await w.retrySaved(),true);assert.deepEqual(viewState(w),original);assert.equal(w.savedFailure,null);
  const ref=await boot();restoreView(ref,q);ref.schedule();await ref.settle();
  assert.deepEqual(w.pose(),ref.pose());assert.deepEqual([...w.features().keys()],[...ref.features().keys()]);
 }
});
test('saved view with no adjacent readable strip provides no artificial movement or boundary',async()=>{
 let allowed=false;const w=new TileWalk(m,r=>{if(allowed)return tiles[r.id];throw Error('HTTP 404');});
 restoreView(w,new URLSearchParams('s=650&offset=-0.8&yaw=110'));w.schedule();await w.settle();
 w.preserveLink();const a=viewState(w);assert.equal(w.availableBoundary(),null);assert.equal(w.goToAvailable(),false);
 assert.equal(await w.retrySaved(),false);assert.deepEqual(viewState(w),a);assert.equal(w.usable(),false);
 allowed=true;assert.equal(await w.retrySaved(),true);assert.equal(w.usable(),true);assert.deepEqual(viewState(w),a);assert.equal(w.features().size,1031);
});
test('explicit retry does not expose already read target before its transaction settles',async()=>{
 let allowed=false,release;const w=new TileWalk(m,r=>{
  if(!allowed)throw Error('HTTP 404');if(r.id===2)return tiles[r.id];
  return new Promise(ok=>{release=()=>ok(tiles[r.id]);});
 });
 restoreView(w,new URLSearchParams('s=650&offset=0.7&yaw=110&light=night'));w.schedule();await w.settle();
 w.preserveLink();allowed=true;const ready=w.retrySaved();
 for(let i=0;i<50&&!w.support();i++)await Promise.resolve();
 assert(w.support());assert(!w.usable());assert(w.restoring);assert.equal(w.goToAvailable(),false);
 release();assert(await ready);assert(w.usable());assert(!w.restoring);assert.equal(w.offset,.7);assert(!w.day);
});
