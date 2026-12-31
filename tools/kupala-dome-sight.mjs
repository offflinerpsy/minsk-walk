// #75: project actual accepted arena mesh, not an illustrative heightfield.
// Tree crowns and other city geometry are outside of this narrow test; see actual screenshots.
import * as T from 'three'
import {writeFileSync} from 'node:fs'
import {makeCircus} from '../src/additions/circus.js'
import {ground} from '../src/geo.js'
import visit from '../data/visit-kupala-crossing.json' with {type:'json'}
const g=makeCircus();g.position.y=ground(g.position.x,g.position.z);g.updateMatrixWorld(true)
const meshes=[];let cap=null
g.traverse(m=>{if(!m.isMesh)return;const bbox=new T.Box3().setFromObject(m);meshes.push({m,bbox});if(m.geometry.type==='LatheGeometry'&&m.material.color.getHex()===0x84919b)cap=m})
if(!cap)throw Error('Accepted dome mesh not found')
const p=visit.views[4].pose
const at=(x,z,h)=>new T.Vector3(x,ground(x,z)+h,z), eye=at(...p.slice(0,3)), aim=at(...p.slice(3))
const out={}
for(const [w,h] of [[390,844],[1350,875]]){
 const fov=Math.min(97,Math.max(55,2*Math.atan(.735/(w/h))*180/Math.PI));const camera=new T.PerspectiveCamera(fov,w/h,.18,1370);camera.position.copy(eye);camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 const cast=new T.Raycaster(),ranges=[Infinity,Infinity,-Infinity,-Infinity];let n=0,all=0
 for(let row=0;row<160;row++)for(let col=0;col<160;col++){
  const px=(col+.5)/160,py=(row+.5)/160;cast.setFromCamera(new T.Vector2(2*px-1,1-2*py),camera)
  const dom=cast.intersectObject(cap,false)[0];if(!dom)continue
  all++; const clip=dom.distance-.11
  const screen=meshes.some(({m,bbox})=>m!==cap&&cast.ray.intersectsBox(bbox)&&(cast.intersectObject(m,false)[0]?.distance??Infinity)<clip)
  if(screen)continue
  n++;ranges[0]=Math.min(ranges[0],px);ranges[1]=Math.min(ranges[1],py);ranges[2]=Math.max(ranges[2],px);ranges[3]=Math.max(ranges[3],py)
 }
 if(n<4)throw Error('Dome unresolved in '+w+' profile; '+n+' samples')
 out[w+'x'+h]={verticalFovDegrees:fov,assumedCanvasPixels:[w,h],grid:[160,160],rays:25600,projectedSamples:all,clearOfCircusForeground:n,normalisedBounds:ranges}
}
const report={view:5,eye:eye.toArray(),aim:aim.toArray(),measuredSet:'All '+meshes.length+' meshes of the actual arena replica accepted in PR #64, including the portico and street-side wings. Threshold 0.11 m from dome excludes attached ribs. Not an urban-occlusion or seasonal proof.',profiles:out}
writeFileSync('docs/evidence/kupala-crossing/dome-sight.json',JSON.stringify(report,null,2)+'\n');console.log(report.profiles)
