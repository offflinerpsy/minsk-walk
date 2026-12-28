import test from 'node:test'
import assert from 'node:assert/strict'
import { city, ground, houseAt, pass } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { locations } from '../src/visitSpots.js'
import { zybStreetElevation, zybShopId, doorBay } from '../src/zybFront.js'
const v=visitFor('zybitskaya'), L=Math.hypot(48.8,21.4), u=-48.8/L, w=-21.4/L
const xy=(x,d)=>[193.9-u*x+w*d,139.5-w*x-u*d]
const b=city.buildings.find(b=>b[0]===zybShopId), base=ground(b.cx,b.cz), surf=(x,d)=>ground(...xy(x,d))-base
test('Zybickaja: seven distinct eye-level outdoor stops with visible guides outside the image',()=>{
  assert.equal(v.views.length,7)
  for(const [i,view] of v.views.entries()){
    assert(!view.interior);assert(view.pose[2]>=1.65 && view.pose[2]<=1.68);assert(pass(...view.pose.slice(0,2)),view.title)
    const [x,z,,a,b]=view.pose
    for(let j=0;j<100;j++){const t=j/100;const hit=houseAt(x+(a-x)*t,z+(b-z)*t)
      assert(!hit || (i===6 && hit[0]===zybShopId && t>.9),view.title+': '+j)}
    const spot=locations.zybitskaya[i+1][0];assert(spot.guide);assert.notEqual(spot.to,i+1)
  }
})
test('Zybickaja: threshold back is level with glass, daylight-free front spans full width on model paving',()=>{
  const g=zybStreetElevation(zybShopId,L,u,w,surf);assert(g)
  assert.equal(zybStreetElevation(zybShopId,L,-u,-w,surf),null)
  const sill=g.getObjectByName('worn-sill'), glass=g.getObjectByName('glass-door'), a=sill.geometry.attributes.position
  const bottom=glass.position.y-glass.scale.y/2
  assert.equal(a.count,26); assert(Math.abs(glass.position.z+glass.scale.z/2+.34)<1e-12)
  assert(a.getX(0)<doorBay-glass.scale.x/2 && a.getX(24)>doorBay+glass.scale.x/2)
  for(let i=0;i<24;i+=2)for(let j=0;j<=100;j++){const t=j/100
    for(const e of [0,1]){const x=a.getX(i+e)*(1-t)+a.getX(i+2+e)*t
      const z=a.getZ(i+e), y=a.getY(i+e)*(1-t)+a.getY(i+2+e)*t
      assert(Math.abs(y-(e?surf(x,z)+.018:bottom))<.002,'threshold/paving joins within 2 mm in the model')}}
  assert(Math.abs(glass.position.z+.34)<.04)
  assert.equal(g.children.filter(o=>o.name==='display-window').length,13)
})
test('Zybickaja: low market row and higher attic are distinct; longitudinal walk remains outside shops',()=>{
  const low=city.buildings.find(b=>b[0]===78411554)
  assert(b[2]>3*low[2]);assert.equal(b[3],4)
  const axes=[[10.3,105.7],[63.1,108.4],[72.8,109],[81.6,110.7],[91.1,114.3],[209.5,168.7],[243.8,186.8],[275,197.9]]
  for(let i=1;i<axes.length;i++){const [a,z]=axes[i-1],[b,w]=axes[i]
    for(let n=0;n<=100;n++)assert(pass(a+(b-a)*n/100,z+(w-z)*n/100),'public street axis')}
})

import {checkApproaches} from '../tools/zybitskaya-passage.mjs'
test('Measured metal, player movement and unblocked paths across the public doorstep at №2/5',()=>{
  const r=checkApproaches()
  assert.equal(r.directAndDiagonalStops,192)
  assert.equal(r.tangentCrossingsBlocked,96)
  assert(r.acceptedDoorSegments>5000)
  assert(r.acceptedBypassSegments>300)
})
test('Views in both directions distinguish the lost riverside blocks from the modern frontage',()=>{
  const first=v.chapters[0]
  assert.match(first.text,/Замчища.*юго-восток вдоль Свислочи/)
  assert.match(first.text,/три квартала/);assert.match(first.text,/1950–60/)
  assert.match(v.sources[first.source].url,/#page=57$/)
  assert.match(first.text,/не датирует нынешний фасад/)
})
