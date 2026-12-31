import * as T from 'three'
import {installParkEntrance} from './kupala-entrance.js'
import {actors,axis,norm,at,edgeProfile,signals,length,path,local,createSignalClock,crossingOccupancy,motorSignalPositions,pedestrianSignalSupports} from './kupala-crossing-logic.js'
import {shape,carBody,carTrim,jacket} from '../lifeModels.js'
// World metres. The root stays at world origin; heights are evaluated at every mesh vertex.
export function installKupala(scene,base,offline=false){
 const root=new T.Group();root.name='kupala-crossing-75';scene.add(root);
 installParkEntrance(root,base);
 const unit=new T.BoxGeometry(), mats=new Map(), pavingMats=new Map();
 function mat(c){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.87}));return mats.get(c)}
 function mesh(par,geo,material){const m=new T.Mesh(geo,material);par.add(m);return m}
 function box(par,c,x,y,z,w,h,d){const m=mesh(par,unit,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);return m}
 function strip(name,s0,s1,n0,n1,style,h,S=7,N=14){
  const ps=[],ix=[],cs=[];for(let i=0;i<=S;i++)for(let j=0;j<=N;j++){const s=s0+(s1-s0)*i/S,n=n0+(n1-n0)*j/N,[x,z]=at(s,n);ps.push(x,base(x,z)+h(s,n)+.014,z);const grain=Math.sin(12.9898*s+78.233*n)*43758.5453;const k=.94+.05*(grain-Math.floor(grain));cs.push(k,k,k)}
  for(let i=0;i<S;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=a+N+1;ix.push(a,a+1,b,a+1,b+1,b)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals();if(!pavingMats.has(style))pavingMats.set(style,new T.MeshStandardMaterial({color:style,roughness:.94,vertexColors:true}));const m=mesh(root,g,pavingMats.get(style));m.name=name;m.receiveShadow=true;return m
 }
 for(const [name,s0,s1] of [['circus-kerb',-2.1,.05],['park-flush-kerb',length-.05,length+2.1]]){
  strip(name,s0,s1,-8,8,0xa7a69f,edgeProfile,12,32);
  // A narrow discoloured joint across the lower edge distinguishes the
  // asphalt from the stone, including the flush part of the park entrance.
  const roadEdge=name==='circus-kerb'?s1-.045:s0;
  strip('kerb-road-joint',roadEdge,roadEdge+.045,-8,8,0x78776e,(s,n)=>edgeProfile(s,n)+.003,1,32);
  // Fine joints in the verge terminate at the asphalt. Rhythm is a reconstruction.
  for(let n=-7.2;n<8;n+=1.2)strip('joint',s0+.06,s1-.06,n,n+.025,0x817f78,(s,v)=>edgeProfile(s,v)+.003,6,1)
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
 const st=mesh(root,step,[new T.MeshStandardMaterial({color:0xb3aaa0,side:T.DoubleSide}),new T.MeshStandardMaterial({color:0x817b72,side:T.DoubleSide})]);st.name='single-park-step';
 const seamPts=[v3(l*.36+.006,-1.078,.093),v3(l*.36+.006,1.078,.093),v3(l*.36+.038,-1.078,.093),v3(l*.36+.038,1.078,.093)];
 const lip=new T.BufferGeometry();lip.setAttribute('position',new T.Float32BufferAttribute(seamPts.flat(),3));lip.setIndex([0,1,2,1,3,2]);lip.computeVertexNormals();
 mesh(root,lip,new T.MeshStandardMaterial({color:0x948d82,side:T.DoubleSide})).name='stone-nosing';
 // Confirmed road arrows/longitudinal lines, NOT a speculative full-width zebra.
 for(const n of [-33,-24,-15,16,26,36])for(const s of [4.7,length-4.6])
  strip('avenue-lane-dash',s,s+.105,n,n+3.1,0xd8d4be,()=>.008,1,4)
 for(let s=.28;s<length-.35;s+=1.52)for(const edge of [-2.14,2.14])
   strip('crossing-dash',s,Math.min(length-.1,s+.58),edge-.15,edge+.15,0xdedbc7,()=>.009,1,1)
 const heads=motorSignalPositions.map(([x,z],i)=>{
   const y=base(x,z),holder=new T.Group();holder.position.set(x,y,z);holder.rotation.y=Math.atan2(norm[0]*(i?1:-1),norm[1]*(i?1:-1));root.add(holder);
   box(holder,0x656763,0,1.43,0,.092,2.86,.092);box(holder,0x36382e,0,2.88,0,.33,.88,.17);
   return [0xe83d26,0xe9ae3e,0x429e61].map((c,j)=>{const m=mesh(holder,new T.CircleGeometry(.10,12),new T.MeshStandardMaterial({color:0x30372e,emissive:c}));m.position.set(0,3.12-j*.25,.095);return m})
 });
 // Two small pedestrian heads face the opposite approaches. Positions are diagrammatic;
 // OSM confirms signal control, not the positions or the housing type of the poles.
 const pedestrians=pedestrianSignalSupports.map(([s,n,dir])=>{
   const [x,z]=at(s,n),o=new T.Group();o.name='ped-signal';o.position.set(x,base(x,z),z);
   o.rotation.y=Math.atan2(axis[0]*dir,axis[1]*dir);root.add(o);
   box(o,0x626661,0,1.00,0,.066,2,.066);box(o,0x30362e,0,1.94,0,.27,.51,.15);
   return [0xf15846,0x65db87].map((c,i)=>{const b=mesh(o,new T.CircleGeometry(.071,14),new T.MeshStandardMaterial({color:0x313a33,emissive:c}));b.position.set(0,2.055-i*.233,.081);return b})
 });
 const lit=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
 const vehicles=[0,1].map((_,i)=>{const g=new T.Group();root.add(g);g.name='signal-car-'+i;
   mesh(g,shape(carBody(i===1)),new T.MeshStandardMaterial({color:i?0x727b8b:0xae6a46,vertexColors:true}));mesh(g,shape(carTrim),lit);return g});
 const walkers=[0,1].map((_,i)=>{const g=new T.Group();root.add(g);g.name='signal-walker-'+i;
   const trunk=mesh(g,shape(jacket),new T.MeshStandardMaterial({color:i?0xee9c58:0x7ca4bc,vertexColors:true}));trunk.position.y=.86;
   const head=mesh(g,new T.SphereGeometry(.127,9,7),mat(0xbb8c70));head.position.y=1.57;
   const legs=[-.097,.097].map(side=>{const limb=new T.Group();g.add(limb);limb.position.set(side,.86,0);box(limb,0x373b42,0,-.38,0,.13,.74,.14);box(limb,0x242529,0,-.785,.044,.15,.14,.27);return limb});
   for(const side of [-1,1])box(g,i?0x93613d:0x46657a,side*.22,1.05,0,.10,.4,.12);g.userData.legs=legs;return g});
 const clock=createSignalClock();
 return (t,camera,visitor=camera)=>{root.visible=Math.abs(camera.x-631)<245&&Math.abs(camera.z-296)<245;
   // The excursion can reserve its last actual pedestrian pose while a photo or visit is open.
   // A museum lens is not a person in a lane.
   t=clock(t,!!visitor&&crossingOccupancy(visitor.x,visitor.z),offline);
   if(!root.visible)return t;
   const sim=actors(t), light=signals(t), green=light.car,amber=light.amber;
   for(const lamps of heads)lamps.forEach((l,i)=>l.material.emissiveIntensity=(i===(green?2:amber?1:0))?1.5:.025);
   for(const [red,green] of pedestrians){red.material.emissiveIntensity=light.enter?.02:1.8;green.material.emissiveIntensity=light.enter?2:.02}
   for(const [i,a]of sim.cars.entries()){const m=vehicles[i];m.position.set(a.p[0],base(...a.p)+.02,a.p[1]);m.rotation.y=Math.atan2(norm[0]*a.dir,norm[1]*a.dir);m.visible=a.visible}
   for(const [i,a]of sim.walkers.entries()){const m=walkers[i];m.position.set(a.p[0],base(...a.p)+edgeProfile(...local(...a.p))+.02,a.p[1]);m.rotation.y=Math.atan2(axis[0]*a.dir,axis[1]*a.dir);m.userData.legs.forEach((g,k)=>g.rotation.x=a.walking?.29*Math.sin(t*(i?7:5)+k*Math.PI):0)}
   return t
 }
}
