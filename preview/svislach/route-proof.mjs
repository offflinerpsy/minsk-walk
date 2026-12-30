import {city,pass,walkStep,surface,inRiver,spanPoint,lengthOfSpan} from './src/geo.js'
import oldTown from './data/old-town-walk.json' with {type:'json'}
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dst=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), seg=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const stop=Object.fromEntries(oldTown.stops.map(s=>[s.id,s.index]))
const usable=city.roads.filter(r=>r[0]<=1 || ['Музыкальный переулок','Зыбицкая улица'].includes(r[4]))
const paths=[], adj=new Map, nodes=new Map
function link(a,b,why) {
 if(dst(a,b)<1e-8)return
 const n=Math.ceil(dst(a,b)/.3), wet=why.bridge
 let last=a
 for(let j=0;j<=n;j++){
 const x=seg(a,b,j/n)
 if(!pass(...x)||(!wet&&inRiver(...x))||(j&&walkStep(...last,surface(...last),...x)===null))return
 last=x
 }
 let u=a.join(),v=b.join()
 for(const p of [[u,a],[v,b]])if(!adj.has(p[0])){nodes.set(...p);adj.set(p[0],[])}
 let cost=dst(a,b)*(why.connector ? 1.45 : 1)
 adj.get(u).push([v,cost,why]);adj.get(v).push([u,cost,why])
}
for(const r of usable)
 for(let i=2;i<r[3].length;i+=2){
  const a=r[3].slice(i-2,i),b=r[3].slice(i,i+2)
  if(![a,b].every(([x,z])=>x>=-250&&x<=320&&z>=-340&&z<=290)) continue
  paths.push([a,b,r[7]??null,!!r[2]])
  link(a,b,{osm:r[7]??null,name:r[4],bridge:r[2]?(r[7]??null):null})
 }
