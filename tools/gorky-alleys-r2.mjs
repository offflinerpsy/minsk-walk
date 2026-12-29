import assert from 'node:assert/strict'
import { city, ground, walkStep, R, samples } from '../src/geo.js'
import { seamAxis, seamKerb, vergeTrees, rememberAlleyTrunks } from '../src/parkAlleys.js'
import { gorkyAlleys as route } from '../src/trail.js'
import v from '../data/visit-gorky-alleys.json' with { type: 'json' }
const round=(v,n=6)=>Number(v.toFixed(n))
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const sample=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const kerb=seamKerb()
rememberAlleyTrunks(vergeTrees())
let minClearance=Infinity,largestStep=0,checks=0,crossings=0
for(let i=1;i<seamAxis.length;i++){
 const prev=seamAxis[i-1],next=seamAxis[i],len=d(prev,next),nx=(prev[1]-next[1])/len,nz=(next[0]-prev[0])/len
 for(const dir of [-1,1])for(const off of [-.35,0,.35]){
  let last=null
  for(let j=0;j<=100;j++){
   const pos=sample(prev,next,(dir===1?j:100-j)/100);pos[0]+=nx*off;pos[1]+=nz*off
   const y=ground(...pos)
   minClearance=Math.min(minClearance,...kerb.flat().map(p=>d(p,pos)))
   if(last){
    if(!walkStep(last[0],last[1],ground(...last),...pos))crossings++
    largestStep=Math.max(largestStep,Math.abs(ground(...last)-y))
   }
   checks++;last=pos
  }
 }
}
rememberAlleyTrunks([])
assert.equal(crossings,0);assert.ok(minClearance>.58)
const coordinates=v.views.map((c,i)=>{
 const [x,z,h,a,b,t]=c.pose
 return {i:i+1,title:c.title,x,z,lat:round(53.907-z/111300,7),lon:round(27.557+x/65700,7),yaw:round((Math.atan2(a-x,z-b)*180/Math.PI+360)%360,3),pitch:round(Math.atan2(ground(a,b)+t-ground(x,z)-h,Math.hypot(a-x,b-z))*180/Math.PI,3)}
})
// PlaneGeometry renders two triangles per cell, not the bilinear ground
// used by the walking model. Check the real rendered plane under the edges.
const grid=2*R/(samples-1)
function renderedY(x,z){
 const u=(x+R)/grid,v=(z+R)/grid
 const X=Math.floor(u)*grid-R,Z=Math.floor(v)*grid-R,p=u%1,q=v%1
 const a=ground(X,Z),b=ground(X,Z+grid),c=ground(X+grid,Z+grid),d=ground(X+grid,Z)
 return p+q<=1 ? a*(1-p-q)+b*q+d*p : c*(p+q-1)+b*(1-p)+d*(1-q)
}
const kerbContact={points:0,maxOpenGapM:0,minTopAboveM:Infinity,maxTopAboveM:0}
for(let i=1;i<kerb.length;i++)for(let k=0;k<=12;k++)
 for(const side of [0,1]){
  const [x,z]=sample(kerb[i-1][side],kerb[i][side],k/12)
  const y=ground(x,z),r=renderedY(x,z),top=y+(side===0?.042:.031)-r
  kerbContact.points++
  kerbContact.maxOpenGapM=Math.max(kerbContact.maxOpenGapM,y-.032-r)
  kerbContact.minTopAboveM=Math.min(kerbContact.minTopAboveM,top)
  kerbContact.maxTopAboveM=Math.max(kerbContact.maxTopAboveM,top)
 }
for(const k of ['maxOpenGapM','minTopAboveM','maxTopAboveM'])kerbContact[k]=round(kerbContact[k])
assert.equal(kerbContact.maxOpenGapM,0)
assert.ok(kerbContact.minTopAboveM>.01)
const length=seamAxis.slice(1).reduce((acc,x,i)=>acc+d(x,seamAxis[i]),0)
const report={wayIds:[1531432855,261692439,326579607,326579615],routeLength:round(route.length),routeVertices:route.path.length,thresholdNode:382892770,kerbGeometry:{sampledAxisM:round(length),stripWidthM:.14,stripMaxHeightM:.042,stripSections:kerb.length,visualEstimateNotFieldSurvey:true},kerbContact,centerAndFlanks:{checks,crossings,minClearance:round(minClearance),largestFloorStepM:round(largestStep)},addableTrees:vergeTrees().length,coordinates,nearForks:{planetariumSeam:[1081.4,248.8],wheelSeam:[1109.7,423.6],wheelBifurcation:[1132.6,421.6],fourWayAxes:city.roads.filter(([, , , p])=>p.some((x,i)=>i%2===0&&x===1132.6&&p[i+1]===421.6)).map(r=>r[3])}}
console.log(JSON.stringify(report,null,2))
