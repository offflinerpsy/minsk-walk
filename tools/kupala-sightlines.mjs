// Optical test on actual transformed meshes, in metres. Double-sided like a silhouette survey.
import * as T from 'three'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {makeKupalaTheatre} from '../src/additions/kupala-theatre.js'
import {kupalaOrigin} from '../src/kupalaGround.js'
import {ground,surface,pass} from '../src/geo.js'
import {stillLens,locations,projectSpot} from '../src/visitSpots.js'
import {visitFor} from '../src/visitData.js'
const model=makeKupalaTheatre();model.position.y=ground(...kupalaOrigin);model.updateMatrixWorld(true)
const stage=model.getObjectByName('OSM 401636925'),o=new T.Vector3(),norm=new T.Vector3(),r=new T.Raycaster(),q=new Map(), all=[],boxes=[]
model.traverse(m=>{if(m.isMesh){m.geometry.computeBoundingBox();const b=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);all.push(m);boxes.push(b);m.material.side=T.DoubleSide}})
stage.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){const v=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);q.set(v.toArray().map(k=>k.toFixed(2)).join(),v)}})
const points=[...q.values()].sort((a,b)=>b.y-a.y).slice(0,120)
const group=m=>{for(let n=m;n;n=n.parent)if(n.name.startsWith('OSM '))return n.name;return m.name||m.parent.name}
const lens=(x,z)=>o.set(x,1.77+surface(x,z),z)
function trace(v){r.set(o,norm.subVectors(v,o).normalize());r.far=o.distanceTo(v)+.005;let near,which;const c=[];for(let i=0;i<all.length;i++)if(r.ray.intersectsBox(boxes[i]))c.push(all[i]);const h=r.intersectObjects(c,false);return h[0]?{group:group(h[0].object),m:h[0].object,d:h[0].distance,pt:h[0].point}:null}
const tile=(x,z,coarse)=>{lens(x,z);const counts={};for(const v of coarse?points.filter((_,i)=>i%10===0):points){const g=trace(v)?.group??'sky';counts[g]=(counts[g]??0)+1}return {x,z,pass:pass(x,z),counts}}
const S=JSON.parse(zlib.gunzipSync(fs.readFileSync('docs/evidence/kupala-theatre/osm-survey.json.gz'))).elements,N=new Map(S.filter(e=>e.type==='node').map(n=>[n.id,n]))
const xy=n=>[(n.lon-27.557)*65700,(53.907-n.lat)*111300]
const v=visitFor('kupala-theatre')

const rnd=x=>Math.round(x*100000)/100000
const camera=(i)=>stillLens(v.views[i].pose,surface,v.views[i].lens??1)
const rayInfo=(h)=>h?{group:h.group,range_m:rnd(h.d),world:h.pt.toArray().map(rnd)}:null
function framePoint(p,c){const a=p.clone().project(c);return [rnd((a.x+1)*640),rnd((1-a.y)*400)]}
const from=(at)=>new T.Vector3(at[0],surface(at[0],at[1])+at[2],at[1])
const proof=v.views.slice(0,2).map((view,i)=>{
  const [x,z]=view.pose,c=camera(i);const trial=tile(x,z,false)
  const visible=points.map(p=>({p,h:trace(p)})).filter(e=>e.h?.group==='OSM 401636925')
  const first=visible.sort((a,b)=>b.p.y-a.p.y)[0]
  const pin=locations[v.id][i+1][0],pt=from(pin.at)
  return {...trial,stageRays:120,eyeAboveSurface_m:view.pose[2],
    visibleStageRaySample:first?{...rayInfo(first.h),relativeY:rnd(first.h.pt.y-surface(first.h.pt.x,first.h.pt.z)),pixel:framePoint(first.h.pt,c)}:null,
    marker:{label:pin.label,...rayInfo(trace(pt)),detailGroup:(()=>{for(let n=trace(pt)?.m;n;n=n.parent)if(n.name.startsWith('east-return-pediment-'))return n.name;return null})(),pixel:framePoint(pt,c)},
    trim:[1,2,3].map(j=>{const name='east-return-pediment-'+j,g=model.getObjectByName(name)
      if(!g)return null
      const center=g.localToWorld(new T.Vector3(0,.24,-.055)),near=trace(center)
      let isHood=false;for(let n=near?.m;n;n=n.parent)if(n===g)isHood=true
      return {name,elevation:g.parent.name,worldCenter:center.toArray().map(rnd),pixel:framePoint(center,c),firstHitThisPediment:isHood,hit:rayInfo(near)}
    })}})
const nomNodes=[{way:261703286,node:980269348},{way:396836616,from:2673014365,to:6468106254,along:13}]
for(const [i,desc]of nomNodes.entries()){
 const a=xy(N.get(desc.node??desc.from)),b=desc.to?xy(N.get(desc.to)):a,l=Math.hypot(b[0]-a[0],b[1]-a[1]),f=desc.along?desc.along/l:0
 proof[i].OSMcamera={...desc,displacement_m:rnd(Math.hypot(a[0]+(b[0]-a[0])*f-proof[i].x,a[1]+(b[1]-a[1])*f-proof[i].z))}
}
if(process.argv.includes('--assert')){
  assert.equal(proof[0].stageRays,120)
  assert.ok(proof[0].counts['OSM 401636925']>=60)
  assert.equal(proof[0].marker.group,'OSM 401636925')
  assert.equal(proof[1].counts['OSM 401636922'],120)
  assert.equal(proof[1].marker.detailGroup,'east-return-pediment-3')
  assert.equal(proof[1].trim.filter(t=>t.firstHitThisPediment).length,3)
  assert.ok(proof.every(p=>p.pass && p.OSMcamera.displacement_m<.001))
}
console.log(JSON.stringify({model:'original transformed triangle meshes; sorted highest unique vertices, coordinates rounded to 1 cm for deduplication; double-sided primary ray; sky is not a hit; first-hit group counts do not imply that an individual back-face vertex is itself visible',profiles:proof},null,2))
