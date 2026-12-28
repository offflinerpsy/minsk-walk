import {Raycaster,Vector2,Vector3,PerspectiveCamera} from 'three'
import{ground,surface}from'../src/geo.js'
import{palaceFrame}from'../src/octoberSite.js'
import{squares}from'../src/squares.js'
import v from '../data/visit-october.json' with {type:'json'}
const palace=squares.find(o=>o.id==='october').make()
palace.position.y=ground(palaceFrame.x,palaceFrame.z);palace.updateMatrixWorld(true)
const ray=new Raycaster(),aspect=1280/800
let out={}
for(const angle of [6,8]){
  const q=v.views[angle-1],[x,z,h,ax,az,ay]=q.pose,camera=new PerspectiveCamera(Math.atan(Math.tan(q.horizontalFov*Math.PI/360)/aspect)*360/Math.PI,aspect,.18,1370)
  camera.position.set(x,surface(x,z)+h,z);camera.lookAt(new Vector3(ax,surface(ax,az)+ay,az));camera.updateMatrixWorld(true)
  // Compare the glass/doors and near masonry at 5 rows across the real frustum.
  const bands={}
  for(const row of [-.32,-.16,0,.16,.32]){
   const spans=[];let last=null
   for(let i=0;i<257;i++){
    ray.setFromCamera(new Vector2(i/128-1,row),camera)
    const hits=ray.intersectObject(palace,true),m=hits[0]?.object
    let label=!m?'background':m.material.color.getHex()===0x262e38?'doors':m.material.color.getHex()===0x34424a?'glass':m.material.color.getHex()===0xa48b6f?'handles':hits[0].distance<10?'near masonry':'frames/other'
    if(label!==last){spans.push({from:i,to:i,label});last=label}else spans.at(-1).to=i
   }
   bands[row]=spans
  }
  out[angle]={eyeXYZ:camera.position.toArray(),targetXYZ:[ax,surface(ax,az)+ay,az],hfov:q.horizontalFov,bands}
}
const visibleDoors = a=>Object.values(out[a].bands).flatMap(r=>r.filter(s=>s.label==='doors')).reduce((n,s)=>n+s.to-s.from+1,0)
const nearStone = a=>Object.values(out[a].bands).flatMap(r=>r.filter(s=>s.label==='near masonry')).reduce((n,s)=>n+s.to-s.from+1,0)
const totals={samplesPerEye:1285,doorRayHits:[visibleDoors(6),visibleDoors(8)],nearMasonryRayHits:[nearStone(6),nearStone(8)]}
if(totals.doorRayHits.some(x=>x<1)||totals.nearMasonryRayHits.some(x=>x<1)||totals.doorRayHits[0]===totals.doorRayHits[1])throw Error(JSON.stringify(totals))
console.log(JSON.stringify({views:out,totals},null,2))
