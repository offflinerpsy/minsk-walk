import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground,pass,project,surface,city,wet,walkStep} from '../src/geo.js'
import {createMuseum,kupalaMuseum} from '../src/additions/kupala-museum.js'
import {way,world,cx,cz,local,museumRise,stairWidth,front,riser,parkTrees} from '../src/kupalaThreshold.js'
import {kupalaWalk as t} from '../src/trail.js'
import data from '../data/visit-kupala-museum.json' with {type:'json'}
import {points} from '../src/geo.js'
test('One existing OSM museum footprint and bilingual search card; no invented backyard visit',()=>{
 assert.equal(city.buildings.filter(b=>b[0]===way).length,1);assert.deepEqual(kupalaMuseum.skip,[25327481]);
 const a=points.find(p=>p.id===data.id);assert.ok(a.aliases.includes('Дзяржаўны літаратурны музей Янкі Купалы'));assert.ok(a.aliases.includes('Государственный литературный музей Янки Купалы'));assert.ok(data.views.every(v=>!v.interior))
})
test('Reciprocal join with park #76 on a way vertex; consistent coordinate roundtrip, support, bearings',()=>{
 const p=t.path[0];assert.deepEqual(p,t.path.at(-1));assert.deepEqual(p,[564.1,118.5]);const wgs=[53.905935309973046,27.565585996955857];assert.ok(Math.hypot(...project(...wgs).map((x,i)=>x-p[i]))<1e-6);assert.ok(city.roads.some(r=>r[3].some((v,i)=>i%2===0&&v===p[0]&&r[3][i+1]===p[1])));assert.equal(surface(...p),ground(...p));assert.equal(pass(...p),true)
})
test('Both approaches and the side alley: supports pass in both directions and have no anomalous rise',()=>{
 let count=0,big=0
 for(const dir of [1,-1])for(let i=0;i<Math.ceil(t.length*50);i++){
  const d=dir===1?i/50:t.length-i/50, a=t.sample(d),b=t.sample(d+dir*.02),old=surface(...a),next=walkStep(...a,old,...b)
  assert.ok(next!==null&&pass(...b)&&!wet(...b));big=Math.max(big,Math.abs(old-next));count++
 }
 assert.ok(count>9500);assert.ok(big<riser+.00001)
})
test('Both feet on all five treads match final rendered geometry; cheeks block and doors stay closed',()=>{
 const g=createMuseum();g.position.y=ground(cx,cz);g.updateMatrixWorld(true)
 const steps=g.children.filter(o=>o.name?.startsWith('stair-')); assert.equal(steps.length,5)
 let max=0,n=0
 for(let a=-stairWidth/2+.03;a<stairWidth/2;a+=.16)for(let z=.10;z<front-.01;z+=.037){
  const [x,zz]=world(a,z),eye=new T.Vector3(x,20,zz),ray=new T.Raycaster(eye,new T.Vector3(0,-1,0));const hits=ray.intersectObjects(steps,false);assert.ok(hits.length);max=Math.max(max,Math.abs(hits[0].point.y-surface(x,zz)));n++
 }
 assert.ok(n>3500);assert.ok(max<.00001);for(const side of [-1,1])for(const z of [.35,1.25,2.8])assert.equal(pass(...world(side*3.79,z)),false)
 for(const [u,v] of parkTrees){assert.equal(pass(...world(u,v)),false);assert.equal(pass(...world(u+.55,v)),true)}
 assert.equal(pass(...world(0,-1)),false);assert.equal(museumRise(...world(0,6)),null)
})
test('All eight eye points stand on land, have finite attitudes and their photopairs exist',()=>{
 const g=createMuseum();const count={};g.traverse(o=>{count[o.name]=(count[o.name]||0)+1;if(o.name==='recessed-window'||o.name==='door-toplight')assert.equal(o.userData.avenueFinish,1);if(o.name==='octagonal-sign-field')assert.equal(o.userData.avenueFinish,0)})
 assert.equal(count['recessed-window'],24);assert.equal(count['oak-leaf'],2);assert.equal(count['octagonal-sign-field'],2)
 for(const {pose} of data.views){const [a,b,h,c,d,y]=pose;assert.ok(pass(a,b)&&!wet(a,b));assert.equal(h,1.77);assert.ok(Number.isFinite(y)&&Math.hypot(a-c,b-d)>1)}
})

test('Both entrance plaques mount on real wall and do not cover glazing; all three views see both signs', async () => {
 const {facadeChecks}=await import('../tools/kupala-museum-facade.mjs')
 const q=facadeChecks()
 assert.equal(q.wallMountRays,30)
 assert.deepEqual(q.faceVisibility.map(v=>v.firstVisiblePlaqueHits),[30,30,30])
 assert.equal(q.endMarker.firstHit,'recessed-window')
})
test('Correct side photos and window detail are distinct, with true originals and crop provenance',async ()=>{
 const {existsSync}=await import('node:fs')
 const picks=[3,5,6,7].map(n=>data.views[n-1])
 assert.equal(new Set(picks.map(v=>v.locator.photo)).size,4)
 assert.equal(new Set([picks[0].match,picks[1].match]).size,2)
 assert.ok(picks.every(v=>v.referenceOnly&&existsSync(`public/${v.locator.photo}`)&&data.photos.some(p=>p.photo===v.match&&p.original&&p.credit&&p.licenseUrl)))
 assert.equal(picks.at(-1).match,'gallery/kupala-museum-6.jpg')
})

test('A free eye step cannot enter either jamb or cross the closed door; the platform survives the old seam',()=>{
 for(const x of [-1.21,1.21]){
  const a=world(x,.50),b=world(x,.45)
  assert.equal(walkStep(...a,surface(...a),...b),null)
 }
 const center=v=>world(0,v)
 assert.equal(surface(...center(.10)),surface(...center(.05)))
 assert.equal(walkStep(...center(.26),surface(...center(.26)),...center(.21)),null)
 assert.equal(walkStep(...center(.25),surface(...center(.25)),...center(.30)),surface(...center(.25)))
 const left=world(-1.63,.44),right=world(-.74,.44)
 assert.ok(pass(...left)&&pass(...right))
 assert.equal(walkStep(...left,surface(...left),...right),null)
})
