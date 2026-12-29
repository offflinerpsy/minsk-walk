import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createMuseum } from '../src/additions/kupala-museum.js'
import { cx, cz, local } from '../src/kupalaThreshold.js'
import { ground } from '../src/geo.js'
import { locations, stillLens } from '../src/visitSpots.js'
import plan from '../data/visit-kupala-museum.json' with {type:'json'}
const r = n=>+n.toFixed(6)
export function facadeChecks(){
 const g=createMuseum();g.position.y=ground(cx,cz);g.updateMatrixWorld(true)
 const f=g.children[0],by=name=>f.children.filter(x=>x.name===name)
 function limits(o){
  o.geometry.computeBoundingBox()
  const b=o.geometry.boundingBox
  return [r(o.position.x+b.min.x*o.scale.x),r(o.position.x+b.max.x*o.scale.x)]
 }
 const plates=by('octagonal-sign-field'),w1=by('wooden-jamb').filter(o=>o.position.y<5&&Math.abs(o.position.x)<6)
 const openingBounds=w1.map(limits), plaqueBounds=plates.map(limits)
 const gaps=[plaqueBounds[0][0]-openingBounds[0][1],openingBounds[1][0]-plaqueBounds[1][1]].map(r)
 const door=by('upright-jamb').map(limits)
 const jambGaps=[door[0][0]-plaqueBounds[0][1],plaqueBounds[1][0]-door[1][1]].map(r)
 assert.ok([...gaps,...jambGaps].every(x=>x>0))
 const lamp=by('lantern')
 assert.deepEqual(plates.map(o=>o.position.x),lamp.map(o=>o.position.x))
 const ray=new Raycaster(),wfront=new Vector3(0,0,1).applyQuaternion(g.quaternion),back=wfront.clone().negate()
 const sampleSheet=o=>[-.39,-.20,0,.20,.39].flatMap(dx=>[-.15,0,.15].map(dy=>[dx,dy]))
 let mounts=0
 for(const o of plates)for(const [dx,dy] of sampleSheet(o)){
  const world=f.localToWorld(new Vector3(o.position.x+dx,o.position.y+dy,.10))
  ray.set(world,back)
  const hits=ray.intersectObjects([o,...by('wall-bay')],false)
  assert.equal(hits[0].object,o);const wall=hits.find(h=>h.object.name==='wall-bay');assert.ok(wall)
  assert.ok(Math.abs((wall.distance-hits[0].distance)-.065)<1e-5)
  mounts++
 }
 const faceVisibility=[]
 for(const n of [3,4,5]){
  const c=stillLens(plan.views[n-1].pose)
  let found=0
  for(const o of plates)for(const [dx,dy] of sampleSheet(o)){
   const pos=f.localToWorld(new Vector3(o.position.x+dx,o.position.y+dy,.065))
   const screen=pos.clone().project(c);assert.ok(Math.abs(screen.x)<1&&Math.abs(screen.y)<1)
   ray.set(c.position,pos.sub(c.position).normalize())
   const first=ray.intersectObject(g,true)[0]
   assert.equal(first?.object,o,`painted sign not visible in view ${n}; hits ${first?.object.name}`)
   found++
  }
  faceVisibility.push({view:n,firstVisiblePlaqueHits:found})
 }
 const c=stillLens(plan.views[6].pose),p=locations['kupala-museum'][7][0]
 const [x,z,h]=p.at
 const pos=new Vector3(x,ground(x,z)+h,z)
 ray.set(c.position,pos.sub(c.position).normalize())
 const hit=ray.intersectObject(g,true)[0]
 assert.equal(hit?.object.name,'recessed-window')
 const [u,v]=local(hit.point.x,hit.point.z);const y=hit.point.y-ground(cx,cz)
 assert.ok(u>15.86&&u<15.88&&v>-6.24&&v<-6.17&&y>7.5&&y<7.65)
 assert.deepEqual([p.to,p.photo],[7,true])
 return {units:'model metres (not survey)',photo:'Gruszecki CC0, 2010-06, 640x480, approximate pixel centres only',photoPixelX:{portal:294,firstWindows:[165,419],plaques:[227,362]},firstOpeningBounds:openingBounds,plaqueBounds,gapToFirstWindow:gaps,gapToOuterJamb:jambGaps,wallMountRays:mounts,faceVisibility,endMarker:{from:7,to:7,opensPhoto:true,firstHit:hit.object.name,localXYZ:[r(u),r(y),r(v)],worldXYZ:hit.point.toArray().map(r),distance:r(hit.distance)}}
}
if(process.argv[1]?.endsWith('/kupala-museum-facade.mjs')) console.log(JSON.stringify(facadeChecks(),null,2))
