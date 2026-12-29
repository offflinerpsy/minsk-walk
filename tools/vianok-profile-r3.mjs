// Raster input for an independent, CPU-only mesh profile (no game pixels).
import { Scene, Vector3, OrthographicCamera, Triangle } from 'three'
import { ground } from '../src/geo.js'
import { center, cameraViews } from '../src/additions/vianok-layout.js'
import { installVianok } from '../src/additions/vianok-fountain.js'
const scene=new Scene(),f=installVianok(scene,ground,[null,null]),W=620,H=440
scene.updateMatrixWorld(true)
const alternatives=process.argv.includes('--north')?[[642.7,27.0],[645.2,29.25],[647.2,30.6]]:null
for(const i of [2,3,4]){
 const c=new OrthographicCamera(-3.15,3.15,2.24,-2.24,.001,320),p=alternatives?.[i-2]??cameraViews[i][1],at=new Vector3(635.6,ground(...center)+1.58,36.5)
 const dir=new Vector3(p[0]-at.x,0,p[1]-at.z).normalize()
 c.position.copy(at).addScaledVector(dir,36);c.position.y+=1.7;c.lookAt(at);c.updateMatrixWorld()
 const light=new Vector3(-.5,.84,.52).normalize(),tris=[]
 for(const o of f.group.children.filter(r=>['bronze-poses','patina-details','figure-supports'].includes(r.name))){
  const g=o.geometry, v=g.attributes.position,x=g.index,
   vec=j=>new Vector3().fromBufferAttribute(v,x.getX(j)).applyMatrix4(o.matrixWorld)
  for(let j=0;j<x.count;j+=3){
   const a=vec(j),b=vec(j+1),d=vec(j+2),tri=new Triangle(a,b,d),normal=tri.getNormal(new Vector3())
   if(normal.dot(c.position.clone().sub(a))<0)continue
   const pos=[a,b,d].map(v=>v.project(c)), dep=pos.reduce((s,x)=>s+x.z,0)/3
   const colour=o.name==='figure-supports'?[159,143,126]:o.name==='patina-details'?[114,139,128]:[133,155,144]
   const exposure=.51+.61*Math.max(0,normal.dot(light))
   tris.push([dep,pos.flatMap(v=>[(1+v.x)*W/2,(1-v.y)*H/2]),colour.map(a=>Math.min(255,Math.round(a*exposure)))])
  }
 }
 console.log(JSON.stringify({view:i+1,W,H,triCount:tris.length,tris:tris.sort((a,b)=>b[0]-a[0])}))
}
