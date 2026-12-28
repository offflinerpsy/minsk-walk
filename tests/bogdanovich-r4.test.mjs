import test from 'node:test'
import assert from 'node:assert/strict'
import {visitFor} from '../src/visitData.js'
import {inspect9A} from '../tools/check-bogdanovich-9a.mjs'
const data=inspect9A()
test('9A end wall has four sighted narrow segmental bays in two pairs and a separate arched hood per opening',()=>{
  for(const name of ['openings','glass','segmentalHeads','separateHoods'])assert.equal(data.counts[name],4)
  const xs=data.bays.map(x=>x.x);assert.ok(xs[0]<xs[1]&&xs[1]<0&&xs[2]>0&&xs[2]<xs[3])
  for(const c of data.cameras)for(const w of c.panes)assert.ok(w.visible>10,`view ${c.view} bay ${w.bay}: ${w.visible}`)
})
test('neither ladder stile nor a rung intersects a window part; both stiles reach a physically connected balcony landing',()=>{
  assert.equal(data.counts.rails,2);assert.ok(data.counts.rungs>=12)
  for(const p of data.tests){assert.equal(p.intersections,0,JSON.stringify(p));if(p.objects!=='wallStays')assert.ok(p.conservativeClearanceZ>.20)}
  const c=data.connections
  assert.deepEqual(c.railsTouchLanding,[true,true]);assert.ok(c.eachRungTouchesBothRails.every(n=>n===2))
  assert.ok(c.eachStayTouchesRail.every(n=>n===1)&&c.eachStayTouchesWallPlate.every(n=>n===1)&&c.eachPlateTouchesSolidPier.every(Boolean))
  assert.equal(c.landingTouchesSides,2);assert.ok(c.landingTouchesDeck>=6)
  for(const p of data.cameras)for(const s of p.stiles)assert.ok(s.visible>=50)
})

test('tagged end-wall vertices match the emitted world-space building batch to twenty micrometres',()=>{
  const b=data.batch;assert.ok(b.checkedVertices>2000);assert.equal(b.allVertices,b.emittedVertices)
  assert.ok(b.maxWorldResidualMetres<.00002)
})

test('the lower-courtyard viewpoint and its source photo keep the right-hand 9A gable clear of zoom controls',()=>{
 const museum=visitFor('bogdanovich'),view=museum.views[6],photo=museum.photos.find(p=>p.photo===view.match)
 assert.equal(view.toolsSide,'left');assert.equal(photo.toolsSide,'left')
 assert.equal(museum.views[0].toolsSide,undefined)
 assert.equal(museum.views.filter(v=>v.toolsSide==='left').length,1)
})
