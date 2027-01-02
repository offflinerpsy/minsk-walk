import {frames22} from '../tools/network/stops22.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {districtZebras,paintGeometry,roadCheck} from '../tools/network/stripe-mesh.js'
import {sightChoices} from '../tools/network/virtual-sights.js'
const d=JSON.parse(readFileSync(new URL('../data/crossing-stripes.json',import.meta.url)))
test('R10 stripes require tagged linework, outside the central model and excluding islands',t=>{
 for(const [key,n] of Object.entries(d.counts)){
  assert.equal(d[key].length,n)
  assert.equal(new Set(d[key].map(row=>row.id)).size,n)
 }
 const groups=districtZebras(d.zebra),marked=[...groups.values()].flat()
 const ids=new Set(marked.map(o=>o.id))
 assert.ok(ids.has(204146145)&&!ids.has(132442661))
 for(const {id,tags} of marked){
  assert.ok(tags.crossing==='zebra'||tags.crossing_ref==='zebra'||tags['crossing:markings']?.startsWith('zebra'),id)
  assert.notEqual(tags['crossing:island'],'yes')
 }
 for(const r of d.unmarked)assert.ok(!ids.has(r.id))
 const base=JSON.parse(readFileSync(new URL('../data/map-display.json',import.meta.url))).base
 let total=0,used=0
 const west=marked.find(r=>r.id===204146145)
 const fixture={road:[[[-7806.1,2482.7],[-7749.8,2676.7]]]}
 const pos=paintGeometry([west],fixture).attributes.position
 const check=roadCheck(fixture)
 assert.ok(pos.count>=24 && pos.count<=54)
 for(let i=0;i<pos.count;i++)assert.ok(check(pos.getX(i),pos.getZ(i)))
 assert.equal(paintGeometry([west],{}),null)
 for(const list of groups.values()){
  const [x,z]=list[0].points[0],cell={}
  for(const key of ['main','road','lane'])cell[key]=base[key].filter(r=>r.some(([a,b])=>Math.max(Math.abs(a-x),Math.abs(b-z))<650))
  const g=paintGeometry(list,cell)
  if(!g)continue
  used++
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  total+=g.attributes.position.count/3
  g.dispose()
 }
 assert.ok(total>100&&used>10)
 t.diagnostic(marked.length+' eligible outer ways, road clip fixture passed')
})
import {frames12,parkWalk,frontWalk,clockWalk} from '../tools/network/stops12.js'
test('The original 53 presets keep their heights and all added R12 cameras have a unique name',()=>{
 const rows=sightChoices().flatMap(x=>x[1])
 const ids22=new Set(frames22.map(r=>r[0]))
 assert.equal(ids22.size,15)
 assert.equal(rows.filter(row=>!row[0].startsWith('walk-')&&!ids22.has(row[0])).length,139)
 assert.deepEqual(rows.filter(r=>ids22.has(r[0])).sort(),[...frames22].sort())
 assert.equal(rows.filter(row=>row[0].startsWith('walk-')).length,8)
 assert.equal(frames12.length,27)
 assert.deepEqual([parkWalk.length,frontWalk.length,clockWalk.length],[9,5,3])
 assert.equal(new Set(rows.map(q=>q[0])).size,rows.length)
 for(const [key,title,pose] of rows){
  assert.ok(title&&pose.length===6&&pose.every(Number.isFinite))
  const shot=frames12.find(p=>p[0]===key)
  if(shot){
    assert.deepEqual(shot[2],pose)
    assert.equal(pose[2],({'bike-overhead':17,'bike-west':8,'high-blocks':85,'island-overhead':39,
      'puddle-west':.59,'puddle-east':.59,'lamps-west':1.72,'lamps-avenue':2.1,'lamps-side':2.1})[key]??(parkWalk.includes(shot)?1.68:1.77))
    assert.ok(shot[3]>=1&&[0,1,2,3].includes(shot[4])&&shot[5].length>10)
  }else if(ids22.has(key))assert.equal(pose[2],{
   'hall22-east':1.67,'hall22-inset':1.67,'hall22-angle':1.67,
   'gate22-path':1.77,'gate22-hinge':1.77,'gate22-sill':1.77,
   'grove-south':1.77,'grove-branches':1.77,'grove-flowers':1.77,
   'verge-wide':1.68,'verge-gutter':.62,'verge-grass':.75,
   'denis-flight':33,'denis-south':1.68,'denis-island':1.68
  }[key])
  else if(key.startsWith('walk-'))assert.equal(pose[2],{
   'walk-gum':1.77,'walk-sunset':1.77,'walk-portrait':1.77,'walk-bridge':1.68,
   'walk-hand':1.59,'walk-cross':1.77,'walk-stride':1.53,'walk-phone':1.63
  }[key])
  else if(key.startsWith('portal-'))assert.equal(pose[2],1.68)
  else if(['bank-pier','bank-turn','bank-end','radial-west'].includes(key))assert.equal(pose[2],1.68)
  else if(key==='radial-east')assert.equal(pose[2],3.3)
  else if(key==='radial-lanes')assert.equal(pose[2],24)
  else if(key.startsWith('annex-'))assert.equal(pose[2],1.67)
  else if(['grekova-eight','grekova-five','station-match','bus-rail95','rail-detail'].includes(key))
    assert.equal(pose[2],{'grekova-eight':1.68,'grekova-five':1.65,'station-match':3.6,'bus-rail95':1.8,'rail-detail':1.73}[key])
  else if(key.startsWith('bus-'))assert.ok(pose[2]>=1.67&&pose[2]<=1.72)
  else if(key.startsWith('auto-'))assert.ok(pose[2]>=1.5&&pose[2]<=1.8)
  else assert.equal(pose[2],({'sq-garden':1.67,'sq-near':1.67,'sq-axis':1.67,'sq-plate':1.62,'sq-west':1.69,'store-lamps':1.64,'store-vases':1.64,'store-books':1.64,'district-estate':1.68,'district-sedan':1.67,'district-tail':1.54,'kerb-west':1.68,'kerb-island':1.68,'kupala-03':1.5604,'kupala-04':1.682,'kupala-summer':1.66})[key]??(key==='west-flight'?42:key==='canopy-flight'?85:1.77))
 }
})
