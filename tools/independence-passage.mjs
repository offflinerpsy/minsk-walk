import assert from 'node:assert/strict'
import { ground, walkStep, pass } from '../src/geo.js'
import { plazaObstacles } from '../src/plazaFootprints.js'
import visit from '../data/visit-independence.json' with {type:'json'}
const report = {fixtures:plazaObstacles.length,cameraLandings:[],segmentsAround:0,inwardBlocked:0,diagonalBlocked:0,minRimHeightM:Infinity,maxRimHeightM:-Infinity}
for (const {title,pose:[x,z]} of visit.views) {
 assert.ok(pass(x,z),title)
 report.cameraLandings.push({title,x,z,ground:ground(x,z)})
}
for (let j=0;j<plazaObstacles.length;j++) {
 const [cx,cz,r]=plazaObstacles[j]
 for(const reverse of [-1,1]) {
  for(let i=0;i<720;i++){
   const a=2*Math.PI*i/720,b=a+reverse*2*Math.PI/720
   const [u,v]=[Math.cos(a),Math.sin(a)]
   const point=(x,z,m)=>[cx+m*x,cz+m*z]
   const p=point(u,v,r+.27),q=point(Math.cos(b),Math.sin(b),r+.27)
   const floor=ground(...p)
   assert.ok(pass(...p) && walkStep(...p,floor,...q)!==null,'circumference '+j+' '+i)
   report.segmentsAround++
   const stop=point(u,v,r+.03)
   assert.equal(walkStep(...p,floor,...stop),null)
   report.inwardBlocked++
   const target=point(Math.cos(a+reverse*.16/r),Math.sin(a+reverse*.16/r),r+.035)
   assert.equal(walkStep(...p,floor,...target),null)
   report.diagonalBlocked++
   if(!j){
    const rise=ground(cx,cz)+.71-ground(...point(u,v,r))
    report.minRimHeightM=Math.min(report.minRimHeightM,rise);report.maxRimHeightM=Math.max(report.maxRimHeightM,rise)
   }
  }
 }
}
console.log(JSON.stringify(report,null,2))
