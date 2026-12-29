import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { wheel } from '../src/additions/gorky-wheel.js'

const EPS=1e-7
const PLAQUE='2026 front axle plaque'
const SHAFT='central shaft'
const boxOverlap=(a,b)=>a.max.x+EPS>=b.min.x&&b.max.x+EPS>=a.min.x&&
 a.max.y+EPS>=b.min.y&&b.max.y+EPS>=a.min.y&&a.max.z+EPS>=b.min.z&&b.max.z+EPS>=a.min.z
const diff=(a,b)=>new Vector3().subVectors(a,b)
const cross=(a,b)=>new Vector3().crossVectors(a,b)

function mesh(m,index) {
 m.updateMatrix()
 const p=m.geometry.attributes.position,idx=m.geometry.index
 const vertices=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrix))
 const get=i=>vertices[idx ? idx.getX(i) : i]
 const triangles=[]
 for(let i=0;i<(idx?.count??p.count);i+=3){
  const v=[get(i),get(i+1),get(i+2)]
  const e=[diff(v[1],v[0]),diff(v[2],v[1]),diff(v[0],v[2])]
  const n=cross(e[0],e[1])
  if(n.lengthSq()<1e-18)continue
  triangles.push({v,e,n,box:new Box3().setFromPoints(v),index:i/3})
 }
 return {index,name:m.name,center:m.position,box:new Box3().setFromPoints(vertices),triangles}
}

function axisSeparates(a,b,n) {
 const len=n.length()
 if(len<1e-12)return false
 let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity
 for(const p of a){const d=n.dot(p);amin=Math.min(amin,d);amax=Math.max(amax,d)}
 for(const p of b){const d=n.dot(p);bmin=Math.min(bmin,d);bmax=Math.max(bmax,d)}
 return amax+EPS*len<bmin||bmax+EPS*len<amin
}

function intersects(a,b) {
 if(!boxOverlap(a.box,b.box))return false
 const sep=n=>axisSeparates(a.v,b.v,n)
 if(sep(a.n)||sep(b.n))return false
 for(const e of a.e)for(const f of b.e)if(sep(cross(e,f)))return false
 // In-plane separating edges for coplanar triangles. Valid on any axis
 // and needed for disjoint coplanar parts with overlapping bounding boxes.
 for(const e of a.e)if(sep(cross(e,a.n)))return false
 for(const f of b.e)if(sep(cross(f,b.n)))return false
 return true
}

function contains(part,p){
 // Only called for the two closed convex cylinders in the axial joint.
 let d=Infinity
 for(const t of part.triangles){
  const n=t.n.clone().normalize()
  if(n.dot(diff(part.center,t.v[0]))>0)n.negate()
  d=Math.min(d,-n.dot(diff(p,t.v[0])))
 }
 return d
}

export function inspectWheelPlaque({baseline=false}={}){
 const w=wheel(),parts=w.children.map(mesh),plaque=parts.find(p=>p.name===PLAQUE),shaft=parts.find(p=>p.name===SHAFT)
 assert.ok(plaque&&shaft)
 const parent=parts.map((_,i)=>i)
 const find=i=>{while(i!==parent[i])i=parent[i];return i}
 const join=(i,j)=>{const a=find(i),b=find(j);if(a!==b)parent[b]=a}
 let broadPairs=0,meshPairs=0,checkedTrianglePairs=0
 const plaqueBroadOnly=[],plaqueContacts=[]
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
  const a=parts[i],b=parts[j]
  if(!boxOverlap(a.box,b.box))continue
  broadPairs++
  let hit=null
  outer:for(const t of a.triangles)for(const u of b.triangles){
   if(!boxOverlap(t.box,u.box))continue
   checkedTrianglePairs++
   if(intersects(t,u)){hit=[t.index,u.index];break outer}
  }
  if(hit){meshPairs++;join(i,j)}
  if(i===plaque.index||j===plaque.index){
   const other=i===plaque.index?b:a
   if(hit)plaqueContacts.push({other:other.name||('part '+other.index),triangles:i===plaque.index?[...hit].reverse():hit,trianglePairOrder:'other, plaque'})
   else plaqueBroadOnly.push({index:other.index,name:other.name||'(unnamed)'})
  }
 }
 const grouped=new Map()
 for(const a of parts){const key=find(a.index),ids=grouped.get(key)??[];ids.push(a.index);grouped.set(key,ids)}
 const components=[...grouped.values()].map(ids=>({
  parts:ids.length,shaft:ids.includes(shaft.index),plaque:ids.includes(plaque.index),
  frontFence:ids.some(id=>parts[id].name==='public-facing fence post')
 })).sort((a,b)=>b.parts-a.parts)
 const frontGapM=plaque.box.min.z-shaft.box.max.z
 const zs=[5.039,5.045,5.051],probes=zs.flatMap(z=>Array.from({length:72},(_,i)=>{
  const t=i*2*Math.PI/72
  return new Vector3(.4*Math.cos(t),28+.4*Math.sin(t),z)
 }))
 const minSharedInteriorM=Math.min(...probes.map(v=>Math.min(contains(shaft,v),contains(plaque,v))))
 assert.equal(parts.length,1254)
 if(baseline){
  assert.ok(Math.abs(frontGapM-.03)<EPS)
  assert.equal(plaqueContacts.length,0)
  assert.deepEqual(components.map(x=>x.parts),[987,266,1])
 }else{
  assert.ok(Math.abs(frontGapM+.03)<EPS)
  assert.ok(minSharedInteriorM>.0089)
  assert.deepEqual(plaqueContacts.map(x=>x.other),[SHAFT])
  assert.deepEqual(components.map(x=>x.parts),[988,266])
  assert.ok(components[0].plaque&&components[0].shaft&&components[1].frontFence)
 }
 return {baseline,unit:'model metres, not a field dimension',parts:parts.length,broadPairs,meshPairs,checkedTrianglePairs,components,
  shaftFrontZ:shaft.box.max.z,plaqueRearZ:plaque.box.min.z,plaqueFrontZ:plaque.box.max.z,
  gapPositiveOverlapNegativeM:frontGapM,
  sharedInterior:{probeCount:probes.length,radiusM:.4,zSlices:zs,minSharedInteriorM},
  plaqueAabbOnly:plaqueBroadOnly,plaqueMeshContacts:plaqueContacts}
}
if(process.argv[1]?.endsWith('/wheel-plaque-contact.mjs'))console.log(JSON.stringify(inspectWheelPlaque({baseline:process.argv.includes('--baseline')}),null,2))
