// Independent geometry check: actual addLife instances & actual installUnderpasses meshes.
// No call to the solver or to stepSupport. Narrow-phase raycasts use Three's real box triangles.
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,surface,passages} from '../../../src/geo.js'
import {installUnderpasses} from '../../../src/underpassModel.js'
import {addLife} from '../../../src/life.js'
import {gumWalker,gumCrossingDuration} from '../../../src/junctionWalker.js'
const scene=new T.Scene(), cam=new T.PerspectiveCamera(65,1,.03,150)
const noop=()=>{};globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>noop})})}
installUnderpasses(scene,{value:0});const tick=addLife(scene,city,surface);scene.updateMatrixWorld(true)
const c=passages.find(p=>p.name==='gum'),source=scene.getObjectByName('underpass-gum')
const M=new T.Matrix4(),point=new T.Vector3(),down=new T.Vector3(0,-1,0),ray=new T.Raycaster(),out=[]
const boxes=[], parts=source.geometry.getAttribute('finishType')
for(let i=0;i<source.count;i++){
  source.getMatrixAt(i,M);const e=M.elements,k=parts.getX(i)
  if(!(k===1||(k===3&&Math.abs(e[5]-.3)<.00001&&Math.abs(e[10]-4.34)<.00001)
       ||(k===4&&Math.abs(e[5]-.012)<.00001&&Math.abs(e[10]-4.24)<.00001)))continue
  const mesh=new T.Mesh(source.geometry,source.material);mesh.matrixWorld.multiplyMatrices(source.matrixWorld,M)
  boxes.push({mesh,min:e[12]-.5*e[0]-1e-4,max:e[12]+.5*e[0]+1e-4})
}
assert.equal(boxes.length,125)
let lastMeshY
function hit(x,z){
  const [d]=c.local(x,z);let top=-Infinity
  ray.set(point.set(x,20,z),down)
  for(const b of boxes)if(d>=b.min&&d<=b.max){out.length=0;b.mesh.raycast(ray,out);for(const h of out)top=Math.max(top,h.point.y)}
  lastMeshY=top
  if(d<0||d>c.length)top=Math.max(top,surface(x,z))
  assert.ok(Number.isFinite(top));return top
}
const shoe=scene.getObjectByName('Shoes'),geo=shoe.geometry.getAttribute('position')
const vertices=[],seen=new Set()
for(let i=0;i<geo.count;i++){const v=new T.Vector3().fromBufferAttribute(geo,i),s=v.toArray().join('/');if(!seen.has(s))vertices.push(v);seen.add(s)}
// Sample the eight actual bottom-ring edges as well. Narrow grip strips
// can support the middle of an edge without touching either endpoint.
const soleY=Math.min(...vertices.map(v=>v.y)),ring=vertices.filter(v=>Math.abs(v.y-soleY)<1e-6)
const centre=ring.reduce((v,p)=>v.add(p),new T.Vector3()).divideScalar(ring.length)
ring.sort((a,b)=>Math.atan2(a.z-centre.z,a.x-centre.x)-Math.atan2(b.z-centre.z,b.x-centre.x))
const mid=[]
for(let i=0;i<ring.length;i++){
 const a=ring[i],b=ring[(i+1)%ring.length],n=Math.ceil(a.distanceTo(b)/.012)
 for(let k=1;k<n;k++)mid.push(a.clone().lerp(b,k/n))
}
const verticesAndEdges=[...vertices,...mid]
const ankle=new T.Vector3(),transformed=new T.Vector3()
const stats={frames:0,deep40:0,deep40MeshOnly:0,under:0,maxPenetrationMm:0,instances:0,vertexRays:0,edgeRays:0,
  groups:{},examples:[],swing:{supportFrames:0,transferFeet:0,minObservedCarryMm:Infinity,maxPlantedSlideMm:0}}
