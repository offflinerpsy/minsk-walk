// Measurements in metres. Local +Z runs southeast, parallel to the long
// glazed elevation of the star hall. See docs/minsk-planetarium.md.
import * as T from 'three'
import { ground } from '../geo.js'
import { planetariumOrigin as origin, planetariumYaw as yaw, hallCircle } from './planetarium-footprint.js'
const colors={porcelain:0xe5e5da, seam:0x9ba8a6, zinc:0xa8b2af,
  glass:0x405a5e, reveal:0x3b4849, rail:0x737e7b, slab:0xa8a59a}
const palette=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new T.MeshStandardMaterial({color})]))
const unit=new T.BoxGeometry(), tau=Math.PI*2
function put(g,geo,mat,x,y,z,sx=1,sy=1,sz=1) {const m=new T.Mesh(geo,palette[mat]);m.scale.set(sx,sy,sz);m.position.set(x,y,z);g.add(m);return m}
function box(g,mat,x,y,z,w,h,d){return put(g,unit,mat,x,y,z,w,h,d)}
function cyl(g,mat,x,y,z,r,h,rt=r){return put(g,new T.CylinderGeometry(rt,r,h,40),mat,x,y,z)}
function rod(g,mat,a,b,r) {const v=new T.Vector3(...b).sub(new T.Vector3(...a));const m=put(g,new T.CylinderGeometry(r,r,v.length(),5),mat,...a);m.position.addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m}
function dome(g,x,y,z,r,rise,mat){return put(g,new T.SphereGeometry(1,44,14,0,tau,0,Math.PI/2),mat,x,y,z,r,rise,r)}
function starHall(g){
  // Convex round hall reaches beyond the low rectangular foyer on its west side.
  box(g,'porcelain',0,1.35,16.8,9.7,3.4,33.6)
  box(g,'slab',0,-.39,16.8,9.86,1.45,33.8)
  box(g,'seam',0,3.15,16.8,10.23,.25,34.2)
  const {x:cx,z:cz,r}=hallCircle
  cyl(g,'porcelain',cx,1.76,cz,r,4.45)
  // Small vertically paired openings at the rounded drum, visible in Hurynovič's 02.
  for(let i=0;i<12;i++){const a=1.30+i*.24;for(const y of [.85,1.9,2.95]){
    const pane=box(g,'glass',cx+(r+.015)*Math.sin(a),y,cz+(r+.015)*Math.cos(a),.72,.79,.06);pane.rotation.y=a
  }}
  cyl(g,'seam',cx,4.01,cz,r+.12,.16)
  dome(g,cx,4.08,cz,r,5.85,'zinc')
  // Staggered zinc courses: read as overlapping rounded shingles at the
  // near camera. Density is a visual approximation, not a count of plates.
  // No texture/network asset. Fewer triangles than nine full toroidal rings.
  const verts=[], normal=[], vertex=(t,p,dr)=>{
    const cp=Math.cos(p),sp=Math.sin(p),ct=Math.cos(t),st=Math.sin(t)
    return [cx+(r+dr)*cp*ct,4.08+(5.85+dr)*sp,cz+(r+dr)*cp*st,cp*ct/r,sp/5.85,cp*st/r]
  }
  const tri=(A,B,C)=>{for(const [x,y,z,a,b,c] of [A,B,C]){verts.push(x,y,z);let l=Math.hypot(a,b,c);normal.push(a/l,b/l,c/l)}}
  for(let row=0;row<14;row++){
    const p=row*Math.PI/29,N=Math.max(8,Math.round(58*Math.cos(p))),w=tau/N
    for(let k=0;k<N;k++){
      const t=(k+(row%2)*.5)*w,lo=p+.004
      const A=vertex(t,lo+.020,.034),B=vertex(t+w*.5,lo,.041),C=vertex(t+w,lo+.020,.034),
            D=vertex(t+w,lo+.033,.014),E=vertex(t+w*.5,lo+.014,.014),F=vertex(t,lo+.033,.014)
      tri(A,E,B);tri(A,F,E);tri(B,D,C);tri(B,E,D)
    }
  }
  const flashing=new T.BufferGeometry();flashing.setAttribute('position',new T.Float32BufferAttribute(verts,3));flashing.setAttribute('normal',new T.Float32BufferAttribute(normal,3));put(g,flashing,'seam',0,0,0)
  cyl(g,'reveal',cx,10.02,cz,1,.28);cyl(g,'zinc',cx,10.19,cz,1.18,.15,.76)
  // Glass at both sides of the vestibule; mullions stand proud of the pane.
  for(let j=0;j<15;j++){
    let z=1.03+j*2.16;box(g,'glass',4.87,1.87,z,.075,2.4,2.04)
    box(g,'reveal',4.93,2.19,z,.09,.07,2.05)
    if(j<1||j>2)box(g,'rail',4.95,1.88,z+.99,.085,2.5,.055)
  }
  box(g,'zinc',5.3,3.27,5.5,1.7,.17,11.5)
  // Cast in place: each tread reaches the *actual* sloping terrain. In
  // particular the old constant-height lower two steps were fully buried.
  const relativeFloor=(u,v)=>ground(origin[0]+Math.cos(yaw)*u+Math.sin(yaw)*v,origin[1]-Math.sin(yaw)*u+Math.cos(yaw)*v)-ground(...origin)
  const edgeSamples=[];for(let j=0;j<=32;j++)edgeSamples.push(relativeFloor(6.55,4.1+3.2*j/32))
  const landing=Math.max(...edgeSamples)+.39, bottom=Math.min(...edgeSamples)-.30
  for(const [i,u,w] of [[0,5.305,.69],[1,5.80,.30],[2,6.10,.30],[3,6.40,.30]]){
    const top=landing-i*.11
    const step=box(g,'slab',u,(top+bottom)/2,5.7,w,top-bottom,3.2);step.name='threshold-tread-'+i
  }
  const curb=box(g,'reveal',5.015,landing+.014,5.7,.11,.028,3.2);curb.name='door-sill'
  for(let j=0;j<4;j++)box(g,'glass',-3.52+2.3*j,1.83,-.041,2.19,2.45,.078)
  for(let j=0;j<2;j++){box(g,'reveal',4.948,1.56,4.48+j*1.12,.09,2.8,1.07);box(g,'glass',5.008,1.83,4.48+j*1.12,.045,2.13,.92);box(g,'rail',5.06,1.25,4.81+j*.45,.054,.46,.044)}
}
// Open segments seen in Malinovskaya's exterior: not a full circular floor.
// The first terrace starts on the last tread; the other rests on the shell,
// higher and on the opposite side. Their angles are estimates, not a survey.
function lookoutBay(g,name,t0,t1,level){
 const inner=3.40,outer=4.72,segs=15,half=.105,pts=[],face=(a,b,c)=>pts.push(...a,...b,...c)
 const radial=(r,t,y)=>[r*Math.sin(t),y,r*Math.cos(t)]
 let prev=radial(outer,t0,level+.96)
 for(let i=0;i<segs;i++){
  const a=t0+(t1-t0)*i/segs,b=t0+(t1-t0)*(i+1)/segs
  const A=radial(inner,a,level),B=radial(outer,a,level),C=radial(outer,b,level),D=radial(inner,b,level)
  const lo=v=>[v[0],v[1]-2*half,v[2]]
  face(A,B,C);face(A,C,D);face(lo(A),lo(C),lo(B));face(lo(A),lo(D),lo(C))
  face(B,lo(B),lo(C));face(B,lo(C),C)
  if(i===0){face(A,lo(A),lo(B));face(A,lo(B),B)}
  if(i===segs-1){face(D,C,lo(C));face(D,lo(C),lo(D))}
  const end=radial(outer,b,level+.96)
  if(i%3===0)rod(g,'rail',radial(outer,a,level),prev,.035)
  rod(g,'rail',prev,end,.038)
  const chord=new T.Vector3(end[0]-prev[0],0,end[2]-prev[2])
  const pane=box(g,'glass',(prev[0]+end[0])/2,level+.50,(prev[2]+end[2])/2,chord.length()-.02,.73,.031)
  pane.rotation.y=-Math.atan2(chord.z,chord.x);prev=end
 }
 rod(g,'rail',radial(outer,t1,level),prev,.035)
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.computeVertexNormals()
 const deck=put(g,geo,'slab',0,0,0);deck.name=name;deck.userData={t0,t1,level,inner,outer}
}
function tower(g){
  const r=3.85; cyl(g,'slab',0,-.2,0,3.95,1.12)
  cyl(g,'porcelain',0,3.15,0,3.5,6.05)
  cyl(g,'porcelain',0,7.72,0,r,3.12)
  for(let j=0;j<12;j++){let t=j*tau/12;const w=box(g,'glass',3.84*Math.sin(t),7.99,3.84*Math.cos(t),1.76,1.78,.09);w.rotation.y=t
    if(j%3!==0){const l=box(g,'glass',3.47*Math.sin(t),3.1,3.47*Math.cos(t),1.42,5.21,.11);l.rotation.y=t}}
  cyl(g,'rail',0,9.34,0,4.56,.18);cyl(g,'seam',0,9.235,0,4.44,.07);dome(g,0,9.44,0,r,3.08,'zinc')
  for(let k=-1;k<=1;k+=2){let last;for(let j=0;j<=18;j++){let a=j*Math.PI/18,p=[k*.39,9.45+3.06*Math.sin(a),3.84*Math.cos(a)];if(last)rod(g,'seam',last,p,.085);last=p}}
  let last=null
  for(let j=0;j<37;j++){let t=-1.7+j*.108,y=.18+j*.154;const x=4.045*Math.sin(t),z=4.045*Math.cos(t);const s=box(g,'slab',x,y,z,.50,.13,1.23);s.rotation.y=t;if(j===36)s.name='last-observatory-stair';let p=[4.63*Math.sin(t),y+.99,4.63*Math.cos(t)];if(j%3===0)rod(g,'rail',[p[0],y,p[2]],p,.038);if(last){rod(g,'rail',last,p,.041);const chord=new T.Vector3(p[0]-last[0],0,p[2]-last[2]);const panel=box(g,'glass',(p[0]+last[0])/2,(p[1]+last[1])/2-.47,(p[2]+last[2])/2,chord.length()-.037,.71,.037);panel.rotation.y=-Math.atan2(chord.z,chord.x)}last=p}
  const lastAngle=-1.7+36*.108;
  lookoutBay(g,'observatory-stair-landing',lastAngle,lastAngle+1.24,.18+36*.154+.065)
  lookoutBay(g,'observatory-upper-balcony',lastAngle+2.40,lastAngle+4.04,6.99)
}
export function createPlanetarium(){
 let top=new T.Group();top.position.set(origin[0],0,origin[1])
 const h=new T.Group();h.rotation.y=yaw;top.add(h);starHall(h)
 const o=new T.Group();o.position.set(1088.4-origin[0],ground(1088.4,273.15)-ground(...origin),273.15-origin[1]);top.add(o);tower(o)
 return top
}
export const planetarium={id:'minsk-planetarium',make:createPlanetarium,skip:[25326649,25326653],view:[1121,244,34,1086,291,4.2,1064,274,4.7]}
