// Metric stone joints and aggregate. Preserve all surface and collision vertices.
import * as T from 'three'
export function dressStone(mesh,origin,tangent,style){
 const pos=mesh.geometry.attributes.position
 const uv=new Float32Array(pos.count*2)
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i)-origin[0],z=pos.getZ(i)-origin[1]
   uv[2*i]=x*tangent[0]+z*tangent[1]
   uv[2*i+1]=z*tangent[0]-x*tangent[1]
 }
 mesh.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
 mesh.receiveShadow=true
 for(const m of [].concat(mesh.material)){
   m.customProgramCacheKey=()=>'kupala-mineral-'+style
   m.onBeforeCompile=s=>{
     s.vertexShader='varying vec2 stoneUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstoneUV=uv;')
     s.fragmentShader='varying vec2 stoneUV;\nfloat gritAt(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 p=stoneUV;
       vec2 px=max(fwidth(p),vec2(.0001));
       float clear=1.-smoothstep(.015,.092,max(px.x,px.y));
       float grit=gritAt(floor(p*125.))-.5;
       float fleck=gritAt(floor(p*47.))-.5;
       vec2 tile=p/${style==='kerb'?'vec2(.425,1.2)':'vec2(3.,.72)'}+vec2(.0,.5);
       vec2 uvEdge=abs(fract(tile+.5)-.5);
       vec2 aa=max(fwidth(tile),vec2(.001));
       vec2 seam=1.-smoothstep(vec2(.002),.008+aa,uvEdge);
       float joint=${style==='kerb'?'max(seam.x,seam.y)':'seam.y'};
       float tint=gritAt(floor(tile))-.5;
       float edge=1.-smoothstep(.025,.14,abs(p.x));
       diffuseColor.rgb*=1.+clear*(.29*grit+.19*fleck+.115*tint-.44*joint-.085*edge);
     `)
   }
 }
}