const previous={}
const hz=process.argv.includes('--fine')?50:10
const corrected=process.argv.includes('--check')
for(let n=0;n<hz*(2*gumCrossingDuration+12);n++){
 const t=n/hz,p=gumWalker(t);if(p?.kind!=='stair')continue
 cam.position.set(p.x+3*p.v,p.y+1.2,p.z-3*p.u);cam.lookAt(p.x,p.y+.7,p.z);tick(t,cam)
 const group=[p.dir===1?'out':'back',p.d<c.length/2?'west':'east'].join('/')
 const g=stats.groups[group]??={frames:0,deep40:0,minMm:Infinity,maxLowerSoleGapMm:-Infinity}
 const per=[],findings=[],meshOnly=[],vertOnly=[]
 for(let i=0;i<shoe.count;i++){
  shoe.getMatrixAt(i,M);ankle.setFromMatrixPosition(M)
  const dx=ankle.x-p.x,dz=ankle.z-p.z,side=dx*p.v-dz*p.u,along=dx*p.u+dz*p.v
  if(Math.abs(Math.abs(side)-.093*1.02)>.0002|| Math.abs(along)>.85)continue
  let low=Infinity,vLow=Infinity,mLow=Infinity,bad
  for(let j=0;j<verticesAndEdges.length;j++){
    const v=verticesAndEdges[j];transformed.copy(v).applyMatrix4(M)
    const {x,y,z}=transformed,stairY=hit(x,z),clr=1000*(y-stairY)
    if(j<vertices.length){stats.vertexRays++;vLow=Math.min(vLow,clr);mLow=Math.min(mLow,1000*(y-lastMeshY))}else stats.edgeRays++
    if(clr<low){low=clr;bad={x,y,z,stairY,mm:low}}
  }
  per.push(low);vertOnly.push(vLow);meshOnly.push(mLow);findings.push({side:Math.sign(side),...bad})
  if(corrected){
   const key=group+'/'+Math.sign(side),phase=.13+p.dir*p.d/.70+(side>0?0:.5),f=phase-Math.floor(phase)
   if(f<=.5){
    stats.swing.supportFrames++
    const prev=previous[key];if(prev&&prev.n===n-1&&prev.f<f&&prev.f<=.5){
     const slide=1000*Math.hypot(ankle.x-prev.x,ankle.y-prev.y,ankle.z-prev.z)
     stats.swing.maxPlantedSlideMm=Math.max(stats.swing.maxPlantedSlideMm,slide)
    }
   }else if(f>.625&&f<.875){
    stats.swing.transferFeet++;stats.swing.minObservedCarryMm=Math.min(stats.swing.minObservedCarryMm,low)
   }
   previous[key]={n,f,x:ankle.x,y:ankle.y,z:ankle.z}
  }
 }
 assert.equal(per.length,2,`two shoe instances at ${t}: ${per.length}`)
 stats.instances+=per.length;stats.frames++;g.frames++
 const low=Math.min(...per);if(Math.min(...vertOnly)<-40){stats.deep40++;g.deep40++}
 if(Math.min(...meshOnly)<-40)stats.deep40MeshOnly++
 if(low<-.05)stats.under++
 stats.maxPenetrationMm=Math.max(stats.maxPenetrationMm,-low);g.minMm=Math.min(g.minMm,low);g.maxLowerSoleGapMm=Math.max(low,g.maxLowerSoleGapMm)
 if(t===4.7||t===79.1)stats.examples.push({t,dir:p.dir,shoes:findings})
}
if(!corrected)delete stats.swing
console.log(JSON.stringify(stats,null,2))
if(corrected){
 if(hz===10)assert.equal(stats.frames,940)
 assert.equal(stats.under,0)
 for(const g of Object.values(stats.groups))assert.ok(g.maxLowerSoleGapMm<12,'at least one planted foot stays on the stair')
 assert.ok(stats.swing.maxPlantedSlideMm<.05,'stance slides')
 assert.ok(stats.swing.minObservedCarryMm>60,'less than 60 mm during transfer over a riser')
}
