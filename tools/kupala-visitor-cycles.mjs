// Controlled visitor path: the same guided entry gate, clock, route interpolation and car geometry as the application.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url';import {writeFileSync} from 'node:fs'
import {crossingWalk as walk} from '../src/trail.js'
import {createSignalClock,permittedDistance,signals,actors,local,length} from '../src/additions/kupala-crossing-logic.js'
export function simulate(){
 const reports=[]
 for(const dir of [-1,1])for(const speed of [.95,1.7,3.2])for(const t0 of [0,11.9,39,73])for(const pause of [0,60]){
  const closing=dir>0?walk.marks[4]-.9:walk.marks[7]+.9;let d=closing,held=0,near=Infinity,checks=0,entries=0,exit=false,pauseAt=null,allRed=0,prev=null,signalAtExit=0;
  const clock=createSignalClock()
  for(let i=0;i<4*80*60;i++){
   const now=t0+i/60, [x,z]=walk.sample(d),[s,n]=local(x,z),inside=s>=0&&s<=length&&Math.abs(n)<=2.08,model=clock(now,inside),signal=signals(model);
   if(inside){
    if(pause&&pauseAt===null&&(dir>0?s:length-s)>length*.35)pauseAt=now;
    if(prev!==null&&Math.abs(model-prev)<1e-9)allRed++;
    for(const c of actors(model).cars)if(c.visible){const side=Math.abs(c.n-n)-2.45,along=Math.abs(s-c.s)-1.02;const gap=Math.hypot(Math.max(0,side),Math.max(0,along))-.29;near=Math.min(near,gap);assert.ok(gap>0.15,JSON.stringify({dir,speed,t0,pause,i,model,s,d,gap}));checks++}
   }
   prev=model;const next=d+dir*speed/60,nd=permittedDistance(d,next,dir,walk.marks,model);
   if(d===closing&&Math.abs(nd-d)>1e-8){entries++;assert.ok(signal.enter)}
   if(Math.abs(nd-d)<1e-9)held++;
   if(!pauseAt||now-pauseAt>=pause)d=nd;
   if(dir>0?d>walk.marks[7]+1:d<walk.marks[4]-1){exit=true;signalAtExit=Math.round(model*1000)/1000;break}
  }
  assert.equal(entries,1);assert.ok(exit&&checks>0);if(pause)assert.ok(allRed>0)
  reports.push({direction:dir,speed,startingPhase:t0,stationaryInsideSeconds:pause,entryHoldFrames:held,protectiveAllRedFrames:allRed,bodyComparisons:checks,minClearanceM:+near.toFixed(6),signalClockValueAtExit:signalAtExit})
 }
 return {description:'48 complete controllable visitor crossings, 60 Hz. Starts include last 100 ms of green; half stop inside the carriageway for 60 s. Width and vehicle length included. This is a simulation, not a measured municipal timing.',cases:reports,totalBodyComparisons:reports.reduce((n,r)=>n+r.bodyComparisons,0),minimumClearanceM:Math.min(...reports.map(r=>r.minClearanceM)),successful:reports.length}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const r=simulate();writeFileSync('docs/evidence/kupala-crossing/guided-cycles.json',JSON.stringify(r,null,2)+'\n');console.log(r.successful,r.totalBodyComparisons,r.minimumClearanceM)}
