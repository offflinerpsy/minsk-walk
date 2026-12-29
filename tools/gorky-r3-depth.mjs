import * as T from 'three'
import { strict as assert } from 'node:assert'
const {installGorky}=await import(process.env.GORKY_BASE_MODEL || '../src/additions/gorky-park-gates.js')
import { gorky,gateAt,gateLocal,gateBlocksDetail } from '../src/gorkyGround.js'
import { ground,surface,pass,walkStep } from '../src/geo.js'
import plan from '../data/visit-gorky-park-gates.json' with {type:'json'}
globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},strokeText(){},fillText(){}})})}
const scene=installGorky(new T.Scene(),ground);scene.updateMatrixWorld(true)
const pav=scene.getObjectByName('Gorky Park pavilions'),ray=new T.Raycaster(),baseMode=process.argv.includes('--baseline')
const D={coordinateSystem:'local u across face, +v to the avenue, y relative to the ground at each centre; metres; measured on rendered merged triangles',structures:[]}
const round=n=>Number(n.toFixed(6))
for(const P of gorky.pavilions){
 const east=P.id===1144927252, [u,v]=P.center,foot=ground(...gateAt(u,v))
 const pos=(x,y,z)=>{const [X,Z]=gateAt(u+x,v+z);return new T.Vector3(X,foot+y,Z)}
 function cast(a,b){ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b)+.01;return ray.intersectObjects(pav.children,false)[0]}
 function probe(x,y,s){
  const first=cast(pos(x,y,s*2),pos(x,y,-s*1.6));assert.ok(first)
  return {u:x,h:y,side:s,firstV:round(gateLocal(first.point.x,first.point.z)[1]-v),material:first.object.material.color.getHexString()}
 }
 const h=[.40,1,1.90,2.50,3.19,3.75]
 const axis=h.map(y=>({heightM:y,front:probe(0,y,1),rear:probe(0,y,-1)}))
 const revealM=axis[0].front.firstV-axis[2].front.firstV
 const adjacent=probe(.50,1.90,1),rear=axis.map(a=>a.rear.firstV)
 const archSamples=[[-.37,2.80],[-.2,2.80],[0,2.80],[.2,2.80],[.37,2.80]].map(([x,y])=>probe(x,y,1))
 if(!baseMode){
 assert.ok(revealM>.20&&revealM<.32);assert.ok(adjacent.firstV-axis[2].front.firstV>.10)
 assert.ok(axis.filter(x=>x.heightM===.4||x.heightM>3).every(a=>a.front.firstV>1.14));assert.ok(rear.every(v=>Math.abs(v+1.15)<.002))
 const hC=east?2.91:2.79
 assert.equal(probe(0,hC,1).material,'a99b85');assert.notEqual(probe(.37,hC,1).material,'a99b85')
 }
 let solidSamples=0;for(let j=0;j<40;j++)for(let i=0;i<=10;i++){const a=Math.PI*j/20,r=i*.112;assert.match(gateBlocksDetail(...gateAt(u+Math.sin(a)*r,v+Math.cos(a)*r))||'',/^pavilion-core/);solidSamples++}
 const views=[]
 for(const idx of (east?[8,12]:[9,13])){
  const p=plan.views[idx-1];if(!p)continue
  const [X,Z,H]=p.pose;const eye=new T.Vector3(X,surface(X,Z)+H,Z),range=eye.distanceTo(pos(0,1.92,1.15)),off=gateLocal(X,Z)
  assert.ok(pass(X,Z));let visible=0,left=0,right=0,total=0
  const angledLens=new T.PerspectiveCamera(55,1.6,.18,1370);angledLens.position.copy(eye);angledLens.lookAt(p.pose[3],surface(p.pose[3],p.pose[4])+p.pose[5],p.pose[4]);angledLens.updateMatrixWorld()
  let occluded={}
  for(let i=-18;i<=18;i++)for(let j=0;j<12;j++){
   const x=i*(east?.45:.41)/18,check=pos(x,.74+j*.139,east?.88:.915),hit=cast(eye,check);total++
   if(!hit)continue
   const name=hit.object.material.color.getHexString(),seenBack=name==='a99b85'&&hit.point.distanceTo(check)<.016,NDC=check.clone().project(angledLens)
   if(seenBack&&Math.abs(NDC.x)<.98&&Math.abs(NDC.y)<.94)visible++
   else {if(i<0)left++;else if(i>0)right++;occluded[name]=(occluded[name]||0)+1}
  }
  const photo=plan.photos.find(f=>f.photo===p.match)
  views.push({view:idx,xyz:[X,round(eye.y),Z],directionDegrees:round((Math.atan2(p.pose[3]-X,Z-p.pose[4])*180/Math.PI+360)%360),relativeAzimuth:round(Math.atan2(off[0]-u,off[1]-v)*180/Math.PI),eyeAboveFloor:H,rangeM:round(range),visibleBackSamples:visible,totalBackSamples:total,hiddenSamplesLeft:left,hiddenSamplesRight:right,occluded,photo:photo.source})
 }
 if(!baseMode){assert.equal(views.length,2);assert.ok(views[0].visibleBackSamples>totalNecessary(views[0],.75),JSON.stringify(views));assert.ok(views[1].visibleBackSamples>totalNecessary(views[1],.45),JSON.stringify(views));assert.ok(views[0].visibleBackSamples-views[1].visibleBackSamples>10,JSON.stringify(views))}
 const approaches=[]
 for(const dir of [1,-1]){
   const [a,b]=dir===1?views:[...views].reverse()
   const d=Math.hypot(a.xyz[0]-b.xyz[0],a.xyz[2]-b.xyz[2]),n=Math.ceil(d/.025)
   let prior=null,maxFloorStep=0
   for(let k=0;k<=n;k++){
     const t=k/n,x=a.xyz[0]+(b.xyz[0]-a.xyz[0])*t,z=a.xyz[2]+(b.xyz[2]-a.xyz[2])*t,h=surface(x,z)
     assert.ok(pass(x,z),'blocked side-to-side walk')
     if(prior){assert.equal(walkStep(...prior,x,z),h);maxFloorStep=Math.max(maxFloorStep,Math.abs(h-prior[2]))}
     prior=[x,z,h]
   }
   approaches.push({from:a.view,to:b.view,lengthM:round(d),positions:n+1,maxNeighbourFloorDeltaM:round(maxFloorStep)})
 }
 D.structures.push({approaches,id:P.id,radiusM:1.15,axis,neighbour:adjacent,depthRelativeToUndisturbedFrontM:round(revealM),depthBehindAdjacentWallM:round(adjacent.firstV-axis[2].front.firstV),archSamples,blockedCoreSamples:solidSamples,views})
}
function totalNecessary(v,pct){return v.totalBackSamples*pct}
console.log(JSON.stringify(D,null,2))
