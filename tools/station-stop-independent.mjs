import {pathToFileURL as url} from 'node:url'
const root=process.cwd(),imp=x=>import(url(root+'/'+x))
const T=await imp('node_modules/three/build/three.module.js'),{stationStop:S,stationStopState:state,createStationBus}=await imp('src/additions/station-stop.js')
const {stationRiderPose,stationRiderDimensions}=await imp('src/additions/station-stop-rider.js')
const {bus,opening}=createStationBus();const ray=new T.Raycaster();const direction=new T.Vector3(1,0,0)
const aperture=[]
for(let f=0;f<=10;f++){
 opening(f/10);bus.updateMatrixWorld(true)
 for(const y of [.345,.42,1.1,1.8,2.59]){
  let lo=null,hi=null,centre;const free=new Set();
  for(let p=-700;p<=700;p+=2){
   ray.set(new T.Vector3(-1.73,y,S.door+p/1000),direction);ray.far=1.42;
   const hits=ray.intersectObjects(bus.children,true).map(x=>x.object.name||x.object.parent.name)
   if(!hits.length){if(lo===null)lo=p;hi=p;free.add(p)}
   if(!p)centre=hits
  }
  let a=Math.floor(-S.width*500),hiRun=0,run=null;const openings=[];for(let p=-700;p<=700;p+=2){if(free.has(p)){if(run===null)run=p;hiRun=p}else if(run!==null){openings.push([run,hiRun]);run=null}}if(run!==null)openings.push([run,hiRun]);aperture.push({fraction:f/10,y,lo,hi,longestClearSpan_mm:Math.max(...openings.map(([lo,hi])=>hi-lo)),centre,openings})
 }
}
const grid=new Map(),k=.2,TMP=new T.Vector3()
const curbMesh=new T.Mesh(new T.BoxGeometry(18,.14,142),new T.MeshBasicMaterial());curbMesh.name='literal sidewalk edge';curbMesh.position.set(S.curb-9,.07,0);curbMesh.updateMatrixWorld()
function buildTriangles(){
 const ary=[]
 for(const m of [...bus.children.flatMap(c=>c.isGroup?c.children.flatMap(g=>g.children):[c]),curbMesh]){
  const a=m.geometry.attributes.position,index=m.geometry.index?.array,n=index?index.length:a.count;
  for(let i=0;i<n;i+=3){
   const v=[0,1,2].map(j=>TMP.fromBufferAttribute(a,index?.[i+j]??(i+j)).applyMatrix4(m.matrixWorld).clone())
   const box=new T.Box3().setFromPoints(v)
   if(box.max.x< -1.6||box.min.x>.65||box.min.z>S.door+1.7||box.max.z<S.door-1.7)continue
   const row={v,m,box};ary.push(row)
   for(let x=Math.floor(box.min.x/k);x<=Math.floor(box.max.x/k);x++)for(let y=Math.floor(box.min.y/k);y<=Math.floor(box.max.y/k);y++)for(let z=Math.floor(box.min.z/k);z<=Math.floor(box.max.z/k);z++){
    const id=x+':'+y+':'+z;if(!grid.has(id))grid.set(id,[]);grid.get(id).push(row)
   }
  }
 }return ary.length
}
opening(1);bus.updateMatrixWorld(true);const triangles=buildTriangles()
const riders=[]
const rover=new T.Matrix4(),rot=new T.Matrix4(),offset=new T.Matrix4(),lengthBox=new T.Box3(),triangle=new T.Triangle(),cell=(r)=>Math.floor(r/k),pjs=new T.Box3(),axis=new T.Vector3(0,1,0),qa=new T.Quaternion()
function surfaceBelow(x,y,z,tol=.0008) {
 let best=-Infinity
 for(let j=cell(y-tol);j<=cell(y+tol);j++)for(const f of grid.get(cell(x)+':'+j+':'+cell(z))??[]){
  const [a,b,c]=f.v, ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z, D=ux*vz-uz*vx
  if(Math.abs(D)<1e-10)continue
  const dx=x-a.x,dz=z-a.z,k=(dx*vz-dz*vx)/D,l=(ux*dz-uz*dx)/D;if(k< -1e-9||l< -1e-9||k+l>1+1e-9)continue
  const Y=a.y+k*(b.y-a.y)+l*(c.y-a.y)
  if(Math.abs(Y-y)<=tol)best=Math.max(best,Y)
 }
 return best
}
const tests=[0,1,2,3,4,5,6]
for(const q of tests){
 const durations=state(0,0,q).duration;const contacts={},range={};let minimum=Infinity,samples=0,bodies=0,pairs=0,riderDisplacement=0,waitCurb=Infinity, movingWithDoor=0,stanceFrames=0,noStance=0,stagedTwoFeet=0,maxStanceResidualMm=0;const stanceFailureSamples=[]
 for(let t=-.061;t<durations*2+.01;t+=.0089){
 const s=state(t,0,q),back=state(t-.025,0,q);samples++
 if(s.speed>0&&s.opening>0)movingWithDoor++
 for(let i=0;i<s.riders.length;i++){
  const p=s.riders[i],prev=back.riders[i],[x,y,z]=p.local;
  if(p.phase==='waiting')waitCurb=Math.min(waitCurb,S.curb-x-S.bodyRadius)
  if(i>0)for(const other of s.riders.slice(0,i)){const d=Math.hypot(p.position[0]-other.position[0],p.position[2]-other.position[2]);minimum=Math.min(d,minimum);pairs++}
  if(p.phase!=='boarding'&&(!p.visible||p.phase!=='riding'||s.opening<.999))continue
  if(x< -2.12||x>.65)continue
  const rider=stationRiderPose(p,s.time),yaw=rider.yaw
  const parent=new T.Matrix4().makeTranslation(...rider.origin).multiply(new T.Matrix4().makeRotationY(yaw))
  if(Number.isFinite(p.step)){
   stanceFrames++;let support=0;
   for(const nm of ['left shoe','right shoe']){
    const pose=rider.parts[nm],name=stationRiderDimensions[nm];
    const points=[[0,0],[-.045,-.08],[-.045,.08],[.045,-.08],[.045,.08]].map(([x,z])=>new T.Vector3(pose.p[0]+x,pose.p[1]-name[1]/2,pose.p[2]+z).applyMatrix4(parent));
    const ds=points.map(f=>surfaceBelow(f.x,f.y,f.z));if(ds.every(Number.isFinite)){support++;for(let j=0;j<ds.length;j++)maxStanceResidualMm=Math.max(maxStanceResidualMm,Math.abs(points[j].y-ds[j])*1000)}
   }
   if(support===2)stagedTwoFeet++;
   if(support===0){noStance++;if(stanceFailureSamples.length<4)stanceFailureSamples.push({t:s.time,i,q,x,step:p.step,contact:rider.contacts})}
  }
  for(const [nm,part] of Object.entries(rider.parts)){
   const [w,h0,d]=stationRiderDimensions[nm], h=part.length??h0;
   const world=parent.clone().multiply(offset.makeTranslation(...part.p)).multiply(rot.makeRotationFromQuaternion(qa.fromArray(part.q)))
   const q=new T.Vector3().setFromMatrixPosition(world),[xw,yw,zw]=q.toArray()
   pjs.min.set(-w/2+.0005,-h/2+.0005,-d/2+.0005);pjs.max.set(w/2-.0005,h/2-.0005,d/2-.0005)
   const bounds=lengthBox.copy(pjs).applyMatrix4(world)
   const candidates=new Set();for(let i=cell(bounds.min.x);i<=cell(bounds.max.x);i++)for(let j=cell(bounds.min.y);j<=cell(bounds.max.y);j++)for(let k=cell(bounds.min.z);k<=cell(bounds.max.z);k++)for(const row of grid.get(i+':'+j+':'+k)??[])candidates.add(row)
   if(candidates.size===0)continue;bodies++
   rover.copy(world).invert()
   const labels=new Map()
   for(const a of candidates){triangle.set(...a.v.map(v=>v.clone().applyMatrix4(rover)));if(pjs.intersectsTriangle(triangle)){labels.set(a.m.name||a.m.parent.name,a.v.map(p=>p.toArray()))}}
   for(const [hit,facetVertices] of labels){
    const key=hit+' '+nm;contacts[key]??={count:0,examples:[]};const o=contacts[key];o.count++;o.tMin=Math.min(o.tMin??Infinity,s.time);o.tMax=Math.max(o.tMax??-Infinity,s.time);if(i===0){o.p0First=Math.min(o.p0First??Infinity,s.time);o.p0Last=Math.max(o.p0Last??-Infinity,s.time)};
    if(o.examples.length<4)o.examples.push({t:Math.round(t*1e4)/1e4,i,phase:p.phase,position:[x,y,z],obb:[xw,yw,zw,w,h,d],body:[nm,yw],open:s.opening,facetVertices})
   }
  }
 }
 }
 riders.push({q,samples,pairs,minimum,waitCurb,movingWithDoor,meshTestedBodyVolumes:bodies,contacts,stanceFrames,noStance,stagedTwoFeet,maxStanceResidualMm,stanceFailureSamples})
}
console.log(JSON.stringify({triangles,nativeClearAperture:aperture,rows:riders,method:'direct ray sweep in actual clipped MAZ geometry and literal sidewalk edge plus independent triangle-vs-OBB check using same stationRiderPose shown by the example; conservative sphere head box; q0–6 in 8.9 ms sample increments'},null,2))
