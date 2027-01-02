import * as T from 'three'
import {museumContactFloor,museumContactPrism} from './kupala-museum-support.js'
import {ground} from '../geo.js'
import {cx,cz,world} from '../kupalaThreshold.js'
import {museumPhotoPots,museumPhotoStoneUnits} from '../kupalaForecourt.js'

const materials=new Map(),cube=new T.BoxGeometry()
function mat(col){if(!materials.has(col))materials.set(col,new T.MeshLambertMaterial({color:col}));return materials.get(col)}
function mesh(g,name,col,geometry,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,mat(col));m.name=name;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m
}
function block(g,name,col,x,y,z,w,h,d){const m=mesh(g,name,col,cube,x,y,z);m.scale.set(w,h,d);return m}
const shape=pts=>{const s=new T.Shape();s.moveTo(...pts[0]);for(const p of pts.slice(1))s.lineTo(...p);s.closePath();return s}
const extrude=pts=>new T.ExtrudeGeometry(shape(pts),{depth:1,curveSegments:1,bevelEnabled:false})
// The existing source-based shapes already encode the visible relief outlines.
// Re-light and expose them on the SE face only. No reconstructed lettering or
// invented insignia. The side and unobserved rear remain unchanged.
export function detailMuseumFront(g){
 const colors={
  'lower-relief-field':0xe7e4d9,'front-relief-edge':0xe6e3d7,'front-relief-rebate':0x9b9d90,
  'pier-cartouche-edge':0xf4f1e4,'pier-foliage':0xd8d8c9,'pier-central-emblem':0xc6c8b9,
  'relief-band':0xe5e2d6,'pier-border-lozenge':0xf5f1e5,'frieze':0xe3e0d4,
  'portal-pier-band':0xe4e1d7,'portrait-panel-unlettered':0xe7e5da,'portrait-frame':0xd5d7c9,
  'bas-relief-coat-outline':0xc9cbba,'bas-relief-head-outline':0xc7cabb,'bas-relief-hair-ridge':0xe3e3d5,
  'bas-relief-cheek-plane':0xdddccd,'bas-relief-coat-fold':0xe1dfd1,
  'portal-upper':0x777c6e,'portal-lintel':0x767c6e,'upright-jamb':0x85897b,'door-post-flute':0xb6b7a6
 }
 for(const m of g.children){
  if(colors[m.name]!==undefined)m.material=mat(colors[m.name])
  // The earlier lozenges sat inside the on-wall capital, so expose the same
  // motif on its actual face. Its 5–10 mm cast relief is an estimate only.
  if(m.name==='pier-border-lozenge'&&m.position.y>9.6)m.position.z=.207
  if(m.name==='upright-jamb'){
   // A chamfer along the inner edge, within the existing .34 × .57 m
   // jamb envelope. The two original flutes still meet the flat outer face.
   const profile=[[-.5,-.5],[.5,-.5],[.5,.5],[-.29,.5],[-.5,.23]]
   m.geometry=extrude(profile.map(([x,z])=>[x*Math.sign(m.position.x),z]))
   m.geometry.applyMatrix4(new T.Matrix4().set(1,0,0,0,0,0,-1,.5,0,1,0,0,0,0,0,1))
   m.geometry.computeVertexNormals()
  }
  if(m.name==='portal-lintel'){
   // The shallow stepped lower edge shown by photos 2/7, without altering
   // the existing lintel span, porch height or jamb/threshold clearances.
   m.geometry=extrude([[-.5,-.5],[-.5,.20],[-.36,.39],[-.22,.50],[.40,.50],[.5,.42],[.5,-.5]])
   m.geometry.applyMatrix4(new T.Matrix4().set(0,0,1,-.5,1,0,0,0,0,1,0,0,0,0,0,1))
   m.geometry.computeVertexNormals()
  }
  // Existing flutes had a 3.5 mm air seam above the old flat jamb. Seat
  // their backs by 4 mm; the conservative old portal collision is retained.
  if(m.name==='door-post-flute')m.position.z-=.004
 }
}
export function installMuseumForecourt(root){
 const group=new T.Group();group.name='museum-front-photo-forecourt';root.add(group)
 const datum=ground(cx,cz),floorAt=(u,v)=>ground(...world(u,v))-datum
 // Seat the bottom vertices in the same DEM as walking and the accepted
 // benches; keep each vessel's upper rim level on the sloping forecourt.
 function seat(geo,u,v,base,blend=.045){
  const P=geo.attributes.position
  for(let i=0;i<P.count;i++){const h=P.getY(i);if(h>blend)continue;
   const x=P.getX(i),z=P.getZ(i),w=1-Math.max(0,h)/blend
   P.setY(i,h+(floorAt(u+x,v+z)-base)*w)
  }
  P.needsUpdate=true;geo.computeVertexNormals()
 }
 // A vessel rests on the walking datum, which can be 23 mm above the
 // rendered triangles. Continue its twelve-sided foot to the actual ground.
 function foot(pot,u,v,floor){
  const geo=new T.CylinderGeometry(.17,.17,1,12),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const x=u+p.getX(i),z=v+p.getZ(i)
   p.setY(i,(p.getY(i)>0?floorAt(x,z)+.002:museumContactFloor(x,z)-.0005)-floor)
  }
  geo.computeVertexNormals()
  mesh(pot,'museum-pot-foot',0x494941,geo)
 }
 const leaves=[],blooms=[]
 const addPlant=(u,v,y,k,season,scale=1)=>{
  leaves.push({u,v,y:y+.049*scale,w:.094*scale,h:.082*scale,d:.085*scale,c:[0x507338,0x658937,0x779a48][k%3]})
  if(season)blooms.push({u:u+.024*scale*Math.sin(k*2.3),v:v+.028*scale*Math.cos(k*1.7),y:y+.125*scale,w:.044*scale,h:.035*scale,d:.045*scale,c:season})
 }
 // Three dark tapered, shallow pots on each side, as visible in photo 10
 // and closer in photos 2/7. Heights, spacing and planting are estimates.
 const bowlProfile=[[0,0],[.17,0],[.19,.035],[.23,.11],[.33,.255],[.34,.278],[.30,.29],[.28,.26],[.26,.20],[0,.20]]
 const potColors=[0xc8b849,0xb4a5c5,0xe1d3b9,0xe4c15d,0xb0a8c9,0xe9d8b5]
 museumPhotoPots.forEach(({u,v},i)=>{
  const floor=floorAt(u,v),pot=new T.Group();pot.name='museum-photo-pot';pot.position.set(u,floor,v);group.add(pot)
  const geom=new T.LatheGeometry(bowlProfile.map(p=>new T.Vector2(...p)),12)
  foot(pot,u,v,floor)
  seat(geom,u,v,floor);mesh(pot,'museum-pot-vessel',0x505048,geom)
  mesh(pot,'museum-pot-soil',0x4b4234,new T.CircleGeometry(.274,12).rotateX(-Math.PI/2),0,.249,0).castShadow=false
  for(let k=0;k<11;k++){const a=k*2.39996323,r=.217*Math.sqrt(k/11);addPlant(u+r*Math.cos(a),v+r*Math.sin(a),floor+.247,k+i, k%3===0?0:potColors[i],1.04+.24*Math.sin(k*1.7+i))}
 })
 // Square, gray stone units visible beside the benches. Their precise use,
 // contents and current condition are not claimed; show only the low form.
 for(const {u,v,half}of museumPhotoStoneUnits){
  const k=half/.26
  const floor=floorAt(u,v),unit=new T.Group();unit.name='museum-photo-stone-unit';unit.position.set(u,floor,v);group.add(unit)
  const geom=new T.BoxGeometry(.49*k,.42,.49*k).translate(0,.21,0);seat(geom,u,v,floor)
  mesh(unit,'museum-stone-unit-body',0x8c9087,geom)
  if(floor>museumContactFloor(u,v)){
   const r=.245*k,base=museumContactPrism([u-r,v-r,u+r,v+r],
      (x,z)=>museumContactFloor(x,z)-.0005,(x,z)=>floorAt(x,z)+.002)
   mesh(unit,'museum-stone-foot',0x7e8279,base.translate(-u,-floor,-v))
  }
  for(const s of [-1,1]){
   block(unit,'museum-stone-unit-rim',0xa6a79b,s*.226*k,.443,0,.068*k,.046,.52*k)
   block(unit,'museum-stone-unit-rim',0xa6a79b,0,.443,s*.226*k,.384*k,.046,.068*k)
  }
  block(unit,'museum-stone-unit-inset',0x52544e,0,.422,0,.384*k,.012,.384*k)
 }
 // Low red border beside the stairs and leafy clusters in the grass; the
 // photos do not determine a plant species, exact edge or hard obstacle.
 for(const s of [-1,1]){
  for(let k=0;k<32;k++){const u=s*(4.75+k*.125),v=3.28+.17*Math.sin(k*2.1);addPlant(u,v,museumContactFloor(u,v),k,k%5===0?0:0xc54143,1.12+.23*Math.sin(k*5))}
  for(let k=0;k<24;k++){const u=s*(9.35+(k%8)*.20),v=2.4+(Math.floor(k/8)+.5)*.25;addPlant(u,v,museumContactFloor(u,v),k,0,2.7+.72*Math.cos(k*1.7))}
 }
 const batch=(name,items,geometry)=>{
  const m=new T.InstancedMesh(geometry,mat(0xffffff),items.length);m.name=name;m.castShadow=m.receiveShadow=true;group.add(m)
  const M=new T.Matrix4(),C=new T.Color()
  items.forEach(({u,v,y,w,h,d,c},i)=>{M.makeScale(w,h,d);M.setPosition(u,y,v);m.setMatrixAt(i,M);m.setColorAt(i,C.setHex(c))})
 }
 batch('museum-photo-foliage',leaves,new T.IcosahedronGeometry(1,0))
 batch('museum-photo-blooms',blooms,new T.SphereGeometry(1,6,4))
 return group
}
