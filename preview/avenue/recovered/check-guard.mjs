import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {guardedEnd,snapToStop} from './src/p86-stop-guard.mjs'
import {city,project} from './src/geo.js'
import {tracks} from './src/trail.js'
const data=JSON.parse(readFileSync(process.argv[2]))
const records=[]
for(const rec of data.crossings){
 const local=city.crossings[rec.record],primary=project(rec.lat,rec.lon)
 const mismatch=Math.hypot(primary[0]-local[0],primary[1]-local[1])
 assert.ok(mismatch<.075,JSON.stringify({rec,mismatch}))
 assert.ok(rec.node&&rec.road&&rec.footway)
 assert.equal(rec.footwayTags.footway,'crossing')
 records.push({record:rec.record,node:rec.node,road:rec.road,footway:rec.footway,mismatchM:+mismatch.toFixed(6),primary,local,crossing:rec.crossing})
}
assert.equal(new Set(records.map(r=>r.node)).size,6)
assert.equal(records.filter(r=>r.crossing==='traffic_signals').length,5)
assert.equal(data.bridge.layer,1)
const safe=tracks.filter(t=>['preview-avenue','victory-rim'].includes(t.key))
assert.equal(safe.length,2)
for(const r of safe){
 assert.equal(guardedEnd(r.key,0,r.length).inwardDir,1)
 assert.equal(guardedEnd(r.key,r.length,r.length).inwardDir,-1)
 assert.equal(guardedEnd(r.key,r.length/2,r.length),null)
 assert.ok(!r.path.some((p,i)=>r.below(r.marks[i])))
}
assert.equal(snapToStop(457.434942631192,457.640892631192,true,true),false,'real GL regression: stored metre cannot snap near the guard')
assert.equal(snapToStop(457.434942631192,457.640892631192,true,false),true,'explicit seek keeps nearest stop')
assert.equal(snapToStop(457.434942631192,457.640892631192,false,true),true,'static fallback remains purposefully discrete')
assert.equal(snapToStop(457.64,457.64,true,true),true,'exact stop remains an exact stop')
assert.equal(guardedEnd('avenue',0,1),null,'Do not change old route')
assert.equal(guardedEnd('preview-avenue',NaN,1),null)
console.log(JSON.stringify({sourceRecords:records,bridgeLayer:data.bridge.layer,guarded:safe.map(s=>s.key),newUnderpassExits:0,stageTransitConnections:0},null,2))
