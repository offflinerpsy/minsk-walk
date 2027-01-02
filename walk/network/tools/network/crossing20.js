import * as T from 'three'
import {ground} from '../../../src/geo.js'

// © OpenStreetMap contributors, ODbL. The crossing-stripes PBF snapshot.
// The two highway=crossing nodes describe individual carriageways, hence
// island=no on each node but island=yes on the complete pedestrian way.
export const radial20={
 id:132442661, crossing:'uncontrolled', markings:'zebra:bicolour',
 kerb:'lowered', bicycle:'dismount', surface:'asphalt', tactile:null,
 carriageways:[
  {node:1456974120,x:6088.50,z:2165.25,approach:165484600,exit:883848896,
   from:[6083.00,2154.26],lanes:2,parkingRight:true},
  {node:1456974139,x:6103.27,z:2157.72,approach:880145793,exit:165484599,
   from:[6104.45,2160.07],lanes:3,parkingRight:false}
 ]
}

// Use only simplified map segments attached to the matching OSM crossing
// node. The split into lanes is local; long simplified segments may span
// unrelated junctions. Positive offset is on the right in the travel frame.
export function laneSection20(s){
 if(s.w!==13)return
 for(const road of radial20.carriageways){
  const {x,z,from}=road,dx=x-from[0],dz=z-from[1]
  if(s.u*dx+s.v*dz<.99*Math.hypot(dx,dz))continue
  if(Math.hypot(s.x-x,s.z-z)<.15)return {road,at:0}
  if(Math.hypot(s.x+s.u*s.d-x,s.z+s.v*s.d-z)<.15)return {road,at:s.d}
 }
}
export function laneMarks20(section,d,paint){
 const {road,at}=section
 const parking=road.parkingRight?2.45:0
 for(let i=1;i<road.lanes;i++)paint(-6.5+i*(13-parking)/road.lanes,1.35,.076)
 // Leave the approach to the crossing free of parking dashes.
 if(parking&&Math.abs(d-at)>10)for(const offset of [-1,1])paint(6.5-parking,.53,.06,offset)
}

// Switch only the sidewalk inside the surveyed asphalt link, leaving
// raised shoulders, depressed stones and both tactile rows untouched.
export const asphalt20=`
  vec2 local20=p-vec2(6074.4,2172.4);
  vec2 axis20=normalize(vec2(41.7,-21.2));
  float along20=dot(local20,axis20);
  float lateral20=abs(dot(local20,vec2(-axis20.y,axis20.x)));
  if(along20>=0. && along20<length(vec2(41.7,-21.2)) && lateral20<1.92){
    float border20=smoothstep(1.82,1.91,lateral20+.012*speck);
    vec3 walk20=vec3(.197,.193,.188)*roadAggregate(p,cloud+.16*smudge)
      *(1.+.25*grit+.1*fleck+.17*smudge+.13*speck);
    diffuseColor.rgb=mix(walk20,diffuseColor.rgb,border20);
  }
`

