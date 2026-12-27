import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Ray, Triangle, Vector3 } from 'three'
import { city, ground, project, houseAt, pass } from '../src/geo.js'
import { buildingBatches } from '../src/blocks.js'
import { makeYard, yardBuilding } from '../src/trinityCourt.js'
import { visitFor } from '../src/visitData.js'

test('Дом № 2: самый низкий ряд всех четырёх углов дымохода входит в фактически отрисованные скаты',t=>{
  const b=city.buildings.find(b=>b[0]===25387268)
  const {shell,trim}=buildingBatches(b)
  const tint=new Color(0xf2e6d0).toArray().map(x=>Math.round(x*255))
  const shaft=[]
  for(let i=0;i<trim.p.length;i+=3) if(tint.every((v,j)=>v===trim.c[i+j]))shaft.push(trim.p.slice(i,i+3))
  assert.ok(shaft.length>=16)
  const y=Math.min(...shaft.map(p=>p[1])), top=Math.max(...shaft.map(p=>p[1]))
  const corners=[...new Map(shaft.filter(p=>p[1]===y).map(p=>[p.join(','),p])).values()]
  assert.equal(corners.length,4)
  const tri=new Triangle(),normal=new Vector3(), hit=new Vector3(), thresholds=[]
  for(const [x,,z] of corners){
    const ray=new Ray(new Vector3(x,top+5,z),new Vector3(0,-1,0))
    let surface=-Infinity
    for(let i=0;i<shell.index.length;i+=3){
      for(const [n,p] of [tri.a,tri.b,tri.c].entries())p.fromArray(shell.p,3*shell.index[i+n])
      const norm=tri.getNormal(normal)
      if(Math.abs(norm.y)<.2||Math.abs(norm.y)>.999) continue
      if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit))surface=Math.max(surface,hit.y)
    }
    assert.ok(Number.isFinite(surface))
    const overlap=surface-y
    assert.ok(overlap>.05 && overlap<1.5,'roof/shaft overlap in metres: '+overlap)
    assert.ok(top>surface+.5)
    thresholds.push(overlap.toFixed(3))
  }
  t.diagnostic('Четыре угла, кровля минус низ шахты (м): '+thresholds.join(', '))
})
test('Геометка музея попадает в выбранный квартал, а прицел двора достигает фасада по открытому двору',()=>{
  assert.equal(houseAt(...project(53.9087021,27.5571998))?.[0],yardBuilding)
  const [x,z,,tx,tz]=visitFor('trinity').views[3].pose
  const building=city.buildings.find(b=>b[0]===yardBuilding)
  const group=makeYard(ground(building.cx,building.cz))
  assert.ok(group.children.filter(o=>o.isMesh).length>150)
  for(let i=0;i<=16;i++)assert.ok(pass(x+(tx-x)*i/20,z+(tz-z)*i/20))
  assert.ok(Math.hypot(tx-group.position.x,tz-group.position.z)<3)
})
