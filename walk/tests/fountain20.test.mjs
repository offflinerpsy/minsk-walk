import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { ground,pass } from '../src/geo.js'
import { installBasin,basin,arcPoint,jet } from '../src/additions/kupala-fountain.js'
import { smallJets,wreathSite } from '../src/additions/fountain20.js'

const scene=new T.Scene(),clock={value:0}
installBasin(scene,clock)
scene.updateMatrixWorld(true)
const find=name=>scene.getObjectByName('kupala-'+name)
const wreath=find('wreath'),metal=find('wreath-bronze'),stone=find('wreath-stone')
const jets=find('jets'), spray=find('spray')
const local=(x,y,z)=>wreath.localToWorld(new T.Vector3(x,y,z))

test('the two poses share a solid base inside the coping and their wreaths have open centres',()=>{
  let count=0
  for(const m of [metal,stone]){
    const {index,attributes:{position:p,normal:n}}=m.geometry
    assert.ok(m.castShadow&&m.receiveShadow)
    const point=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i)
    for(let i=0;i<(index??p).count;i+=3){
      const a=point(i),b=point(i+1),c=point(i+2)
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-15)
      count++
    }
    assert.ok(n.array.every(Number.isFinite))
    for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getZ(i)+wreathSite.offset)<basin.radius-.48)
  }
  assert.ok(count<16000)
  for(const [x,y,z] of [[.46,2.868,-.257],[-.49,.603,-1.689]]){
    const see=a=>new T.Raycaster(local(x+a,y+.17,z),new T.Vector3(0,-1,0),0,.34).intersectObject(metal,false)
    assert.equal(see(0).length,0)
    assert.ok(see(.265).length)
  }
  const box=new T.Box3().setFromObject(stone)
  assert.ok(box.min.y<basin.level && box.max.y>basin.level+.55)
  for(const x of [-.38,.47]){
    const ray=new T.Raycaster(local(x,0,0),new T.Vector3(0,1,0))
    const hit=ray.intersectObject(metal,false)[0]
    assert.ok(hit&&hit.point.y<=box.max.y)
  }
})

test('streams clear the group and their pressure and angle match the GPU spray',()=>{
  const {position:p,kind:k}=spray.geometry.attributes
  const matrix=new T.Matrix4(),v=new T.Vector3()
  let min=Infinity,max=0
  for(let i=0;i<jets.count;i++){
    jets.getMatrixAt(i,matrix)
    const m=i*210
    const a=p.getX(m)
    for(const t of [0,.1,.25,.5,.75,1]){
      v.copy(arcPoint(t)).applyMatrix4(matrix)
      assert.ok(Math.abs(v.y-arcPoint(t).y*k.getZ(m))<1e-5)
      assert.ok(Math.abs(v.x-Math.cos(a)*arcPoint(t).x)<1e-5)
      assert.ok(Math.abs(v.z-Math.sin(a)*arcPoint(t).x)<1e-5)
      if(t===.5){min=Math.min(min,v.y);max=Math.max(max,v.y)}
    }
    for(let j=0;j<=64;j++){
      v.copy(arcPoint(j/64)).applyMatrix4(matrix).applyQuaternion(wreath.quaternion.clone().invert())
      if(v.z>4.5&&v.z<7.51)assert.ok(Math.abs(v.x)>1.35||v.y>3.15)
    }
  }
  assert.ok(max-min>.3 && max-min<.5)
  assert.ok(p.count<18000)
  for(const [i,[x,z,h]] of smallJets.entries()){
    const m=jet.count*210+2100+260*i
    const a=p.getX(m)+wreathSite.yaw
    assert.ok(Math.hypot(k.getX(m)*Math.cos(a)-x,k.getX(m)*Math.sin(a)-z)<1e-5)
    assert.ok(Math.abs(k.getZ(m)-h)<1e-5)
  }
})

test('water shader shares time, contact bands and both smaller impact zones without extra maps',()=>{
  const s={uniforms:{},vertexShader:T.ShaderLib.phong.vertexShader,fragmentShader:T.ShaderLib.phong.fragmentShader}
  find('water').material.onBeforeCompile(s)
  assert.equal(s.uniforms.poolTime,clock)
  assert.equal((s.fragmentShader.match(/float splash20=/g)??[]).length,2)
  assert.ok(s.fragmentShader.includes('float coast20=')&&s.fragmentShader.includes('float slot20='))
  assert.ok(!s.fragmentShader.includes('NaN'))
})

test('three ground-level cameras contain both silhouettes at 3:2',()=>{
  for(const [x,z,X,Z,h,zoom] of [[629.6,52.3,639.94,39.806,1.72,1],
    [627.92,40.32,634.97,43.12,2.04,1.64],[639.1,55.5,639.94,39.806,1.8,1]]){
    assert.ok(pass(x,z))
    const cam=new T.PerspectiveCamera(55,1.5,.18,1370)
    cam.zoom=zoom
    cam.updateProjectionMatrix()
    cam.position.set(x,ground(x,z)+1.77,z)
    cam.lookAt(X,ground(X,Z)+h,Z)
    cam.updateMatrixWorld()
    const p=metal.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      if(p.getZ(i)<-3)continue
      const v=local(p.getX(i),p.getY(i),p.getZ(i)).project(cam)
      assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.91 && v.z<1)
    }
  }
})
