// Metric city mesh: OSM footprints, mapped footpaths, carriageways and point features.
// Runtime geometry only; shaders/Canvas work entirely from the same local tile bytes.
import {clamp} from './core.js';
function color(hex,shade=1){return [16,8,0].map(v=>clamp(Math.round(((hex>>v)&255)*shade),0,255));}
const palette={ground:0x9eac8b,green:0x779065,water:0x7a9ead,road:0x637078,path:0xd8c7ad,paving:0xb9b5a6,wall:[0xcfb698,0xd7c9af,0xd8b9a0,0xcac3af],roof:0x746e69,lamp:0x4b5556,trunk:0x66564a,leaf:0x68805c};
export function buildScene(walk,earcut,viewport=800){
 const tris=[];
 // Canonical sample for each LOD band; approach and restored links bake the same scene.
 const pose=walk.at(Math.floor(walk.s/65)*65+32.5,0);
 function floor(x,z){const exact=walk.floor(x,z);if(exact!==null)return exact;
  const ov=walk.m.overview,id=x<walk.m.tiles[0].box[0]?0:x>=walk.m.tiles.at(-1).box[2]?ov.length-1:walk.tileAt(x),g=ov[id];if(!g)return 0;
  const i=clamp(g.xs.findLastIndex(n=>n<=x),0,g.xs.length-2),j=clamp(g.zs.findLastIndex(n=>n<=z),0,g.zs.length-2),a=clamp((x-g.xs[i])/(g.xs[i+1]-g.xs[i]),0,1),b=clamp((z-g.zs[j])/(g.zs[j+1]-g.zs[j]),0,1),k=j*g.xs.length+i,n=g.xs.length;
  return ((1-a)*g.h[k]+a*g.h[k+1])*(1-b)+((1-a)*g.h[k+n]+a*g.h[k+n+1])*b;}
 const pixels=(height,x,z)=>height*viewport/(2*Math.tan(34*Math.PI/180)*Math.max(1,Math.hypot(x-pose.x,z-pose.z)));
 let layer=-1;function tri(a,b,c,col){tris.push([a,b,c,col,layer]);}
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col);}
 function prism(x,z,width,h,col,top,base=floor(x,z),sides=5){
  const b=[],t=[];for(let i=0;i<sides;i++){const u=i*Math.PI*2/sides;let px=x+width*Math.cos(u),pz=z+width*Math.sin(u);b.push([px,base,pz]);t.push([px,base+h,pz]);}
  for(let i=0;i<sides;i++){const j=(i+1)%sides;quad(b[i],b[j],t[j],t[i],color(col,.83+.14*Math.cos(i*1.3)));}
  for(let i=1;i<t.length-1;i++)tri(t[0],t[i],t[i+1],color(top));
 }
 const point=(x,z,h=0)=>[x,floor(x,z)+h,z];
 for(const t of walk.residentTiles()){layer=t.id;
  // Clip ground exactly at the shared seam. Distinct tiles share the boundary row.
  for(let x=t.box[0];x<t.box[2];x+=10)for(let z=t.box[1];z<t.box[3];z+=10){const x1=Math.min(t.box[2],x+10),z1=Math.min(t.box[3],z+10);
   quad(point(x,z),point(x1,z),point(x1,z1),point(x,z1),[255,255,255]);}
 }layer=-1;
 for(const [id,g] of (walk.m.overview||[]).entries())if(!walk.loaded.has(id)){const {xs,zs,h}=g,nn=xs.length;
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){let v=(a,b)=>[xs[a],h[b*nn+a],zs[b]];quad(v(i-1,j-1),v(i,j-1),v(i,j),v(i-1,j),color(palette.ground));}
 }
 const all=walk.features();for(const f of (walk.m.skyline||[]))if(!all.has(f.id))all.set(f.id,f);
 for(const f of all.values()){
  let p=f.p;if(f.k==='building'){
   const hex=value=>/^#[0-9a-f]{6}$/i.test(value||'')?parseInt(value.slice(1),16):({gray:0x848981,silver:0xb2b7b3,darkseagreen:0x98ac92,beige:0xd4ccb2,white:0xdedfd2,red:0xa76554,yellow:0xdbca9f}[value]),h=Number(f.h),col=hex(f.paint)??(f.kind==='column'||['w89831250','w25528665'].includes(f.id)?0xd8cfbb:palette.wall[parseInt(f.id.slice(1),10)%4]),cx=p.reduce((v,q)=>v+q[0],0)/p.length,cz=p.reduce((v,q)=>v+q[1],0)/p.length;
   const reference=Number.isFinite(f.base)?f.base:floor(cx,cz);
   const orient=Math.sign(p.reduce((v,a,i)=>i?v+p[i-1][0]*a[1]-a[0]*p[i-1][1]:v,0))||1,top=f.top??(reference+h),base=(x,z)=>f.minH>0?reference+f.minH:Math.min(reference-2,floor(x,z)-1);
   for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
    quad([a[0],base(...a),a[1]],[b[0],base(...b),b[1]],[b[0],top,b[1]],[a[0],top,a[1]],color(col,.86+.12*(dx-dz)/l));
    // Only mapped storey counts receive schematic fenestration. No inferred window is an OSM object or a surveyed opening.
    if(f.levels>=2&&!f.minH&&f.kind!=='column'&&l>5&&pixels(h,cx,cz)>13){
     const levels=Math.min(12,f.levels),nb=Math.min(24,Math.floor(l/3.8));const off=.045,ex=dz/l*off,ez=-dx/l*off;
     const sign=orient;for(let row=0;row<levels;row++)for(let j=0;j<nb;j++){
      const u=(j+.26)/nb,v=(j+.74)/nb,y0=reference+(row+.30)*h/levels,y1=Math.min(top-.35,reference+(row+.73)*h/levels);
      if(y1<=y0)continue;const wx=t=>a[0]+t*dx+sign*ex,wz=t=>a[1]+t*dz+sign*ez;
      quad([wx(u),y0,wz(u)],[wx(v),y0,wz(v)],[wx(v),y1,wz(v)],[wx(u),y1,wz(u)],color(0x79837e,.85+.09*(dx-dz)/l));
     }
    }}
   const shape=p.slice(0,-1);for(const idx of earcut(shape)){tri(...idx.map(i=>[shape[i][0],top,shape[i][1]]),color(hex(f.roof)??palette.roof));if(f.minH>0)tri(...idx.map(i=>[shape[i][0],reference+f.minH,shape[i][1]]),color(0x857d6d));}
  }else if(f.k==='lamp'){if(pixels(5.8,...p)<3)continue;prism(...p,.13,5.8,palette.lamp,palette.lamp);prism(...p,.40,.20,0xcbb98e,0xe6d1a5,floor(...p)+5.8);}
  else if(f.k==='tree'){if(pixels(6,...p)<4)continue;prism(...p,.18,3.2,palette.trunk,palette.trunk);prism(...p,2.45,3.3,palette.leaf,0x81926c,floor(...p)+2.7,pixels(6,...p)>=28?8:4);}
  else if(f.k==='bench'){if(pixels(.44,...p)<1.5)continue;prism(...p,.62,.44,0x8c7461,0xa18a74, floor(...p),4);}
 }
 return tris;
}
