import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCityBus} from '../tools/network/cityBus18.js'

const V=T.Vector3
function near(x,y,eps=1e-5){assert.ok(Math.abs(x-y)<eps,x+' vs '+y)}
function bus(t,options){
  const model=createCityBus(options)
  t.after(model.dispose)
  model.group.updateMatrixWorld()
  return model
}
function hit(group,p,dir,far=4){
  return new T.Raycaster(new V(...p),new V(...dir),0,far).intersectObject(group,true)[0]
}

test('DOM-free city bus fits the footprint and draw budget, without collapsed faces',t=>{
  const {group}=bus(t,{line:'100'})
  const box=new T.Box3().setFromObject(group,true)
  for(const [i,x] of [-6,0,-1.25].entries())near(box.min.getComponent(i),x)
  for(const [i,x] of [6,3.28,1.25].entries())near(box.max.getComponent(i),x)
  let calls=0,triangles=0
  group.traverse(m=>{
    if(!m.isMesh)return
    calls+=m.material.transparent&&!m.material.forceSinglePass?2:1
    const {position:p,color:c,normal:n}=m.geometry.attributes
    triangles+=p.count/3
    assert.equal(p.count,c.count)
    assert.ok(p.array.every(Number.isFinite))
    for(let i=0;i<n.count;i+=3)near(new V().fromBufferAttribute(n,i).length(),1)
  })
  assert.ok(calls<=25&&triangles<21000)
  t.diagnostic(JSON.stringify({calls,triangles}))
})

test('Three usable right-side doors, animated inwards with continuous 335 mm boarding floor',t=>{
  const {group,update}=bus(t)
  const {doors,floor}=group.userData
  assert.deepEqual(doors,[4.815,-.39,-4.33])
  for(const open of [0,.5,1,0]){
    update({doors:open})
    group.updateMatrixWorld()
    for(const [i,x] of doors.entries()){
      const leaf=group.getObjectByName('Door '+(i+1)+' front')
      near(leaf.rotation.y,-open*Math.PI/2)
      assert.ok(new T.Box3().setFromObject(leaf,true).max.z<=1.251)
      const normal=[0,0,-1]
      for(const side of [-1,1]){
        const closed=hit(group,[x+side*.32,1.58,1.4],normal,1.34)
        if(!open)assert.equal(closed.object.name,'Pane')
        if(open===.5)assert.ok(closed.point.z<1.1)
      }
      if(open===1){
        for(let j=-4;j<=4;j++)for(let k=0;k<=15;k++){
          const obstruction=hit(group,[x+.12*j,.39+.13*k,1.4],normal,1.34)
          assert.ok(!obstruction,obstruction?.object.name)
        }
        for(const z of [.11,.6,1.18,1.241])near(hit(group,[x,.8,z],[0,-1,0]).point.y,floor)
      }
    }
  }
})

test('Both axles roll forwards, reverse and return to rest, with real wheel openings',t=>{
  const {group,update}=bus(t)
  const {axles,tyreRadius:r}=group.userData
  near(axles[0]-axles[1],5.9)
  for(const d of [0,.78,9.112,-.9,0]){
    update({distance:d})
    group.updateMatrixWorld()
    for(const [i,x] of axles.entries()){
      const axle=group.getObjectByName(i?'Rear axle':'Front axle')
      near(axle.position.x,x)
      near(Math.sin(axle.rotation.z),-Math.sin(d/r))
      near(Math.cos(axle.rotation.z),Math.cos(d/r))
      const low=new T.Box3().setFromObject(axle,true).min.y
      assert.ok(low>-.00001&&low<.0024)
      for(const s of [-1,1])for(const h of [.076,.271,.47,.64,.829,.917])
        assert.equal(hit(group,[x,h,s*2],[0,0,-s]).object.name,'Tyres and rims')
    }
  }
})

test('Line number is actual geometry on the nose, right side and rear. Lights are independent',t=>{
  const {group,update}=bus(t,{line:'100'}),second=bus(t,{line:'127'})
  const p=group.getObjectByName('Line 100').geometry.attributes.position
  const q=second.group.getObjectByName('Line 127').geometry.attributes.position
  assert.notDeepEqual(p.array,q.array)
  for(const [dir,testPoint] of [
    [[-1,0,0],(x,y,z)=>x>5.95&&z>.15],
    [[1,0,0],(x,y,z)=>x< -5.99],
    [[0,0,-1],(x,y,z)=>z>1.249]
  ]){
    let dots=0
    for(let i=0;i<p.count;i+=6){
      const v=new V().fromBufferAttribute(p,i).lerp(new V().fromBufferAttribute(p,i+2),.5)
      if(!testPoint(...v.toArray()))continue
      const origin=v.clone().sub(new V(...dir))
      assert.equal(hit(group,origin.toArray(),dir).object.name,'Line 100')
      dots++
    }
    assert.ok(dots>=30)
  }
  const material=name=>group.getObjectByName(name).material
  const cabin=material('Driver and riders'),brake=material('Brake lamps')
  const day=material('Running lamps').color.r
  update({braking:true})
  assert.equal(brake.color.r,1)
  assert.equal(material('Running lamps').color.r,day)
  update({night:true})
  assert.ok(cabin.emissive.r>0&&brake.color.r<.2)
  assert.ok(material('Running lamps').color.r>day)
  assert.ok(material('Glazing').transparent&&!material('Glazing').depthWrite)
  assert.equal(second.group.getObjectByName('Driver and riders').material.emissive.r,0)
})

test('Driver and six passengers are visible behind the front and side windows',t=>{
  const {group}=bus(t)
  for(const [x,y,z,dx,dz] of [[8,1.56,-.734,-1,0],[1.71,1.5,3,0,-1],
    [-2.21,1.87,3,0,-1],[-1.61,1.55,-3,0,1],[.97,1.95,-3,0,1],
    [.88,1.57,-3,0,1],[-4.78,1.77,3,0,-1]]){
    const ray=new T.Raycaster(new V(x,y,z),new V(dx,0,dz))
    const hits=ray.intersectObject(group,true)
    assert.ok(hits[0].object.material.transparent)
    assert.equal(hits.find(h=>!h.object.material.transparent).object.name,'Driver and riders')
  }
})
