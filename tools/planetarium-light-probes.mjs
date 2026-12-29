/** Fixed 1280×800 postcard camera. Outputs pixel probes, not a new render. */
import * as T from 'three'
import { ground, surface } from '../src/geo.js'
import { createPlanetarium } from '../src/additions/minsk-planetarium.js'
import plan from '../data/visit-minsk-planetarium.json' with {type:'json'}
const shape=createPlanetarium();shape.position.y=ground(shape.position.x,shape.position.z);shape.updateMatrixWorld(true)
function camera(i){
 const [x,z,h,a,b,t]=plan.views[i-1].pose,c=new T.PerspectiveCamera(55,1.6,.18,1370)
 c.position.set(x,surface(x,z)+h,z);c.lookAt(a,surface(a,b)+t,b);c.updateMatrixWorld();return c
}
const project=(p,c)=>{p.project(c);return [(p.x+1)*640,(1-p.y)*400]}
const skin=shape.children[0].children.find(k=>k.geometry?.type==='SphereGeometry'),domeCam=camera(3),entranceCam=camera(5)
const dome=[];for(let i=0;i<skin.geometry.attributes.position.count;i++){
 const p=new T.Vector3().fromBufferAttribute(skin.geometry.attributes.position,i);dome.push(project(skin.localToWorld(p),domeCam))
}
const steps=[];for(let k=0;k<4;k++){
 const st=shape.getObjectByName('threshold-tread-'+k),th=st.scale.y
 const run=[];for(let j=0;j<=18;j++){let z=(j/18-.5)*.65
 // On either side of the outside stone edge, not the window behind it.
 const face=project(st.localToWorld(new T.Vector3(.502,.5-.038/th,z)),entranceCam)
 const top=project(st.localToWorld(new T.Vector3(.5-.07/st.scale.x,.501,z)),entranceCam)
 run.push([face,top])}
 steps.push(run)
}
console.log(JSON.stringify({dome,steps}))
