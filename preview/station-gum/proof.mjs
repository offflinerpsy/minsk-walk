import {readFileSync,writeFileSync} from 'node:fs'
import {city,pass,inside,walkStep,surface,blockedSurface} from './src/geo.js'
import {fountainCentre,plazaObstacles,skylights} from './src/plazaFootprints.js'
import {stationXYZ,stationStop,stationStopState} from './src/transit-data.mjs'
const read=(p)=>JSON.parse(readFileSync(p))
const need=(x,m)=>{if(!x)throw new Error(m)}
const dm=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const blend=(a,b,t)=>a.map((p,i)=>p+(b[i]-p)*t)
const sample=(a,b,s=.10)=>{const n=Math.ceil(dm(a,b)/s);return Array.from({length:n+1},(_,i)=>n?blend(a,b,i/n):a)}
const step=(a,b)=>walkStep(...a,surface(...a),...b)
const ok=(a,b)=>sample(a,b,.22).every((p,i,v)=>pass(...p)&&!blockedSurface(...p)&&(!i||step(v[i-1],p)!==null&&step(p,v[i-1])!==null))
const P=city.paved.map(p=>{
 const xs=p[0].filter((_,i)=>!(i%2)),zs=p[0].filter((_,i)=>i%2)
 return [p,Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
}).filter(([,a,b,c,d])=>c>-850&&a<110&&d>1140&&b<1800)
const paving=(x,z)=>P.some(([p,a,b,c,d])=>x>=a&&x<=c&&z>=b&&z<=d&&inside(x,z,p[0])&&!p.slice(1).some(h=>inside(x,z,h)))
const paved=(a,b)=>ok(a,b)&&sample(a,b,.25).every(p=>paving(...p))
const k=p=>p.join(',')
const N=new Map()
function edge(a,b,i){
 if(k(a)===k(b))return
 for(const [u,v]of [[a,b],[b,a]]){if(!N.has(k(u)))N.set(k(u),[]);N.get(k(u)).push([v,i])}
}
for(const [i,[kind,,bridge,p]] of city.roads.entries()){
 if(![0,1].includes(kind)||bridge)continue
 for(let j=2;j<p.length;j+=2){
  const a=p.slice(j-2,j),b=p.slice(j,j+2)
  if([a,b].every(([x,z])=>-1150<=x&&x<=-240&&1110<=z&&z<=1800)&&ok(a,b))edge(a,b,i)
 }
}
function search(a,b,next,evaluate,same) {
 const records=new Map([[k(a),[0,a,null,null]]]),q=[[evaluate(a),a]],done=new Set()
 while(q.length){
  q.sort((x,y)=>y[0]-x[0]);const [,n]=q.pop(),id=k(n)
  if(done.has(id))continue;done.add(id)
  const here=records.get(id)
  if(same(n,b)){
   let q=here,path=[],sources=[]
   while(q){path.push(q[1]);sources.push(q[3]);q=records.get(q[2])}
   return {path:path.reverse(),sources:sources.reverse().slice(1)}
  }
  for(const [m,ref]of next(n)){ const id2=k(m), c=here[0]+dm(n,m)
   if(!records.has(id2)||c<records.get(id2)[0]) {records.set(id2,[c,m,id,ref]);q.push([c+evaluate(m),m])}
  }
 }
 throw new Error('Unproved link: '+k(a)+' → '+k(b))
}
const equal=(a,b)=>k(a)===k(b)
const street=(a,b)=>search(a,b,p=>N.get(k(p))||[],()=>0,equal)
const connector=(a,b)=>paved(a,b)?[a,b]:search(a,b,p=>{
 const list=[]
 if(dm(p,b)<2.5&&paved(p,b))list.push([b,'paving'])
 for(let x=Math.floor(p[0])-1;x<=Math.ceil(p[0])+1;x++)for(let z=Math.floor(p[1])-1;z<=Math.ceil(p[1])+1;z++){
  const v=[x,z]
  if(Math.abs(x-a[0])<=60&&Math.abs(z-a[1])<=60&&dm(v,p)<=1.8&&!equal(v,p)&&paved(v,p))list.push([v,'paving'])
 }
 return list
},p=>dm(p,b),equal).path
const station=read('data/visit-station.json').views[1].pose.slice(0,2)
const bus=[-446.7,1732.605],platform=[-448.5,1738.5],side=[-448.902,1738.252],west=[-471.9,1731.1]
const approach=[station,[-418.8,1763.7],[-416.5,1755.7],[-415.2,1749.3],[-430.1,1744.1],side,platform,bus]
need(paved(approach[0],approach[1])&&paved(side,platform),'Station concourse not proved')
const gates=[-351.1,1596.5],junction=[-767.7,1325],square=[-731,1312],ringJoin=[-593,1237],GUM=[66.3,751.8]
const r1=street(west,gates),r2=street(gates,junction)
const centreWalk=[bus,platform,side,...r1.path,...r2.path.slice(1)]
need(paved(junction,square),'west plaza paving gap')
const ring=Array.from({length:41},(_,i)=>fountainCentre.map((p,j)=>p+20*(j?Math.sin:Math.cos)(Math.PI*2*(i%40)/40)))
const join=connector(ringJoin,ring[0])
need(ring.slice(1).every((p,i)=>paved(ring[i],p)),'rim route leaves roadway')
const around=[...join,...ring.slice(1),...join.slice(0,-1).reverse()]
const source=read('data/avenue-walk.json')[0].before
const avenue=source.slice(0,source.findIndex(p=>equal(p,GUM))+1)
const splice=avenue.findIndex(p=>equal(p,ringJoin))
// Stay on the same north pavement. Stop before the mouth near the corner,
 // never enter or infer use of the unverified #16 access.
const GumA=[74.22,744.92],GumEnd=[100.22,722.28],GumNoGo=[101,721.6]
need(blockedSurface(...GumNoGo),'corner open/closed scope no longer matches the pinned scene')
const gumCorner=[GUM,GumA,GumEnd]
const whole=[...approach,...centreWalk.slice(1),square,...avenue.slice(1,splice+1),...around.slice(1),...avenue.slice(splice+1),...gumCorner.slice(1)]
function run(label,path){
 let metres=0,probes=[]
 for(let i=1;i<path.length;i++){metres+=dm(path[i-1],path[i]);probes.push(...sample(path[i-1],path[i]).slice(0,-1))}
 probes.push(path.at(-1))
 const tests=[probes,[...probes].reverse()].map(ps=>{
  const failed=[];let clearance=Infinity
  for(const [i,p]of ps.entries()){
   if(!pass(...p)||blockedSurface(...p)||i>0&&step(ps[i-1],p)===null)failed.push([i,...p])
   for(const [x,z,r] of plazaObstacles)clearance=Math.min(clearance,dm(p,[x,z])-r)
  }
  need(!failed.length,label+': collision '+JSON.stringify(failed.slice(0,3)))
  const xyz=p=>[p[0],surface(...p)+1.77,p[1]]
  return {probes:ps.length,failed:failed.length,clearance,eyeMetres:1.77,entryXYZ:xyz(ps[0]),entryYaw:Math.atan2(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1]),exitXYZ:xyz(ps.at(-1)),exitYaw:Math.atan2(ps.at(-2)[0]-ps.at(-1)[0],ps.at(-2)[1]-ps.at(-1)[1])}
 })
 return {label,metres,path,tests}
}
// Verify two complete cycles for each queue at 120 Hz (including last phase).
// Review of the renderer/step mesh/visual transit preservation still separate.
function cycles(q){
 const first=stationStopState(0,0,q), phases=new Set(),seen=new Set();let last,done=0,boards=0,samples=0,open=0,speedAtOpening=0,maxMotion=0
 for(let i=0;i<Math.ceil(240*first.duration);i++){
  const s=stationStopState(i/120,0,q)
  if(s.opening>0){open++;speedAtOpening=Math.max(speedAtOpening,s.speed)}
  if(last&&s.cycle===last.cycle&&s.busVisible&&last.busVisible)maxMotion=Math.max(maxMotion,Math.hypot(s.pose[0]-last.pose[0],s.pose[2]-last.pose[2]))
  if(s.cycle===2)break
  phases.add(s.phase);seen.add(s.cycle);if(s.phase==='headway')done|=1<<s.cycle
  boards=Math.max(boards,s.boarded);last=s;samples++
 }
 need(seen.size===2&&done===3&&boards===q&&speedAtOpening===0,'bad bus phases')
 const onHold=stationStopState(first.duration*.51,0,q)
 need(JSON.stringify(onHold)===JSON.stringify(stationStopState(first.duration*.51,0,q)),'deterministic restoration failed')
 return {queue:q,durationEachSeconds:first.duration,samples,framesOpen:open,peakSpeedAtOpening:speedAtOpening,completedCycles:2,maxBoarded:boards,maxInteriorFrameDisplacement:maxMotion,phases:[...phases],resumeParity:'same virtual time yields exact state; not a browser navigation result'}
}
const report={kind:'numerical fixture, not field confirmation, no player/PR/browser',domes:skylights.length,basinRadius:plazaObstacles[0][2],curbXZ:stationXYZ(stationStop.curb,stationStop.door),issue16ExitsOpened:0,closedGUMApproach:{from:GumEnd,blockedAt:GumNoGo,metres:dm(GumEnd,GumNoGo)},
 routes:[run('Station canopy to setback',approach),run('Bus setback to Gates to square west entry',centreWalk),run('Paving around bowl',around),run('North pavement approach to GUM corner before closed mouth',gumCorner),run('Whole chain',whole)],streetSourceWayIndices:[...r1.sources,...r2.sources],transit:[cycles(0),cycles(6)]}
console.log(JSON.stringify(report,null,2))
