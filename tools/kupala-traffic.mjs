// Walk the same instanced vehicle geometry and same timeline as the renderer.
// No actor is hidden or removed. The test casts a grid at the whole entry.
import * as T from 'three'
import { addLife } from '../src/life.js'
import { city, ground, surface } from '../src/geo.js'
import { fromKupala, kupalaOrigin } from '../src/kupalaGround.js'
import { visitFor } from '../src/visitData.js'

const scene = new T.Scene(), move = addLife(scene, city, surface)
const batchNames = /^(MAZ-203 \/ |City bus$|Car paint$|Estate paint$)/
const sources = scene.children[0].children.filter((x) => batchNames.test(x.name))
for (const model of sources) model.geometry.computeBoundingBox()
const views = visitFor('kupala-theatre').views
const fromPose = ([x,z,h,a,b,t]) => {
  const c=new T.PerspectiveCamera(55,1.6,.18,1370)
  c.position.set(x,surface(x,z)+h,z);c.lookAt(a,surface(a,b)+t,b);c.updateMatrixWorld();return c
}
const [ox, oz] = kupalaOrigin, baseline = ground(ox, oz)
const portal=[]
for(let i=0;i<=22;i++) for(let j=0;j<=22;j++) {
  const [x,z]=fromKupala(-1.7+i*3.4/22,.58)
  portal.push(new T.Vector3(x,baseline+.16+j*3.70/22,z))
}
const midpoint = portal[Math.round(portal.length/2)]
const m=new T.Matrix4(), b=new T.Box3(), ray=new T.Ray(), rayHit=new T.Vector3()
function observe(camera,ms) {
  move(ms/1000,camera)
  const boxes=[], vehicles={buses:0,cars:0}, centres=[]
  let foregroundBoxes=0
  const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse), frustum=new T.Frustum().setFromProjectionMatrix(vp)
  for(const model of sources){
    const bus = model.name.startsWith('MAZ-203') || model.name === 'City bus'
    const countActor = !model.name.startsWith('MAZ-203') || model === sources.find(m=>m.name.startsWith('MAZ-203'))
    if(countActor) vehicles[bus?'buses':'cars']+=model.count
    for(let i=0;i<model.count;i++){
      model.getMatrixAt(i,m)
      b.copy(model.geometry.boundingBox).applyMatrix4(m)
      if(countActor && b.distanceToPoint(midpoint) < 25) centres.push([bus?'bus':'car', Math.round(m.elements[12]*100)/100,Math.round(m.elements[14]*100)/100])
      if(b.distanceToPoint(camera.position)<7 && frustum.intersectsBox(b))foregroundBoxes++
      if (b.distanceToPoint(midpoint) > camera.position.distanceTo(midpoint)+4) continue
      boxes.push({box:b.clone(),bus})
    }
  }
  let hits=0,busHits=0
  ray.origin.copy(camera.position)
  for(const p of portal){
    ray.direction.copy(p).sub(camera.position).normalize()
    const distance=camera.position.distanceTo(p)
    let occluded=false,bus=false
    for(const q of boxes)if(ray.intersectBox(q.box,rayHit) && rayHit.distanceToSquared(ray.origin)<distance**2){occluded=true;bus ||= q.bus}
    if(occluded)hits++
    if(bus)busHits++
  }
  return { ms, hits, busHits, foregroundBoxes, ...vehicles, centres }
}
const clear=s=>!s.hits && !s.foregroundBoxes
const results=[]
for(const i of [3,4]){
  const pose=views[i].pose,camera=fromPose(pose), past=observe(camera,views[i].frameTime)
  const samples=[]
  for(let ms=1000;ms<=45000;ms+=250) samples.push(observe(camera,ms))
  const windows=[];let window=[]
  for(const s of [...samples,{hits:1}]){
    if(clear(s)){window.push(s);continue}
    if(window.length>=3) windows.push(window);window=[]
  }
  windows.sort((a,b)=>b.length-a.length)
  const chosen=windows[0]
  if(!chosen)throw new Error('No tested clear window for view '+(i+1))
  const recommend=chosen[1].ms, expected=views[i].trafficMs??recommend
  const check=[...new Set([expected,...Array.from({length:10},(_,j)=>expected+125*j)])].map(t=>observe(camera,t))
  results.push({foregroundLimitM:7,view:i+1,portalRays:portal.length,past, recommend, clearSampleWindow:[chosen[0].ms,chosen.at(-1).ms],clearWindowProbeCount:chosen.length,samplesChecked:samples.length,current:check,vehiclesContinue:JSON.stringify(check[0].centres)!==JSON.stringify(check.at(-1).centres)})
}
console.log(JSON.stringify(results,null,2))
