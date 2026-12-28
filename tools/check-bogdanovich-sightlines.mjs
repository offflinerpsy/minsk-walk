// The model is not a measured survey. Verify the public cameras against actual
// triangles, including every baluster, return, cornice and the deep reveals.
import {pathToFileURL} from 'node:url'
import * as T from 'three'
import {city,ground,surface} from '../src/geo.js'
import {neighbourElevation} from '../src/bogdanovichDetails.js'
import {visitFor} from '../src/visitData.js'
export function sightlines(){
 const b=city.buildings.find(b=>b[0]===25327515),r=b[1][0],all=new T.Group();let end
 for(let i=0;i<r.length-2;i+=2){
  const [x,z,X,Z]=r.slice(i,i+4),w=Math.hypot(X-x,Z-z),u=(X-x)/w,v=(Z-z)/w
  const g=neighbourElevation(b[0],w,u,v);if(!g)continue
  g.position.set((x+X)/2,ground(b.cx,b.cz),(z+Z)/2);g.rotation.y=Math.atan2(v,-u);all.add(g)
  if(g.getObjectByName('9a-perforated-gable'))end=g
 }
 all.updateMatrixWorld(true)
 const back=end.getObjectByName('9a-opening-back'), bal=end.children.filter(m=>/^9a-(rail-|front-baluster|side-baluster|balcony-rim)/.test(m.name))
 const point=(x,y)=>back.localToWorld(new T.Vector3(x,y,.5)),round=v=>+v.toFixed(3),rc=new T.Raycaster()
 const actual=(m)=>Array.from({length:m.geometry.attributes.position.count},(_,i)=>new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.matrixWorld))
 const bounds=(a,w,h,cam)=>{const box=new T.Box3().setFromPoints(a.map(p=>p.clone().project(cam)));return [round((box.min.x+1)*w/2),round((1-box.max.y)*h/2),round((box.max.x-box.min.x)*w/2),round((box.max.y-box.min.y)*h/2)]}
 return [0,6].map(i=>{
 const [x,z,h,X,Z,H]=visitFor('bogdanovich').views[i].pose,eye=new T.Vector3(x,surface(x,z)+h,z),visible=[],N=30
 for(let ix=0;ix<N;ix++)for(let iy=0;iy<N;iy++){const target=point((ix+.5)/N-.5,(iy+.5)/N-.5);rc.set(eye,target.clone().sub(eye).normalize());const hit=rc.intersectObjects(all.children,true)[0];if(hit?.object===back)visible.push(target)}
 const sizes=[[390,362.90625],[918,875],[1280,800]]
 return {view:i+1,visibleRays:visible.length,sampledRays:N*N,visiblePercentage:round(100*visible.length/(N*N)),frames:sizes.map(([w,h])=>{
 const fov=Math.min(97,Math.max(55,2*Math.atan(.735/(w/h))*180/Math.PI));const cam=new T.PerspectiveCamera(fov,w/h,.18,1370);cam.position.copy(eye);cam.lookAt(X,surface(X,Z)+H,Z);cam.updateMatrixWorld(true)
 return {area:[w,h],balconyXYWH:bounds(bal.flatMap(actual),w,h,cam),visibleRecessBackXYWH:bounds(visible,w,h,cam)}
 })}
 })
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(sightlines(),null,2))
