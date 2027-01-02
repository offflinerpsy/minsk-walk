// A local shelter study. Names and line numbers are from the offline extract.
// The display contains no departures, commercial posters or fake timetable.
import * as T from 'three'
import {ground} from '../../../src/geo.js'
import {local,toWorld,stationFrame} from './stopMotion18.js'
const steel=0x4c5960,iron=0x263236,silver=0xbcc6c3,white=0xf3f4ee
const timber=[0x8f4f2e,0x784124,0xa45d35,0x995638]
const frame=0x153f65
function atlas(r){
 if(typeof document==='undefined')return null
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const g=c.getContext('2d')
 g.textBaseline='middle';g.textAlign='center'
 function fill(col,x,y,w,h){g.fillStyle=col;g.fillRect(x,y,w,h)}
 function text(msg,x,y,px,limit,col='#faf9f0'){
  g.fillStyle=col;g.font='700 '+px+'px system-ui,sans-serif';g.fillText(msg,x,y,limit)
 }
 fill('#174c81',0,0,1024,512)
 // High-contrast bus silhouette in a white field.
 fill('#f6f8ef',18,20,230,257)
 g.fillStyle='#222931';g.beginPath();g.roundRect(42,99,175,84,12);g.fill()
 for(let j=0;j<6;j++)fill('#f6f8ef',51+j*27,109,21,30)
 for(const x of [78,180]){
  g.fillStyle='#f6f8ef';g.beginPath();g.arc(x,183,21,0,Math.PI*2);g.fill()
  g.fillStyle='#222931';g.beginPath();g.arc(x,183,17,0,Math.PI*2);g.fill()
 }
 text(r.ref,132,383,116,222)
 // Boards face the pavement and the passengers. The small route panel only
 // describes the service that was checked, not all routes at this stop.
 text(r.name.toUpperCase(),645,68,80,707)
 fill('#fffcef',275,148,749,364)
 fill('#efad24',275,148,749,16)
 fill('#e7eeed',310,199,166,266)
 text(r.ref,393,329,102,150,'#152c3b')
 text(r.name,759,235,50,475,'#152c3b')
 fill('#175687',527,320,435,8)
 g.fillStyle='#175687';g.beginPath();g.moveTo(965,324);g.lineTo(932,301);g.lineTo(932,347);g.fill()
 text(r.to,748,399,47,484,'#183945')
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}
export function createShelter(r){
 const site=new T.Group(),base=stationFrame(r)
 site.name='Stop '+r.id
 site.position.set(base.x,base.y,base.z);site.rotation.y=base.yaw
 const geometry=new T.BoxGeometry(1,1,1),opaque=new T.MeshPhongMaterial({shininess:23})
 const glass=new T.MeshPhongMaterial({color:0x9cc5c9,transparent:true,opacity:.31,depthWrite:false,shininess:115})
 const batch=[[],[]],pose=new T.Object3D()
 function box(color,x,y,z,w,h,d,angle=0,clear=0){
  pose.position.set(x,y,z);pose.rotation.set(angle,0,0);pose.scale.set(w,h,d);pose.updateMatrix()
  batch[clear].push([pose.matrix.clone(),color])
 }
 const [A,L]=local(r,r.sx,r.sz)
 const height=(a,l)=>ground(...toWorld(r,r.at+a,l))+.125-base.y
 const Y=height(A,L)
 const rear=L+.70,front=L-.69
 const signs=[],texture=atlas(r)
 const label=new T.MeshBasicMaterial({map:texture,color:texture?0xffffff:frame,toneMapped:false})
 function panel(x,y,z,w,h,u,v,du,dv,rotation){
  const g=new T.PlaneGeometry(w,h),uv=g.getAttribute('uv')
  for(let i=0;i<4;i++)uv.setXY(i,(u+uv.getX(i)*du)/1024,1-(v+dv-uv.getY(i)*dv)/512)
  const m=new T.Mesh(g,label)
  m.rotation.y=rotation;m.position.set(x,y,z);site.add(m);signs.push(m)
 }
 // Four rear posts. Covers and baseplates follow the measured slab height.
 function post(x,z,top,w){
  const bottom=height(x,z)
  box(steel,x,(top+bottom)/2,z,w,top-bottom+.02,w)
  box(iron,x,bottom+.025,z,w*2.38,.05,w*2.38)
  box(silver,x,bottom+.14,z,w+.022,.22,w+.022)
 }
 for(const dx of [-2.31,-.77,.77,2.31])post(A+dx,rear,Y+2.43,.071)
 for(const s of [-1,1]){
  const x=A+2.31*s
  post(x,L+.03,Y+2.55,.066)
  for(const h of [.24,2.23])box(iron,x,Y+h,L+.37,.056,.065,.69)
  box(0xa1b3ba,x,Y+1.24,L+.37,.018,1.93,.59,0,1)
  for(const h of [.84,1.01])box(white,x,Y+h,L+.37,.024,.039,.62)
 }
 for(const dx of [-1.54,0,1.54]){
  box(0x91abad,A+dx,Y+1.245,rear,1.461,1.97,.018,0,1)
  for(const h of [.87,1.044])box(white,A+dx,Y+h,rear,1.47,.033,.021)
 }
 for(const h of [.237,2.23])box(iron,A,Y+h,rear,4.64,.067,.063)
 // Segmented barrel canopy, edge rails and a warm translucent undersurface.
 const arc=i=>{const t=i/4;return [Y+2.37+.193*(1-t*t),L+t*.795]}
 for(let i=-4;i<4;i++){
  const [a,b]=arc(i),[c,d]=arc(i+1),w=Math.hypot(a-c,b-d),theta=Math.atan2(a-c,d-b)
  box(0xd0c8b7,A,(a+c)/2,(b+d)/2,4.79,.031,w+.005,theta)
  for(const u of [-2.355,-.785,.785,2.355])box(steel,A+u,(a+c)/2,(b+d)/2,.042,.082,w+.01,theta)
 }
 for(const s of [-1,1])box(iron,A,Y+2.37,L+.785*s,4.79,.106,.054)
 // Five slats plus a short backrest. Gaps and end fasteners remain visible.
 for(const dx of [-1.59,-.48,.52]){
  const x=A+dx,bottom=height(x,L+.31)
  box(iron,x,(bottom+Y+.431)/2,L+.31,.071,Y+.431-bottom,.073)
  box(iron,x,Y+.409,L+.31,.08,.048,.45)
  box(steel,x,Y+.681,L+.58,.047,.64,.04)
 }
 for(let j=0;j<7;j++){
  const h=j<5?.47:.755+.132*(j-5),l=j<5?L+.116+j*.093:L+.535
  box(timber[j%4],A-.54,Y+h,l,2.61,j<5?.055:.114,j<5?.079:.047)
  for(const dx of [-1.59,.52])box(steel,A+dx,Y+h+(j<5?.029:0),l-(j<5?0:.026),.021,.008,.02)
 }
 // Stop placard and a route diagram. Plane fronts point towards the street.
 box(iron,A,Y+2.17,front,3.01,.465,.065)
 panel(A,Y+2.17,front-.034,2.965,.436,278,0,744,140,Math.PI)
 box(steel,A+1.55,Y+1.52,rear-.075,1.23,.66,.05)
 panel(A+1.55,Y+1.52,rear-.103,1.185,.607,277,149,747,360,Math.PI)
 const poleX=A+6.51,poleZ=L+.44,H=height(poleX,poleZ)
 post(poleX,poleZ,H+3.13,.078)
 box(white,poleX,H+2.815,poleZ,.052,1.051,.564)
 for(const s of [-1,1])panel(poleX+.027*s,H+2.815,poleZ,.539,1.021,0,0,266,512,s*Math.PI/2)
 // Waste bin open at the top, inset dark liner.
 const q=A-2.97,l=L+.48,y=height(q,l)
 for(const s of [-1,1]){
  box(iron,q+s*.203,y+.397,l,.042,.78,.446)
  box(steel,q,y+.397,l+s*.203,.38,.78,.042)
 }
 box(0x1a2120,q,y+.695,l,.379,.014,.38)
 for(let j=0;j<6;j++)box(timber[j%4],q-.14+j*.056,y+.398,l-.232,.044,.592,.02)
 const parts=[]
 for(let j=0;j<2;j++){
   const rows=batch[j],m=new T.InstancedMesh(geometry,j?glass:opaque,rows.length)
   m.name=j?'Shelter glass':'Shelter frame and furniture'
   m.castShadow=m.receiveShadow=!j
   rows.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(c))})
   m.computeBoundingSphere();site.add(m);parts.push(m)
 }
 return {group:site,dispose(){
  site.removeFromParent()
  for(const mesh of parts)mesh.dispose()
  for(const mesh of signs)mesh.geometry.dispose()
  texture?.dispose();label.dispose();opaque.dispose();glass.dispose();geometry.dispose()
 }}
}
