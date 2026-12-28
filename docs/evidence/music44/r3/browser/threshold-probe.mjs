// Independent interrogation of geometry used to construct the final street mesh.
// No knowledge of the new approach names, constants or implementation is needed.
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const basePath=resolve(process.argv[2]), from=p=>pathToFileURL(basePath+'/'+p).href;
const T=await import(from('node_modules/three/build/three.module.js'));
const {R,samples,city,ground}=await import(from('src/geo.js'));
const {musicLaneElevation}=await import(from('src/musicLane.js'));
const id=25327509, b=city.buildings.find(o=>o[0]===id),base=ground(b.cx,b.cz);
const edge=[153.8,225.4,132.7,243.1], g=musicLaneElevation(id,...edge,base),[x,z,X,Z]=edge,W=Math.hypot(X-x,Z-z),u=(X-x)/W,v=(Z-z)/W,mx=(x+X)/2,mz=(z+Z)/2;
const map=(a,d)=>[mx-u*a+v*d,mz-v*a-u*d];
g.updateMatrixWorld(true);const meshes=[];g.traverse(m=>{if(m.isMesh)meshes.push(m)});
const ray=new T.Raycaster(), down=new T.Vector3(0,-1,0);
const plane=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2), attr=plane.attributes.position;
for(let i=0;i<attr.count;i++)attr.setY(i,ground(attr.getX(i),attr.getZ(i)));
const positions=attr.array,idx=plane.index.array,pitch=2*R/(samples-1);
function surface(a,d){const [X,Z]=map(a,d),i=Math.min(samples-2,Math.max(0,Math.floor((X+R)/pitch))),j=Math.min(samples-2,Math.max(0,Math.floor((Z+R)/pitch)));
 const k=6*(j*(samples-1)+i),p=new T.Vector3(X,999,Z);ray.set(p,down);
 for(let l=k;l<k+6;l+=3){const vec=n=>new T.Vector3().fromArray(positions,3*idx[n]);const hit=ray.ray.intersectTriangle(vec(l),vec(l+1),vec(l+2),false,new T.Vector3());if(hit)return hit.y-base}throw Error('no terrain');}
const iron=meshes.filter(m=>m.material.color.getHex()===0x383637&&Math.abs(m.scale.y-2.29)<.001&&Math.abs(m.scale.x-1.13)<.001);if(iron.length!==2)throw Error('door frames '+iron.length);
const report=[];
for(let [i,m] of iron.entries()){const a=m.position.x,bottom=m.position.y-m.scale.y/2,front=m.position.z+m.scale.z/2;const grid=[];const W=m.scale.x;
  for(let j=0;j<=112;j++){const offset=(j/112-.5)*W*.99999;let row=[];
    for(let k=0;k<=60;k++){const d=front+.0002+k*(.16/60);const xp=a+offset;ray.set(new T.Vector3(xp,bottom+.10,d),down);const hits=ray.intersectObjects(meshes,false);let y=Math.max(surface(xp,d),...hits.map(h=>h.point.y));row.push(y);}
    grid.push(row);}
  const rnd=n=>Math.round(n*1000)/1000;
  const middle=grid[56],probe06=middle[21]; const deltas=grid.flat().map(y=>(bottom-y)*1000);
  const seam=grid.map(row=>(bottom-row[0])*1000),adj=grid.flatMap(row=>row.slice(1).map((y,j)=>Math.abs(y-row[j])*1000));
  const mm=(l)=>[rnd(Math.min(...l)),rnd(Math.max(...l))];
  report.push({entry:i===0?'uphill':'downhill',x:a,frameWidth:W,doorFront:front,modelThresholdY:bottom,rays:grid.flat().length,firstZ:front+.0002,lastZ:front+.1602,xFrom:a-W*.99999/2,xTo:a+W*.99999/2,seamSignedMm:mm(seam),completeApproachDropMm:mm(deltas),largestAbruptStepMm:rnd(Math.max(...adj)),centreAtZ0_4002_DepthBelowBottomMm:rnd((bottom-probe06)*1000)});
}
console.log(JSON.stringify({method:'113 columns × 61 depths per door. Vertical rays against built mesh and triangles of rendered terrain; surface relative to lower edge of metal door. Dimensions in model metres when not marked mm.', report},null,2));
