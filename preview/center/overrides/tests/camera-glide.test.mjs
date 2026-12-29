import test from 'node:test'
import assert from 'node:assert/strict'
import {pairs} from '../src/trail.js'
for(const dir of [-1,1])test('camera advances continuously to/from index 7 while the walker stays at circus door: '+dir,()=>{
  const t=pairs.find(t=>t.key==='circus-gates'),stop=t.stops.find(s=>s.index===8)
  assert.equal(stop.cameraIndex,7)
  const dt=.04, bound=.1680001, d0=stop.at-dir*.019
  let v=t.trailView(d0,dir,null,dt,null)
  const arrival=t.advance(d0,dir,dt,1)
  assert.equal(arrival.arrived,stop)
  const foot=t.sample(arrival.d)
  function frame(d,s){
    const old=v; v=t.trailView(d,dir,old,dt,s)
    assert(Math.hypot(v.x-old.x,v.z-old.z)<=bound)
    return v
  }
  for(let i=0;i<175;++i){frame(arrival.d,stop);assert.deepEqual(t.sample(arrival.d),foot)}
  assert(Math.hypot(v.x-t.path[7][0],v.z-t.path[7][1])<1e-9)
  for(let i=0;i<40;++i)frame(arrival.d,null)
  assert(Math.hypot(v.x-foot[0],v.z-foot[1])<1e-9)
  const next=t.advance(arrival.d,dir,dt,1)
  assert(Math.abs(next.d-arrival.d-dir*.06)<1e-10)
  frame(next.d,null)
})
