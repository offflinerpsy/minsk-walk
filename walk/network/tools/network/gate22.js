// Exterior of OSM gate 5176353587. Coordinates are measured on the same ring
// as the search proof. Panel module, section, finish and opening are estimates.
import * as T from 'three'
import {ground} from '../../../src/geo.js'
import {bindStreetLight} from './light12.js'
import catalog from '../../data/reach22.json' with {type:'json'}

const site=catalog.sites.find(s=>s.gate===5176353587)
const [,,start,id,track,gate]=site.proof.at(-1)
const j=site.ring.findIndex(([x,z])=>x===gate[0]&&z===gate[1])
if(id!==site.gate||start!==5144603647||j<2)throw Error('Review zoo boundary and footway 533578602')
const delta=(a,b)=>[b[0]-a[0],b[1]-a[1]]
const along=(a,v,d)=>[a[0]+d*v[0],a[1]+d*v[1]]
const length=(a,b)=>Math.hypot(...delta(a,b))
const axis=(a,b)=>delta(a,b).map(d=>d/length(a,b))
const out=axis(gate,track),normal=[out[1],-out[0]]
const depth=length(gate,track),level=ground(...gate),half=.70
const edge=s=>s===0?gate:along(gate,axis(gate,site.ring[j+Math.sign(s)]),Math.abs(s))
const hinge=edge(.83),leaf=along(hinge,out,-1.48)
const corner=site.ring[j-1]
const spans=[
 [edge(-.83),corner,2],
 [corner,along(corner,axis(corner,site.ring[j-2]),13.5),6],
 [edge(.83),edge(18.83),8]
]
export const gate22={gate,track,out,depth,half,spans,hinge,leaf,level}

// Estimate the supported walking height over the exterior pavers only.
export function gateRise22(x,z){
 const a=x-gate[0],b=z-gate[1],d=a*out[0]+b*out[1],u=a*normal[0]+b*normal[1]
 if(d<-.01||d>depth||Math.abs(u)>half)return 0
 const side=edge(Math.sign(u)*half),[dx,dz]=delta(gate,side)
 return d>=Math.abs(u)*(dx*out[0]+dz*out[1])/half ? .025 : 0
}

// WASD uses steps shorter than the camera radius. Four-coordinate callers
// can also check a swept segment. A player overlapping a post can back out.
const obstacles=[...spans,[hinge,leaf]]
function gap(x,z,a,b){
 const [u,v]=delta(a,b),dx=x-a[0],dz=z-a[1]
 const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(u*u+v*v)))
 return Math.hypot(dx-u*t,dz-v*t)
}
export function blocksGate22(x,z,X=x,Z=z){
 if(Math.abs(X-gate[0])>20+Math.abs(x-X)||Math.abs(Z-gate[1])>20+Math.abs(z-Z))return false
 const count=Math.max(1,Math.ceil(Math.hypot(X-x,Z-z)/.10))
 for(const [a,b] of obstacles){
   let last=gap(x,z,a,b)
   for(let k=1;k<=count;k++){
     const d=gap(x+(X-x)*k/count,z+(Z-z)*k/count,a,b)
     if(d<.345&&d<=last)return true
     last=d
   }
 }
 return false
}

