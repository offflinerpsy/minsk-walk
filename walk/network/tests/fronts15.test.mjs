import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import shell from '../data/city-shell.json' with {type:'json'}
import {ground} from '../../src/geo.js'
import {frontWalk} from '../tools/network/stops12.js'
import {walls,shellGeometry} from '../tools/network/virtual-3d-cells.js'
import {frontage} from '../tools/network/fronts12.js'

const ids={storefront:761421092,workplace:1252401891,campus:273743938,education:925460783,hotel:337003258}
const all=Object.values(shell.tiles).flat()
const byWay=new Map(all.map(r=>[r[0],r]))
const probe=(row)=>new T.Mesh(shellGeometry([row]),new T.MeshBasicMaterial({side:T.DoubleSide}))
const position=(x,z,h)=>new T.Vector3(x,ground(x,z)+h,z)
function cast(mesh,origin,dir){
  const hit=new T.Raycaster(origin,dir.normalize()).intersectObject(mesh,false)[0]
  assert.ok(hit)
  return {hit,type:mesh.geometry.attributes.districtDetail.getX(hit.face.a)}
}

test('the five saved cameras hit their own class of wall and the unobstructed entries have a physical glass plane',()=>{
  for(const [name,,[x,z,y,X,Z,Y]] of frontWalk){
    const row=byWay.get(ids[name]),mesh=probe(row)
    const {districtDetail:d,position:p,uv}=mesh.geometry.attributes
    const eye=position(x,z,y),{type}=cast(mesh,eye,position(X,Z,Y).sub(eye))
    assert.ok(type===frontage(row[0],row[3],row[1])||type===-1,name)
    const camera=new T.PerspectiveCamera(55,1.5,.18,1370)
    camera.position.copy(eye)
    camera.lookAt(position(X,Z,Y))
    camera.updateMatrixWorld()
    const materials=new Set()
    let seen=false
    for(let i=0;i<d.count;i++){
      const k=d.getX(i)
      if(k>=-2)continue
      materials.add(k)
      if(k!==-4||uv.getX(i)>0||uv.getY(i)>.2)continue
      const a=new T.Vector3().fromBufferAttribute(p,i),b=new T.Vector3().fromBufferAttribute(p,i+1)
      const center=a.lerp(b,.695)
      center.y+=1.49
      const outward=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.normal,i)
      if(outward.dot(eye.clone().sub(center))<=0)continue
      const projected=center.clone().project(camera)
      if(Math.max(...projected.toArray().map(Math.abs))<1){
        const picked=cast(mesh,eye,center.clone().sub(eye))
        assert.equal(picked.type,-4,name+' glass')
        seen=true
      }
    }
    if(name!=='workplace')assert.ok(seen,name)
    assert.deepEqual(materials,new Set([-6,-3,-4,-5]))
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
})

test('the retail apron follows the DEM without replacing the ground under the opposite door',()=>{
  const mesh=probe(byWay.get(ids.storefront))
  const x=-8988.4086,z=-1268.6703,c=.9897879,s=.14254796
  for(const a of [-3,-1,0,1,3])for(let d=1.8;d<7.7;d+=.091){
    const origin=position(x+c*a-s*d,z+s*a+c*d,.5)
    const {type,hit}=cast(mesh,origin,new T.Vector3(0,-1,0))
    assert.equal(type,-6)
    assert.ok(Math.abs(.5-hit.distance-.022)<.0021,'level '+[a,d,hit.distance])
  }
  const {districtDetail:detail,position:p,uv}=mesh.geometry.attributes
  for(let j=0;j<p.count;j++)if(detail.getX(j)===-6&&uv.getY(j)>1.75){
    assert.ok(Math.hypot(p.getX(j)-x,p.getZ(j)-z)<9)
  }
  mesh.geometry.dispose()
  mesh.material.dispose()
})

test('class-specific rooms, lights and doors share the Lambert shader and one dusk uniform',()=>{
  const mat=walls(),shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,
    fragmentShader:T.ShaderLib.lambert.fragmentShader}
  mat.onBeforeCompile(shader)
  assert.equal(shader.uniforms.dusk,mat.userData.dusk)
  for(const part of ['dist14=min(back14','hit14=rear+dist14*slope','rack14=rear+.98*slope',
    'desk14=rear+.92*slope','cloth14=rear+.354*slope','if(series== -4.)','if(series== -5.)',
    'if(series== -6.)','entry && series<=5.'])assert.ok(shader.fragmentShader.includes(part),part)
  assert.equal(shader.fragmentShader.split('{').length,shader.fragmentShader.split('}').length)
  mat.dispose()
})

test('entry hardware is finite and bounded across the five OSM building families',t=>{
  let count=0,portals=0,vertices=0
  const groups=[]
  for(const row of all){
    if(frontage(row[0],row[3],row[1])<=5)continue
    groups.push(row)
  }
  for(let i=0;i<groups.length;i+=60){
    const geo=shellGeometry(groups.slice(i,i+60))
    if(!geo)continue
    for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite))
    const {districtDetail:d,position:p}=geo.attributes
    for(let k=0;k<p.count;k++){
      if(d.getX(k)===-4)portals+=.25
      if(d.getX(k)<-2)vertices++
    }
    assert.ok(geo.index.array.every(j=>j<p.count))
    geo.dispose()
    count++
  }
  assert.ok(count>10&&portals>500)
  assert.ok(vertices/portals<350)
  t.diagnostic(JSON.stringify({portals,vertices}))
})
