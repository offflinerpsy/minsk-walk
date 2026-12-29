import * as T from 'three'
import assert from 'node:assert/strict'
import { createMuseum } from '../src/additions/kupala-museum.js'
import { cx,cz,world,local,museumRise,portalCrossing,landingBack,riser,total } from '../src/kupalaThreshold.js'
import { ground,surface,pass,walkStep } from '../src/geo.js'
import { kupalaWalk as route } from '../src/trail.js'
import plan from '../data/visit-kupala-museum.json' with {type:'json'}
import osm from '../docs/evidence/kupala-museum/osm.json' with {type:'json'}
const round=v=>+v.toFixed(8)
const pathOk=(a,b)=>walkStep(...a,surface(...a),...b)
const shape=createMuseum()
shape.position.y=ground(cx,cz);shape.updateMatrixWorld(true)
const obstacles=[],treads=[],details={}
shape.traverse(o=>{
 if(!o.isMesh)return
 details[o.name]=(details[o.name]||0)+1
 if(/^(upright-jamb|portal-reveal-|door-post-flute|oak-leaf|cheek)/.test(o.name)){
  o.geometry.computeBoundingBox()
  obstacles.push({name:o.name,box:o.geometry.boundingBox,inv:o.matrixWorld.clone().invert()})
 }
 if(/^stair-\d/.test(o.name)) treads.push(o)
 if(/^(bas-relief|pier-cartouche|pier-foliage|portal-medallion|door-field|park-paving)/.test(o.name)){
  assert.ok(o.castShadow&&o.receiveShadow&&o.geometry.attributes.position.count>0,o.name)
 }
})
const collides=(X,Z)=>obstacles.find(p=>p.box.containsPoint(new T.Vector3(X,surface(X,Z)+1.77,Z).applyMatrix4(p.inv)))?.name
const a=(u,v)=>world(u,v)
const regressions={
 leftJamb:pathOk(a(-1.21,.50),a(-1.21,.45)),
 rightJamb:pathOk(a(1.21,.50),a(1.21,.45)),
 closedDoor:pathOk(a(0,.10),a(0,.05)),
 oldDropSurface:[surface(...a(0,.10)),surface(...a(0,.05))],
 forwardStop:pathOk(a(0,.26),a(0,.21)),
 reverseOut:pathOk(a(0,.25),a(0,.30)),
}
assert.equal(regressions.leftJamb,null);assert.equal(regressions.rightJamb,null)
assert.equal(regressions.closedDoor,null);assert.equal(regressions.forwardStop,null)
assert.equal(regressions.oldDropSurface[0],regressions.oldDropSurface[1]);assert.equal(regressions.reverseOut,regressions.oldDropSurface[0])
// Short forward, backward and oblique proposals from real permitted positions.
// Evaluate the actual geometry at both feet and the eye for every accepted endpoint.
const probe=new T.Raycaster(), down=new T.Vector3(0,-1,0)
let proposals=0,accepted=0,rejected=0,maxStep=0,treadChecks=0,maxGap=0,swept=0
const steps=[.01,.03,.05,.075,.12,.16], bearings=[0,20,40,65,90,115,140,160,180,200,220,245,270,295,320,340]
for(let u=-2.95;u<=2.95;u+=.132)for(let v=.24;v<=3.27;v+=.094){
 const A=a(u,v)
 if(!pass(...A))continue
 for(const d of steps) for(const deg of bearings){
  const ang=deg*Math.PI/180
  const B=a(u+Math.sin(ang)*d,v+Math.cos(ang)*d)
  const next=pathOk(A,B);proposals++
  if(portalCrossing(...A,...B)){swept++;assert.equal(next,null)}
  if(next===null){rejected++;continue}
  accepted++;assert.equal(collides(...B),undefined)
  maxStep=Math.max(maxStep,Math.abs(next-surface(...A)))
  if(museumRise(...B)!==null){
   const [X,Z]=B
   probe.set(new T.Vector3(X,25,Z),down)
   const h=probe.intersectObjects(treads,false)[0]
   assert.ok(h);const err=Math.abs(next-h.point.y)
   maxGap=Math.max(maxGap,err);assert.ok(err<1e-6);treadChecks++
  }
 }
}
assert.ok(maxStep<riser+.06)
let routeBothDirections=0
for(const dir of [1,-1])for(let i=0;i<Math.ceil(route.length/.03);i++){
 const d0=dir===1?i*.03:route.length-i*.03
 const A=route.sample(d0),B=route.sample(d0+dir*.03)
 assert.ok(pathOk(A,B)!==null)
 routeBothDirections++
}
function nearestPolyline(p,pts){
 let dist=1e6
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],x=b[0]-a[0],z=b[1]-a[1],f=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z)));dist=Math.min(dist,Math.hypot(p[0]-a[0]-x*f,p[1]-a[1]-z*f))}
 return dist
}
const osmWay=osm.ways.find(x=>x.id==='33308576'),camera=plan.views[5].pose.slice(0,2)
const newDistance=nearestPolyline(camera,osmWay.xz)
assert.deepEqual(camera,route.path[10]);assert.ok(newDistance<.15)
assert.ok(pathOk(camera,a(...local(...camera).map((n,i)=>i===0?n+.075:n)))!==null)
assert.ok(pathOk(camera,a(...local(...camera).map((n,i)=>i===0?n-.075:n)))!==null)
assert.ok(['bas-relief-head-outline','portal-medallion','door-field-moulding','park-paving-slab-fields'].every(k=>!!details[k]))
const report={regressions,sweptCheck:{proposals,accepted,rejected,swept,acceptedEyeIntersections:0,maxSupportStepMetres:round(maxStep),acceptedTreadChecks:treadChecks,maxDifferenceFromRealTreadMetres:round(maxGap)},routeBothDirections,supportedLanding:{back:landingBack,top:round(total*riser)},corniceCamera:{fromReview:[562.499,104.175],xz:camera,wgs84:[53.907-camera[1]/111300,27.557+camera[0]/65700],nearestOSMMetres:round(newDistance),previousOSMMetres:round(Math.min(nearestPolyline([562.499,104.175],osmWay.xz),nearestPolyline([562.499,104.175],osm.ways.find(x=>x.id==="33308578").xz))),permittedFromBothDirections:true,way:osmWay.id,version:osmWay.version},features:Object.fromEntries(Object.entries(details).filter(([k])=>/(relief|cornice|pier-border|door-field|granite|paving-slab)/.test(k))),sources:{facade:'https://commons.wikimedia.org/wiki/File:Museum_of_Kupala.JPG',street:'https://www.openstreetmap.org/way/33308576/history/12'}}
console.log(JSON.stringify(report,null,2))