function steel(){
 const parts=[]
 const iron=0x435755,lit=0x59706d,dark=0x293737
 function part([x,z],y,w,h,d,color,yaw=0){
   parts.push([x-gate[0],y,z-gate[1],w,h,d,color,yaw])
 }
 function bar(a,b,y,h,d,color){
   const [x,z]=delta(a,b)
   part(along(a,[x,z],.5),y,length(a,b),h,d,color,-Math.atan2(z,x))
 }
 function post(p,v,width,h){
   const yaw=-Math.atan2(v[1],v[0])
   part(p,h*.5-.035,width,h+.07,width,iron,yaw)
   part(p,.052,width+.035,.112,width+.035,dark,yaw)
   part(p,h+.014,width+.021,.028,width+.021,lit,yaw)
 }
 function grille(a,b,door){
   const v=axis(a,b),yaw=-Math.atan2(v[1],v[0]),len=length(a,b)
   const n=Math.round(len/.135)
   for(const y of door?[.154,.94,1.75]:[.27,1.58])bar(a,b,y,door ? .074:.056,.058,iron)
   for(let i=1;i<n;i++){
     const p=along(a,v,len*i/n)
     part(p,.95,.028,door?1.60:1.68,.028,i%5?iron:lit,yaw)
   }
 }
 for(const [a,b,n] of spans){
   const v=axis(a,b),step=length(a,b)/n
   for(let i=0;i<n;i++){
     const p=along(a,v,i*step)
     post(p,v,i===0&&a!==corner ? .132:.082,i===0&&a!==corner?1.92:1.82)
     grille(p,along(a,v,(i+1)*step),false)
   }
   if(b!==corner)post(b,v,.082,1.82)
 }
 // Open inward along the hinge line. No path or ticketing geometry inside.
 const v=axis(hinge,leaf),yaw=-Math.atan2(v[1],v[0]),root=along(hinge,v,.115)
 grille(root,leaf,true)
 for(const p of [root,leaf])part(p,.95,.068,1.68,.068,lit,yaw)
 for(const y of [.33,1.53])part(along(hinge,v,.084),y,.078,.143,.073,dark,yaw)
 part(leaf,.99,.113,.22,.088,dark,yaw)
 const grip=along(leaf,normal,-.096)
 part(grip,.99,.031,.242,.033,0x94a2a0,yaw)
 for(const y of [.886,1.094])part(along(leaf,normal,-.058),y,.031,.032,.075,lit,yaw)
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.57,metalness:.22}),parts.length)
 const obj=new T.Object3D(),tone=new T.Color()
 parts.forEach(([x,y,z,w,h,d,color,r],i)=>{
   obj.position.set(x,y,z);obj.rotation.y=r;obj.scale.set(w,h,d);obj.updateMatrix()
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,tone.set(color))
 })
 mesh.name='Zoo 5176353587 · steel'
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}

function paving(scene){
 const positions=[],colors=[],indices=[],tone=new T.Color()
 // The cut at the gate follows both incident fence segments. The opposite
 // end is perpendicular to way 533578602 at its junction with the track.
 function point(u,d,h,tint){
   const a=edge(u),b=along(track,normal,u)
   positions.push(a[0]-gate[0]+(b[0]-a[0])*d/depth,h,a[1]-gate[1]+(b[1]-a[1])*d/depth)
   colors.push(tone.r*tint,tone.g*tint,tone.b*tint)
 }
 function slab(l,r,a,b,color,y,bevel){
   tone.set(color)
   const base=positions.length/3
   for(const [s,h,k] of [[0,-.032,.44],[0,y-bevel,.69],[bevel,y,1]]){
     point(l+s,a+s,h,k);point(r-s,a+s,h,k);point(r-s,b-s,h,k);point(l+s,b-s,h,k)
   }
   for(let row=0;row<2;row++)for(let k=0;k<4;k++){
     const p=base+row*4+k,q=base+row*4+(k+1)%4
     indices.push(p,q,p+4,q,q+4,p+4)
   }
   indices.push(base+8,base+10,base+9,base+8,base+11,base+10)
 }
 // A recessed bed fills the joints. Split the end exactly at the gate pin.
 for(const side of [-1,1])slab(Math.min(0,side*half),Math.max(0,side*half),0,depth,0x635d50,.016,.003)
 const palette=[0xb3aca0,0xbfb7a8,0xa79f91,0xbcb6aa,0xaea99e]
 for(let i=0;i<32;i++){
   const row=i%2?[-.7,-.525,-.175,.175,.525,.7]:[-.7,-.35,0,.35,.7]
   for(let k=1;k<row.length;k++)slab(row[k-1]+.0025,row[k]-.0025,i*depth/32+.0025,
     (i+1)*depth/32-.0025,palette[(i*17+k*k+3*k*i)%5],.025,.006)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeVertexNormals()
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 metres;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n metres=(modelMatrix*vec4(position,1.)).xz;')
   s.fragmentShader='varying vec2 metres;\n'+s.fragmentShader
   bindStreetLight(s,scene,true)
 }
 const mesh=new T.Mesh(g,material)
 mesh.receiveShadow=true
 mesh.name='Zoo 533578602 · exterior paving'
 return mesh
}

export function createGate22(scene){
 let group
 function dispose(){
   if(!group)return
   scene.remove(group)
   for(const m of group.children){m.dispose?.();m.material.dispose();m.geometry.dispose()}
   group=null
 }
 function update(x,z){
   if(Math.hypot(x-gate[0],z-gate[1])>170){if(group)dispose();return}
   if(group)return
   group=new T.Group()
   group.name='Zoo · public side'
   group.position.set(gate[0],level,gate[1])
   group.add(steel(),paving(scene))
   scene.add(group)
 }
 update.dispose=dispose
 return update
}
