import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { stationStopState as state, stationXYZ, stationStop as S } from '../src/additions/station-stop.js'
const cur=process.argv[2]??'docs/qa/station-stop/'
const cycles=[]
for(const q of [4,3,6]){
 const dur=state(0,0,q).duration
 let rows=0,open=0,movingOpen=0,stationaryEvenOpening=true,maxGap=0,minPair=1e4,minWheel=1e4
 const actual=new Map()
 let inbound=0,outbound=0,carried=0
 for(let t=0;t<dur*2;t+=.02){
  rows++
  const s=state(t,0,q)
  const key=s.cycle+' '+s.phase
  if(s.phase==='approach'||s.phase==='brake')inbound++
  if(s.phase==='departure')outbound++
  if(s.opening>0){open++;if(s.speed!==0||s.offset!==0)movingOpen++;stationaryEvenOpening&&=s.offset===0&&s.speed===0}
  if(s.phase==='departure'&&s.boarded===q)carried++
  if(!actual.has(key))actual.set(key,{firstSample:s.time,phase:s.phase,cycle:s.cycle})
  for(const p of s.riders){
   if(p.phase==='waiting')maxGap=Math.max(maxGap,p.local[0]+S.bodyRadius-S.curb)
   if(p.phase==='boarding'&&p.local[0]>S.doorPlane-.33&&p.local[0]<S.doorPlane+.33) {
     for(const axle of [-2.609,3.291])minWheel=Math.min(minWheel,Math.hypot(Math.max(0,-1.224-p.local[0]),p.local[2]-axle)-.47825-S.bodyRadius)
   }
  }
  for(let i=0;i<s.riders.length;i++)for(let j=i+1;j<s.riders.length;j++){
   const a=s.riders[i].position,b=s.riders[j].position
   minPair=Math.min(minPair,Math.hypot(a[0]-b[0],a[2]-b[2]))
  }
 }
 cycles.push({queuePerCycle:q,secondsPerCycle:dur,samplesAt50Hz:rows,openDoorSamples:open,motionWithDoorsOpen:movingOpen,
  stationaryEvenOpening,waitPersonRoadPenetrationMetres:maxGap,passengerMinCenterSpacingMetres:minPair,
  lowerBoundTyreGapMetres:minWheel,inboundSamples:inbound,outboundSamples:outbound,
  departureSamplesWithAllAboard:carried,phaseTrace:[...actual.values()]})
}
const example=[]
const split=state(0,0,4).duration
const limit=split+state(0,0,3).duration
for(let t=0;t<limit;t+=.02) {
 const cycle=t<split?0:1, s=state(t-(cycle?split:0),0,cycle?3:4)
 example.push({cycle,phase:s.phase,open:s.opening>0,moving:s.speed!==0,offset:s.offset,allAboard:s.boarded===(cycle?3:4)})
}
const actualDemo={
 seconds:limit,samplesAt50Hz:example.length,openDoorSamples:example.filter(x=>x.open).length,
 movingWithDoorsOpen:example.filter(x=>x.open&&(x.moving||x.offset!==0)).length,
 completeDepartureSamples:example.filter(x=>x.phase==='departure'&&x.allAboard).length,
 cycleChecks:[0,1].map(i=>({i,phases:[...new Set(example.filter(s=>s.cycle===i).map(s=>s.phase))]})),
}
const route={stopped:stationXYZ(0,0),motionAzimuthDeg:Math.atan2(Math.sin(S.routeYaw),-Math.cos(S.routeYaw))*180/Math.PI,
  laneOffsetMetres:S.laneOffset,curbRelativeMetres:S.curb,bodyToCurbNominalGapMetres:-S.curb-1.275,
  minimumQueueCapsuleFromCurbMetres:(S.curb-(S.curb-.55-.53)-S.bodyRadius)}
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const result={route,actualDemo,cycles,referenceFiles:{moduleSHA256:hash('src/additions/station-stop.js'),riderPoseSHA256:hash('src/additions/station-stop-rider.js'),busBaseSHA256:hash('src/additions/maz203.js')}}
writeFileSync(cur+'/numerical.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify({route,cycles:cycles.map(({phaseTrace,...s})=>s)},null,2))
