import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import shell from '../data/city-shell.json' with {type:'json'}
import ledger from '../data/fronts12.json' with {type:'json'}
import {shellGeometry} from '../tools/network/virtual-3d-cells.js'
import {frontage,frontByWay,seriesByUse} from '../tools/network/fronts12.js'
import {referenceFor} from '../tools/network/tours11.js'
const rows=Object.values(shell.tiles).flat()
const byId=new Map(rows.map(row=>[row[0],row]))
test('District OSM usage, source digest, no unrelated reassignment and no inferred use of untyped blocks',t=>{
 assert.equal(ledger.sha256,shell.meta.sha256)
 assert.equal(frontByWay.size,2312)
 let count=0
 for(const [name,ids] of Object.entries(ledger.classes)){
  assert.equal(new Set(ids).size,ids.length)
  for(const id of ids){
   const [,h,,kind,pts]=byId.get(id)
   assert.ok(pts.length>=6)
   assert.equal(frontByWay.get(id),seriesByUse[name])
   if(h>=3.1)assert.equal(frontage(id,kind,h),seriesByUse[name])
  }
 }
 for(const [key,entries] of Object.entries(shell.tiles)){
  const [i,j]=key.split(',').map(Number)
  if(i>=-8&&i<8&&j>=-8&&j<8)continue
  for(const [id,h,,k] of entries)if(frontage(id,k,h)>5)count++
 }
 assert.ok(count>1350)
 t.diagnostic(count+' tagged buildings with class-specific rendering outside the core')
 for(const id of [1,4,4096])assert.equal(frontage(id,0,11),0)
})
test('Five district camera targets have valid shell meshes with projecting trim and no residential balcony fallback',()=>{
 for(const [id,expected] of [[1252401891,6],[273743938,7],[337003258,8],[925460783,9],[761421092,10]]){
  const mesh=shellGeometry([byId.get(id)])
  assert.ok(mesh instanceof T.BufferGeometry)
  const {districtDetail:detail,position:p}=mesh.attributes
  for(const a of Object.values(mesh.attributes))assert.ok(a.array.every(Number.isFinite))
  const families=new Set(Array.from({length:detail.count},(_,n)=>detail.getX(n)))
  assert.ok(families.has(expected)&&!families.has(-2))
  assert.ok(p.count>5*byId.get(id)[4].length/2)
  mesh.dispose()
 }
})
test('The tower views never substitute front photos for the rear',()=>{
 for(const id of ['hall-rear','hall-east','writers'])assert.equal(referenceFor(id),undefined)
 for(const [id,ref] of [['dial-square','hall-clock'],['station-time','tower-clock'],['hall-side','hall-columns'],['hall-entry','hall-right']]){
  const r=referenceFor(id)
  assert.ok(r.credit&&r.licenseUrl&&r.source&&r.id===ref)
 }
})
