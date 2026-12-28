// Run with node <this-file> <candidate-root>. Uses candidate geometry, not a recreation.
// Stub only canvas painting; walking predicates, world transforms, instances and ray hits are real.
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const dir=resolve(process.argv[2]),imp=p=>import(pathToFileURL(join(dir,p)))
globalThis.document={createElement:e=>{if(e!=='canvas')throw Error(e);const c={getContext:()=>new Proxy({canvas:c,createLinearGradient:()=>({addColorStop(){}})}, {get(o,k){return k in o?o[k]:()=>{};}})};return c}};
const T=await imp('node_modules/three/build/three.module.js')
const {buildSpan}=await imp('src/bridge.js')
const {samples,R,city,islandSpan,lengthOfSpan:L,spanWidth,onSpan,deckAt,ground,pass,surface,blockedSurface}=await imp('src/geo.js')
const {oldTown}=await imp('src/trail.js')
const bridge=buildSpan();bridge.updateMatrixWorld(true)
let ids=[];bridge.traverse(m=>{if(m.isMesh)ids.push({name:m.name||'',instances:m.isInstancedMesh?m.count:1,triangles:(m.geometry.index?.count??m.geometry.attributes.position.count)/3})})
const [ax,az,bx,bz]=islandSpan[3],dx=(bx-ax)/L,dz=(bz-az)/L
const point=(s,u)=>[ax+dx*s-dz*u,az+dz*s+dx*u]
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),ray=new T.Raycaster()
const sample=(s,u)=>{let [x,z]=point(s,u), y=surface(x,z); ray.set(new T.Vector3(x,y+.3,z),down);ray.far=.65; const hits=ray.intersectObject(bridge,true);return {x,z,y,top:hits[0]?.point.y??null,pass:pass(x,z)&&!blockedSurface(x,z)}}
let walk=0,blocked=[],maxPitchStep=0,cols=0,noMesh=[],maxDiff=0
for(const dir of [1,-1]) for(const u of [-1.65,-.8,0,.8,1.65]){
 let prev=NaN;
 for(let j=0;j<=720;j++){
 let s=(L+4)*(dir===1?j:720-j)/720-2, {x,z,y,top,pass:ok}=sample(s,u);
 ++walk; if(!ok)blocked.push({dir,u,s}); if(isFinite(prev))maxPitchStep=Math.max(maxPitchStep,Math.abs(y-prev));prev=y;
 if(s>.01 && s<L-.01){cols++; if(top===null)noMesh.push({s,u});else maxDiff=Math.max(maxDiff,Math.abs(top-y));}
 }
}
let entry=Array.from({length:2},(_,k)=>Array.from({length:17},(_,i)=>{const u=(i-8)*.22,off=.01,s=k?L:0;const a=sample(s-off,u),b=sample(s+off,u);return {offset:u,stepMm:Math.abs(a.y-b.y)*1000,pavingSurfaceDeltaMm:[a,b].map(p=>p.top==null?null:(p.top-p.y)*1000)}}))
const stop=oldTown.stops.find(s=>s.id==='bridge')

// Ray against the actual land grid's triangle diagonal, not the bilinearly interpolated game sampler.
const G=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2),pv=G.attributes.position
for(let j=0;j<pv.count;j++)pv.setY(j,ground(pv.getX(j),pv.getZ(j)))
const geom=new T.Mesh(G,new T.MeshBasicMaterial({side:T.DoubleSide}));geom.updateMatrixWorld()
const floors=bridge.children.filter(o=>o.name==='Walking surface'||/transition/i.test(o.name));const named=Object.fromEntries(floors.map(o=>[o.name,o]));
const cast=(obj,x,z,y)=>{ray.set(new T.Vector3(x,y+2,z),down);ray.far=5;return ray.intersectObject(obj,false)[0]?.point.y??null}
const joints=[]
for(const [i,name] of ['Mainland transition','Island transition'].entries()){
 const apron=named[name];if(!apron)continue;
 const inner=i?L:0,dir=i?1:-1;
 for(const [j,edgeName] of [[inner,'deck'],[inner+dir*2.6,'land']]){
 let maxAbsolute=0,minSigned=Infinity,maxSigned=-Infinity,absent=0,worst=null,cnt=0;
 for(let k=0;k<=100;k++){const u=-2.23+4.46*k/100,eps=1e-4;
 const as=j+dir*(edgeName==='deck'?eps:-eps),ts=j+dir*(edgeName==='deck'?-eps:eps);
 const [xa,za]=point(as,u),[xt,zt]=point(ts,u), y=ground(xa,za);
 const a=cast(apron,xa,za,y),v=cast(edgeName==='deck'?named['Walking surface']:geom,xt,zt,y);
 if(a==null||v==null){absent++;continue}const mm=(a-v)*1000;cnt++;minSigned=Math.min(minSigned,mm);maxSigned=Math.max(maxSigned,mm);
 if(Math.abs(mm)>maxAbsolute){maxAbsolute=Math.abs(mm);worst=u;}
 }
 joints.push({end:name,edge:edgeName,n:cnt,absent,maxAbsoluteMm:maxAbsolute,signedRangeMm:[minSigned,maxSigned],worstOffsetM:worst,stepSeparationMm:.2})
 }
}
console.log(JSON.stringify({modelWay:islandSpan[7],spanLengthM:L,modeledWidthM:spanWidth,deckRiseAboveEndpointLinearM:deckAt(.5)-(deckAt(0)+deckAt(1))/2,routeStopM:stop.at,scope:'Five longitudinal lanes, ±1.65 m, treating 2 m of modeled bank at either end separately. Native predicated walkability; top triangle rays on bridge geometry; not proof of current real-world accessibility. Direction of each pass is sampled, not two unrelated distances.',counts:{walk,blocked:blocked.length,deckRays:cols,uncoveredDeck:noMesh.length},maxSurfaceMismatchMm:maxDiff*1e3,maxTravelStepMm:maxPitchStep*1e3,blockedExamples:blocked.slice(0,4),missingDeckExamples:noMesh.slice(0,4),joints,mesh:ids,entrySampleCm:1,entry},null,2));
if(blocked.length||noMesh.length||maxDiff>.04)process.exitCode=1
