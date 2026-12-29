import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const base='docs/evidence/gorky-alleys', path=join(base,'browser')
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=readFileSync('dist/index.html'),hash=sha(bytes)
const proof={offlineSHA256:hash,offlineBytes:bytes.length,photoCompares:0,markerMouse:0,markerEnter:0,routeReturns:0,screenshots:0,browser:[]}
for(const [w,h] of [[390,844],[1350,875]])for(const mode of ['webgl','fallback']){
 const profile=JSON.parse(readFileSync(join(path,mode+'-'+w+'x'+h+'.json')))
 assert.equal(profile.success,true);assert.equal(profile.buildSha256,hash);assert.equal(profile.errors.length,0)
 assert.equal(profile.orientationRestored,true);assert.deepEqual(profile.mapSelected,[6,7,1])
 assert.equal(profile.runs.length,24)
 assert.ok(mode==='fallback'?!profile.renderer:typeof profile.renderer==='string')
 for(const [idx,r] of profile.runs.entries()){
  assert.equal(r.angle,idx%8+1);assert.ok(r.pins>0 && r.pin && r.sameAngle);assert.ok(r.photo.w>0&&r.photo.h>0)
  assert.equal(sha(readFileSync(join(path,r.shot.file))),r.shot.sha256)
 }
 assert.equal(sha(readFileSync(join(path,profile.mapShot.file))),profile.mapShot.sha256)
 proof.photoCompares+=profile.runs.length;proof.markerMouse+=profile.runs.length;proof.markerEnter+=profile.runs.length;proof.routeReturns++;proof.screenshots+=profile.runs.length+1
 proof.browser.push({width:w,height:h,mode,engine:profile.engine,renderer:profile.renderer,returnDistance:profile.routeAfter.d,mapStops:profile.mapSelected,returnOnRotation:profile.orientationRestored,maxHorizontalEyeErrorM:Math.max(...profile.runs.map(r=>r.posErr))})
}
assert.equal(JSON.parse(readFileSync(join(base,'static-dusk-deeplink.json'))).buildSha256,hash)
writeFileSync(join(base,'receipt.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof))
