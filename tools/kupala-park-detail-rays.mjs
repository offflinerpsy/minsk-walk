import {Scene,Vector3,Raycaster} from 'three'
import {ground} from '../src/geo.js'
import {stillLens,locations} from '../src/visitSpots.js'
import {installKupalaPark} from '../src/additions/kupala-park.js'
import visit from '../data/visit-kupala-park.json' with {type:'json'}
const g=new Scene();installKupalaPark(g);g.updateMatrixWorld(true)
const hits=[]
for(const [number,mesh,part] of [[4,'kupala-park-515449','back of bronze cloak'],[6,'kupala-park-955f3a','front edge of wooden seat slat']]){
 const {at,detail,to}=locations['kupala-park'][number][0]
 if(!detail||to!==undefined)throw Error('a detail is not route navigation')
 const p=new Vector3(at[0],ground(at[0],at[1])+at[2],at[1]),c=stillLens(visit.views[number-1].pose),eye=c.position
 const dir=p.clone().sub(eye).normalize(),r=new Raycaster(eye,dir)
 const found=r.intersectObjects(g.children)[0]
 if(!found||found.object.name!==mesh||found.point.distanceTo(p)>.004)throw Error(JSON.stringify({number,expected:mesh,got:found?.object.name,at,miss:found?.point.distanceTo(p)}))
 const coords=[[390,844],[1350,875]].flatMap(([w,h])=>[true,false].map(gl=>{
   // Source point projection; browser receipts record UI clipping/leader gaps.
   const camera=c.clone();const W=gl?w:Math.min(w,h*1.6),H=gl?h:W/1.6
   camera.aspect=W/H;camera.updateProjectionMatrix();const q=p.clone().project(camera)
   return {w,h,gl,subjectPx:[(w+q.x*W)/2,(h-q.y*H)/2]}
 }))
 hits.push({number,mesh,part,camXYZ:[...eye],declaredAt:at,firstHitXYZ:[...found.point],worldPointErrorM:found.point.distanceTo(p),eyeToSurfaceM:found.distance,coordinates:coords})
}
console.log(JSON.stringify({scope:'First ray hit against all non-terrain park meshes. Browser captures verify projection and legible UI, not actual path wear or photographic scale.', hits},null,2))
