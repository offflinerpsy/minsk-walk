import * as T from 'three'
import {ground,R,inside} from '../../../src/geo.js'
import vegetation from '../../data/green11.json' with {type:'json'}
import {createPuddles} from './puddle12.js'
import {streetLight} from './light12.js'
import {bikeFeatures} from './bike11.js'

// Procedural boards, no map tiles or street photographs.
function boards(){
 const c=document.createElement('canvas')
 c.width=512;c.height=256
 const g=c.getContext('2d')
 function line(points,w){
  g.lineWidth=w;g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.stroke()
 }
 g.fillStyle='#ffffee';g.fillRect(0,0,256,256)
 g.fillStyle='#1450b1';g.fillRect(6,6,244,244)
 g.fillStyle='#fff';g.beginPath();g.moveTo(128,16);g.lineTo(240,219);g.lineTo(16,219);g.fill()
 g.lineCap='round';g.strokeStyle=g.fillStyle='#12191f'
 for(let i=0;i<5;i++)g.fillRect(38+i*38,198,26,10)
 line([[143,110],[120,147],[98,163],[87,189]],13)
 line([[119,147],[134,165],[158,184]],13)
 line([[165,145],[143,129],[139,111],[117,119],[104,137]],9)
 g.beginPath();g.arc(151,89,12,0,Math.PI*2);g.fill()
 g.translate(256,0)
 g.fillStyle='#fff';g.beginPath();g.arc(128,128,128,0,7);g.fill()
 g.fillStyle='#165db4';g.beginPath();g.arc(128,128,122,0,7);g.fill()
 g.strokeStyle='#fff'
 for(const x of [69,187]){g.lineWidth=10;g.beginPath();g.arc(x,151,36,0,7);g.stroke()}
 line([[69,151],[110,103],[169,103],[127,151],[69,151]],10)
 line([[127,151],[99,81],[86,81],[113,81]],9)
 line([[187,151],[159,72],[183,72]],10)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 return tex
}

// Build the small, fixed exclusion index only once per district inventory.
// A capsule goes into every crossed bin, including its clearance at both ends.
function obstacles(inv,map){
 const bins=new Map()
 function add(x,z,a,b,r){
  const dx=a-x,dz=b-z,len=dx*dx+dz*dz
  const hit=(u,v)=>{
   const t=len?T.MathUtils.clamp(((u-x)*dx+(v-z)*dz)/len,0,1):0
   return (x+dx*t-u)**2+(z+dz*t-v)**2<r*r
  }
  for(let i=Math.floor((Math.min(x,a)-r)/100);i<=Math.floor((Math.max(x,a)+r)/100);i++)
   for(let j=Math.floor((Math.min(z,b)-r)/100);j<=Math.floor((Math.max(z,b)+r)/100);j++){
    const key=i+','+j
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(hit)
   }
 }
 for(const {x,z} of inv.markers)add(x,z,x,z,5)
 for(const {x,z,s} of inv.crossings)add(x,z,x,z,s.w/2+1.6)
 function line(points,r){
  for(let n=1;n<points.length;n++)add(...points[n-1],...points[n],r)
 }
 for(const p of map?.base?.river||[])line(p,3.85)
 for(const {points,width} of bikeFeatures(map?.marked))line(points,width/2+.35)
 for(const key of ['zebra','unmarked','bikeCrossings','bikeDesignatedCrossings']){
  for(const {points,tags={}} of map?.marked?.[key]||[]){
   if(tags.bridge==='yes'||tags.tunnel==='yes')continue
   line(points,T.MathUtils.clamp(parseFloat(tags.width)||3.6,1,8)/2+.4)
  }
 }
 const lakes=(map?.base?.lake||[]).map(p=>p.flat())
 return (x,z)=>bins.get(Math.floor(x/100)+','+Math.floor(z/100))?.some(hit=>hit(x,z))||
   lakes.some(r=>inside(x,z,r))
}

