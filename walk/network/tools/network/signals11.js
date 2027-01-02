import {controls22,hasCycle22,legs22,lanes22,stencil22} from './cycle22.js'
import {laneSection20,laneMarks20} from './crossing20.js'
import * as T from 'three'
import {ground,R} from '../../../src/geo.js'
import {streetWidths} from './stripe-mesh.js'

// OSM signal nodes often lie on the axis. Find the edge of all road ribbons.
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n))
const outside=(x,z)=>Math.max(Math.abs(x),Math.abs(z))>R+2
const cell=n=>Math.floor(n/100)
function project(x,z,s){
 const k=clamp((x-s.x)*s.u+(z-s.z)*s.v,0,s.d)
 const a=s.x+s.u*k,b=s.z+s.v*k
 return {x:a,z:b,r:Math.hypot(x-a,z-b),s}
}
export function inventory(map){
 const bins=new Map(),segments=[],markers=[],crossings=[]
 for(const [name,w] of streetWidths)for(const line of map.base[name]||[])for(let i=1;i<line.length;i++){
  const [x,z]=line[i-1],[a,b]=line[i],d=Math.hypot(a-x,b-z)
  if(d<.1||(!outside(x,z)&&!outside(a,b)))continue
  const s={x,z,d,u:(a-x)/d,v:(b-z)/d,w}
  segments.push(s)
  for(let j=cell(Math.min(x,a)-32);j<=cell(Math.max(x,a)+32);j++)
   for(let k=cell(Math.min(z,b)-32);k<=cell(Math.max(z,b)+32);k++){
    const id=j+','+k
    if(!bins.has(id))bins.set(id,[])
    bins.get(id).push(s)
   }
 }
 const near=(x,z)=>bins.get(cell(x)+','+cell(z))||[]
 const paved=(x,z,margin=0)=>near(x,z).some(s=>project(x,z,s).r<s.w/2+margin)
 function place({x,z,s},ped,offset,bicycle=false){
  for(const sign of [1,-1]){
   const {u,v,w}=s
   for(let h=w/2+.62;h<=w/2+5;h+=.45){
    const a=x+sign*(u*offset-v*h),b=z+sign*(v*offset+u*h)
    if(!outside(a,b)||paved(a,b,.45))continue
    if(!markers.some(m=>Math.hypot(a-m.x,b-m.z)<3.2))
     markers.push({x:a,z:b,u:u*sign,v:v*sign,ped,bicycle,phase:Math.abs(u)>.707?0:1})
    break
   }
  }
 }
 const site=hasCycle22(map.marked)&&controls22(near,project,paved)
 if(site){markers.push(...site.markers);crossings.push(...site.crossings)}
 for(const layer of ['zebra','bikeCrossings','bikeDesignatedCrossings','unmarked']){
  for(const {id,points,tags={}} of map.marked?.[layer]||[]){
   if(site&&legs22.includes(id))continue
   if(tags.bridge==='yes'||tags.tunnel==='yes')continue
   const [x,z]=points[0],[a,b]=points.at(-1)
   const d=Math.hypot(a-x,b-z)
   if(!outside(x,z)||d<.1)continue
   const seen=[]
   for(let k=0;k<=d;k+=1.25){
    const xx=x+(a-x)*k/d,zz=z+(b-z)*k/d
    for(const s of near(xx,zz)){
     if(Math.abs((a-x)*s.u+(b-z)*s.v)>.7*d)continue
     const q=project(xx,zz,s)
     if(q.r>1.05||seen.some(t=>Math.hypot(t.x-q.x,t.z-q.z)<4.5))continue
     seen.push(q);crossings.push(q)
     if(tags.crossing==='traffic_signals')place(q,true,clamp((parseFloat(tags.width)||3.6)/2+.75,2.3,5),layer.startsWith('bike'))
    }
   }
  }
 }
 for(const [x,z] of map.signals||[]){
  if(!outside(x,z)||markers.some(m=>Math.hypot(m.x-x,m.z-z)<11))continue
  const hit=near(x,z).map(s=>project(x,z,s)).sort((a,b)=>a.r-b.r)[0]
  if(hit&&hit.r<hit.s.w/2+2)place(hit,false,2.8)
 }
 return {segments,markers,crossings,paved,near}
}
// Showcase simulation, deliberately independent of real-world controllers.
export function aspect(t,axis,ped=false){
 const p=(t+axis*16)%32
 if(ped)return p>=17&&p<27?2:0
 return p<12?2:p<15?1:0
}

