// Additional #84 checks. These do not replace any shared avenue or old-town case.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tracks } from '../src/trail.js'
import { inRiver,pass,walkStep,city } from '../src/geo.js'

const extra=tracks.find(t=>t.key==='preview-svislach')
const distRoad=(x,z,road)=>{ let d=Infinity
  for(let i=2;i<road.length;i+=2){
    const a=road[i-2],b=road[i-1],dx=road[i]-a,dz=road[i+1]-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    d=Math.min(d,Math.hypot(x-a-dx*t,z-b-dz*t))
  }
  return d
}
test('Svislach retains six named ordered stops with day and night posters and bidirectional progress',()=>{
  assert.ok(extra)
  assert.deepEqual(extra.stops.map(s=>s.id),['music','zybitskaya','trinity','bogdanovich','bridge','island'])
  assert.equal(extra.stops[0].at,0)
  assert.equal(extra.stops.at(-1).at,extra.length)
  assert.ok(extra.length>1600&&extra.length<1700)
  for (const s of extra.stops) {
    assert.ok(s.point&&s.hint)
    for(const t of ['', '-night']){
      const b=readFileSync('public/'+extra.frame(s)+t+'.webp')
      assert.equal(b.subarray(8,12).toString(),'WEBP')
    }
  }
  for(const dir of [1,-1])for(const speed of [1,2,4,8]){
    const order=dir===1?extra.stops:extra.stops.toReversed()
    let d=order[0].at,n=1
    for(let k=0;k<30000&&n<order.length;k++){
      const m=extra.advance(d,dir,.15,speed)
      assert.ok((m.d-d)*dir>0)
      d=m.d
      if(m.arrived)assert.equal(m.arrived,order[n++])
    }
    assert.equal(n,order.length)
    assert.equal(d,order.at(-1).at)
  }
})
test('Svislach eligible deck under every in-water step and separated bridge IDs',()=>{
  const ways=city.roads.filter(r=>[1428255315,1428255316,258255181].includes(r[7]))
  const crossed=new Set()
  assert.equal(ways.length,3)
  for(const dir of [1,-1]){
    let previous
    for(let j=0,N=Math.ceil(extra.length/.12);j<=N;j++){
      const d=extra.length*(dir===1?j:N-j)/N
      const c=extra.trailView(d,dir,null,0),rev=extra.trailView(d,-dir,null,0)
      assert.deepEqual([c.x,c.z,c.floor],[rev.x,rev.z,rev.floor])
      assert.ok(pass(c.x,c.z),'axis blocked at '+d)
      if(previous){
        const f=walkStep(previous.x,previous.z,previous.floor,c.x,c.z)
        assert.ok(f!==null&&Math.abs(f-c.floor)<.002,'inconsistent support at '+d)
      }
      if(inRiver(c.x,c.z)){
        const support=ways.find(w=>distRoad(c.x,c.z,w[3])<.016)
        assert.ok(support,'not a modeled deck at '+d)
        crossed.add(support[7])
      }
      previous=c
    }
  }
  assert.deepEqual([...crossed].sort(),[1428255315,1428255316,258255181].sort())
})
