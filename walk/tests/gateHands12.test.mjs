import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { gateClock } from '../src/gateClock.js'
import { installGateHands } from '../src/gateHands12.js'
import { stationModels } from '../src/station.js'
import { ground } from '../src/geo.js'

const gates = stationModels.find(row => row.id === 'gates').make()
gates.position.y = ground(gates.position.x, gates.position.z)
const hands = gates.children.filter(o => o.userData.gateHand)
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' vs '+b)
const point = (mesh,i) => new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i)

test('the two indexed pivots preserve all 24 standalone rails, depths and counterweights', () => {
  assert.deepEqual(hands.map(o=>o.userData.gateHand),['hour','minute'])
  const bars=[]
  gateClock({disk(){},face(){},bar(...args){bars.push(args)}})
  assert.equal(bars.length,24)
  for(const mesh of hands){
    const {geometry:g}=mesh
    assert.equal(g.index.count,6*(36+6))
    assert.equal(g.attributes.color.count,g.attributes.position.count)
    near(mesh.position.x,-28.82)
    near(mesh.position.y,39.13)
    near(mesh.position.z,10.58)
    let index=0
    for(const [color,x,y,u,v,z,w,d=0] of bars.splice(0,12)){
      const mid = (a,b) => point(mesh,index+a).lerp(point(mesh,index+b),.5).applyQuaternion(mesh.quaternion)
      const start=mid(0,3),end=mid(1,2)
      near(start.x,x);near(start.y,y);near(end.x,u);near(end.y,v)
      near(start.z,z+d/2)
      near(point(mesh,index).distanceTo(point(mesh,index+3)),w)
      assert.equal(new T.Color().fromBufferAttribute(g.attributes.color,index).getHex(),color)
      index+=d?24:4
    }
    assert.equal(index,g.attributes.position.count)
  }
})

test('only moving hands remain above the face, with local axes preserved after detaching for bake', () => {
  const scene=new T.Scene()
  const original=hands.map(o=>o.localToWorld(point(o,0)))
  const dial=installGateHands(scene,gates)
  assert.equal(dial.children.length,2)
  assert.ok(!gates.children.some(o=>o.userData.gateHand))
  assert.ok(gates.children.some(o=>o.userData.gateMedallion))
  installGateHands(scene,gates)
  assert.equal(scene.children.length,1)
  const update=scene.userData.updateGateHands
  const pose=Date.UTC(2026,0,1,7,10)
  update(pose)
  for(const [k,mesh] of hands.entries()){
    near(mesh.localToWorld(point(mesh,0)).distanceTo(original[k]),0)
    // No static rail survives in the part about to be baked.
    const vertex=original[k].clone()
    const outward=new T.Vector3(0,0,1).applyQuaternion(gates.quaternion)
    const ray=new T.Raycaster(vertex.addScaledVector(outward,.06),outward.negate(),0,.078)
    assert.equal(ray.intersectObject(gates,true).length,0)
  }
  const [hour,minute]=hands
  let changes=0
  for(const {quaternion} of hands){
    const rotate=quaternion.setFromEuler.bind(quaternion)
    quaternion.setFromEuler=(...args)=>{changes++;return rotate(...args)}
  }
  update(pose+59999)
  assert.equal(changes,0)
  update(pose+60000)
  assert.equal(changes,2)
  near(hour.rotation.z,-611*Math.PI/360)
  near(minute.rotation.z,-11*Math.PI/30)
  update(Date.UTC(2026,0,1,21,0))
  near(hour.rotation.z,0);near(minute.rotation.z,0)
  update(Date.UTC(2026,0,1,20,59))
  near(hour.rotation.z,-719*Math.PI/360)
  near(minute.rotation.z,-59*Math.PI/30)
  update(Date.UTC(2026,0,1,0,30))
  near(hour.rotation.z,-3.5*Math.PI/6);near(minute.rotation.z,-Math.PI)
})
