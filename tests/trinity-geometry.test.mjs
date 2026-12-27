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

import { roadHeight } from '../src/curbs.js'
import { walkStep, surface } from '../src/geo.js'
import { yardWorld, lowerStair } from '../src/trinityFootprint.js'

test('Нижние торцы обеих балок и низ первой ступени опираются на треугольники двора',t=>{
  const b=city.buildings.find(b=>b[0]===yardBuilding), g=makeYard(ground(b.cx,b.cz))
  g.updateMatrixWorld(true)
  const parts=g.children.filter(o=>o.name==='lower-stringer'||o.name==='lower-first-step')
  assert.equal(parts.length,3)
  for (const m of parts) {
    const corners=[]
    for(const x of [-.5,.5]) for(const z of [-.5,.5])for(const y of [-.5,.5]){
      if(m.name==='lower-stringer'?x!==-.5:y!==-.5)continue
      const p=m.localToWorld(new Vector3(x,y,z));corners.push(p.y-roadHeight(p.x,p.z))
    }
    // The entire bearing end (not just one protruding vertex) meets terrain.
    assert.ok(Math.max(...corners)<=0,JSON.stringify(corners))
    assert.ok(Math.min(...corners)>-.19)
    t.diagnostic(m.name+' clearance [min,max] m: '+[Math.min(...corners),Math.max(...corners)].map(n=>n.toFixed(4)))
  }
})
test('Подход к стойке заблокирован; обход двором непрерывен в обе стороны',t=>{
  function segment(p,q,n=320) {
    let [x,z]=p, h=surface(x,z)
    for(let i=1;i<=n;i++){
      const X=p[0]+(q[0]-p[0])*i/n, Z=p[1]+(q[1]-p[1])*i/n
      h=walkStep(x,z,h,X,Z); if(h===null)return i
      x=X;z=Z
    }
    return null
  }
  const start=[-7.8,-191.2], post=[2.79834,-197.71414]
  const hit=segment(start,post)
  assert.ok(hit!==null && hit>1 && hit<320)
  assert.equal(pass(...post),false)
  const {toe,top,front}=lowerStair
  const path=[start,yardWorld(toe+1,front+1),yardWorld(top-1,front+1),yardWorld(top-1,front)]
  for(const steps of [path,[...path].reverse()])for(let i=1;i<steps.length;i++)assert.equal(segment(steps[i-1],steps[i]),null)
  t.diagnostic('review ray stops at '+hit+'/320; outboard path and return 3 × 320 steps each: '+JSON.stringify(path))
})
