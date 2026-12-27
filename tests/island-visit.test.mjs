import test from 'node:test'
import assert from 'node:assert/strict'
import { pass, walkStep, surface, islandSpan, lengthOfSpan } from '../src/geo.js'
import { entryStone as stone, entranceLawn, plantedInMemorialApproach } from '../src/islandFootprint.js'
import { visits } from '../src/visitData.js'
import { oldTown } from '../src/trail.js'

test('Six exterior eye-level cameras on walkable ground, with the chapel and reverse shore distinct', () => {
  const v=visits.find(v=>v.id==='island')
  assert.equal(v.views.length,6)
  for (const {pose,interior} of v.views) {
    assert.ok(!interior && pose[2] > 1.5 && pose[2] < 1.9)
    assert.ok(pass(pose[0],pose[1]), 'unwalkable camera '+pose)
  }
  assert.ok(v.views[0].pose[3]<v.views[0].pose[0] && v.views[5].pose[3]>v.views[5].pose[0])
  const credit=v.photos.find(p=>p.id==='island-landing-axis')
  assert.equal(credit.credit,'Omri Westmark / Explanders.com')
  assert.ok(credit.authorUrl.startsWith('https://explanders.com/'))
  assert.equal(oldTown.stops.at(-1).id,'island')
  assert.equal(oldTown.marks.at(-1),oldTown.length)
})
test('Both bridge seams in both directions, on left, centre and right', () => {
  const [x,z,X,Z]=islandSpan[3], L=lengthOfSpan, u=(X-x)/L, v=(Z-z)/L
  for(const off of [-.82,0,.82])for(const back of [false,true]){
    const start=back?L+3.083:-3.167, end=back?-3.167:L+3.083
    const n=Math.ceil(Math.abs(end-start)/.12), at=t=>[x+u*t-v*off,z+v*t+u*off]
    let [a,b]=at(start),h=surface(a,b)
    for(let i=1;i<=n;i++){
      const [c,d]=at(start+(end-start)*i/n),floor=walkStep(a,b,h,c,d)
      assert.notEqual(floor,null);assert.ok(Math.abs(floor-h)<.095,'step '+(floor-h))
      assert.equal(floor,surface(c,d)); a=c;b=d;h=floor
    }
  }
})
test('Entry stone outside mapped route; lawn and planting correction local',()=>{
  assert.ok(entranceLawn.length>=6 && !pass(stone.x,stone.z))
  for (let i=oldTown.length-24;i<=oldTown.length;i+=.1) assert.ok(pass(...oldTown.sample(i)))
  assert.equal(plantedInMemorialApproach(-130,-315),true)
  assert.equal(plantedInMemorialApproach(-65,-290),false)
})
