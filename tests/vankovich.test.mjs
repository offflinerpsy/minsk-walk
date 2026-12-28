import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, pass, walkStep } from '../src/geo.js'
import { toStreet, manorFront, manorGate } from '../src/vankovich.js'
import { approach, gate, gateAngle, bed, blockedManor } from '../src/manorSite.js'
import { visitFor } from '../src/visitData.js'
const v=visitFor('vankovich')
test('House, city plot and two distinct buildings are not interchanged',()=>{
  assert(v.views.every(p=>pass(...p.pose)))
  assert.equal(v.views.length,6)
  assert(v.views.every(p=>!p.interior))
  assert(v.chapters.some(p=>p.text.includes('Эдварда')))
  assert.ok(Math.hypot(gate[0]-205.5,gate[1]-222.6)>50)
  const front=manorFront()
  const shafts=front.children.filter(c=>c.geometry.type==='CylinderGeometry'&&c.geometry.parameters.height>4)
  assert.equal(shafts.length,8);assert.equal(new Set(shafts.map(c=>c.position.z)).size,1)
  assert.ok(manorGate().children.length>40)
  assert.equal(pass(...toStreet(0,-2)),false)
})
test('Walk the documented gate and around the bed in both directions; rails are solid, not a shortcut',()=>{
 const walk=list=>{
  let [x,z]=list[0],y=ground(x,z),steps=0
  for(const [X,Z] of list.slice(1)){const [a,b]=[x,z],N=Math.ceil(Math.hypot(a-X,b-Z)/.09)
   for(let n=1;n<=N;n++){const A=a+(X-a)*n/N,B=b+(Z-b)*n/N,h=walkStep(x,z,y,A,B);assert.notEqual(h,null,[A,B]);assert(Math.abs(h-y)<.10);[x,z,y]=[A,B,h];steps++}
  }return steps
 }
 assert(walk(approach)>550);assert.equal(walk(approach),walk([...approach].reverse()))
 const [x,z]=gate,c=Math.cos(gateAngle),s=Math.sin(gateAngle)
 assert(pass(x,z));assert(blockedManor(...bed));assert(!pass(...bed))
 for(const side of [-1,1])for(const u of [1.83,3.99,6.15,10.47])assert(!pass(x+side*u*c,z-side*u*s))
})
