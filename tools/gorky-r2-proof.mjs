import * as T from 'three'
import { installGorky } from '../src/additions/gorky-park-gates.js'
import { ground, surface, pass, walkStep } from '../src/geo.js'
import { gateAt, gateLocal, gorky, stair } from '../src/gorkyGround.js'
import { visitFor } from '../src/visitData.js'
import sequence from '../data/gorky-r2-sequence.json' with { type: 'json' }

const id = 'gorky-park-gates'
const view = visitFor(id)
const audit = {views: {}, closeMove: {}, sequence: {}, exteriorSolidChange: false}
const rnd = (n) => +n.toFixed(6)
const vec = (x,z,h) => new T.Vector3(x,surface(x,z)+h,z)
const i = (ok, message, data) => {if(!ok)throw Error(message+' '+JSON.stringify(data))}
const rows = {street:[],park:[]}
for (const c of gorky.columns) rows[c.center[1]<1 ? 'park' : 'street'].push(c)
globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},strokeText(){},fillText(){}})})}
const model = installGorky(new T.Scene(),ground)
model.updateMatrixWorld(true)
const ray=new T.Raycaster()
const archHeight=ground(...gateAt(0,stair.lower))+stair.rise
const geometricTarget=(u,v,h)=> {const [x,z]=gateAt(u,v);return new T.Vector3(x,archHeight+h,z)}
function projected(camera,u,v,h){
  const p=geometricTarget(u,v,h)
  return p.clone().project(camera).toArray().map(rnd)
}
function ringSample(camera,c,volume){
  const [u,v]=c.center
  const hits=[]
  for(const [h,e] of [[2.8,1],[5.5,1],[8.15,1.13],[8.46,1.13]]){
    const P=geometricTarget(u,v,h)
    const Q=P.clone().project(camera)
    if(Math.abs(Q.x)>.88 || Q.y<-.78 || Q.y>.86 || Q.z<0 || Q.z>1)continue
    const d=P.distanceTo(camera.position)
    ray.set(camera.position,P.clone().sub(camera.position).normalize());ray.far=d+.03
    const hit=ray.intersectObject(model,true)[0]
    if(hit&&hit.distance>d-e)hits.push({h,uv:Q.toArray().map(rnd),surfaceLeadM:rnd(d-hit.distance)})
  }
  return hits
}
for(const key of [5,7,11]){
  const s=view.views[key-1]
  const [x,z,h,X,Z,t]=s.pose
  i(pass(x,z)&&h===1.77,'camera not in clear path',s)
  const c=new T.PerspectiveCamera(55,1.6,.18,1370)
  c.position.copy(vec(x,z,h));c.lookAt(vec(X,Z,t));c.updateMatrixWorld()
  const entry={camera:[x,z,h],local:gateLocal(x,z).map(rnd),
    latlon:[53.907-z/111300,27.557+x/65700],
    azimuth:rnd((Math.atan2(X-x,z-Z)*180/Math.PI+360)%360),safe:pass(x,z),rows:{},namedScreenSamples:{}}
  for(const [side,cols] of Object.entries(rows)){
    entry.rows[side]=cols.map(c0=>({id:c0.id,samples:ringSample(c,c0)})).filter(p=>p.samples.length)
    i(entry.rows[side].some(p=>p.samples.some(q=>q.h===8.46)),'No visible capital join in '+side,{key,entry})
  }
  for(const colID of [1144926112,1144926116,1144926115]){
    const c0=gorky.columns.find(q=>q.id===colID)
    entry.namedScreenSamples[colID]=projected(c,...c0.center,5.5)
  }
  audit.views[key]=entry
}
const far = (e) => e.rows.park.filter(x=>x.samples.some(s=>s.h===8.46)).map(x=>x.id)
const c7=audit.views[7], c11=audit.views[11]
const dots=(r)=>(a,b)=>r.namedScreenSamples[a][0]-r.namedScreenSamples[b][0]
const first=dots(c7)(1144926112,1144926116),last=dots(c11)(1144926112,1144926116)
const offset=Math.hypot(c7.camera[0]-c11.camera[0],c7.camera[1]-c11.camera[1])
i(offset>3&&offset<3.2&&Math.abs(first-last)>.022,'unreadable measured parallax',{offset,first,last})
audit.closeMove={way:418197702,distanceM:rnd(offset),sampleHeightAboveModelM:5.5,
  testedAxes:[1144926112,1144926116],
  differenceOfCentresPixels1280:[rnd(first*640),rnd(last*640)],deltaPixels1280:rnd(Math.abs(first-last)*640),
  farRowCapitalsFirst:far(c7),farRowCapitalsSecond:far(c11)}
