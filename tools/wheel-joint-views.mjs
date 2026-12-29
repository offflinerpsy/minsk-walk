import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { wheel } from '../src/additions/gorky-wheel.js'
import { ground } from '../src/geo.js'
import { center,worldAt } from '../src/wheelGround.js'
import { stillLens } from '../src/visitSpots.js'
import { visitFor } from '../src/visitData.js'
const v=visitFor('gorky-wheel'),model=wheel()
model.position.y=ground(...center);model.updateMatrixWorld(true)
const position=(x,y,z)=>{const p=worldAt(x,z);return new Vector3(p[0],ground(...center)+y,p[1])}
const data=[2,6,7].map(i=>{
 const pose=v.views[i-1].pose,c=stillLens(pose),r=new Raycaster()
 const screen=q=>{const p=q.clone().project(c);return [Math.round((1+p.x)*640),Math.round((1-p.y)*400)]}
 const witnesses=model.children.filter(m=>m.name.startsWith('rotor connection cheek')).map(m=>{
  const xyz=m.geometry.attributes.position,visible=[]
  for(let j=0;j<xyz.count;j++){
   const p=new Vector3().fromBufferAttribute(xyz,j).applyMatrix4(m.matrixWorld)
   r.set(c.position,p.clone().sub(c.position).normalize())
   const hit=r.intersectObjects(model.children)[0]
   if(hit?.object===m)visible.push(screen(hit.point))
  }
  assert.ok(visible.length>20)
  // Use a real first hit near the middle of the observable cheek, not a
  // projected centre that could be hidden by the shaft or another tie.
  const middle=visible.reduce((a,p)=>[a[0]+p[0]/visible.length,a[1]+p[1]/visible.length],[0,0])
  visible.sort((a,b)=>Math.hypot(a[0]-middle[0],a[1]-middle[1])-Math.hypot(b[0]-middle[0],b[1]-middle[1]))
  const z=m.position.z
  return {z,surfacePixel:visible[0],centerPixel:screen(position(0,28,z)),firstHits:visible.length,vertexRays:xyz.count}
 })
 const points=witnesses.map(w=>[w.z,w.surfacePixel]),s=[screen(position(0,28,-5)),screen(position(0,28,5))].concat(points.map(x=>x[1]))
 const bounds=[Math.max(0,Math.min(...s.map(q=>q[0]))-125),Math.max(0,Math.min(...s.map(q=>q[1]))-101),Math.min(1280,Math.max(...s.map(q=>q[0]))+125),Math.min(800,Math.max(...s.map(q=>q[1]))+101)]
 return {view:i,title:v.views[i-1].title,pose,points,witnesses,bounds}
})
console.log(JSON.stringify(data,null,2))
