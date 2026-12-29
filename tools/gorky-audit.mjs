import * as T from 'three'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { points, ground, surface, pass, walkStep, wet } from '../src/geo.js'
import { gorkyParkWalk as track } from '../src/trail.js'
import { visitFor } from '../src/visitData.js'
import {
  gorky, gateAt, gateLocal, gateBlocksDetail, bridgePosition, parkBridgeAt, parkBridgeLength,
  bridgeDeckHalf, stair, fixedIronBays,
} from '../src/gorkyGround.js'
import { installGorky, gorkyUrns } from '../src/additions/gorky-park-gates.js'

function verify(ok, message, obj) { if(!ok) throw Error(message + (obj ? ': '+JSON.stringify(obj):'')) }
const nz = (n)=>Number(n.toFixed(6))
const img = (q)=>({ hero:q.photo, latitude:q.lat, longitude:q.lon })
const physical = {
  routeLengthM:track.length, routePoints:track.path.length, cameraEye:1.77,
  stairsHeightOsmTag:stair.rise, countModelledStairRisers:stair.count,
  columnRows:[], rowSeparationM:[], openClearWidthM:[], sidePathSamples:0, urnsPerModeledRoofLine:gorkyUrns.length,
  fixedIronBaySections:fixedIronBays.length,
  throughRoutes:[], blockedSamples:0,maxStepM:0,rays:0,maxSupportDeltaM:0,
  reach:[],
}
const cols=gorky.columns.map(v=>v.center)
for(const f of [cols.filter(a=>a[1]<1),cols.filter(a=>a[1]>2)]){
  const sorted=f.sort((a,b)=>a[0]-b[0])
  verify(sorted.length===6,'row length',sorted)
  physical.columnRows.push(sorted.slice(1).map(([u],i)=>nz(u-sorted[i][0])))
  physical.openClearWidthM.push(nz(sorted[3][0]-sorted[2][0]-gorky.columnBaseWidth))
  verify(physical.openClearWidthM.at(-1)>1.20,'less than 1.20 m physical clear aperture')
}
for(let i=0;i<6;i++)physical.rowSeparationM.push(nz(Math.abs(cols.filter(a=>a[1]>2).sort((a,b)=>a[0]-b[0])[i][1]-cols.filter(a=>a[1]<1).sort((a,b)=>a[0]-b[0])[i][1])))
for (const off of [-.34,-.20,0,.20,.34])for (const dir of [1,-1]){
  let prev, completed=0,maxStep=0,bridge=0
  for(let l=0;l<=Math.ceil(track.length/.055);l++){
    const f=Math.min(l*.055,track.length),d=dir===1?f:track.length-f
    let [x,z]=track.sample(d)
    const [a,b]=track.sample(d+.18),[c,e]=track.sample(d-.18),k=Math.hypot(a-c,b-e)
    x+=off*(b-e)/k;z-=off*(a-c)/k
    const y=surface(x,z)
    verify(pass(x,z),'closed documented path',[d,x,z,off,gateBlocksDetail(x,z)])
    if(prev){verify(walkStep(...prev,x,z)===y,'motion broke',[d,off]);maxStep=Math.max(maxStep,Math.abs(y-prev[2]))}
    const [a0,b0]=bridgePosition(x,z)
    if(a0>=0&&a0<=parkBridgeLength&&Math.abs(b0)<bridgeDeckHalf)bridge++
    prev=[x,z,y]
    completed++
  }
  verify(maxStep<.162,'unexpected threshold step',[off,maxStep])
  physical.throughRoutes.push({dir,lateralM:off,steps:completed,bridgeSteps:bridge,maxStepM:nz(maxStep)})
  physical.maxStepM=Math.max(nz(maxStep),physical.maxStepM)
}
for(const dir of [1,-1]){
  const p = dir > 0 ? gorky.pavilionAccess : [...gorky.pavilionAccess].reverse()
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),M=Math.ceil(L/.08)
    for(let j=0;j<=M;j++){
      const q=a.map((v,k)=>v+(b[k]-v)*j/M)
      verify(pass(...q),'closed way between the pavilions',{dir,i,j,q})
      physical.sidePathSamples++
    }
  }
}
for(const bay of [...gorky.fences,...fixedIronBays])for(let i=1;i<bay.length;i++){
 const [a,b]=bay[i-1], [c,d]=bay[i]
 for(let k=1;k<=30;k++){
  const t=k/31
  const q=gateAt(a+(c-a)*t,b+(d-b)*t)
  verify(!pass(...q),'able to cross iron',q);physical.blockedSamples++
 }
}
for(let s=0;s<=parkBridgeLength;s+=.09)for(const side of [-1,1]){
 const q=parkBridgeAt(s,side*(bridgeDeckHalf-.07))
 verify(!pass(...q) && gateBlocksDetail(...q)==='bridge-rail','able to step past bridge rail',[s,q])
 const w=parkBridgeAt(s,0)
 verify(!wet(...w),'wet centreline',[s,w])
 physical.blockedSamples++
}
const global=visitFor('gorky-park-gates')
for(const [i,v] of global.views.entries()){
 const [x,z,h,u,w,y]=v.pose
 verify(pass(x,z)&&h===1.77,'eye-height camera in obstruction',[i+1, v.pose])
 verify(global.photos.some(p=>p.photo===v.match),'view lacks accredited photo',[i+1,v.match])
 physical.reach.push({number:i+1,camera:v.pose.slice(0,3),latlon:[53.907-z/111300,27.557+x/65700],
   direction:nz((Math.atan2(u-x,z-w)*180/Math.PI+360)%360), eyeAboveModel:h,
   photo:v.match,referenceOnly:!!v.referenceOnly})
}
const shared=gorky.bridge.shared
physical.shared18={xz:shared,latlon:[53.907-shared[1]/111300,27.557+shared[0]/65700],
 phaseIndependentHeight:surface(...shared),axisBearing:nz((Math.atan2(gorky.bridge.ends[1][0]-gorky.bridge.ends[0][0],gorky.bridge.ends[0][1]-gorky.bridge.ends[1][1])*180/Math.PI+360)%360),
 gapXZFrom18M:nz(Math.hypot(shared[0]-901.210,shared[1]-290.004)),bridgeLengthM:nz(parkBridgeLength),
 deltaSupportFrom18BaselineM:nz(surface(...shared)-ground(...shared))}