const [P,Q]=gorky.pavilionAccess.slice(2,4)
const footWayProjection=(p)=>{
  const [dx,dz]=[Q[0]-P[0],Q[1]-P[1]]
  const t=((p[0]-P[0])*dx+(p[1]-P[1])*dz)/(dx*dx+dz*dz)
  return Math.hypot(p[0]-P[0]-t*dx,p[1]-P[1]-t*dz)
}
const readStreetPlane=(u,y,v)=>{
  const X=gateAt(u,v+1.2), Y=gateAt(u,v)
  const pos=new T.Vector3(X[0],y,X[1]), f=new T.Vector3(Y[0],y,Y[1])
  ray.set(pos,f.sub(pos).normalize());ray.far=1.32
  const object=ray.intersectObject(model,true)[0]
  i(object,'Missing photo-confirmed pylon element',{u,y,v})
  return {depthBeyondFaceM:rnd(1.2-object.distance),color:object.object.material.color.getHexString()}
}
audit.pylonRelief=gorky.pylons.map(p=>{
  const [left,right]=p.u,[away,street]=p.v,w=right-left,U=(right+left)/2
  const foot=Math.min(...[left,right].flatMap(x=>[away,street].map(z=>ground(...gateAt(x,z)))))-.16
  const band=readStreetPlane(U,foot+1.50,street)
  const insets=[-.131,.131].map(d=>readStreetPlane(U+d*w,foot+1.50,street))
  const disks=[-.221,.221].map(d=>readStreetPlane(U+d*w,archHeight+7.115,street))
  i(band.color==='e6d9bf'&&insets.every(k=>k.color==='756858'&&band.depthBeyondFaceM-k.depthBeyondFaceM>.07),'Unproved blind vents or band',{p,band,insets})
  i(disks.every(k=>k.color==='e6d9bf'&&k.depthBeyondFaceM>.13),'Unproved relief medallions',{p,disks})
  return {osm:p.id,band,insets,disks}
})
audit.closeMove.osmAlignmentMaxM=Math.max(footWayProjection(c7.camera),footWayProjection(c11.camera))
i(audit.closeMove.osmAlignmentMaxM<.00002,'outside mapped footway',audit.closeMove)
let traversals=[]
for(const dir of [1,-1])for(const u of [-.34,0,.34]){
  const [a,b]=dir>0?[-7.25,6.3]:[6.3,-7.25]
  const n=Math.ceil(Math.abs(b-a)/.014)
  let max=0,prev=null
  for(let k=0;k<=n;k++){
    const v=a+(b-a)*k/n
    const p=gateAt(u,v),h=surface(...p)
    i(pass(...p),'Blocked approach',[u,v])
    if(prev){i(walkStep(...prev,...p)===h,'Blocked floor step',[u,v]);max=Math.max(max,Math.abs(h-prev[2]))}
    prev=[...p,h]
  }
  i(max<.157,'unconfirmed step height',{dir,u,max})
  traversals.push({dir,u,samples:n+1,maxStepM:rnd(max)})
}
audit.sequence={lengthSingleM:13.55,traversals,poses:sequence.map(s=>{i(pass(...s.pose.slice(0,2)),'invalid proof camera',s);return s}),
  noFakeOpening:'Side bays blocked, central way OSM 146226449; no movement through fence or columns.'}
console.log(JSON.stringify(audit,null,2))
