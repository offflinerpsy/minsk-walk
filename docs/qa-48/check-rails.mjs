import { Vector3, Raycaster, Matrix4 } from 'three'
import { buildSpan } from '../../src/bridge.js'
globalThis.document = {createElement:()=>{const c={getContext:()=>new Proxy({canvas:c},{get(o,k){return o[k]??(()=>{})}})};return c}}
const bridge=buildSpan()
bridge.updateMatrixWorld(true)
const rail=bridge.getObjectByName('Railing – two rows'), pts=rail.geometry.attributes.position
const down=new Vector3(0,-1,0), ray=new Raycaster(), m=new Matrix4()
const basePoints=new Map()
for(let i=0;i<pts.count;i++) if(pts.getY(i)===0) {
  const p=new Vector3().fromBufferAttribute(pts,i);basePoints.set(p.toArray().join(),p)
}
const targets=bridge.children.filter(o=>o!==rail)
let total=0,misses=0,minGap=Infinity,maxGap=-Infinity,maxOutOfPlumb=0
for(let j=0;j<rail.count;j++){
  rail.getMatrixAt(j,m);m.premultiply(rail.matrixWorld)
  const up=new Vector3(0,1,0).transformDirection(m)
  maxOutOfPlumb=Math.max(maxOutOfPlumb,Math.hypot(up.x,up.z))
  for(const p of basePoints.values()){
    const foot=p.clone().applyMatrix4(m), start=foot.clone();start.y+=.05
    ray.set(start,down);ray.far=.20
    const hit=ray.intersectObjects(targets,false)[0]
    total++
    if(!hit){misses++;continue}
    const gap=1000*(foot.y-hit.point.y);minGap=Math.min(minGap,gap); maxGap=Math.max(maxGap,gap)
  }
}
console.log(JSON.stringify({railSections:rail.count,uniqueBasePointsPerSection:basePoints.size,total,misses,verticalAxisHorizontalMagnitude:maxOutOfPlumb,minGapMm:minGap,maxGapMm:maxGap},null,2))
if(misses||minGap<-.02||maxGap>.02||maxOutOfPlumb>1e-8) process.exitCode=1
