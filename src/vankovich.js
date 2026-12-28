// House at Internatsionalnaya 33A, NOT the other Wańkowicz estate.
// Front is +Z. Keep the mapped shell and hip behind the studied public face.
// Full extent of the grounds is not known: only the short, photographed
// front sections by the entrance are drawn. No interior or rear court.
import * as T from 'three'
import { bed, gate, gateAngle, anchor, columnXs, columnZ, deck, stair, toStreet } from './manorSite.js'
import { ground } from './geo.js'
export { bearing, origin, toStreet } from './manorSite.js'
export const floor=ground(...anchor)
const mats=new Map(), cube=new T.BoxGeometry()
export function manorFront(){
 const g=new T.Group(), mint=0xcad3bd, pale=0xf7f3df, edge=0xc6c1aa, wine=0x753622, pane=0x364956, charcoal=0x3b3938
 function mesh(geo,color,x,y,z,w=1,h=1,d=1){if(!mats.has(color)) mats.set(color,new T.MeshLambertMaterial({color}));const m=new T.Mesh(geo,mats.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m}
 const box=(c,x,y,z,w,h,d)=>mesh(cube,c,x,y,z,w,h,d)
 function strip(c,x,y,X,Y,z,w,d){const m=box(c,(x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y),w,d);m.rotation.z=Math.atan2(Y-y,X-x);return m}
 function prism(c,pts,z,depth){const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));return mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),c,0,0,z)}
 function cylinder(c,x,y,z,r,R,h){return mesh(new T.CylinderGeometry(R,r,h,24),c,x,y,z)}
 const front=1.06, col=columnZ, corn=5.33, sill=.87
 box(mint,0,2.28,.55,31,6.0,1.07)
 box(0xc1bcaa,0,.14,front,31,.84,.19)
 for(const x of [-14.2,-11.6,-9.3,-6.7,-4.47,-2.235,2.235,4.47,6.7,9.3,11.6,14.2]){
   const w=1.34,h=2.12,y=2.66
   box(pale,x,y,front+.065,w+.27,h+.29,.14)
   box(edge,x,y,front+.151,w+.059,h+.06,.04)
   box(pane,x,y,front+.181,w,h,.051)
   box(pale,x,y,front+.214,.048,h,.049)
   for(const dy of [-.39,.39])box(pale,x,y+dy,front+.214,w,.051,.049)
   box(pale,x,y+h/2+.17,front+.11,w+.34,.085,.24)
   box(edge,x,y-h/2-.13,front+.13,w+.32,.08,.35)
 }
 box(pale,0,2.25,front+.07,2.1,3.0,.20);box(wine,0,2.27,front+.20,1.89,2.83,.14)
 for(const x of [-.48,.48]){box(0x4b2924,x,2.9,front+.29,.68,.99,.035);box(0x93553c,x,1.65,front+.29,.68,.54,.035)}
 box(0xd3ac69,-.10,2.03,front+.31,.042,.16,.038)
 // A narrow central flight aligns with the door, not the entire colonnade.
 // Extend each solid footing below the lowest ground on its own footprint.
 // The absolute top stays level with the threshold, independent of crossfall.
 for(const [i,b] of [deck,...stair].entries()){
   const z=(b.near+b.far)/2
   const base=Math.min(...[-b.half,0,b.half].flatMap(x=>[b.near,z,b.far].map(v=>ground(...toStreet(x,v))-floor)))-.085
   const mesh=box(i?pale:edge,0,(b.top+base)/2,z,2*b.half,b.top-base,b.far-b.near)
   mesh.name=i?'manor-stair-'+i:'manor-platform'
 }
 for(const x of [-6.7,6.7]) {box(pale,x,8.08,-6.65,.8,2.05,.73);box(edge,x,9.08,-6.65,1.02,.18,.89)}
 for(const x of columnXs){
   box(edge,x,sill+.08,col,.53,.16,.53)
   cylinder(pale,x,2.95,col,.238,.203,4.03)
   cylinder(pale,x,4.95,col,.24,.30,.16)
   box(pale,x,5.10,col,.61,.18,.63)
 }
 box(pale,0,5.22,2.06,16.74,.30,2.99)
 box(pale,0,corn,front+.10,31.26,.25,.56)
 for(let i=-47;i<=47;i++)box(edge,i*.325,5.08,front+.35,.10,.135,.22)
 // Pediment and divided semicircular attic light are in the projecting face,
 // not a round window pasted on the roof. Sloping roof returns meet the hip.
 const W=8.36,H=3.91,Z=3.56
 prism(mint,[[-W,corn],[W,corn],[0,corn+H]],.1,Z-.1)
 for(const s of [-1,1]){
  const angle=Math.atan2(H,W);const panel=box(0x964930,s*W/2,corn+H/2+.085,-.8,Math.hypot(W,H)+.35,.16,9.1);panel.rotation.z=-s*angle
  strip(charcoal,s*(W+.12),corn+.04,0,corn+H+.13,Z+.12,.15,.28)
  strip(pale,s*(W-.34),corn+.15,0,corn+H-.08,Z+.07,.19,.31)
  for(let i=1;i<=22;i++){const t=i/23;box(edge,s*W*t,corn+H*(1-t)-.18,Z+.12,.11,.145,.17)}
 }
 box(pale,0,corn+.015,Z+.08,2*W+.33,.18,.35)
 for(let i=-24;i<=24;i++)box(edge,i*.33,corn-.16,Z+.08,.12,.15,.28)
 const radius=1.61,y=corn+.25
 const semi=r=>Array.from({length:37},(_,i)=>[r*Math.cos(i*Math.PI/36),y+r*Math.sin(i*Math.PI/36)])
 prism(pale,semi(radius+.075),Z+.009,.079);prism(pane,semi(radius),Z+.09,.031)
 for(let j=-2;j<=2;j++){const x=j*.535,h=Math.sqrt(radius*radius-x*x);box(pale,x,y+h/2,Z+.145,.046,h,.045)}
 for(const h of [.48,1.04]){const w=2*Math.sqrt(radius*radius-h*h);box(pale,0,y+h,Z+.141,w,.043,.046)}
 box(pale,0,y,Z+.14,2*radius+.15,.08,.18)
 return g
}
// The existing mapped sidewalk joins the path to the house at (241.8,262.7).
// Match the grade at each support; the middle remains an open passage.
export function manorGate(){
 const g=new T.Group(), cream=0xe7dfce, dark=0x414849
 const [cx,cz]=gate,ang=gateAngle, ux=Math.cos(ang),uz=-Math.sin(ang)
 function point(u){return [cx+ux*u,cz+uz*u]}
 function h(u){return ground(...point(u))}
 function add(c,u,y,w,H,d){const [x,z]=point(u);const m=new T.Mesh(cube,new T.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.rotation.y=ang;m.scale.set(w,H,d);g.add(m);return m}
 for(const s of [-1,1]){
  for(const a of [1.83,6.15,10.47]){
   const u=a*s,y=h(u),H=a===1.83?2.68:2.1;add(cream,u,y+H/2-.1,.56,H+.2,.59);add(cream,u,y+H+.02,.68,.14,.71)
  }
  for(let j=0;j<2;j++){
   const mid=s*(3.99+j*4.32)
   const Y=h(mid);const m=add(cream,mid,Y+.19,4.32,.61,.44);m.rotateZ(Math.atan2(h(mid+2.15)-h(mid-2.15),4.30))
   for(let k=-8;k<=8;k++){const u=mid+k*.235;add(dark,u,h(u)+1.11,.035,1.36,.04)}
   for(const Y of [.37,1.43]){const y1=h(mid-2.14),y2=h(mid+2.14),m=add(dark,mid,(y1+y2)/2+Y,4.31,.048,.053);m.rotateZ(Math.atan2(y2-y1,4.28))}
  }
 }
 // Ground-following planted bed: triangulate concentric rings on the grade instead
 // of floating a flat cylinder. Vegetation is illustrative, not a planting survey.
 const geom=new T.BufferGeometry(),vertices=[],colors=[],faces=[],N=56,R=6
 const palette=[0x607644,0x789052,0x668346,0x8a9657].map(x=>new T.Color(x))
 for(let j=0;j<=R;j++)for(let i=0;i<N;i++){
  const a=i*2*Math.PI/N,r=bed[2]*j/R,x=bed[0]+r*Math.cos(a),z=bed[1]+r*Math.sin(a)
  vertices.push(x,ground(x,z)+.105+.16*(1-j/R),z)
  const c=palette[(i*37+j*7)%4];colors.push(c.r,c.g,c.b)
  if(j){const k=j*N+i,n=j*N+(i+1)%N;faces.push(k-N,n,k,k-N,n-N,n)}
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geom.setIndex(faces);geom.computeVertexNormals()
 // bake() uses per-mesh tint; give the bed a continuous muted leaf colour.
 g.add(new T.Mesh(geom,new T.MeshLambertMaterial({color:0x697f46})))
 let seed=31;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const leaf=new T.IcosahedronGeometry(1,0);const greens=[0x617b3c,0x7a9048,0x82954b,0x597037,0x799562]
 for(let i=0;i<180;i++){
  const a=random()*2*Math.PI,r=Math.sqrt(random())*(bed[2]-.48),x=bed[0]+Math.cos(a)*r,z=bed[1]+Math.sin(a)*r
  const h=.15+random()*.31,rad=.19+random()*.36
  const m=new T.Mesh(leaf,new T.MeshLambertMaterial({color:greens[i%greens.length]}));m.position.set(x,ground(x,z)+.18+h*.35,z)
  m.scale.set(rad,h,rad*.84);m.rotation.y=a;g.add(m)
 }
 return g
}
