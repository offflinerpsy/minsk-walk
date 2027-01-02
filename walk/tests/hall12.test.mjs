import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {landmark} from '../src/landmarks.js'
import {installHallHands} from '../src/hallHands12.js'
import {minskTime} from '../src/minskTime.js'

test('Minsk local time does not depend on the device time zone or the animation clock',()=>{
 assert.deepEqual(minskTime(Date.parse('2027-01-02T20:59:59.999Z')),{hour:23,minute:59})
 assert.deepEqual(minskTime(Date.parse('2027-01-02T21:00Z')),{hour:0,minute:0})
 assert.deepEqual(minskTime(Date.parse('2027-01-02T11:37Z')),{hour:14,minute:37})
})
test('All four clock faces have independently seated hour and minute hands in one draw',()=>{
 const model=landmark('hall'),scene=new T.Scene()
 model.position.set(-58.54,4,382.75);model.rotation.y=-2.66965
 const hands=installHallHands(scene,model)
 const faces=model.getObjectsByProperty('name','hall-clock')
 assert.equal(hands.count,8)
 assert.equal(scene.children.length,1)
 assert.ok(hands.geometry.attributes.position.array.every(Number.isFinite))
 const tick=scene.userData.updateHallHands
 for(const [utc,h,m] of [['11:37',2,37],['12:00',3,0],['21:00',0,0],['07:10',10,10]]){
  const ms=Date.parse('2027-01-02T'+utc+':00Z')
  tick(ms)
  assert.equal(tick(ms+59000),false)
  for(let i=0;i<8;i++){
   const face=faces[i>>1],M=new T.Matrix4()
   hands.getMatrixAt(i,M);M.premultiply(face.matrixWorld.clone().invert())
   const tip=new T.Vector3(0,1,0).applyMatrix4(M)
   const azimuth=(i%2?m/60:h/12+m/720)*Math.PI*2
   const expected=new T.Vector3(Math.sin(azimuth),Math.cos(azimuth),0).multiplyScalar(i%2?.81:.568)
   expected.z=i%2?.205:.155
   assert.ok(tip.distanceTo(expected)<.00005)
  }
 }
})
