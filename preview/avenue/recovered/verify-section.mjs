// Own verification for the restored stage. Source fixtures not executed.
import assert from 'node:assert/strict'
import {avenue,avenuePreview,victoryRim} from './src/trail.js'
import {surface,pass,walkStep,passages} from './src/geo.js'
import {gumWalker,demoMouths,gumCrossingDuration,stepSupport} from './src/junctionWalker.js'
import {stairFoot,stairStride,visualRoot} from './src/junctionFeet.js'
import {shape,shoe} from './src/lifeModels.js'
import {visits,readVisit} from './src/visitData.js'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const n=x=>+x.toFixed(6)
const poses=(r,d,dir)=>{let q=r.trailView(d,dir,null,.04,null);return {d:n(d),xyz:[q.x,q.floor+1.77,q.z].map(n),yaw:n(q.heading),pitch:n(q.pitch)}}
const ids=visits.map(x=>x.id)
assert.deepEqual(ids.filter(x=>['station','gates','red-church','town-hall','opera'].includes(x)),['station','gates','red-church','town-hall','opera'])
assert.equal(new Set(ids).size,ids.length)
const out={visits:ids,routes:[],viewPairs:[],stairs:[],openNewGumExits:0}
for(const [r,a,b] of [[avenue,avenue.stops.find(s=>s.id==='gum').at,avenue.marks[avenue.from]-.25],[avenuePreview,0,avenuePreview.length],[victoryRim,0,victoryRim.length]])for(const dir of [1,-1]){
 let count=Math.ceil((b-a)/.07),last,blocked=0,reject=0,off=0,maximum=0
 for(let i=0;i<=count;i++){
  const d=a+(b-a)*(dir===1?i:count-i)/count,t=r.trailView(d,dir,null,.04,null)
  if(!pass(t.x,t.z)||r.below(d))blocked++
  if(last){
   const y=walkStep(last.x,last.z,last.floor,t.x,t.z);if(y===null)reject++;else if(Math.abs(y-t.floor)>.02)off++
   maximum=Math.max(maximum,Math.abs(t.floor-last.floor))
  }
  last=t
 }
 out.routes.push({id:r.key,dir,length:n(b-a),samples:count+1,blocked,reject,off,maxRise:n(maximum),start:poses(r,dir===1?a:b,dir),end:poses(r,dir===1?b:a,dir)})
}
const p=avenue.stops.find(s=>s.id==='october'),q=avenuePreview.stops[1]
const [ax,az]=avenue.sample(p.at),[bx,bz]=avenuePreview.sample(q.at)
out.octoberSeam=[n(bx-ax),n(surface(bx,bz)-surface(ax,az)),n(bz-az)]
assert.deepEqual(out.octoberSeam,[0,0,0])
for(const visit of visits.filter(i=>['october','trade-unions','victory'].includes(i.id))){
 for(const [i,row] of visit.views.entries()){
  const f=visit.photos.find(p=>p.photo===row.match)
  assert.ok(f,visit.id+' '+i);assert.equal(readVisit(new URLSearchParams({visit:visit.id,angle:i+1})).angle,i)
  const sha=ext=>createHash('sha256').update(readFileSync('public/visits/'+visit.id+'-'+(i+1)+ext+'.webp')).digest('hex')
  out.viewPairs.push({id:visit.id,angle:i+1,pose:row.pose,source:f.source,file:f.photo,original:f.original??null,credit:f.credit,date:f.year??null,license:f.license,daySHA256:sha(''),nightSHA256:sha('-night')})
 }
}
const ref=visits.find(v=>v.id==='victory').views[3].originalDetail
assert.deepEqual(ref.locator.size,[960,720]);assert.deepEqual(ref.locator.rect,[528,434,67,40])
assert.equal(ref.url,'https://www.nemiga.info/karta-minska/victory-square/bembel.htm')
out.reference=ref
const geom=shape(shoe);geom.computeBoundingBox();const bounds=geom.boundingBox
const c=passages.find(x=>x.name==='gum')
for(const factor of [.62,1,1.24]){
 const directions=new Set();let samples=0,mismatch=0
 assert.ok(demoMouths.every(id=>!gumWalker(4,{closedMouths:[id]})))
 for(let i=0;i<Math.ceil((gumCrossingDuration/factor+6)*32);i++){
  const p=gumWalker(i/16,{timeFactor:factor});if(!p)continue;directions.add(p.dir);if(p.kind!=='stair')continue
  samples++;for(const side of [-1,1]){
   const scale=1.02,t={},base=visualRoot(p),cycle=.13+p.dir*p.d/stairStride
   stairFoot({...p,scale},cycle,side,bounds,base,t)
   const root=p.d+t.z*scale*p.dir,y=base+(bounds.min.y+t.h)*scale
   for(const dx of [bounds.min.x,bounds.max.x])for(const dz of [bounds.min.z,bounds.max.z]){
    const stone=stepSupport(c,root+dz*p.dir*scale,.55*p.dir-side*.093*scale*p.dir+dx*scale)
    if(y<stone-.005)mismatch++
   }
  }
 }
 assert.equal(directions.size,2)
 out.stairs.push({factor,samples,directions:[...directions],mismatch})
}
console.log(JSON.stringify(out,null,2))
if(out.routes.some(r=>r.blocked||r.reject||r.off||r.maxRise>.30)||out.stairs.some(x=>x.mismatch))process.exitCode=2
