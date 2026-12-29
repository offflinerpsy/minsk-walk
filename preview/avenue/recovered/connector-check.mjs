// CPU; diagnostics for the candidate OSM edges, not an open route.
import {readFileSync} from 'node:fs'
import {city,surface,pass,walkStep,inRiver} from './src/geo.js'
import {roadHeight} from './src/curbs.js'
const input=JSON.parse(readFileSync(process.argv[2]||'circus-seam.json'))
const report={}, crossings=new Map(city.crossings.map((p,i)=>[String(p),'city.crossings:'+i]))
const n=x=>+x.toFixed(6)
const cross=(x,z,X,Z)=>x*Z-z*X
const roadSegments=[]
for(const r of city.roads){
 if(r[0]<3)continue
 const q=[];for(let i=0;i<r[3].length;i+=2)q.push([r[3][i],r[3][i+1]])
 for(let i=1;i<q.length;i++){
  const a=q[i-1],b=q[i];if(a[0]===b[0]&&a[1]===b[1])continue
  roadSegments.push({a,b,name:r[4]||'Unnamed',bridge:!!r[2],width:r[1]})
 }
}
function cut(a,b,p,q){
 const u=[b[0]-a[0],b[1]-a[1]],v=[q[0]-p[0],q[1]-p[1]],w=[p[0]-a[0],p[1]-a[1]]
 const d=cross(...u,...v);if(Math.abs(d)<1e-10)return null
 const t=cross(...w,...v)/d,s=cross(...w,...u)/d
 return (t>=0&&t<=1&&s>=0&&s<=1)?[a[0]+t*u[0],a[1]+t*u[1]]:null
}
for(const [id,item] of Object.entries(input.sequences)){
 if(!item.candidate)continue
 const path=[item.from,...item.candidate.line,item.to].filter((p,i,a)=>!i||p.some((x,j)=>x!==a[i-1][j]))
 const intersections=[]
 for(let i=1;i<path.length;i++)for(const r of roadSegments){
  const line=cut(path[i-1],path[i],r.a,r.b)
  if(!line)continue
  let at=null,d=Infinity
  for(const p of city.crossings){const z=Math.hypot(p[0]-line[0],p[1]-line[1]);if(z<d){d=z;at=p}}
  if(!intersections.some(x=>x.name===r.name&&Math.hypot(x.xz[0]-line[0],x.xz[1]-line[1])<.50))intersections.push({name:r.name,xz:line.map(n),nearestMappedCrossingXZ:at,deltaToMappedCrossing:n(d),id:crossings.get(String(at)),levelInModel:'surface',osmNodeId:null,osmLevel:null,passesStrictCentreCut:d<1.75})
 }
 const trials=[]
 for(const dir of [1,-1]){
  const L=dir===1?path:[...path].reverse(),probe={dir,samples:0,rejects:0,blocked:0,waterSamples:0,meshSurfaceMaxDifference:0,waterMeshSurfaceMaxDifference:0};let last
  for(let i=1;i<L.length;i++){
   const a=L[i-1],b=L[i],N=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.09)
   for(let j=i===1?0:1;j<=N;j++){
    const t=j/N,x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]),y=surface(x,z)
    probe.samples++;if(!pass(x,z))probe.blocked++
    if(last&&walkStep(last[0],last[1],last[2],x,z)===null)probe.rejects++
    let difference=Math.abs(roadHeight(x,z)-y);probe.meshSurfaceMaxDifference=Math.max(probe.meshSurfaceMaxDifference,difference)
    if(inRiver(x,z)){probe.waterSamples++;probe.waterMeshSurfaceMaxDifference=Math.max(probe.waterMeshSurfaceMaxDifference,difference)}
    last=[x,z,y]
   }
  }
  trials.push(probe)
 }
 const a=path.at(-1),b=path.at(-2),y=surface(...a)
 report[id]={geometryToCandidateEndpoint:{xyz:[a[0],n(y+1.77),a[1]],yaw:n(Math.atan2(b[0]-a[0],b[1]-a[1]))},requiresRoadEvidence:intersections.some(q=>!q.passesStrictCentreCut),intersections,trials,ready:false}
}
console.log(JSON.stringify(report,null,2))
