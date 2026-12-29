import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { wheel } from '../src/additions/gorky-wheel.js'

// Model-local metres. Intersect the true polygonal cylinder halfspaces, not
// nominal radii or the bounding boxes of disjoint objects. Interior clearance
// against all mesh triangle planes proves positive overlap at the tie ends.
const axis = new Vector3(0,28,0)
const meshVertices = m => {
 m.updateMatrix()
 const p=m.geometry.attributes.position
 return Array.from({length:p.count},(_,j)=>new Vector3().fromBufferAttribute(p,j).applyMatrix4(m.matrix))
}
const planes = m => {
 const v=meshVertices(m),i=m.geometry.index, q=[]
 for(let k=0;k<i.count;k+=3){
  const [a,b,c]=[v[i.getX(k)],v[i.getX(k+1)],v[i.getX(k+2)]]
  const n=b.clone().sub(a).cross(c.clone().sub(a))
  if(n.lengthSq()<1e-16)continue
  n.normalize()
  if(n.dot(m.position.clone().sub(a))>0)n.negate()
  q.push([n,n.dot(a)])
 }
 return q
}
const clearance=(ps,v)=>Math.min(...ps.map(([n,d])=>d-n.dot(v)))
const entireCap=(m,side=1)=>{
 const vs=meshVertices(m),p=m.geometry.attributes.position
 return vs.filter((_,j)=>Math.abs(p.getY(j)-side*.5)<1e-7)
}
const axialProbe=(z,r,n=72)=>Array.from({length:n},(_,i)=>{
 const t=i*2*Math.PI/n
 return axis.clone().add(new Vector3(r*Math.cos(t),r*Math.sin(t),z))
})

export function inspectWheelJoints(baseline=false) {
 const m=wheel()
 // Geometric identification also works before names were added.
 const shaft=m.children.find(o=>o.name==='central shaft'||o.scale.x===.55&&o.scale.y===10&&o.position.y===28)
 assert.ok(shaft)
 const shaftPlanes=planes(shaft),cheeks=m.children.filter(o=>o.name.startsWith('rotor connection cheek'))
 const support=m.children.filter(o=>Math.abs(o.position.z)===4.5 && o.scale.y===.55)
 assert.equal(support.length,2)
 const ties=m.children.filter(o=>o.scale.x===.095&&Math.abs(o.position.z)===1.15)
 assert.equal(ties.length,72)
 assert.equal(cheeks.length,baseline?0:2)
 const rows=ties.map((tie,index)=>{
  const z=tie.position.z
  const tip=entireCap(tie), cheek=cheeks.find(o=>o.position.z===z)
  assert.ok(tip.length>=7)
  const radial=tip.map(v=>Math.hypot(v.x,v.y-axis.y))
  // For the old model, subtract the shaft's circumscribed radius from
  // the closest tested cap vertex. All shaft face planes also miss the
  // full inner terminal cap; the outer supports lie away in Z.
  const tipCenter=tip.reduce((sum,p)=>sum.add(p),new Vector3()).multiplyScalar(1/tip.length)
  // A conservative distance for the entire end-cap, including triangle
  // interiors: triangle convex hull lies within the rod radius of the cap center.
  const wholeCapShaftGapM=Math.hypot(tipCenter.x,tipCenter.y-axis.y)-tie.scale.x-shaft.scale.x
  const stillAir=Math.min(...tip.map(p=>Math.abs(support[0].position.z-p.z)),...tip.map(p=>Math.abs(support[1].position.z-p.z)))-support[0].scale.y/2
  const c=cheek ? Math.min(...tip.map(v=>clearance(planes(cheek),v))) : null
  if(baseline) assert.ok(wholeCapShaftGapM>1.8&&stillAir>2.9)
  else assert.ok(c>.06,'unseated cap '+tie.name+' '+c)
  return {index,planeZ:z,tipVertices:tip.length,closestTipVertexRadiusM:Math.min(...radial),wholeCapShaftGapLowerBoundM:baseline?wholeCapShaftGapM:null,outerHubAxialSeparationM:stillAir,minimumCapInteriorM:c}
 })
 const central=cheeks.map(cheek=>{
  const z=cheek.position.z,p=planes(cheek)
  const points=axialProbe(z,.4).concat(axialProbe(z-.10,.4),axialProbe(z+.10,.4))
  const min=Math.min(...points.map(v=>Math.min(clearance(p,v),clearance(shaftPlanes,v))))
  assert.ok(min>.055,'shaft-cheek disjoint')
  return {planeZ:z,overlapProbes:points.length,minimumInteriorBothM:min}
 })
 const external=support.map(h=>{
  const points=axialProbe(h.position.z,.4),p=planes(h),min=Math.min(...points.map(v=>Math.min(clearance(p,v),clearance(shaftPlanes,v))))
  assert.ok(min>.07)
  return {planeZ:h.position.z,overlapProbes:points.length,minimumInteriorBothM:min}
 })
 return {
  baseline,units:'model metres, not field measurements',ties:rows.length,tiePlanes:[-1.15,1.15],
  tiesSeated:rows.filter(r=>(r.minimumCapInteriorM??-1)>0).length,capVertices:rows.reduce((a,r)=>a+r.tipVertices,0),
  capInteriorMinM:baseline?null:Math.min(...rows.map(r=>r.minimumCapInteriorM)),
  missingGapMinM:baseline?Math.min(...rows.map(r=>r.wholeCapShaftGapLowerBoundM)):null,
  central,external,rows
 }
}
if(process.argv[1]?.endsWith('/wheel-joints.mjs'))console.log(JSON.stringify(inspectWheelJoints(process.argv.includes('--baseline')),null,2))
