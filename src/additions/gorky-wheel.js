// Public-ground reconstruction only. Dimensions other than the tagged overall height
// and cabin spacing are image-based estimates; the ride is intentionally parked.
import * as T from 'three'
import {ground} from '../geo.js'
import {center,worldAt,yaw,guard} from '../wheelGround.js'
const iv=0xf0eee0, yellow=0xe2aa38, red=0xbd4b33, iron=0x647478, blue=0x66828b
const up=new T.Vector3(0,1,0),cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,6), drum=new T.CylinderGeometry(1,1,1,20)
const paint=new Map()
function mesh(g,geo,col,x,y,z,sx,sy,sz,name=''){
 if(!paint.has(col))paint.set(col,new T.MeshStandardMaterial({color:col}))
 const m=new T.Mesh(geo,paint.get(col));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.name=name;g.add(m);return m
}
function rod(g,C,a,b,r){
 const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
 const m=mesh(g,tube,C,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,d.length(),r)
 m.quaternion.setFromUnitVectors(up,d.normalize());return m
}
const lowerYellow=new T.CylinderGeometry(1.05,.55,.8,6,1,false,-Math.PI/2,Math.PI),lowerRed=new T.CylinderGeometry(1.05,.55,.8,6,1,false,Math.PI/2,Math.PI),roof=new T.CylinderGeometry(.42,1.07,.28,12)
const hc=28,R=25.7,N=36
const rotorPlanes=[-1.15,1.15],seatRadius=.46
const at=(i,r,z)=>[Math.sin(i*2*Math.PI/N)*r,hc+Math.cos(i*2*Math.PI/N)*r,z]
export function wheel(){
 const g=new T.Group();g.name='Gorky Wheel / parked';g.position.set(center[0],0,center[1]);g.rotation.y=yaw
 const base=ground(...center),y=(u,v)=>ground(...worldAt(u,v))-base
 // Twin outer rails, inward-spiked polygon ring and crossed radial ties.
 for(let i=0;i<N;i++){
  for(const z of rotorPlanes){
   rod(g,red,at(i,R,z),at(i+1,R,z),.13)
   rod(g,iv,at(i,R,z),at(i,15.4,z),.09)
   rod(g,iv,at(i,R,z),at(i+.5,22.5,z),.083)
   rod(g,iv,at(i+.5,22.5,z),at(i+1,R,z),.083)
   rod(g,yellow,at(i,15.4,z),at(i+1,15.4,z),.10)
   rod(g,iv,at(i,15.4,z),at(i+(i%2?1:-1),seatRadius,z),.095).name='rotor inner tie '+i+' '+z
  }
  rod(g,red,at(i,R,-1.35),at(i,R,1.35),.13)
  rod(g,iv,at(i,R,-1.15),at(i+1,R,1.15),.075)
  const [x,top]=at(i,R,0),closed=i%9!==0
  mesh(g,lowerYellow,yellow,x,top-1.68,0,1,1,1,'cabin-'+i)
  mesh(g,lowerRed,red,x,top-1.68,0,1,1,1)
  // The June and September 2026 ground photographs show divided warm body
  // panels and thin off-white window frames, not alternating solid tubs.
  for(const side of [-1,1]){
   for(const z of [-.65,.65])rod(g,iv,[x+.76*side,top-1.29,z],[x+.66*side,top-.49,z],.038)
   rod(g,iv,[x+.66*side,top-.49,-.65],[x+.66*side,top-.49,.65],.045)
  }
  for(const z of [-.82,.82])for(const a of [-.52,.52])
   rod(g,yellow,[x+a,top-1.3,z],[x,top,z*.53],.055)
  if(closed)mesh(g,roof,iv,x,top-.4,0,1,1,1)
 }
 for(const z of [-4.5,4.5]){
  const hub=mesh(g,drum,yellow,0,hc,z,2.1,.55,2.1);hub.rotation.x=Math.PI/2
  for(const i of [-1,1]){
   const u=i*9,v=z*1.35
   mesh(g,cube,0xb6b4a6,u,y(u,v)+.23,v,1.75,.5,1.7)
   rod(g,iv,[u,y(u,v)+.34,v],[0,hc,z],.46)
  }
  for(const h of [6.5,13,19]){const a=9*(1-h/hc),v=z*(1.35-.35*h/hc);rod(g,iv,[-a,h,v],[a,h,v],.22)}
 }
 // Extend the existing front end just into the back of the visible plate.
 // The +Z end is hidden behind its unchanged face; this seat size is an
 // approximation, not a photographed internal fastening or new mechanism.
 rod(g,iron,[0,hc,-5],[0,hc,5.06],.55).name='central shaft'
 // botfor (from below) and the external oblique reference (view 6): the
 // spokes close at the axis, with layered joins rather than floating ends.
 // Two short connection cheeks are a silhouette approximation, not a survey.
 // Keep the real-world bearing detail and drive unmodelled.
 for(const z of rotorPlanes){
  const cheek=mesh(g,drum,iv,0,hc,z,.88,.32,.88,'rotor connection cheek '+z)
  cheek.rotation.x=Math.PI/2
 }
 // 2026-08-08 publisher storyboard, 05:20 and 05:30: a red oval plaque on
 // the visible +Z front. The rear is not shown; do not mirror it or guess lettering.
 const cap=mesh(g,drum,red,0,hc,5.11,3.05,.16,1.23,'2026 front axle plaque');cap.rotation.x=Math.PI/2
 // Rail posts and rails conform independently to the ground. The public path stays outside.
 const [U,V]=guard, corners=[[-U,-V],[U,-V],[U,V],[-U,V]]
 for(let j=0;j<4;j++){const a=corners[j],b=corners[(j+1)%4],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.8)
 for(let k=0;k<n;k++){
  let u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n,u2=u+(b[0]-a[0])/n,v2=v+(b[1]-a[1])/n
  rod(g,blue,[u,y(u,v)-.08,v],[u,y(u,v)+1.18,v],.052).name=j===2 ? "public-facing fence post" : "perimeter fence post"
  for(const h of [.23,1.06])rod(g,blue,[u,y(u,v)+h,v],[u2,y(u2,v2)+h,v2],.043)
  // Reference: Gruszecki (2010) and Vitaly Kisterny (published 2021): on
  // the front, groups of diagonal rods meet low on each panel. Only the
  // documented front is restyled; the rear design is not documented.
  if(j===2){
   for(let f of [0,.25,.75,1]){
    const top=u+(u2-u)*f,bot=(u+u2)/2
    rod(g,blue,[bot,y(bot,v)+.23,v],[top,y(top,v)+1.06,v],.031).name='public-facing fence fan'
   }
  }else for(let f of [.25,.5,.75]){const u3=u+(u2-u)*f,v3=v+(v2-v)*f;rod(g,blue,[u3,y(u3,v3)+.23,v3],[u3,y(u3,v3)+1.06,v3],.027)}
 }}
 // The photographed central coloured panel is a landmark, not an entrance.
 const panel=mesh(g,cube,red,0,y(0,V)+.78,V+.06,2.65,1.55,.10,'front boundary-panel')
 mesh(g,cube,yellow,0,panel.position.y+.37,V+.119,2.2,.18,.019,'boundary panel colour band')
 return g
}
export const gorkyWheel={id:'gorky-wheel',skip:[],make:wheel,view:[1190,448,62,...center,23,1159.2,397.7,28]}
