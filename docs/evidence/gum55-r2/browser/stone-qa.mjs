import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const bd=resolve(process.argv[2]), from=(rel)=>pathToFileURL(resolve(bd,rel)).href;
const req=createRequire(from('package.json')),T=await import(pathToFileURL(req.resolve('three')).href);
const [{avenueModels},{ground,surface,walkStep},{gumWorld,gumDoors,gumFront}]=await Promise.all(['src/avenue.js','src/geo.js','src/gumSite.js'].map(p=>import(from(p))));
const G=avenueModels.find(m=>m.id==='gum').make();G.position.y=ground(43,716);G.updateMatrixWorld(true);const M=[];
G.traverse(o=>{if(o.isMesh&&o.geometry.type==='BoxGeometry'){o.geometry.computeBoundingBox();const wbox=new T.Box3().setFromObject(o,true);M.push({i:o.matrixWorld.clone().invert(),loc:o.geometry.boundingBox,aabb:wbox})}});
const tmp=new T.Vector3(), wp=new T.Vector3();
// A closed solid whose mesh contains a point on the vertical body segment, using a transformed local axis box.
// This is independent of the navigation boundary (no gumWall import or sampled occupancy grid).
function encounters(pos,y){wp.set(pos[0],y+1.77,pos[1]);return M.filter(({loc,i,aabb})=>wp.x>=aabb.min.x&&wp.x<=aabb.max.x&&wp.z>=aabb.min.z&&wp.z<=aabb.max.z&&wp.y>=aabb.min.y&&y+.15<=aabb.max.y).map(({loc,i,aabb})=>{
 let a=tmp.copy(wp).setY(y+.15).applyMatrix4(i).clone(),b=tmp.copy(wp).applyMatrix4(i).clone(),d=b.clone().sub(a);let lo=0,hi=1;
 for (const k of ['x','y','z']) {if(Math.abs(d[k])<1e-12){if(a[k]<loc.min[k]||a[k]>loc.max[k])return null}else{const x=(loc.min[k]-a[k])/d[k],z=(loc.max[k]-a[k])/d[k];lo=Math.max(lo,Math.min(x,z));hi=Math.min(hi,Math.max(x,z));}}
 return lo<=hi?{eye:loc.containsPoint(b),bboxY:[aabb.min.y,aabb.max.y]}:null;}).filter(Boolean)}
const Q={totalBoxes:M.length,paths:[]};
function inspect(name,depth,segments){let p=gumWorld(...segments[0][0]),y=surface(...p);let steps=0,allowed=0,eye=0,body=0,first=null;for(const [a,b,N] of segments)for(let k=1;k<=N;k++){const f=k/N,u=a[0]+(b[0]-a[0])*f,v=a[1]+(b[1]-a[1])*f,q=gumWorld(u,v); const h=walkStep(...p,y,...q);steps++;if(h===null||!Number.isFinite(h)) {Q.paths.push({name,steps,planned:segments.reduce((a,l)=>a+l[2],0),allowed,body,eye,stopped:[u,v],first});return;}allowed++;p=q;y=h;const e=encounters(p,y); if(e.length){body++;if(e.some(o=>o.eye))eye++;if(!first)first={u,v,x:q[0],z:q[1],feet:y,eyes:y+1.77,...e[0]}}}
Q.paths.push({name,steps,allowed,body,eye,stopped:null,first});}
inspect('review-south',null,[[[56,0],[56,-1.90],38],[[56,-1.90],[53.54,-1.90],82]]);
inspect('review-north',null,[[[54.25,36],[54.25,33.42],86]]);
for (const back of [-2.04,-2,-1.97,-1.93,-1.90,-1.86,-1.84,-1.81,-1.77])for(const dx of [-.02,0,.02])inspect('south/u/v/'+back+'/'+dx,null,[[[56,back-2*dx],[53.48,back],84]]);
for (const u of [53.6,53.78,53.96,54.17,54.25,54.35,54.51,54.68,54.86])for(const dx of [-.33,0,.33])inspect('north/u/v/'+u+'/'+dx,null,[[[u+dx,36],[u,33.42],86]]);
for (const v of [35.65,36.10,36.55])for(const rev of [false,true]){const a=[52,v],b=[55.8,v],c=[55.8,-2.4],d=[52,-2.4],seq=rev?[d,c,b,a]:[a,b,c,d];inspect('roundtrip/'+v+'/'+rev,null,seq.slice(1).map((p,i)=>[seq[i],p,Math.ceil(Math.hypot(seq[i][0]-p[0],seq[i][1]-p[1])/.08)]))}
for(const center of gumDoors)for(const dx of [-1.1,0,1.1])inspect('entry/'+center+'/'+dx,null,[[[12.44+center+dx,39],[12.44+center,gumFront+.995],50]]);
console.log(JSON.stringify(Q));
