import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {seatHall22} from '../src/additions/hall22.js'
import {landmark} from '../src/landmarks.js'
import {ground,pass,blockedSurface,city} from '../src/geo.js'
import {createHallSkylight} from '../src/hallSkylight17.js'
import {finishDetail} from '../src/masonry.js'

const hall=landmark('hall',38.91,25.04)
hall.position.set(-58.54,ground(-58.54,382.75),382.75)
hall.rotation.y=-2.66965
seatHall22(hall,ground)
const glass=createHallSkylight(city.buildings.find(row=>row[0]===33506454))
const rear=hall.getObjectByName('hall-rear')
const east=rear.getObjectByName('hall-east-return')
const west=rear.getObjectByName('hall-carriage-return')
const named=(o,name)=>o.getObjectsByProperty('name',name)
const at=(g,x,y,z)=>g.localToWorld(new T.Vector3(x,y,z))
const street=(x,z,h)=>new T.Vector3(x,ground(x,z)+h,z)
const bounds=m=>new T.Box3().setFromBufferAttribute(m.geometry.attributes.position)

test('rounded garden reliefs and pointed return reliefs have separate caps, rings and open gaps',()=>{
  const ends=named(rear,'return-lid'),garden=named(rear,'garden-lid')
  assert.equal(ends.length,3)
  assert.equal(garden.length,2)
  assert.ok(bounds(ends[0]).max.y-bounds(garden[0]).max.y>.11)
  for(const lid of [...ends,...garden]){
    const g=lid.parent
    const rings=g.getObjectByName('urn-rings')
    assert.ok(bounds(lid).min.y>bounds(rings).max.y+.12)
    assert.equal(g.getObjectByName('hall-arch-back').material.color.getHex(),0xece8dd)
    assert.ok(bounds(lid).min.z<=g.getObjectByName('hall-arch-back').position.z+.001)
  }
  assert.equal(named(west,'insert-head').length,1)
  assert.equal(named(east,'insert-head').length,0)
  assert.equal(named(west,'insert-side').length,2)
  assert.equal(named(rear,'oak-lining').length,4)
  assert.equal(named(rear,'niche-lining').length,6)
})

test('sills, first risers and granite skirt reach the sloping surface on both ends',()=>{
  for(const wall of [east,west]){
    const risers=named(wall,'stair-riser'),treads=named(wall,'stair-tread')
    for(const m of [risers[0],...named(wall,'granite-plinth')]){
      for(const u of [-.5,0,.5]){
        const p=at(m,u,-.5,.5)
        assert.ok(p.y<ground(p.x,p.z)-.032)
      }
    }
    for(let j=0;j<3;j++){
      const [r,t]=[risers[j],treads[j]]
      const toe=m=>m.position.z+.5*m.scale.z
      assert.ok(toe(t)-toe(r)>.03&&toe(t)-toe(r)<.034)
      assert.ok(r.position.y+.5*r.scale.y>t.position.y-.5*t.scale.y)
      if(j)assert.ok(r.position.y-.5*r.scale.y<treads[j-1].position.y+.5*t.scale.y)
    }
    for(const p of named(wall,'granite-plinth')){
      assert.equal(finishDetail(p,p.material.color.getHex(),0,false),3)
    }
  }
})

test('metal hips, seams and fascia divisions retain finite geometry after world-space baking',()=>{
  const hip=rear.getObjectByName('annex-hip')
  assert.ok(bounds(hip).max.y-bounds(hip).min.y>.31)
  for(const name of ['annex-hip','annex-seams','annex-frieze','garden-lid','return-lid','urn-rings','hall-urn-relief']){
    const group=named(rear,name)
    assert.ok(group.length)
    for(const m of group){
      const {index,attributes:{position:p}}=m.geometry
      const point=i=>{
        const q=new T.Vector3().fromBufferAttribute(p,index.getX(i)).applyMatrix4(m.matrixWorld)
        return q.fromArray(new Float32Array(q.toArray()))
      }
      for(let i=0;i<index.count;i+=3){
        const a=point(i)
        assert.ok(point(i+1).sub(a).cross(point(i+2).sub(a)).lengthSq()>1e-13)
      }
    }
  }
})

test('three walking views reach both end caps, the step edge, the dark insert and the rounded garden cap',()=>{
  const side=west.getObjectByName('hall-urn')
  const garden=named(rear,'hall-urn').find(n=>n.parent.position.z>6 && n.position.x<0)
  for(const [pose,zoom,checks] of [
    [[-40.7549,385.4357,1.67,-45.3631,386.3057,1.6695],1.05,[
      [east.getObjectByName('hall-urn'),2.372,0,'return-lid'],
      [east.getObjectByName('hall-inner-urn'),2.38,0,'return-lid'],
      [east.getObjectByName('hall-portal'),.2,1.09,'stair-tread']]],
    [[-67.7568,395.3556,1.67,-63.927,394.4562,1.7309],1.49,[
      [west.getObjectByName('hall-dark-recess'),1.6,0,'hall-dark-insert']]],
    [[-63.4465,401.7107,1.67,-62.0388,397.8037,2.009],1.29,[
      [side,2.372,0,'return-lid'],[garden,2.33,0,'garden-lid']]]
  ]){
    const c=new T.PerspectiveCamera(55,1.5,.18,1370)
    c.zoom=zoom
    c.updateProjectionMatrix()
    c.position.copy(street(...pose))
    c.lookAt(street(...pose.slice(3)))
    c.updateMatrixWorld()
    assert.ok(pass(...pose)&&!blockedSurface(...pose))
    for(const [g,y,z,name] of checks){
      const target=at(g,0,y,z),ndc=target.clone().project(c)
      assert.ok(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<.92&&ndc.z<1)
      const ray=new T.Raycaster(c.position,target.sub(c.position).normalize())
      assert.equal(ray.intersectObjects([hall,glass],true)[0].object.name,name)
    }
  }
})
