import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {landmark} from '../src/landmarks.js'
import {pass,blockedSurface,ground,city} from '../src/geo.js'
import {createHallSkylight} from '../src/hallSkylight17.js'

const hall=landmark('hall',38.91,25.04)
hall.position.set(-58.54,ground(-58.54,382.75),382.75)
hall.rotation.y=-2.66965
hall.updateMatrixWorld(true)
const glass=createHallSkylight(city.buildings.find(row=>row[0]===33506454))
const rear=hall.getObjectByName('hall-rear')
const east=rear.getObjectByName('hall-east-return')
const west=rear.getObjectByName('hall-carriage-return')
const named=(model,name)=>model.getObjectsByProperty('name',name)
const point=(g,x,y,z)=>g.localToWorld(new T.Vector3(x,y,z))
const eye=(x,z,y)=>new T.Vector3(x,ground(x,z)+y,z)
function ray(a,b){
  return new T.Raycaster(a,b.clone().sub(a).normalize()).intersectObjects([hall,glass],true)[0]
}

test('four corner reliefs, different inner bays, true reveals and three exposed treads per return',()=>{
  assert.equal(named(rear,'hall-urn-relief').length,5)
  assert.equal(named(east,'hall-urn-relief').length,2)
  assert.equal(named(west,'hall-urn-relief').length,1)
  assert.equal(named(west,'hall-dark-insert').length,1)
  assert.equal(named(east,'hall-dark-insert').length,0)
  assert.equal(named(rear,'hall-roundel').length,4)
  for(const wall of [east,west]){
    assert.equal(named(wall,'hall-arch-return').length,4)
    assert.equal(named(wall,'door-field-panel').length,6)
    const narrow=wall.getObjectByName('hall-arched-light')
    const hit=ray(point(narrow,.18,1.24,1),point(narrow,.18,1.24,0))
    assert.equal(hit.object.name,'hall-arch-back')
    assert.ok(Math.abs(hit.distance-1.162)<.0001)
    const treads=named(wall,'stair-tread')
    assert.equal(treads.length,3)
    const threshold=wall.getObjectByName('hall-portal')
    for(let i=0;i<3;i++){
      const step=treads[i]
      assert.equal(step.position.x,threshold.position.x)
      assert.ok(Math.abs(step.position.y+step.scale.y/2-.156*(i+1))<.0001)
      const toe=step.position.z+step.scale.z/2
      const a=point(wall,step.position.x,1,toe-.07)
      const hit=ray(a,point(wall,step.position.x,0,toe-.07))
      assert.equal(hit.object,step)
    }
  }
})

test('street cameras see both arches and the new inner bay from outside the footprint',()=>{
  for(const [wall,pose] of [
    [east,[-39.843,384.802,1.67,-45.418,386.199,2.039]],
    [west,[-68.939,397.834,1.67,-63.595,395.106,1.973]],
  ]){
    const [x,z,y,X,Z,Y]=pose
    assert.ok(pass(x,z)&&!blockedSurface(x,z))
    const camera=new T.PerspectiveCamera(55,1.5,.18,1370)
    camera.zoom=wall===east?1.19:1.2
    camera.updateProjectionMatrix()
    camera.position.copy(eye(x,z,y))
    camera.lookAt(eye(X,Z,Y))
    camera.updateMatrixWorld()
    const bays=wall.children.filter(o=>o.isGroup)
    assert.equal(bays.length,4)
    for(const bay of bays){
      const target=point(bay,0,1.9,0)
      const projected=target.clone().project(camera)
      assert.ok(Math.abs(projected.x)<.96&&Math.abs(projected.y)<.95&&Math.abs(projected.z)<1)
      assert.equal(ray(camera.position,target).object.parent,bay)
    }
  }
  const x=-65.307,z=401.762
  assert.ok(pass(x,z)&&!blockedSurface(x,z))
  const origin=eye(x,z,1.67)
  const corner=west.getObjectByName('hall-urn')
  const other=named(rear,'hall-urn').find(n=>n.parent.position.z>6&&n.position.x<0)
  for(const niche of [corner,other])assert.equal(ray(origin,point(niche,0,1.9,0)).object.name,'hall-urn-relief')
})
