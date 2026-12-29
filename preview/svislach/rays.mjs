import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2]),load=p=>import(pathToFileURL(resolve(root,p)))
const T=await load('node_modules/three/build/three.module.js')
const before=await load('src/oldfront-preview-reference.js'),after=await load('src/oldfront.js')
let n=0,diffs=[],max=0
const ray=new T.Raycaster()
for(const [kind,w,h] of [['zybitskaya',86.1,17],['museum',18.79,11],['river',18.69,12],['gable',9.01,12],['street-return',12.96,12]]){
 let a=before.makeElevation(kind,w),b=after.makeElevation(kind,w);a.updateMatrixWorld(true);b.updateMatrixWorld(true)
 for(const yaw of [-1.28,-.84,-.37,0,.37,.84,1.28,2.4,3.14,3.8]){
  const v=new T.Vector3(Math.sin(yaw),.19,Math.cos(yaw)).normalize()
  for(let x=-w*.51;x<=w*.51;x+=.77)for(let y=-.8;y<h;y+=.54){
   const target=new T.Vector3(x,y,.1),origin=target.clone().addScaledVector(v,130)
   ray.set(origin,v.clone().negate());n++
   const [p]=ray.intersectObject(a,true),[q]=ray.intersectObject(b,true)
   if(!!p!==!!q){diffs.push({kind,x,y,yaw,missing:true});continue}
   if(!p)continue
   const delta=Math.abs(p.distance-q.distance);max=Math.max(max,delta)
   if(delta>1e-7 || p.object.material.color.getHex()!==q.object.material.color.getHex()) diffs.push({kind,x,y,yaw,delta})
  }
 }
}
console.log(JSON.stringify({rays:n,maxFirstBoundaryDifferenceMetres:max,failures:diffs},null,2))
assert.equal(diffs.length,0)
