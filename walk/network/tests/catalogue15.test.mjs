import {frames22} from '../tools/network/stops22.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {frames15,facades15,traffic15} from '../tools/network/stops15.js'
import {sightChoices} from '../tools/network/virtual-sights.js'
import {createSignalClock} from '../../src/additions/kupala-crossing-logic.js'
test('15 inspection views select the same poses and sun as the live map',()=>{
 const rows=sightChoices().flatMap(group=>group[1])
 const ids22=new Set(frames22.map(r=>r[0]))
 assert.equal(ids22.size,15)
 assert.equal(rows.filter(row=>!row[0].startsWith('walk-')&&!ids22.has(row[0])).length,139)
 assert.deepEqual(rows.filter(r=>ids22.has(r[0])).sort(),[...frames22].sort())
 assert.equal(rows.filter(row=>row[0].startsWith('walk-')).length,8)
 assert.equal(facades15.length,7)
 assert.equal(traffic15.length,4)
 assert.equal(new Set(frames15.map(q=>q[0])).size,15)
 for(const row of frames15){
   const [key,label,pose,zoom,phase,note,ms]=row
   assert.deepEqual(rows.find(r=>r[0]===key)?.slice(0,5),[key,label,pose,zoom,phase])
   assert.ok(pose.length===6&&pose.every(Number.isFinite))
   assert.ok(zoom>0&&note.length>15)
   assert.ok([4200,15000].includes(ms))
 }
})
test('two independent time groups match the first frame on the crossing clock',()=>{
 const clocks=new Map()
 for(const [,,,,,,ms] of frames15){
  if(!clocks.has(ms))clocks.set(ms,createSignalClock())
  assert.equal(clocks.get(ms)(ms/1000,false),ms/1000)
 }
 assert.equal(clocks.size,2)
 const clock=createSignalClock()
 clock(4.2,false)
 assert.notEqual(clock(15,false),15)
})
