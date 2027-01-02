import {signalHardware} from './signal-hardware.js'
import {pedestrianHead} from '../roadSignal.js'
import {dressStone} from './kupala-stone.js'
import * as T from 'three'
import {installParkEntrance} from './kupala-entrance.js'
import {axis,norm,at,edgeProfile,signals,length,path,local,createSignalClock,crossingOccupancy,motorSignalPositions,pedestrianSignalSupports} from './kupala-crossing-logic.js'
// World metres. The root stays at world origin; heights are evaluated at every mesh vertex.
export function installKupala(scene,base,offline=false,resume=null){
 const root=new T.Group();root.name='kupala-crossing-75';scene.add(root);
 installParkEntrance(root,base);
 const pavingMats=new Map();
 function mesh(par,geo,material){const m=new T.Mesh(geo,material);par.add(m);return m}
 function strip(name,s0,s1,n0,n1,style,h,S=7,N=14){
  const ps=[],ix=[],cs=[];for(let i=0;i<=S;i++)for(let j=0;j<=N;j++){const s=s0+(s1-s0)*i/S,n=n0+(n1-n0)*j/N,[x,z]=at(s,n);ps.push(x,base(x,z)+h(s,n)+.014,z);const grain=Math.sin(12.9898*s+78.233*n)*43758.5453;const k=.94+.05*(grain-Math.floor(grain));cs.push(k,k,k)}
  for(let i=0;i<S;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=a+N+1;ix.push(a,a+1,b,a+1,b+1,b)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals();if(!pavingMats.has(style))pavingMats.set(style,new T.MeshStandardMaterial({color:style,roughness:.94,vertexColors:true}));const m=mesh(root,g,pavingMats.get(style));m.name=name;m.receiveShadow=true;return m
 }
 for(const [name,s0,s1] of [['circus-kerb',-2.1,.05],['park-flush-kerb',length-.05,length+2.1]]){
  dressStone(strip(name,s0,s1,-8,8,0xa7a69f,edgeProfile,12,32),at(s0,0),axis,'kerb');
  // A narrow discoloured joint across the lower edge distinguishes the
  // asphalt from the stone, including the flush part of the park entrance.
  const roadEdge=name==='circus-kerb'?s1-.045:s0;
  strip('kerb-road-joint',roadEdge,roadEdge+.045,-8,8,0x78776e,(s,n)=>edgeProfile(s,n)+.003,1,32);
  // All joint lines live on the kerb surface to avoid intersecting strips.
 }
 const a=path[10],b=path[11],dx=a[0]-b[0],dz=a[1]-b[1],l=Math.hypot(dx,dz),u=dx/l,v=dz/l;
 const v3=(s,n,h)=>{const x=b[0]+u*s-v*n,z=b[1]+v*s+u*n;return[x,base(x,z)+h,z]};
 // Same break stations as stepShape: 85 mm lip, level to 1.75 m, then
 // taper for 0.60 m. Five millimetres of render clearance avoid z-fighting.
 const rows=[l*.36,1.75,2.35],tops=[.090,.090,.005];
 const corners=rows.flatMap((s,i)=>[-1.08,1.08].map(n=>v3(s,n,tops[i])))
   .concat(rows.flatMap(s=>[-1.08,1.08].map(n=>v3(s,n,-.025))));
 const step=new T.BufferGeometry();step.setAttribute('position',new T.Float32BufferAttribute(corners.flat(),3));step.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,1,0,6,1,6,7,0,2,8,0,8,6,2,4,10,2,10,8,3,1,7,3,7,9,5,3,9,5,9,11,4,5,11,4,11,10]);step.computeVertexNormals();
 // A visibly darker vertical face and a slim stone lip expose the surveyed orientation.
 // This is not a tactile strip or a measured stone specification.
 step.addGroup(0,12,0);step.addGroup(12,36,1);
 const st=mesh(root,step,[new T.MeshStandardMaterial({color:0xb3aaa0,side:T.DoubleSide}),new T.MeshStandardMaterial({color:0x817b72,side:T.DoubleSide})]);st.name='single-park-step';dressStone(st,b,[u,v],'step');
 const seamPts=[v3(l*.36+.006,-1.078,.093),v3(l*.36+.006,1.078,.093),v3(l*.36+.038,-1.078,.093),v3(l*.36+.038,1.078,.093)];
 const lip=new T.BufferGeometry();lip.setAttribute('position',new T.Float32BufferAttribute(seamPts.flat(),3));lip.setIndex([0,1,2,1,3,2]);lip.computeVertexNormals();
 mesh(root,lip,new T.MeshStandardMaterial({color:0x948d82,side:T.DoubleSide})).name='stone-nosing';
 // Lane and crossing marks are filtered directly on the ground in roadSurface.js.
 const heads=motorSignalPositions.map(([x,z],i)=>{
   const y=base(x,z),holder=new T.Group();holder.position.set(x,y,z);holder.rotation.y=Math.atan2(norm[0]*(i?1:-1),norm[1]*(i?1:-1));root.add(holder);
   return signalHardware(holder)
 });
 // Two small pedestrian heads face the opposite approaches. Positions are diagrammatic;
 // OSM confirms signal control, not the positions or the housing type of the poles.
 const attachHead=pedestrianHead()
 const pedestrians=pedestrianSignalSupports.map(([s,n,dir])=>{
   const [x,z]=at(s,n),o=new T.Group();o.name='ped-signal';o.position.set(x,base(x,z),z);
   o.rotation.y=Math.atan2(axis[0]*dir,axis[1]*dir);root.add(o);
   return attachHead(o)
 });
 // life.js uses this clock for the shared instanced walkers and vehicles.
 const clock=createSignalClock(resume);
 return (t,camera,visitor=camera,reviewTime=null)=>{root.visible=Math.abs(camera.x-631)<245&&Math.abs(camera.z-296)<245;
   // The excursion can reserve its last actual pedestrian pose while a photo or visit is open.
   // A museum lens is not a person in a lane.
   t=reviewTime ?? clock(t,!!visitor&&crossingOccupancy(visitor.x,visitor.z),offline);
   if(!root.visible)return t;
   const light=signals(t), green=light.car,amber=light.amber;
   for(const lamps of heads)lamps.forEach((l,i)=>l.material.emissiveIntensity=(i===(green?2:amber?1:0))?1.5:.025);
   for(const [red,green] of pedestrians){red.material.emissiveIntensity=light.enter?.02:1.8;green.material.emissiveIntensity=light.enter?2:.02}
   return t
 }
}