// A single original pictogram. The two edges of each carriageway use
// mirrored UVs. A white margin in the atlas tints all unprinted hardware.
function artwork(){
 const N=256,data=new Uint8Array(4*N*N).fill(255)
 function pixel(x,y,hex){
  const i=4*((N-1-y)*N+x)
  data[i]=hex>>16;data[i+1]=hex>>8;data[i+2]=hex
 }
 for(let y=8;y<248;y++)for(let x=8;x<248;x++){
  const d=Math.max(Math.abs(x-127.5),Math.abs(y-127.5))
  let tone=d>94?0xecf524:d>90?0xffffff:0x1057b5
  if(y>=46&&y<=202&&Math.abs(x-128)<(y-46)*.56)tone=0xfffffb
  if(y>185&&y<194&&x>=56&&x<201&&(x-56)%30<24)tone=0x1d2125
  pixel(x,y,tone)
 }
 function stroke(x,y,a,b,r){
  const u=a-x,v=b-y
  for(let j=Math.floor(Math.min(y,b)-r);j<=Math.max(y,b)+r;j++)
   for(let i=Math.floor(Math.min(x,a)-r);i<=Math.max(x,a)+r;i++){
    const t=T.MathUtils.clamp(((i-x)*u+(j-y)*v)/(u*u+v*v||1),0,1)
    if((i-x-u*t)**2+(j-y-v*t)**2<r*r)pixel(i,j,0x171b1e)
   }
 }
 stroke(119,91,119,91,9)
 stroke(125,110,137,140,9)
 for(const [a,b,c,d,e,f,r] of [[124,108,107,128,94,135,4.7],[127,108,146,114,156,132,4.7],
  [135,138,117,158,95,178,6],[135,137,152,152,163,178,6]]){
  stroke(a,b,c,d,r);stroke(c,d,e,f,r)
 }
 const tex=new T.DataTexture(data,N,N)
 tex.colorSpace=T.SRGBColorSpace
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

export function signs20(banks,height){
 const xyz=[],rgb=[],uv=[],indices=[],posts=[]
 const color=new T.Color()
 for(const [i,[x,z,,side]] of banks.entries()){
  const road=radial20.carriageways[i>>1]
  const dx=road.x-road.from[0],dz=road.z-road.from[1],l=Math.hypot(dx,dz)
  const u=dx/l,v=dz/l,mirror=i%2===1
  // Move the pair to the approach side, outside both the clear passage
  // and the shoulder blocks, without shifting the OSM carriageway axis.
  const X=x+.92*side*.8914-3.74*u,Z=z-.92*side*.4532-3.74*v
  const surface=height(X,Z)
  if(surface<.119)continue
  const Y=ground(X,Z)+surface
  posts.push({X,Y,Z,u,v,mirror,node:road.node})
  function vertex(a,b,d,s=.012,t=.012){
   xyz.push(X-v*a-u*d,Y+b,Z+u*a-v*d)
   rgb.push(color.r,color.g,color.b);uv.push(s,t)
  }
  function quad(hex,p,q,r,s){
   const j=xyz.length/3
   color.set(hex)
   for(const k of [p,q,r,s])vertex(...k)
   indices.push(j,j+1,j+2,j,j+2,j+3)
  }
  function box(c,a,b,d,w,h,t,open=false){
   const P=[a-w,b-h,d+t],Q=[a+w,b-h,d+t],R=[a+w,b+h,d+t],S=[a-w,b+h,d+t]
   const [p,q,r,s]=[P,Q,R,S].map(([x,y])=>[x,y,d-t])
   if(!open)quad(c,P,Q,R,S)
   quad(c,q,p,s,r);quad(c,S,R,r,s)
   quad(c,P,p,q,Q);quad(c,Q,q,r,R);quad(c,p,P,S,s)
  }
  function tube(c,r,h,H,a=0,d=0,n=12){
   const ring=(j,y)=>[a+r*Math.cos(j*2*Math.PI/n),y,d+r*Math.sin(j*2*Math.PI/n)]
   for(let j=0;j<n;j++)quad(c,ring(j,h),ring(j,H),ring(j+1,H),ring(j+1,h))
   const start=xyz.length/3
   for(let j=0;j<n;j++)vertex(...ring(j,H))
   for(let j=2;j<n;j++)indices.push(start,start+j,start+j-1)
  }
  box(0x817e74,0,.017,0,.158,.024,.158)
  box(0x565e60,0,.052,0,.116,.011,.116)
  for(const a of [-.088,.088])for(const d of [-.088,.088])tube(0xa9aca8,.017,.063,.087,a,d,6)
  tube(0x525b5f,.069,.063,.26)
  tube(0xadb2ae,.046,.26,3.11)
  tube(0x777f81,.052,3.11,3.138)
  for(const h of [2.47,2.91]){
   box(0x596369,0,h,.071,.327,.026,.023)
   tube(0x737b7e,.054,h-.02,h+.02)
   for(const a of [-.085,.085])box(0x414849,a,h,.04,.012,.013,.014)
  }
  box(0x858e90,0,2.69,.114,.47,.47,.02,true)
  const s=mirror?.96875:.03125
  quad(0xffffff,[-.47,2.22,.134,s,.03125],[.47,2.22,.134,1-s,.03125],
    [.47,3.16,.134,1-s,.96875],[-.47,3.16,.134,s,.96875])
 }
 const g=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])
  g.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 g.setIndex(indices);g.computeVertexNormals()
 const material=new T.MeshLambertMaterial({vertexColors:true,map:artwork()})
 // Coarse mips must not bleed the fluorescent print onto the metalwork.
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float print20=step(.025,vMapUv.y);
   diffuseColor.rgb=mix(vec3(1.),diffuseColor.rgb,print20);
   totalEmissiveRadiance+=.13*print20*diffuseColor.rgb;
  `)
 }
 const mesh=new T.Mesh(g,material)
 mesh.name='Radial crossing 132442661';mesh.castShadow=mesh.receiveShadow=true
 mesh.userData.posts=posts
 g.addEventListener('dispose',()=>{material.map.dispose();material.dispose()})
 return mesh
}
