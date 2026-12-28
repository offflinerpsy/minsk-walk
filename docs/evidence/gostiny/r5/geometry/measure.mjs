import {resolve} from 'node:path';import fs from 'node:fs';
const repo=resolve(process.argv[2]), dest=process.argv[3]; const T=await import(repo+'/node_modules/three/build/three.module.js');
const {front}=await import(repo+'/src/fronts.js'), {ground,R,samples,city}=await import(repo+'/src/geo.js'), {cutStairs}=await import(repo+'/src/underpassTerrain.js');
const block=city.buildings.find(b=>b[0]===25387237), f=front(25387237); f.position.set(-66.7,ground(block.cx,block.cz),301.13); f.rotation.y=2.079; f.updateMatrixWorld(true);
const plane=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2),p=plane.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i)));cutStairs(plane);
const verts=[],ind=plane.index.array;for(let i=0;i<ind.length;i+=3){if([ind[i],ind[i+1],ind[i+2]].some(j=>Math.abs(p.getX(j)+66.7)<65 && Math.abs(p.getZ(j)-301.13)<65))for(let d=0;d<3;d++)verts.push(p.getX(ind[i+d]),p.getY(ind[i+d]),p.getZ(ind[i+d]));}
const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));const earth=new T.Mesh(geom,new T.MeshBasicMaterial({side:T.DoubleSide}));earth.updateMatrixWorld(true);
const solids=[];f.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.side=T.DoubleSide;solids.push(o);}});
const names=n=>solids.filter(o=>o.name===n),feet=names('gostiny-pair-plinth'),steps=names('gostiny-stair-tread'),bases=names('gostiny-column-base');const baseY=f.position.y;
function points(x,z,objects){const a=f.localToWorld(new T.Vector3(x,0,z)),ray=new T.Raycaster(new T.Vector3(a.x,baseY+30,a.z),new T.Vector3(0,-1,0));return ray.intersectObjects(objects,false).map(h=>h.point.y-baseY);}
const min=ys=>ys.length?Math.min(...ys):null, max=ys=>ys.length?Math.max(...ys):null;
const g=(x,z)=>points(x,z,[earth])[0];
const axes=[-4.87,-2.22,2.22,4.87], old=!feet.length, strips=[], results={terrain:'production height grid, indexed triangulation and cutStairs; independent vertical raycast in world space',old,footings:feet.length,treads:steps.length,baseDatum:old?.28:1.26,baseline:{outer:[],step:[]},axes:[]};
if(old){
 for(const x of axes){const y=g(x,4.38);results.baseline.outer.push({x,gap:.28-y,otherSupport:points(x,4.38,solids).filter(v=>v<.2799999).sort((a,b)=>b-a)[0]??null});}
 for(const x of [-4.3,0,4.3])results.baseline.step.push({x,gap:0-g(x,4.45)});
}else{
 if(feet.length!==2 || steps.length!==8 || bases.length!==4)throw Error('Unexpected geometry counts');
 for(const x of axes){
   const probes=[];for(const dx of [-.53,0,.53])for(const dz of [-.53,0,.53]){const xx=x+dx,zz=4.38+dz,B=points(xx,zz,bases),F=points(xx,zz,feet);if(!F.length||!B.length)throw Error('missing support '+xx);probes.push({x:xx,z:zz,baseToPlinth:min(B)-max(F),lowerToTerrain:min(F)-g(xx,zz)});}
   results.axes.push({x,footprintProbes:probes.length,worstBaseGap:Math.max(...probes.map(r=>r.baseToPlinth)),worstBottomGap:Math.max(...probes.map(r=>r.lowerToTerrain))});
 }
 const s=[...feet,...steps];
 for(let zi=0;zi<70;zi++)for(let xi=0;xi<=225;xi++){
  const x=-5.588+xi*(11.176/225), z=1.946+zi*(3.574/69);if(Math.abs(x)>1.29001&&z>5.23999)continue;
  const hits=points(x,z,s);if(hits.length<2)throw Error('vertical void '+[x,z,hits]);strips.push({x,z,d:min(hits)-g(x,z),top:max(hits)});
 }
 const edge=[]; for(let i=0;i<=80;i++){const x=-1.289+i*2.578/80,z=5.529;const y=points(x,z,steps);edge.push({x,bottomGap:min(y)-g(x,z),topToTerrain:max(y)-g(x,z)});}
 const ys=[];for(let i=0;i<8;i++){const z=5.53-(i+.33)*.39, d=points(0,z,steps);ys.push(max(d));if(points(0,z,feet).length>0||d.length<2)throw Error('filled door or missing tread');}
 results.treadTops=ys;results.checkedArea={samples:strips.length,worstBottomGap:Math.max(...strips.map(r=>r.d)),deepestBottom:Math.min(...strips.map(r=>r.d)),frontEdgeSamples:edge.length,worstEdgeBottom:Math.max(...edge.map(e=>e.bottomGap)),firstStepAboveGrade:[Math.min(...edge.map(e=>e.topToTerrain)),Math.max(...edge.map(e=>e.topToTerrain))]};
 if(results.axes.some(b=>b.worstBaseGap>1e-5||b.worstBottomGap>0)||results.checkedArea.worstBottomGap>0||ys.some((v,i)=>i&&Math.abs(v-ys[i-1]-.18)>.001))throw Error('failed '+JSON.stringify(results));
}
fs.writeFileSync(dest,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