const more=[...nodes.values()]
for(let i=0;i<more.length;i++) for(let j=i+1;j<more.length;j++) if(dst(more[i],more[j])<=1.65&&!inRiver(...more[i])&&!inRiver(...more[j]))link(more[i],more[j],{connector:'short mapped pavement join'})
function project(a,p,q){
 const dx=q[0]-p[0],dz=q[1]-p[1],l=dst(p,q)
 return seg(p,q,Math.min(1,Math.max(0,((a[0]-p[0])*dx+(a[1]-p[1])*dz)/(l*l||1))))
}
function attach(a,max=3.5){
 for(const [p,q,way,bridge] of paths){
  if(bridge)continue
  const b=project(a,p,q)
  if(dst(a,b)>max)continue
  link(b,p,{osm:way});link(b,q,{osm:way});link(a,b,{connector:'camera approach on exterior pavement'})
 }
}
function shortest(start,end) {
 let u=start.join(),v=end.join(), seen=new Set(), dist=new Map([[u,0]]), prev=new Map()
 while(true){
  const k=[...dist.keys()].filter(k=>!seen.has(k)).reduce((a,b)=>a===null||dist.get(b)<dist.get(a)?b:a,null)
  if(k===v) break
  if(k===null) return null
  seen.add(k)
  for(const [q,c,e] of adj.get(k)??[]){if(dist.get(k)+c<(dist.get(q)??Infinity)){dist.set(q,dist.get(k)+c);prev.set(q,[k,e])}}
 }
 const p=[nodes.get(v)],details=[]
 while(v!==u){const [k,e]=prev.get(v);details.push(e);v=k;p.push(nodes.get(v))}
 return {path:p.reverse(),details:details.reverse()}
}
const music=[58.5,271.3], steps=[133,245], exit=[194.1,204.4], zyb=oldTown.path[stop.zybitskaya], trinity=oldTown.path[stop.trinity], museum=[-40.4,-113.3], museumView=[-44.25,-113.72], shore=oldTown.path[stop.bridge]
for(const x of [music,steps,exit,zyb,trinity,museum,shore,museumView])attach(x,x===museumView?5:3.5)
for(let i=77;i<=105;i++)attach(oldTown.path[i],5)
const endpoints=[[music,steps],[steps,exit],[exit,zyb],[trinity,museum],[museum,museumView],[museumView,shore]]
const legs=endpoints.map(([a,b])=>shortest(a,b))
if (legs.some(x=>!x)) throw Error('Unconfirmed connection; no complete route')
const route=[],stops=[]
function add(p){for(const a of p)if(!route.length||dst(route.at(-1),a)>1e-7)route.push(a)}
function mark(id,hint,target,poster){stops.push({id,index:route.length-1,hint,target,poster})}
add([music]);mark('music','Спуск к Зыбицкой. Ступени дома №3 остаются боковой деталью.',[67.1,266.5,1.1],1)
for(const l of legs.slice(0,3))add(l.path)
mark('zybitskaya','К Свислочи и переправе у Немиги, не на Горбатый мост.',[82,114.8,1.9],2)
add(oldTown.path.slice(stop.zybitskaya,stop.trinity+1));mark('trinity','Нижняя набережная. К музею по улице, вокруг ограды.',[-125,-93,2.7],2)
add(legs[3].path);add(legs[4].path);mark('bogdanovich','Музей и двор, не утраченный дом рождения поэта.',[-53,-118.6,2.7],5)
add(legs[5].path);mark('bridge','Горбатый мост: над водой идите по настилу на гребень.',[-96.3,-305.05,2.45],2)
add(oldTown.path.slice(stop.bridge,stop.island+1));mark('island','Выход на дорожку острова; обратно по тому же мосту.',[-151.79,-321.57,5.5],4)
const m=route.reduce((p,x,i)=>[...p,i?p.at(-1)+dst(route[i-1],x):0],[])
const span=paths.filter(p=>[1428255315,1428255316,258255181].includes(p[2]))
const ids=new Set(), bad=[];let probes=0,swept=0,railDenied=0,water=0,maxStepY=0,sideWaterDenied=0
for (const dir of [1,-1]){
 let prev
 for(let i=1;i<route.length;i++){
  const k=dir===1?i:route.length-i,a=route[k+(dir===1?-1:0)],b=route[k+(dir===1?0:-1)],N=Math.ceil(dst(a,b)/.12)
  for(let j=0;j<=N;j++){
   const q=seg(a,b,j/N),floor=surface(...q);probes++
   if(!pass(...q))bad.push([q,'domain'])
   if(prev){swept++;if(walkStep(...prev,surface(...prev),...q)===null)bad.push([q,'collision']);maxStepY=Math.max(maxStepY,Math.abs(floor-surface(...prev)))}
   if(inRiver(...q)){water++;const e=span.find(([a,b])=>dst(q,project(q,a,b))<.016);if(!e)bad.push([q,'water off bridge']);else ids.add(e[2])}
   prev=q
  }
 }
}
for(let d=0;d<=lengthOfSpan;d+=.2)for(const side of [-1,1])for(const pm of [-1,1]){
 const p=spanPoint(d,side*2.19),q=spanPoint(Math.min(lengthOfSpan,Math.max(0,d+pm*.14)),side*2.44)
 if(walkStep(...p,surface(...p),...q)===null)railDenied++;else bad.push([p,q,'rail'])
}
for(const side of [-1,1])for(let t=13;t<=41;t+=.2){const q=spanPoint(t,side*3.4);if(inRiver(...q)&&!pass(...q))sideWaterDenied++}
const narr={key:'preview-svislach',name:'Свислочь · Музыкальный — Остров слёз',ends:['К Музыкальному','На Остров слёз'],path:route,stops}
const result={scope:'Offline re-created geometric proof on verified source bytes; not a browser/live/build receipt or a new Git HEAD.',length:m.at(-1),vertices:route.length,probes,swept,maxStepY,railDenied,sideWaterDenied,water,crossings:[...ids],bad,stops:stops.map(s=>{const q=route[s.index]; return {...s,x:q[0],z:q[1],lat:53.907-q[1]/111300,lon:27.557+q[0]/65700,eye:surface(...q)+1.77,d:m[s.index]}}),legs}
fs.writeFileSync('svislach-proof.json',JSON.stringify(result,null,2)+'\n')
assert.deepEqual(bad,[]);assert.deepEqual([...ids].sort(),[1428255315,1428255316,258255181].sort());assert.ok(railDenied>=1000)
fs.writeFileSync('svislach-walk.json',JSON.stringify(narr,null,2)+'\n')