// Decode the same half-metre trunk positions as green11. Cache only the
// vegetation cells needed for this layout and check across their seams too.
function trunkAt(cache,x,z){
 const side=vegetation.cell
 for(let i=Math.floor((x-1)/side);i<=Math.floor((x+1)/side);i++)
  for(let j=Math.floor((z-1)/side);j<=Math.floor((z+1)/side);j++){
   const id=i+','+j
   if(!vegetation.tiles[id])continue
   const data=cache[id]??=atob(vegetation.tiles[id])
   for(let k=0;k<data.length;k+=3){
    const dx=x-i*side-data.charCodeAt(k)*.5,dz=z-j*side-data.charCodeAt(k+1)*.5
    if(dx*dx+dz*dz<1)return true
   }
  }
 return false
}

function obstructed(shell,x,z){
 if(!shell)return false
 const a=Math.floor(x/300),b=Math.floor(z/300)
 for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
  const id=i+','+j
  for(const [_,u,v] of shell.trees?.tiles[id]||[])if((u*.1-x)**2+(v*.1-z)**2<1.44)return true
  for(const entry of shell.tiles[id]||[]){
   const ring=entry[4]
   if(inside(x*10,z*10,ring))return true
  }
 }
 return false
}

export function lampLayout(inv,shell,map){
 const blocked=obstacles(inv,map)
 // Only retain clearance decisions from the last window. Most fixtures
 // survive a 100 m step, and checking neighbouring house rings dominates CPU.
 let previous=new Map()
 return (x,z)=>{
  const local=new Set(),candidates=[],cache={},current=new Map()
  for(let a=x-400;a<=x+400;a+=100)for(let b=z-400;b<=z+400;b+=100)
   for(const s of inv.near(a,b))local.add(s)
  for(const s of local){
   if(s.d<19)continue
   const {u,v,w}=s,n=Math.max(1,Math.round(s.d/(w>8?31:38)))
   for(let j=0;j<n;j++){
    const t=(j+.5)*s.d/n,a=s.x+t*u,b=s.z+t*v
    for(const sign of w>8?[1,-1]:[j%2?1:-1]){
     const l=w/2+.6,X=a-sign*v*l,Z=b+sign*u*l,d=Math.hypot(X-x,Z-z)
     if(d>292||Math.max(Math.abs(X),Math.abs(Z))<R+3)continue
     const key=X+','+Z
     const skip=previous.get(key)??(inv.paved(X,Z,.4)||blocked(X,Z)||
       obstructed(shell,X,Z)||trunkAt(cache,X,Z))
     current.set(key,skip)
     if(skip)continue
     const sway=w>8?2.4:1.65,h=w>8?9.469:7.369
     candidates.push({X,Z,d,w,h,u,v,lx:X+sign*v*sway,lz:Z-sign*u*sway})
    }
   }
  }
  previous=current
  // A 17 m halo includes all rivals. Compare against *all* higher-priority
  // candidates, so a chain outside the streaming radius cannot move a pole.
  candidates.sort((a,b)=>b.w-a.w||a.X-b.X||a.Z-b.Z||a.u-b.u||a.v-b.v)
  return candidates.filter(({X,Z,d},i)=>{
   if(d>275)return false
   for(let k=0;k<i;k++)if((X-candidates[k].X)**2+(Z-candidates[k].Z)**2<17*17)return false
   return true
  })
 }
}

