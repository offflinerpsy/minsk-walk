import assert from 'node:assert/strict'
import * as T from 'three'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {walkStep,surface,ground,wet,pass,project,city,crossingBase} from '../src/geo.js'
import {crossingWalk as walk} from '../src/trail.js'
import {path,actors,signals,period,local,at,length,permittedDistance,owns,edgeProfile,poles,stepShape} from '../src/additions/kupala-crossing-logic.js'
import {installKupala} from '../src/additions/kupala-crossing.js'
import osm from '../data/kupala-crossing-osm.json' with {type:'json'}
export function certify(){
 const scene=new T.Scene(), update=installKupala(scene,crossingBase),group=scene.children[0];
 const all=[];let worst=0;
 for(let i=1;i<osm.routeNodeIDs.length;i++){
   const a=osm.routeNodeIDs[i-1],b=osm.routeNodeIDs[i],w=Object.entries(osm.ways).find(([id,v])=>v.tags.highway!=='primary'&&Math.abs(v.nodes.indexOf(a)-v.nodes.indexOf(b))===1&&v.nodes.includes(a)&&v.nodes.includes(b));assert.ok(w);all.push(+w[0]);
 }
 for(const [i,n] of osm.routeNodeIDs.entries()){const raw=project(...osm.nodes[n].wgs84),k=Math.hypot(raw[0]-path[i][0],raw[1]-path[i][1]);assert.ok(k<1e-4)}
 const sweeps=[];for(const direction of [-1,1])for(const speed of [0.95,1.7,3.2]){
  const step=speed/60;let d=direction===1?0:walk.length,prev=walk.sample(d),y=surface(...prev),samples=0;
  for(let i=0;i<Math.ceil(walk.length/step);i++){d=Math.max(0,Math.min(walk.length,d+direction*step));const cur=walk.sample(d),n=walkStep(...prev,y,...cur);assert.notEqual(n,null,'impassable at '+d);assert.ok(!wet(...cur)&&pass(...cur));worst=Math.max(worst,Math.abs(n-y));assert.ok(Math.abs(n-y)<.14);[prev,y]=[cur,n];samples++}sweeps.push({direction,speed,samples})
 }
 let frames=0,min=Infinity,dwells=[0,0],inConflict=0,pre=0,clears=0;const timeline=[];
 for(let k=0;k<=period*2*60;k++){const t=k/60,signal=signals(t),{cars,walkers}=actors(t);frames++;
   if(k%600===0){update(t,{x:623,z:280});timeline.push({t,signal,walkers:walkers.map(a=>a.s),cars:cars.map(a=>a.n),renderedCars:group.children.filter(a=>a.name.startsWith('signal-car')).map(o=>[o.position.x,o.position.z])})}
   if(signal.enter)pre++;if(signal.clear)clears++;
   for(const [i,c] of cars.entries()){if(c.stop)dwells[i]++;
    for(const w of walkers){if(!c.visible)continue;const x=Math.abs(c.n-local(...w.p)[1])-2.45,z=Math.abs(w.s-c.s)-1.02,sep=Math.hypot(Math.max(0,x),Math.max(0,z))-.29;min=Math.min(min,sep);if(sep<=0)inConflict++}
   }
 }
 assert.equal(inConflict,0);assert.ok(min>0);assert.ok(dwells.every(a=>a>3000)&&pre&&clears);
 const stops=[];for(const dir of [-1,1]){const stop=dir===1?walk.marks[4]-.9:walk.marks[7]+.9;for(const t of [0,9,19,44,70]){
 const d=permittedDistance(stop,stop+dir*.2,dir,walk.marks,t);assert.equal(d,t===9?stop+dir*.2:stop);stops.push({dir,t,d})}}
 const visible=[];for(const name of ['circus-kerb','park-flush-kerb']){const m=group.children.find(q=>q.name===name);m.updateMatrixWorld(true);let max=0,count=0;for(let is=0;is<10;is++)for(let j=0;j<=64;j++){const s=(name==='circus-kerb'?-2.0:length+.01)+is*.209,n=-7.9+15.8*j/64,[x,z]=at(s,n);const r=new T.Raycaster(new T.Vector3(x,30,z),new T.Vector3(0,-1,0));const a=r.intersectObject(m)[0];assert.ok(a,'miss '+s+','+n);const e=Math.abs(a.point.y-(crossingBase(x,z)+edgeProfile(s,n)+.014));max=Math.max(max,e);count++}assert.ok(max<.024);visible.push({name,count,maxMeshErrorMetres:max})}
 const obstacles=[];for(const [x,z]of poles){let blocked=0,open=0;for(let a=0;a<360;a+=5){const ang=a*Math.PI/180;const inside=[x+.20*Math.cos(ang),z+.20*Math.sin(ang)],outside=[x+.48*Math.cos(ang),z+.48*Math.sin(ang)];assert.equal(walkStep(...outside,surface(...outside),...inside),null);assert.ok(pass(...outside));blocked++;open++}obstacles.push({x,z,blocked,open})}
 const st=group.getObjectByName('single-park-step');st.updateMatrixWorld(true);const A=path[11],B=path[10],L=Math.hypot(A[0]-B[0],A[1]-B[1]),U=[(B[0]-A[0])/L,(B[1]-A[1])/L];let hits=0,stepError=0;
 for(let a=.37*L;a<2.34;a+=.019)for(let n=-.98;n<1;n+=.07){const x=A[0]+U[0]*a-U[1]*n,z=A[1]+U[1]*a+U[0]*n;const hit=new T.Raycaster(new T.Vector3(x,30,z),new T.Vector3(0,-1,0)).intersectObject(st)[0];assert.ok(hit);hits++;stepError=Math.max(stepError,Math.abs(hit.point.y-surface(x,z)))}assert.ok(stepError<.022,stepError);
 return {poleSweeps:obstacles,parkStep:{hits,maxSurfaceResidualMetres:stepError},main:'e9c43e75ee9b2eb7f4756a231c21072d0e93bb36',length:walk.length,streetWidth:length,seam:{node:378828710,...osm.nodes[378828710]},sourcesByEdge:all,sweeps,maxPerStep:worst,pathEndpoints:[path[0],path.at(-1)],modelCycle:period,frames,minPedestrianToVehicleBodyClearanceM:min,inConflict,stops,standstillCount:dwells,kerbRaycast:visible,timeline}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const r=certify();writeFileSync('docs/evidence/kupala-crossing/paths-signals.json',JSON.stringify(r,null,2)+'\n');console.log('Frames',r.frames,'conflicts',r.inConflict,'min',r.minPedestrianToVehicleBodyClearanceM,'walk passes',r.sweeps.length)}
