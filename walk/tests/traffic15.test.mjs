import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {shape} from '../src/lifeModels.js'
import {paintNormals,housings,runningLamps,stopLamps} from '../src/carFinish15.js'
import {carShell} from '../src/carShell.js'
import {carCabin} from '../src/carCabin.js'
import {addLife} from '../src/life.js'
import {city,surface} from '../src/geo.js'

const V=T.Vector3
const count=mesh=>(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3
const meshes=[carShell(false),housings,runningLamps,stopLamps].map(make=>
  new T.Mesh(shape(make),new T.MeshBasicMaterial({side:T.DoubleSide})))

test('Every headlight, marker and stop face has backing within 15 mm',()=>{
  for(const i of [2,3]){
    const p=meshes[i].geometry.attributes.position
    for(let j=0;j<p.count;j+=3){
      const c=new V()
      for(let v=j;v<j+3;v++)c.add(new V().fromBufferAttribute(p,v))
      c.multiplyScalar(1/3)
      const dir=new V(Math.sign(c.x)*Math.max(0,Math.abs(c.x)-.73)*9,0,Math.sign(c.z)).normalize()
      const ray=new T.Raycaster(c.clone().add(dir),dir.negate())
      const hit=ray.intersectObjects(meshes.slice(0,i))[0]
      assert.ok(hit&&hit.distance>1.0005&&hit.distance<1.015,[i,c.toArray(),hit?.distance])
    }
  }
})

test('Both mirror stems enter the housing and shoulder on the two bodies. Normals retain winding',()=>{
  for(const estate of [true,false]){
    const g=shape(carShell(estate))
    const original=g.attributes.normal.clone()
    const m=new T.Mesh(paintNormals(g),meshes[0].material)
    let changed=0
    for(let i=0;i<original.count;i++){
      const v=new V().fromBufferAttribute(g.attributes.normal,i)
      const dot=v.dot(new V().fromBufferAttribute(original,i))
      assert.ok(Math.abs(v.length()-1)<.0001&&dot>.81)
      if(dot<.997)changed++
    }
    assert.ok(changed>80)
    for(const s of [-1,1]){
      for(let i=0;i<=16;i++){
        const t=i/16,y=.892+.099*t,z=.9445-.018*t
        const x=.8205+.123*t
        const ray=new T.Raycaster(new V(2*s,y,z),new V(-s,0,0))
        const hit=ray.intersectObject(m)[0]
        assert.ok(hit&&Math.abs(hit.point.x)>x)
      }
    }
  }
})

test('Driver variants have a grip on each side of the inclined wheel',()=>{
  for(const estate of [false,true])for(const alternate of [false,true]){
    const g=shape(carCabin(estate,alternate))
    assert.ok(g.attributes.position.count<=450*3)
    const {position:p,color:c}=g.attributes
    for(const s of [-1,1]){
      const a=(alternate?1.89-s*.5:2.28+s*.36)*Math.PI/12
      const hand=new V(.39+s*.16*Math.cos(a),.956+.16*Math.sin(a),.428+.39*.16*Math.sin(a))
      const hits=new T.Raycaster(hand.clone().add(new V(0,0,.08)),new V(0,0,-1),0,.16)
        .intersectObject(new T.Mesh(g,meshes[0].material))
      const palm=hits.filter(h=>c.getX(h.face.a)>.4)
      assert.ok(palm.some(h=>h.point.z<hand.z)&&palm.some(h=>h.point.z>hand.z))
      assert.ok(hits.some(h=>c.getX(h.face.a)<.1&&Math.abs(h.point.z-hand.z)<.025))
    }
    assert.ok(p.array.every(Number.isFinite))
  }
})

test('Real traffic switches at 53 m and each body fits 6800 triangles including projectors',t=>{
  const scene=new T.Scene(),tick=addLife(scene,city,surface)
  const camera=new T.PerspectiveCamera(55,16/9,.18,1370)
  const mesh=name=>scene.getObjectByName(name)
  const target=new V(631.11725,surface(631.11725,304.28909)+.824,304.28909)
  const common=count(scene.children[0].children.find(m=>m.material.opacity===.55))+2*(count(mesh('Rolling wheels'))+count(mesh('Right wheels')))+4*count(mesh('Tyre contacts'))+
    count(mesh('Projector lamps'))+count(mesh('Brake lights'))
  for(const model of ['Estate','Sedan']){
    const rest=common+count(mesh(model==='Estate'?'Estate paint':'Car paint'))+count(mesh(model+' glazing'))
    for(const suffix of ['',' alternate']){
      const interior=mesh(model+' interior'+suffix)
      assert.ok(interior.material.isMeshLambertMaterial)
      const total=rest+count(interior)
      t.diagnostic(model+suffix+' '+total)
      assert.ok(total<6800)
    }
  }
  function seen(name){
    const batch=mesh(name),a=batch.instanceMatrix.array
    return Array.from({length:batch.count},(_,i)=>Math.hypot(a[16*i+12]-target.x,a[16*i+14]-target.z)).some(d=>d<.01)
  }
  for(const d of [52.9,53.1,52.9]){
    camera.position.copy(target).add(new V(d,0,0));camera.lookAt(target)
    tick(15,camera)
    for(const name of ['Car paint','Sedan interior','Projector lamps','Brake lights'])assert.equal(seen(name),d<53,name)
    for(const name of ['Distant saloons','Distant brake lights'])assert.equal(seen(name),d>=53,name)
  }
})