function roadPaint(inv,cx,cz){
 const positions=[]
 const local=inv.crossings.filter(p=>Math.hypot(p.x-cx,p.z-cz)<400)
 function paint(x,z,u,v,half,side){
  for(const [i,j] of [[-1,1],[1,1],[-1,-1],[-1,-1],[1,1],[1,-1]]){
   const a=x+i*half*u-j*side*v,b=z+i*half*v+j*side*u
   positions.push(a,ground(a,b)+.021,b)
  }
 }
 // Break the centre line near crossings and where other carriageways meet.
 for(const s of inv.segments){
  if(s.w<7||project(cx,cz,s).r>335)continue
  const {u,v,w}=s
  const section=laneSection20(s)
  for(let d=4.4;d<s.d-3;d+=8){
   const x=s.x+d*u,z=s.z+d*v
   if(!outside(x,z)||local.some(q=>Math.hypot(x-q.x,z-q.z)<5.5))continue
   if(inv.near(x,z).some(q=>q!==s&&Math.abs(q.u*u+q.v*v)<.94&&project(x,z,q).r<q.w/2+2))continue
   if(section&&Math.abs(d-section.at)<42){
    laneMarks20(section,d,(offset,half,side,along=0)=>{
     paint(x-offset*v+u*along,z+offset*u+v*along,u,v,half,side)
    })
    continue
   }
   if(lanes22(s)){
    for(const t of [-w/6,w/6])paint(x-t*v,z+t*u,u,v,1.35,.07)
    continue
   }
   paint(x,z,u,v,1.35,.08)
   if(w===13)for(const t of [-3.24,3.24])paint(x-t*v,z+t*u,u,v,1.35,.07)
  }
 }
 for(const q of local){
  if(q.control22){
   const {u,v,w}=q.s
   paint(q.x-4.3*u,q.z-4.3*v,u,v,.17,w/2-.31)
   continue
  }
  if(!inv.markers.some(m=>m.ped&&Math.hypot(m.x-q.x,m.z-q.z)<9))continue
  const {u,v,w}=q.s
  for(const i of [-1,1]){
   const x=q.x+i*(u*4.1+v*w*.25),z=q.z+i*(v*4.1-u*w*.25)
   if([1,-1].every(j=>inv.paved(x-j*v*(w*.25-.2),z+j*u*(w*.25-.2))))paint(x,z,u,v,.16,w*.25-.23)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.computeVertexNormals()
 return geo
}
const bright=[0xff3325,0xffb811,0x35ff96],unlit=[0x471a16,0x45331a,0x103129]
export function createSignals(scene,map){
 const base=new T.MeshStandardMaterial({roughness:.75,metalness:.18})
 const led=new T.MeshBasicMaterial({toneMapped:false})
 led.onBeforeCompile=stencil22
 const white=new T.MeshLambertMaterial({color:0xeeeae1,side:T.DoubleSide})
 const box=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,10),disc=new T.CircleGeometry(.5,18)
 const group=new T.Group(),pose=new T.Object3D(),color=new T.Color()
 group.name='District traffic signals & lane markings';scene.add(group)
 let last,inv,count=0,lamps,lights,step
 function clear(){
  for(const m of group.children){
   if(m.isInstancedMesh)m.dispose()
   else m.geometry.dispose()
  }
  group.clear()
 }
 function render(x,z){
  clear();step=undefined;lamps=[];lights=null;count=0
  if(Math.max(Math.abs(x),Math.abs(z))<R-400)return
  inv??=inventory(map)
  const items=inv.markers.filter(m=>Math.hypot(x-m.x,z-m.z)<310)
  count=items.length
  const dash=new T.Mesh(roadPaint(inv,x,z),white)
  dash.receiveShadow=true;group.add(dash)
  if(!count)return
  const pieces=new Map([[box,[]],[pole,[]],[disc,[]]])
  for(const m of items){
   const y=ground(m.x,m.z)+.119
   function part(geom,h,w,l,d,c,a=0,b=1,front=0,shift=0){
    pose.position.set(m.x+front*a+shift*b,y+h,m.z+front*b-shift*a)
    pose.rotation.set(0,Math.atan2(a,b),0)
    pose.scale.set(w,l,d);pose.updateMatrix()
    pieces.get(geom).push([pose.matrix.clone(),c])
   }
   part(pole,1.75,.102,3.6,.102,0x747d7c)
   part(pole,.23,.18,.5,.18,0x282f32)
   part(pole,.52,.135,.11,.135,0xc9c9bc)
   function head(a,b,h,ped){
    const n=ped?2:3,l=ped?.51:1.01,w=ped?.30:.40,step=ped?.23:.31
    part(box,h,w,l,.186,0xcacbc5,a,b,.12)
    part(box,h,w-.035,l-.035,.197,0x192123,a,b,.132)
    for(let j=0;j<n;j++){
     const index=ped?j*2:j,hh=h+step*((n-1)/2-j)
     part(box,hh+step*.415,w*.78,.027,.20,0x202629,a,b,.31)
     if(m.control22&&ped){
      part(box,hh,.213,.207,.015,0x0d1114,a,b,.237)
      part(disc,hh,.196,.196,j+2,0xffffff,a,b,.249)
     }else part(disc,hh,step*.73,step*.73,1,0xffffff,a,b,.237)
     lamps.push([m.phase,ped,index])
    }
   }
   head(-m.u,-m.v,3.11,false)
   if(m.control22){
    head(...m.across,2.05,true)
    const [a,b]=m.button
    part(pole,.19,.226,.4,.226,0x41494c)
    part(pole,.411,.193,.039,.193,0xb5b5a6)
    part(box,1.06,.176,.265,.155,0xfeb522,a,b,.118)
    part(box,1.055,.124,.147,.022,0x20292b,a,b,.203)
    part(box,1.054,.081,.083,.019,0xc6cfc5,a,b,.222)
    part(box,1.157,.091,.014,.012,0x242421,a,b,.20)
   }else if(m.ped){
    head(m.v,-m.u,2.07,true)
    part(box,1.08,.14,.22,.15,0xffb515,m.v,-m.u,.09)
    part(box,1.09,.078,.08,.02,0x172526,m.v,-m.u,.17)
   }
  }
  for(const [geo,parts] of pieces){
   const mesh=new T.InstancedMesh(geo,geo===disc?led:base,parts.length)
   if(geo===disc)lights=mesh
   else mesh.castShadow=mesh.receiveShadow=true
   parts.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,color.setHex(c))})
   mesh.computeBoundingSphere();group.add(mesh)
  }
 }
 function update(x,z,time){
  const id=cell(x)+','+cell(z)
  if(last!==id){last=id;render(x,z)}
  if(lights&&step!==Math.floor(time)){
   step=Math.floor(time)
   lamps.forEach(([phase,ped,index],i)=>lights.setColorAt(i,color.setHex((aspect(time,phase,ped)===index?bright:unlit)[index])))
   lights.instanceColor.needsUpdate=true
  }
  return count
 }
 update.inventory=()=>inv??=inventory(map)
 update.dispose=()=>{clear();scene.remove(group);for(const r of [box,pole,disc,base,white,led])r.dispose()}
 return update
}
