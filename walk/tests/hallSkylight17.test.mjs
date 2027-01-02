import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,ground} from '../src/geo.js'
import {createHallSkylight} from '../src/hallSkylight17.js'

const b=city.buildings.find(row=>row[0]===33506454)
const corners=b[5][0].slice(0,4)
const x=corners.reduce((v,p)=>v+p[0],0)/4,z=corners.reduce((v,p)=>v+p[1],0)/4
const base=ground(x,z)
const model=createHallSkylight(b)
const glass=model.getObjectByName('hall-skylight-glass')
const frame=model.getObjectByName('hall-skylight-frame')
const vertex=(m,k)=>new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,k)

test('the 3 m skylight has no storey below it, follows the slope and fits both OSM outlines',()=>{
  assert.ok(model.isGroup&&model.children.length===2)
  assert.ok(glass&&frame)
  const bounds=new T.Box3().setFromObject(model)
  assert.ok(Math.abs(bounds.max.y-base-3)<1e-5)
  const rings=[corners,b[1][0].slice(0,-2).reduce((a,v,i,r)=>i%2?a:[...a,[v,r[i+1]]],[])]
  const feet=[]
  let triangles=0
  for(const mesh of model.children){
    const g=mesh.geometry
    triangles+=g.index.count/3
    assert.ok(mesh.receiveShadow&&mesh.castShadow&&!mesh.material.transparent)
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    for(let i=0;i<g.attributes.position.count;i++){
      const v=vertex(mesh,i)
      const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,i)
      assert.ok(n.lengthSq()>.99)
      if(mesh===glass)assert.ok(n.y>.65&&n.y<.95)
      for(const ring of rings)for(let j=0;j<4;j++){
        const [a,c]=ring[j],[u,w]=ring[(j+1)%4]
        assert.ok((u-a)*(v.z-c)-(w-c)*(v.x-a)>0)
      }
      if(Math.abs(v.y-ground(v.x,v.z)+.105)<.0001)feet.push(v.y)
    }
  }
  assert.equal(feet.length,16)
  assert.ok(Math.max(...feet)-Math.min(...feet)>.04)
  assert.ok(triangles<2400)
})

test('a walk around the garden sees eight sloping facets, sealed glazing and two rail levels',()=>{
  const faces=new Set(),colors=new Set()
  const {normal:n,color:c}=glass.geometry.attributes
  for(let i=0;i<n.count;i++){
    faces.add(Math.round(Math.atan2(n.getZ(i),n.getX(i))*100))
    colors.add(new T.Color().fromBufferAttribute(c,i).getHex())
  }
  assert.equal(faces.size,8)
  assert.ok(colors.size>=5)
  const p=frame.geometry.attributes.position
  for(const h of [.69,.977]){
    let count=0
    for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-base-h)<.002)count++
    assert.ok(count>=60)
  }
  const camera=new T.PerspectiveCamera(55,1.5,.18,1370)
  camera.position.set(-44.8,ground(-44.8,421.1)+1.67,421.1)
  camera.lookAt(-54.3,ground(-54.3,383)+10.9,383)
  camera.updateMatrixWorld()
  const ray=new T.Raycaster(),seen=new Set()
  for(const m of [frame,glass])m.geometry.computeBoundingSphere()
  for(let u=395;u<795;u+=15)for(let v=410;v<590;v+=10){
    ray.setFromCamera(new T.Vector2(u/480-1,1-v/320),camera)
    const first=ray.intersectObject(model,true)[0]
    if(first)seen.add(first.object)
  }
  assert.ok(seen.has(glass)&&seen.has(frame))
})

test('the opaque reflection tracks the existing day and evening panoramas',()=>{
  const shader={uniforms:{},vertexShader:T.ShaderLib.phong.vertexShader,
    fragmentShader:T.ShaderLib.phong.fragmentShader}
  glass.material.onBeforeCompile(shader)
  assert.ok(shader.fragmentShader.includes('equirectUv(ray17)'))
  assert.ok(shader.vertexShader.includes('hallPoint17=position;'))
  const scene=new T.Scene()
  for(const angle of [1.3,2.5]){
    scene.background=new T.Texture()
    scene.backgroundRotation.y=angle
    glass.material.onBeforeRender(null,scene)
    assert.equal(shader.uniforms.hallSky17.value,scene.background)
    assert.equal(shader.uniforms.hallRotation17.value,angle)
    scene.background.dispose()
  }
})
