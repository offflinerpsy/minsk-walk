import test from 'node:test'
import assert from 'node:assert/strict'
import {beltReport} from '../tools/gum-belt.mjs'
test('GUM: both exposed ends stop straight and diagonal approaches before eye, body or shoulder enters actual stone',()=>{
  const r=beltReport();assert.equal(r.meshCount,4);assert.equal(r.cases.length,50)
  for(const q of r.cases){
    assert.ok(q.accepted>0,q.name+' never moved');assert.equal(q.blocked,1,q.name+' not stopped')
    assert.deepEqual([q.eyeIn,q.bodyIn,q.capsuleIn],[0,0,0],q.name)
  }
  for(const q of r.walkways){assert.equal(q.blocked,0);assert.equal(q.capsuleIn,0)}
  console.log(r.cases.length,'collision approaches;',r.walkways.length,'bidirectional pavement paths;',r.walkways.reduce((a,p)=>a+p.accepted,0),'clear steps')
})

import {slideReport} from '../tools/gum-belt-slide.mjs'
test('GUM: blocked diagonal steps may slide in world X/Z without any eye, body or shoulder clipping',()=>{
  const q=slideReport()
  assert.equal(q.runs,60);assert.ok(q.slideMoves>0 && q.blocked>0 && q.accept>0)
  assert.deepEqual([q.eye,q.body,q.shoulder],[0,0,0])
  assert.ok(q.minClearance>=.18)
  console.log('Wall slides',JSON.stringify(q))
})
