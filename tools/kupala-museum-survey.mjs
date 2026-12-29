import * as T from 'three'
import {createMuseum} from '../src/additions/kupala-museum.js'
import {way,cx,cz,world,front,stairWidth,riser} from '../src/kupalaThreshold.js'
import {kupalaWalk as t} from '../src/trail.js'
import {project,ground,surface,pass,wet,walkStep} from '../src/geo.js'
import plan from '../data/visit-kupala-museum.json' with {type:'json'}
const clean=v=>Math.round(v*1e8)/1e8, wgs=([x,z])=>[clean(53.907-z/111300),clean(27.557+x/65700)]
let n=0,maxRise=0,maxEyeError=0,invalid=0
for(const sign of [1,-1])for(let i=1;i<=Math.ceil(t.length/.02);i++) {
 const d0=sign===1?(i-1)*.02:t.length-(i-1)*.02,d1=d0+sign*.02,a=t.sample(d0),b=t.sample(d1)
 const old=surface(...a),f=walkStep(...a,old,...b);n++
 if(f===null||wet(...b)||!pass(...b))invalid++
 maxRise=Math.max(maxRise,Math.abs(f-old));maxEyeError=Math.max(maxEyeError,Math.abs(t.trailView(d1,sign,null,0,null).floor+1.77-(f+1.77)))
}
const building=createMuseum();building.position.y=ground(cx,cz);building.updateMatrixWorld(true)
let triangles=0,meshes=0;building.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}})
let rays=0,maxRayGap=0;const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),steps=building.children.filter(o=>o.name?.startsWith('stair-'))
for(let u=-stairWidth/2+.03;u<stairWidth/2;u+=.16)for(let v=.10;v<front-.01;v+=.037) {
 const [x,z]=world(u,v);ray.set(new T.Vector3(x,25,z),down);const h=ray.intersectObjects(steps,false)[0];if(!h)throw Error('no support');maxRayGap=Math.max(maxRayGap,Math.abs(h.point.y-surface(x,z)));rays++
}
const join=t.path[0],towards=t.path[1],deg=(a,b)=>clean((Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI+360)%360)
console.log(JSON.stringify({units:'metres; WGS84 lat,lon; heading degrees clockwise from north',way,sourceDate:'2026-12-26 BBBike project extract',join:{xz:join,wgs84:wgs(join),osmLevel:0,worldFloorY:ground(...join),outboundBearing:deg(join,towards),arriveBearing:deg(t.path.at(-2),join),sameReturn:JSON.stringify(join)===JSON.stringify(t.path.at(-1)),nextPark:'#76; same XZ/height; projects independent'},length:clean(t.length),walk:{twoDirections:n,invalid,maxRise:clean(maxRise),maxEyeError:clean(maxEyeError),eye:1.77},stairs:{photoComparison:'two perspectives. Estimated not surveyed',count:5,width:stairWidth,riser,tread:.36,rayTests:rays,maxGap:clean(maxRayGap)},geometry:{triangles,meshes},views:plan.views.map((v,i)=>({angle:i+1,title:v.title,url:'?visit=kupala-museum&angle='+String(i+1)+'#kupala-museum',eyeXZ:v.pose.slice(0,2),wgs84:wgs(v.pose),eye:1.77,targetXZ:v.pose.slice(3,5),bearing:deg(v.pose,v.pose.slice(3)),elevationTarget:v.pose[5],match:v.match})),order:t.stops.map(s=>({feet:t.path[s.index],metres:clean(s.at),frame:s.frame}))},null,2))
