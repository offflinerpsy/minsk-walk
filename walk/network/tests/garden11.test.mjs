import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createGarden} from '../tools/network/garden11.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {circuit,neighbourhood} from '../tools/network/stops11.js'
import {ground,city,pass} from '../../src/geo.js'

const sites=[[5749.5,-2889.95],[-84.1,374.46]]
const data=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
const graph=createFootGraph(data)

test('garden furniture stays off all routed walks and clear of the paved square roads',()=>{
  const scene=new T.Scene(),update=createGarden(scene,{},data)
  const lines=[]
  function add(a,b,c,d,r){
    if(!sites.some(([x,z])=>Math.min(a,c)<x+80&&Math.max(a,c)>x-80&&Math.min(b,d)<z+80&&Math.max(b,d)>z-80))return
    lines.push([a,b,c-a,d-b,r,(c-a)**2+(d-b)**2||1])
  }
  graph.pairs((i,j)=>add(...graph.coord(i),...graph.coord(j),1.05))
  for(const [,w,,p] of city.roads)
    for(let i=2;i<p.length;i+=2)add(p[i-2],p[i-1],p[i],p[i+1],w/2)
  assert.ok(lines.length>20)
  const point=new T.Vector3(),matrix=new T.Matrix4()
  for(const [x,z] of sites){
    update(x,z,1)
    for(const mesh of scene.children){
      if(mesh.name.endsWith('pigeons'))continue
      const p=mesh.geometry.attributes.position
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,matrix)
        const [u,,v]=matrix.elements.slice(12)
        if(x<0)assert.ok(pass(u,v))
        for(const [a,b,dx,dz,r,len] of lines){
          const t=T.MathUtils.clamp(((u-a)*dx+(v-b)*dz)/len,0,1)
          if(Math.hypot(u-a-dx*t,v-b-dz*t)>r+2.5)continue
          let clearance=Infinity
          for(let i=0;i<p.count;i++){
            point.fromBufferAttribute(p,i).applyMatrix4(matrix)
            const f=T.MathUtils.clamp(((point.x-a)*dx+(point.z-b)*dz)/len,0,1)
            clearance=Math.min(clearance,Math.hypot(point.x-a-dx*f,point.z-b-dz*f)-r)
          }
          assert.ok(clearance>.38,mesh.name+' '+j+' clearance '+clearance)
        }
      }
    }
  }
  update.dispose()
})

test('garden batches project into the walk views and release their resources',()=>{
  const scene=new T.Scene(),update=createGarden(scene,{},data,{height:()=>0})
  assert.equal(update(0,0,0),0)
  const camera=new T.PerspectiveCamera(55,1.5,.18,1370),matrix=new T.Matrix4()
  for(const [name,,[x,z,y,a,b,h],zoom] of [...circuit,...neighbourhood]){
    if(!['courtyard','hall-side','hall-end','hall-east'].includes(name))continue
    camera.position.set(x,ground(x,z)+y,z)
    camera.lookAt(a,ground(a,b)+h,b)
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    assert.equal(update(x,z,0),4)
    let triangles=0
    for(const mesh of scene.children){
      assert.ok(mesh.isInstancedMesh&&mesh.castShadow&&mesh.receiveShadow)
      triangles+=mesh.count*mesh.geometry.index.count/3
      let visible=0
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        assert.ok(matrix.elements.every(Number.isFinite))
        const p=new T.Vector3().setFromMatrixPosition(matrix).project(camera)
        if(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1)visible++
      }
      if(name==='courtyard'||mesh.name.endsWith('pigeons'))assert.ok(visible>0,name+' '+mesh.name)
    }
    assert.ok(triangles<31000)
    const flock=scene.getObjectByName('Minsk garden pigeons')
    const first=flock.instanceMatrix.array.slice()
    update(x,z,1.25)
    assert.notDeepEqual(flock.instanceMatrix.array,first)
  }
  let disposed=0
  for(const m of scene.children)m.geometry.addEventListener('dispose',()=>disposed++)
  update.dispose()
  assert.equal(disposed,4)
  assert.equal(scene.children.length,0)
  assert.equal(update(...sites[0],0),0)
})
