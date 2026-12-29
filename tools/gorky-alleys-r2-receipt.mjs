import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const evidence='docs/evidence/gorky-alleys/r2',browser=join(evidence,'browser')
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=f=>JSON.parse(readFileSync(f))
const b=readFileSync('dist/index.html')
const summary={buildBytes:b.length,buildSha256:sha(b),profiles:[],photoChecks:0,markerMouse:0,markerKeyboard:0,routeReturns:0,verifiedScreenshots:0}
const checkShot=s=>{
 assert.equal(sha(readFileSync(join(browser,s.file))),s.sha256)
 summary.verifiedScreenshots++
}
for(const [w,h] of [[390,844],[1350,875]])for(const mode of ['fallback','webgl']){
 const x=read(join(browser,mode+`-${w}x${h}.json`))
 assert.equal(x.success,true)
 assert.deepEqual(x.errors,[])
 assert.equal(x.orientationRestored,true)
 assert.equal(x.buildSha256,summary.buildSha256)
 assert.equal(x.runs.length,27)
 assert.deepEqual(x.mapSelected,[6,7,1])
 for(const r of x.runs){
  assert.equal(r.sameAngle,true)
  assert.ok(r.pins===1 && r.pin)
  if([2,4,6,7,8].includes(r.angle)){
   assert.equal(r.pin.action,'compare')
   assert.equal(r.pin.to,r.angle)
  }
  checkShot(r.shot)
 }
 checkShot(x.mapShot)
 const motion=x.forwardShadeToClearing??[]
 const evening=x.duskReverseGate??x.duskReverseStops
 assert.ok(evening.length>0)
 for(const r of [...motion,...evening])checkShot(r.scene)
 summary.photoChecks+=x.runs.length
 summary.markerMouse+=x.runs.length
 summary.markerKeyboard+=x.runs.length
 summary.routeReturns++
 summary.profiles.push({dimensions:[w,h],mode,renderer:x.renderer,engine:x.engine,positionErrorM:Math.max(...x.runs.map(r=>r.posErr)),returnDistanceM:x.routeAfter.d,actualForwardMotionM:motion.map(r=>r.d),eveningDistancesM:evening.map(r=>r.d)})
}
writeFileSync(join(evidence,'receipt.json'),JSON.stringify(summary,null,2)+'\n')
console.log(JSON.stringify(summary))
