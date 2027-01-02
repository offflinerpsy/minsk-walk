import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {shellGeometry} from '../tools/network/virtual-3d-cells.js'
import {ground} from '../../src/geo.js'

const building=(id,kind,h=28.35)=>[id,h,1,kind,[41000,10000,41600,10000,41600,10150,41000,10150]]
function inspect(row){
  const geo=shellGeometry([row])
  const {districtDetail:d,position:p,uv}=geo.attributes
  const families=new Set()
  let decks=0,canopies=0,doors=0,rails=0
  assert.equal(d.count,p.count)
  for(let n=0;n<p.count;n++){
    const family=d.getX(n)
    const x=p.getX(n),y=p.getY(n),z=p.getZ(n)
    assert.ok(Number.isFinite(x+y+z))
    if(family>0){
      families.add(family)
      if(uv.getX(n)===0&&uv.getY(n)===0){
        if(d.getZ(n)>=0)doors++
        if(d.getW(n)>=0)doors++
      }
    }
    if(family===-2)rails++
    if(family===-1&&uv.getY(n)>=0){
      // All projections start above eye height. Roof UVs use negative V.
      assert.ok(y-ground(x,z)>2.2)
      if(y-ground(x,z)<2.95)canopies++
      else decks++
    }
  }
  geo.dispose()
  return {families,doors,canopies,decks,rails}
}

test('procedural residential families have bounded entries, elevated canopies and dimensional balconies',()=>{
  for(let id=1;id<=5;id++){
    const result=inspect(building(id,1))
    assert.deepEqual([...result.families],[id%5+1])
    assert.equal(result.doors,2)
    assert.equal(result.canopies,2*12)
    assert.ok(result.decks>0&&result.rails>0)
  }
  for(const row of [building(7,0),building(7,2),building(7,1,3.15)]){
    const result=inspect(row)
    assert.equal(result.doors+result.canopies+result.decks+result.rails,0)
  }
})

test('R10 district street and west crossing buildings receive a sparse set of entrances',()=>{
  const rows=Object.values(JSON.parse(readFileSync(new URL('../data/city-shell.json',import.meta.url))).tiles).flat()
  for(const id of [25426395,25439207,25439211,25439212,25439241,25439245]){
    const {doors,rails}=inspect(rows.find(r=>r[0]===id))
    assert.ok(doors>0&&doors<=2,'entrances on '+id)
    assert.ok(rails>0,'balconies on '+id)
  }
})
