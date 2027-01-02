import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import shell from '../data/city-shell.json' with {type:'json'}
import {shellGeometry,walls} from '../tools/network/virtual-3d-cells.js'
import {style19,streamRelief19} from '../tools/network/facade19.js'
import {entrances19} from '../tools/network/facadeEntrances19.js'
import {busViews} from '../tools/network/stops18.js'

const ids=[25428140,25428177]
const rows=shell.tiles['15,14'].filter(r=>ids.includes(r[0]))
function make(t,items=rows){
  const wall=walls()
  const owner=new T.Group()
  owner.userData={i:15,j:14}
  owner.shell19=new T.Mesh(shellGeometry(items),wall)
  owner.add(owner.shell19)
  const active=new Map([['15,14',owner]])
  const refresh=streamRelief19(wall)
  const update=(x,z)=>refresh(active,x,z,false)
  t.after(()=>{
    for(const m of owner.children)m.geometry.dispose()
    wall.dispose()
  })
  return {owner,update}
}
const vec=(f,u,y,d)=>new T.Vector3(f.x+u*f.ux-d*f.uz,y,f.z+u*f.uz+d*f.ux)
function pick(owner,f,u,y,d=3){
  const ray=new T.Raycaster(vec(f,u,y,d),new T.Vector3(f.uz,0,-f.ux))
  const hit=ray.intersectObject(owner,true)[0]
  assert.ok(hit,[f.id,u,y].join())
  const type=hit.object.geometry.attributes.districtDetail.getX(hit.face.a)
  return {type,depth:d-hit.distance}
}

test('Grekova 5 and 8 street façades have real cavities, trim and no invented street door',t=>{
  const {owner,update}=make(t)
  const base=owner.shell19.geometry.index.array.slice()
  const [x,z]=busViews[0][2]
  update(x,z)
  const {mesh,faces}=owner.relief19
  assert.ok(mesh.castShadow&&mesh.receiveShadow)
  const g=mesh.geometry
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
  for(const id of ids){
    const f=faces.find(f=>f.id===id&&f.w>14)
    assert.equal(f.floors,2)
    assert.equal(f.reserved.length+f.doors.length,0)
    const step=f.w/f.cols,y=f.top-f.h
    for(let col=0;col<f.cols;col++){
      const u=step*(col+.405)
      for(let row=0;row<2;row++){
        const h=y+3.15*row
        const pane=pick(owner,f,u,h+1.55)
        assert.equal(pane.type,-10)
        assert.ok(Math.abs(pane.depth+.19)<.001)
        const sill=pick(owner,f,u,h+3.15*.24-.04)
        assert.equal(sill.type,-11)
        assert.ok(sill.depth>.125&&sill.depth<.13)
        const plaster=pick(owner,f,u,h+2.66)
        assert.equal(plaster.type,-7)
        assert.ok(Math.abs(plaster.depth)<.001)
      }
      assert.ok(pick(owner,f,u,f.top-.11).depth>.24)
    }
  }
  assert.ok(owner.children.length===2)
  let disposed=false
  g.addEventListener('dispose',()=>disposed=true)
  update(x+1,z+1)
  assert.equal(owner.relief19.mesh,mesh)
  update(x+150,z)
  assert.ok(disposed)
  assert.deepEqual(owner.shell19.geometry.index.array,base)
  update(x,z)
  assert.ok(owner.relief19)
})

test('Only real entrance nodes on the back walls receive a portal, unchanged at both LODs',t=>{
  const {owner,update}=make(t)
  assert.deepEqual(ids.flatMap(id=>entrances19[id].map(p=>p[0])),[9782114065,9782114059,9782114060])
  for(const id of ids)for(const [,X,Z] of entrances19[id]){
    const x=X/100,z=Z/100
    const f=owner.shell19.geometry.userData.fronts19.find(f=>f.id===id&&f.reserved.length)
    const u=(x-f.x)*f.ux+(z-f.z)*f.uz
    assert.ok(Math.abs((z-f.z)*f.ux-(x-f.x)*f.uz)<.1)
    const p=vec(f,u,0,6)
    for(const offset of [200,0]){
      update(p.x+offset,p.z)
      const hit=pick(owner,f,u,ground(x,z)+1.33)
      assert.equal(hit.type,-3)
      assert.ok(Math.abs(hit.depth-.073)<.001)
    }
  }
})

test('Tagged materials, modelled heights, selection budget and shader attributes are retained',t=>{
  assert.equal(style19(25425990,3).type,-8)
  assert.equal(style19(25428583,2).type,-9)
  assert.equal(style19(25327591,3).type,-7)
  assert.equal(style19(142126024,3).tint,'#678a74')
  const row=rows[0]
  for(const source of [1,2]){
    const geo=shellGeometry([[row[0],6.3,source,1,row[4]]])
    geo.computeBoundingBox()
    const height=geo.boundingBox.max.y-ground(4580,4480)
    assert.ok(source===2?Math.abs(height-6.3)<.001:height>7.5)
    geo.dispose()
  }
  const {owner,update}=make(t,shell.tiles['15,14'])
  update(...busViews[0][2])
  const {mesh,faces}=owner.relief19
  const count=faces.reduce((n,f)=>n+f.cols*f.floors,0)
  assert.ok(count>100&&count<=1100)
  assert.ok(mesh.geometry.index.count/3<80000)
  const shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,
    fragmentShader:T.ShaderLib.lambert.fragmentShader}
  mesh.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.dusk,mesh.material.userData.dusk)
  for(const token of ['plaster19','sky19','cloth19'])assert.ok(shader.fragmentShader.includes(token))
  t.diagnostic(JSON.stringify({count,triangles:mesh.geometry.index.count/3}))
})