verify(physical.shared18.gapXZFrom18M<.001 && Math.abs(physical.shared18.deltaSupportFrom18BaselineM)<.00001,'shared OSM seam')
physical.hero=img(points.find(s=>s.id==='gorky-park-gates'))

// Run actual exported mesh generation on the CPU. The plaque canvas is a
// stub only for this geometry test; screenshots and text are verified in Chrome.
globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},strokeText(){},fillText(){}})})}
const scene=new T.Scene(), g=installGorky(scene,ground)
scene.updateMatrixWorld(true)
physical.geometry={meshBatches:0,triangles:0}
g.traverse(c=>{if(!c.isMesh)return
  physical.geometry.meshBatches++
  physical.geometry.triangles+=(c.geometry.index?.count??c.geometry.attributes.position.count)/3
})
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1.39)
function floorRay(x,z){
 const y=surface(x,z)
 ray.ray.origin.set(x,y+.7,z)
 const hit=ray.intersectObject(g,true)[0]
 verify(hit && Math.abs(hit.point.y-y)<.037,'model and physics floor do not meet',[x,z,y,hit?.point.y])
 physical.maxSupportDeltaM=Math.max(physical.maxSupportDeltaM,Math.abs(hit.point.y-y))
 physical.rays++
}
for(let s=.02;s<parkBridgeLength-.02;s+=.13)for(const off of [-1.30,-.9,-.34,0,.34,.9,1.30])floorRay(...parkBridgeAt(s,off))
for(let v=stair.lower+.01;v<10.8;v+=.12)for(const u of [-.44,-.22,0,.22,.44])floorRay(...gateAt(u,v))
physical.maxSupportDeltaM=nz(physical.maxSupportDeltaM)
physical.sourceGzipSHA256=createHash('sha256').update(readFileSync('docs/evidence/gorky-park-gates/osm.json.gz')).digest('hex')
physical.photos=global.photos.length
console.log(JSON.stringify(physical,null,2))
