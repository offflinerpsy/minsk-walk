import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {ground,surface} from '../../src/geo.js'
import {radius,halfTrack,axleOffsets} from '../../src/carRunningGear.js'
import {districtCars16} from '../tools/network/districtCars16.js'
import {inventory} from '../tools/network/signals11.js'
import {createDistrictCars} from '../tools/network/districtCars11.js'
import map from '../data/map-display.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}

const data={...map,marked},inv=inventory(data)
const V=T.Vector3
function setup(){
  const scene=new T.Scene(),update=createDistrictCars(scene,()=>inv,data)
  const group=scene.getObjectByName('District cars')
  const mesh=name=>group.getObjectByName(name)
  const matrices=name=>Array.from({length:mesh(name).count},(_,i)=>{
    const m=new T.Matrix4()
    mesh(name).getMatrixAt(i,m)
    assert.ok(m.elements.every(Number.isFinite))
    return m
  })
  return {scene,update,group,mesh,matrices}
}
const pos=m=>new V().setFromMatrixPosition(m)
const distance=(m,x,z)=>Math.hypot(m.elements[12]-x,m.elements[14]-z)
const triangles=m=>(m.geometry.index?.count??m.geometry.attributes.position.count)/3

test('Three 4200 ms district lenses show moving opaque cars, drivers, headlights and braking lamps',()=>{
  const {scene,update,group,mesh,matrices}=setup()
  for(const [id,,[x,z,h,a,b,t],zoom,sun,,ms] of districtCars16){
    const camera=new T.PerspectiveCamera(55,1318/640,.18,1370)
    camera.position.set(x,surface(x,z)+h,z)
    camera.lookAt(a,surface(a,b)+t,b);camera.zoom=zoom
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    scene.backgroundIntensity=[1.36,.94,.155][sun]
    update(x,z,ms/1000)
    const type=id==='district-estate'?'Close estate':'Close sedan'
    const k=matrices(type).findIndex(m=>distance(m,a,b)<.02)
    assert.ok(k>=0,id)
    const body=matrices(type)[k]
    assert.equal(mesh(type).geometry.attributes.reveal.getX(k),1)
    assert.ok(mesh(type+' glazing').material.transparent)
    assert.ok(mesh(type+' cabin 0').material.isMeshLambertMaterial)
    const pools=mesh('District headlight pools')
    assert.equal(pools.visible,sun!==0)
    if(sun)assert.ok(matrices(pools.name).some(m=>pos(m).distanceTo(new V(0,0,5.5).applyMatrix4(body))<.02))
    const solid=group.children.filter(m=>m.visible&&!m.material.transparent&&m.name!=='Rolling rims')
    for(const m of solid)m.boundingSphere=null
    function check(local,name){
      const target=new V(...local).applyMatrix4(body)
      const v=target.clone().project(camera)
      assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.95)
      const direction=target.clone().sub(camera.position).normalize()
      const hit=new T.Raycaster(camera.position,direction).intersectObjects(solid,false)[0]
      assert.ok(hit?.object.name.startsWith(name),[id,name,hit?.object.name])
      assert.ok(hit.point.distanceTo(target)<.065)
    }
    if(id==='district-tail'){
      for(const s of [-1,1])check([s*.58,.78,-2.19],'Close stop lamps')
    }else{
      for(const s of [-1,1])check([s*.46,.71,2.2],'Headlamps')
      check([.39,1.2,.15],type+' cabin')
    }
    const drives=[]
    for(const sign of [-1,1])for(const axle of axleOffsets){
      const hub=new V(sign*halfTrack,radius,axle).applyMatrix4(body)
      const name='District tyre '+sign,tyre=matrices(name).find(m=>distance(m,hub.x,hub.z)<.001)
      assert.ok(tyre)
      const p=mesh(name).geometry.attributes.position
      let lowest=Infinity
      for(let i=0;i<p.count;i++){
        const q=new V().fromBufferAttribute(p,i).applyMatrix4(tyre)
        lowest=Math.min(lowest,q.y-ground(q.x,q.z))
      }
      assert.ok(lowest>.008&&lowest<.011,lowest)
      drives.push({name,tyre})
    }
    update(x,z,ms/1000+.1)
    const next=matrices(type).find(m=>distance(m,a,b)<1.3)
    const shift=pos(next).sub(pos(body)),d=shift.length()
    assert.ok(d>.25&&d<1.2)
    for(const {name,tyre} of drives){
      const hub=pos(tyre).add(shift)
      const moved=matrices(name).find(m=>distance(m,hub.x,hub.z)<.002)
      const spin=tyre.clone().invert().multiply(moved).elements
      assert.ok(Math.abs(spin[5]-Math.cos(d/radius))<.004)
      assert.ok(Math.abs(spin[6]-Math.sin(d/radius))<.004)
    }
  }
  update.dispose()
  assert.equal(scene.children.length,0)
})

test('Near vehicles and their mirror footprints stay on asphalt with room for other traffic',()=>{
  const {update,matrices,mesh}=setup()
  for(const [, , [x,z]] of districtCars16){
    const crossings=inv.crossings.filter(q=>Math.hypot(x-q.x,z-q.z)<80)
    for(let step=0;step<128;step++){
      const n=update(x,z,step/4)
      const close=[...matrices('Close estate'),...matrices('Close sedan')]
      const far=[...matrices('Sedan'),...matrices('Estate')]
      assert.equal(n,close.length+far.length)
      assert.ok(n<=42&&close.length<=8)
      for(const s of [-1,1])assert.equal(mesh('District tyre '+s).count,close.length*2)
      for(const m of close){
        assert.ok(distance(m,x,z)>6&&distance(m,x,z)<53.001)
        const p=pos(m)
        for(const q of crossings)assert.ok(distance(m,q.x,q.z)>7.99)
        for(const side of [-1,1])for(const end of [-2.22,.95,2.22]){
          const v=new V(side*1.085,0,end).applyMatrix4(m)
          assert.ok(inv.paved(v.x,v.z))
        }
        // Test oriented bounds along the car axes. Parallel neighbours can
        // be much closer laterally than a full vehicle length.
        for(const other of [...close,...far])if(m!==other){
          const separation=pos(other).sub(p)
          if(separation.length()>5)continue
          const dx=Math.abs(separation.dot(new V().setFromMatrixColumn(m,0)))
          const dz=Math.abs(separation.dot(new V().setFromMatrixColumn(m,2)))
          assert.ok(dx>2.17||dz>4.44)
        }
      }
    }
  }
  update.dispose()
})

test('53 m LOD is exclusive and stable when revisiting a pose. Detailed model stays below 6800 triangles',()=>{
  const {update,matrices,mesh}=setup()
  const [,,,a,b]=districtCars16[0][2]
  for(const r of [52.9,53.1,52.9]){
    update(a+r,b,4.2)
    assert.equal(matrices('Close estate').some(m=>distance(m,a,b)<.02),r<53)
    assert.equal(matrices('Estate').some(m=>distance(m,a,b)<.02),r>53)
  }
  const common=['Headlamps','Close stop lamps','Underbody contact','District headlight pools'].reduce((n,k)=>n+triangles(mesh(k)),0)
    +2*(triangles(mesh('District tyre 1'))+triangles(mesh('District tyre -1')))
  for(const name of ['Close estate','Close sedan'])for(const v of [0,1]){
    const total=common+triangles(mesh(name))+triangles(mesh(name+' glazing'))+triangles(mesh(name+' cabin '+v))
    assert.ok(total<6800,total)
  }
  update.dispose()
})
