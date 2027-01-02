import * as T from 'three'
import {ground,R} from '../../../src/geo.js'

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

export function createFurniture(scene,access){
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
  clear();count=0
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
  const lamps=[]
  for(const s of inv.segments){
   if(s.d<19)continue
   const {u,v,w}=s,n=Math.max(1,Math.round(s.d/(w>8?31:38)))
   for(let j=0;j<n;j++){
    const t=(j+.5)*s.d/n,a=s.x+t*u,b=s.z+t*v
    if(Math.hypot(a-x,b-z)>275||Math.max(Math.abs(a),Math.abs(b))<R+3)continue
    for(const sign of w>8?[1,-1]:[j%2?1:-1]){
     const l=w/2+.6,X=a-sign*v*l,Z=b+sign*u*l
     if(inv.paved(X,Z,.32)||lamps.some(([p,q])=>Math.hypot(p-X,q-Z)<17)||
        inv.markers.some(m=>Math.hypot(m.x-X,m.z-Z)<5))continue
     lamps.push([X,Z])
     const base=ground(X,Z)+.115,H=w>8?8.8:6.7,sway=w>8?2.4:1.65,top=base+H
     item(mast,0x586568,X,base+H*.5,Z,.169,H,.169)
     item(mast,0x313f41,X,base+.29,Z,.29,.62,.29)
     item(mast,0xb4bab2,X,base+.655,Z,.177,.10,.177)
     const dir=new T.Vector3(sign*v*sway,.65,-sign*u*sway)
     const dx=dir.x,dz=dir.z,length=dir.length()
     item(mast,0x677679,X+dx*.5,top+.28,Z+dz*.5,.092,length+.08,.092,dir.normalize())
     const yaw=Math.atan2(v,-u)
     item(box,0x485263,X+dx,top+.62,Z+dz,.395,.135,.94,yaw)
     item(bulb,0xfff4d2,X+dx,top+.554,Z+dz,.34,.115,.86,yaw)
    }
   }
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
   const id=Math.floor(x/100)+','+Math.floor(z/100)
   if(id!==last){last=id;generate(x,z)}
   lamp.color.setHex(sun===2?0xffe6a3:sun===1?0xffdda0:0xbabdb6)
   return count
 }
 update.dispose=()=>{clear();scene.remove(group);print.map.dispose();for(const r of [box,mast,bulb,round,cone,band,panel,bike,lamp,metal,print])r.dispose()}
 return update
}
