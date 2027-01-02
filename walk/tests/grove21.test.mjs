import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,ground,inRiver,pass} from '../src/geo.js'
import {roadHeight} from '../src/curbs.js'
import {parkTreesAlongWalk,pointSeg} from '../src/kupalaParkLayout.js'
import {buildGrove21,grovePlan,installGrove21} from '../src/additions/grove21.js'
import walk from '../data/kupala-park-walk.json' with {type:'json'}

const plan=grovePlan(parkTreesAlongWalk)
const map=new T.Texture(),bark={map:new T.Texture(),normalMap:new T.Texture()},wind={value:0}
const grove=buildGrove21(plan,map,bark,wind)
const mesh=key=>grove.getObjectByName('grove21-'+key)

test('grove keeps the basin, mapped paths, walking loop and existing trees clear',()=>{
  const segments=[]
  for(const [,width,,p] of city.roads)for(let j=2;j<p.length;j+=2){
    if(Math.min(p[j-2],p[j])>700||Math.max(p[j-2],p[j])<585||
      Math.min(p[j-1],p[j+1])>95||Math.max(p[j-1],p[j+1])< -25)continue
    segments.push([p.slice(j-2,j),p.slice(j,j+2),width*.5])
  }
  assert.ok(plan.trunks.length>=22 && plan.shrubs.length>=52 && segments.length>30)
  for(const [x,z,h] of [...plan.trunks,...plan.shrubs]){
    const radius=h>1?.72:1.38
    assert.ok(pass(x,z) && Math.hypot(x-639.94,z-39.81)>13.2)
    for(const [a,b,w] of segments)assert.ok(pointSeg(x,z,a,b)>w+radius)
    for(let i=1;i<walk.path.length;i++)assert.ok(pointSeg(x,z,walk.path[i-1],walk.path[i])>1.55+radius)
    for(let j=0;j<16;j++)assert.ok(!inRiver(x+radius*Math.cos(j*.393),z+radius*Math.sin(j*.393)))
    for(const [a,b] of parkTreesAlongWalk)assert.ok(Math.hypot(x-a,z-b)>(h>1?2.81:1.15))
  }
  const occupied=grovePlan([...parkTreesAlongWalk,[622,26,11]])
  assert.ok(occupied.trunks.every(([x,z])=>Math.hypot(x-622,z-26)>2.81))
})

test('seeded branches, foliage, herbs and draped contact shadows stay within four meshes',()=>{
  const second=buildGrove21(grovePlan(parkTreesAlongWalk),map,bark,wind)
  assert.equal(grove.children.length,4)
  let triangles=0
  for(const m of grove.children){
    const {attributes:a,index}=m.geometry
    const copy=second.getObjectByName(m.name).geometry
    for(const [key,attr] of Object.entries(a)){
      assert.ok(attr.array.every(Number.isFinite))
      assert.deepEqual(attr.array,copy.attributes[key].array)
    }
    triangles+=index.count/3
    const tri=new T.Triangle()
    for(let i=0;i<index.count;i+=3){
      tri.setFromAttributeAndIndices(a.position,index.getX(i),index.getX(i+1),index.getX(i+2))
      assert.ok(tri.getArea()>1e-9)
    }
  }
  assert.ok(triangles<36000)
  const shade=mesh('shade').geometry.attributes.position
  for(let i=0;i<shade.count;i++)assert.ok(Math.abs(shade.getY(i)-roadHeight(shade.getX(i),shade.getZ(i))-.011)<.0001)
  assert.equal(mesh('wood').material.map,bark.map)
  const foliage=mesh('leaves')
  assert.equal(foliage.material.map,map)
  assert.equal(foliage.customDepthMaterial.map,map)
  const p=foliage.geometry.attributes.position
  for(let i=0;i<plan.trunks.length*15*10*4;i++){
    assert.ok(p.getY(i)-roadHeight(p.getX(i),p.getZ(i))>2.15)
  }
  for(const material of [foliage.material,foliage.customDepthMaterial]){
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_begin>'}
    material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.groveClock,wind)
    assert.match(shader.vertexShader,/transformed.xz/)
  }
})

test('fountain approaches retain the sculpture sight line, with layered crowns behind it and flowers on the north path',()=>{
  for(const [x,z,X,Z,h,zoom] of [[639.1,55.5,639.94,39.806,1.8,1],[629.6,52.3,639.94,39.806,1.72,1],
    [627.92,40.32,634.97,43.12,2.04,1.64],[644,26,629,16.8,4.9,1],[632,25,632.03,20.48,.79,1.6]]){
    assert.ok(pass(x,z))
    const c=new T.PerspectiveCamera(55,1.5,.18,1370)
    c.zoom=zoom
    c.updateProjectionMatrix()
    c.position.set(x,ground(x,z)+1.77,z)
    c.lookAt(X,ground(X,Z)+h,Z)
    c.updateMatrixWorld(true)
    if(z>39){
      for(const y of [.5,1.5,2.93]){
        const v=new T.Vector3(634.97,5.292+y,43.69).sub(c.position)
        const ray=new T.Raycaster(c.position,v.clone().normalize(),0,v.length())
        assert.equal(ray.intersectObject(grove,true).length,0)
      }
    }
    const flowers=z===25
    const {position:p,color}=mesh(flowers?'flowers':'leaves').geometry.attributes
    const depth=new Set()
    let count=0
    for(let i=0;i<p.count;i++){
      const q=new T.Vector3().fromBufferAttribute(p,i)
      if(flowers && (color.getZ(i)<.38||q.distanceTo(c.position)>7))continue
      const d=q.distanceTo(c.position)
      q.project(c)
      if(q.z<1&&Math.abs(q.x)<.95&&Math.abs(q.y)<.95&&(flowers||q.y>.13)){
        count++
        depth.add(Math.floor(d/10))
      }
    }
    assert.ok(count>(flowers?42:400),[x,z,count])
    if(!flowers)assert.ok(depth.size>=3)
  }
})

test('leaving and returning reuses buffers and skips distant foliage',()=>{
  const scene=new T.Scene()
  const tick=installGrove21(scene,parkTreesAlongWalk,map,bark,wind)
  tick(0,0)
  assert.equal(scene.children.length,0)
  tick(630,40)
  const group=scene.getObjectByName('grove21'),buffer=group.children[0].geometry
  assert.ok(group.visible)
  tick(640,145)
  assert.equal(group.getObjectByName('grove21-flowers').visible,false)
  tick(640,245)
  assert.equal(group.visible,false)
  tick(640,55)
  assert.ok(group.visible)
  assert.equal(group.children[0].geometry,buffer)
  assert.equal(scene.children.length,1)
})