export function createFurniture(scene,access,shell,map){
 const pools=streetLight(scene),puddles=createPuddles(scene,shell)
 let layout,lamps=[]
 const group=new T.Group();group.name='Street lamps and crossing signs';scene.add(group)
 const box=new T.BoxGeometry(),mast=new T.CylinderGeometry(.33,.5,1,9),bulb=new T.SphereGeometry(.5,10,6)
 const panel=new T.PlaneGeometry(),cone=new T.CylinderGeometry(.16,.5,1,12),band=new T.CylinderGeometry(.44,.5,1,12)
 const metal=new T.MeshStandardMaterial({roughness:.63,metalness:.24})
 const lamp=new T.MeshBasicMaterial({toneMapped:false})
 const print=new T.MeshLambertMaterial({map:boards(),alphaTest:.52})
 const bike=panel.clone(),round=new T.CircleGeometry(.5,28)
 for(const [g,off] of [[panel,0],[bike,.5]]){
   const p=g.attributes.uv
   for(let k=0;k<p.count;k++)p.setX(k,p.getX(k)*.5+off)
 }
 const obj=new T.Object3D(),tint=new T.Color(),up=new T.Vector3(0,1,0)
 let last,count=0
 function clear(){
  for(const mesh of group.children)mesh.dispose()
  group.clear()
 }
 function generate(x,z){
  clear();count=0;lamps=[]
  if(Math.max(Math.abs(x),Math.abs(z))<R-310)return
  const inv=access()
  const pieces=new Map()
  function item(g,c,a,h,b,w,l,d,angle=0){
   if(!pieces.has(g))pieces.set(g,[])
   obj.position.set(a,h,b);obj.scale.set(w,l,d)
   if(typeof angle==='number')obj.rotation.set(0,angle,0)
   else obj.quaternion.setFromUnitVectors(up,angle)
   obj.updateMatrix()
   pieces.get(g).push([obj.matrix.clone(),c])
  }
  layout??=lampLayout(inv,shell,map)
  lamps=layout(x,z)
  for(const {X,Z,lx,lz,h} of lamps){
   const base=ground(X,Z),top=base+h-.554,H=top-base
   item(mast,0x586568,X,base+H*.5,Z,.169,H,.169)
   item(mast,0x313f41,X,base+.36,Z,.29,.74,.29)
   item(mast,0xb4bab2,X,base+.77,Z,.18,.10,.18)
   const dx=lx-X,dz=lz-Z,yaw=Math.atan2(dx,dz)
   // Two connected tubular sections. The level spigot enters the rear
   // of the head instead of cutting through its downward-facing lens.
   const dir=new T.Vector3(dx*.62,.65,dz*.62)
   item(mast,0x677679,X+dx*.31,top+.29,Z+dz*.31,.096,dir.length()+.068,.096,dir.normalize())
   dir.set(dx*.38,0,dz*.38)
   item(mast,0x677679,X+dx*.81,top+.615,Z+dz*.81,.078,dir.length()+.05,.078,dir.normalize())
   item(box,0x485263,lx,top+.62,lz,.395,.135,.94,yaw)
   item(bulb,0xfff4d2,lx,top+.554,lz,.35,.135,.85,yaw)
  }
  count=lamps.length
  for(const m of inv.markers){
   const {x:X,z:Z,u,v}=m
   if(!m.ped||Math.hypot(X-x,Z-z)>152)continue
   const y=ground(X,Z)+.12,yaw=Math.atan2(-u,-v)
   const cycle=m.bicycle
   item(mast,0x7d8582,X,y+3.93,Z,.071,.94,.071)
   if(cycle)item(round,0x747e7d,X,y+4.1,Z,.70,.70,1,yaw+Math.PI)
   else item(box,0x747e7d,X,y+4.1,Z,.70,.70,.056,yaw)
   item(cycle?bike:panel,0xffffff,X-.04*u,y+4.1,Z-.04*v,.692,.692,1,yaw)
   if(!cycle&&v>0&&Math.hypot(X+7803,Z-2496)<9){
    for(let i=0;i<3;i++){
     const a=X+u*(1.5+i*1.2),b=Z+v*(1.5+i*1.2)
     if(inv.paved(a,b,.25))continue
     const h=ground(a,b)+.139
     item(box,0x343437,a,h+.024,b,.406,.055,.406,yaw)
     item(cone,0xff5b0e,a,h+.31,b,.324,.55,.324)
     for(const t of [.37,.72]){
      const d=.324*(1-.68*t)+.024
      item(band,0xfff6e1,a,h+.035+t*.55,b,d,.077,d)
     }
    }
   }
  }
  for(const [geo,rows] of pieces){
   const mat=geo===panel||geo===bike?print:geo===bulb?lamp:metal
   const m=new T.InstancedMesh(geo,mat,rows.length)
   m.castShadow=m.receiveShadow=mat===metal
   rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,tint.setHex(color))})
   m.computeBoundingSphere();group.add(m)
  }
 }
 function update(x,z,sun){
   const a=Math.floor(x/100)*100+50,b=Math.floor(z/100)*100+50,id=a+','+b
   if(id!==last){last=id;generate(a,b)}
   pools(a,b,lamps,sun)
   puddles(x,z)
   lamp.color.setHex(sun===2?0xffe6a3:sun===1?0xffdda0:0xbabdb6)
   return count
 }
 update.dispose=()=>{puddles.dispose();pools.dispose();clear();scene.remove(group);print.map.dispose();for(const r of [box,mast,bulb,round,cone,band,panel,bike,lamp,metal,print])r.dispose()}
 return update
}
