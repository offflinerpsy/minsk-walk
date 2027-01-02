import test from 'node:test'
import assert from 'node:assert/strict'
import {currentGuidedStop,nextGuidedStop} from '../tools/network/guidedStops22.mjs'
import {cityWalkPresets,reverseCityWalk} from '../tools/network/cityWalk20.mjs'
test('All five walks visit each intervening stop in both directions even at 64x flight speed',()=>{
 for(const [,,keys] of cityWalkPresets()){
  const path=keys.map((_,i)=>[i*17.2,0]),ids=keys.map((_,i)=>i)
  const stops=keys.map((key,i)=>({key,index:i,at:path[i][0]}))
  const walk={path,ids,stops,meters:stops.at(-1).at}
  for(const row of [walk,reverseCityWalk(walk)]){
   let d=0
   assert.equal(currentGuidedStop(row.stops,d).key,row.stops[0].key)
   for(const target of row.stops.slice(1)){
    assert.equal(nextGuidedStop(row.stops,d,d+.1),undefined)
    const next=nextGuidedStop(row.stops,d,d+18*64*.25)
    assert.equal(next,target)
    d=next.at
    assert.equal(currentGuidedStop(row.stops,d),target)
   }
   assert.equal(nextGuidedStop(row.stops,d,d+1),undefined)
  }
 }
})
test('Seek and pause never snap to skipped sights or re-trigger the same stop',()=>{
 const s=[{at:0},{at:143.21},{at:412.75}]
 assert.equal(nextGuidedStop(s,143.21-1e-9,152),undefined)
 assert.equal(nextGuidedStop(s,144,142),undefined)
 assert.equal(nextGuidedStop(s,144,420),s[2])
 assert.equal(nextGuidedStop(s,0,NaN),undefined)
 assert.equal(currentGuidedStop(s,141),undefined)
})
