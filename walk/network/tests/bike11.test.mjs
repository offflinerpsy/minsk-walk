import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {bikeFeatures,createBikeLanes} from '../tools/network/bike11.js'
import {createStreetEdges} from '../tools/network/edges11.js'

const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)))
const map={marked:data('crossing-stripes'),edges11:data('edges11')}

test('Dedicated cycle strips exclude shared walks, zebra IDs and explicitly unmarked crossings',()=>{
  const ids=new Set(bikeFeatures(map.marked).map(r=>r.id))
  assert.ok(ids.has(1356596412)&&ids.has(40113857))
  assert.ok(!ids.has(23937009))
  for(const r of map.marked.zebra)assert.ok(!ids.has(r.id))
  for(const r of [...map.marked.bikeCrossings,...map.marked.bikePaths])
    if(r.tags.segregated==='no'||r.tags['crossing:markings']==='no')assert.ok(!ids.has(r.id))
})

test('OSM 1356596412 joins the east path, respects the road mask and follows the lowered kerb',()=>{
  const scene=new T.Scene(),edges=createStreetEdges(scene,map),update=createBikeLanes(scene,map,null,edges)
  const x=-5053.6,z=-3447.2
  assert.equal(update(0,0),0)
  edges(x,z)
  const n=update(x,z)
  assert.ok(n>0&&n<=25)
  assert.equal(update(x,z),n)
  const m=scene.getObjectByName('Minsk cycleways -17,-12')
  const {position:p,bikeData:b}=m.geometry.attributes
  assert.ok(m.geometry.userData.ids.includes(1356596412))
  const join=[[],[]]
  let road=0,lowered=0
  for(let i=0;i<p.count;i++){
    const a=p.getX(i),c=p.getZ(i),cycle=b.getZ(i)>0
    if(Math.hypot(a+5046.2,c+3445.7)<1.21)
      join[Number(cycle)].push([a,p.getY(i),c])
    if(!cycle||Math.hypot(a-x,c-z)>6)continue
    const h=edges.height(a,c)
    if(Math.abs(h-.009)<.0002&&b.getW(i)===1)road++
    if(Math.abs(h-.012)<.0002&&b.getW(i)===0)lowered++
    assert.ok(Math.abs(p.getY(i)-ground(a,c)-Math.max(.004,h)-.009)<.0002)
  }
  assert.ok(road>20&&lowered>10)
  const shared=join[0].filter(v=>join[1].some(q=>String(q)===String(v)))
  assert.equal(shared.length,3)
  let disposed=false
  m.geometry.addEventListener('dispose',()=>disposed=true)
  update(0,0)
  assert.ok(disposed)
  update.dispose();edges.dispose()
  assert.equal(scene.children.length,0)
})
