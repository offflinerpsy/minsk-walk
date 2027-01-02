import * as T from 'three'
import {frontage,baySize} from './fronts12.js'
import {city,ground,R} from '../../../src/geo.js'

const limit=48
const detailed=new Set(city.buildings.map(b=>b[0]))

// Reuse the shell's decimetre rings, flat roof elevations and window counts.
// Keep the closest edges, not the closest footprint centroids.
export function puddleWalls(shell,x,z){
 const a=Math.floor(x/300),b=Math.floor(z/300),rows=[]
 for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
  for(const [id,h,,kind,outline] of shell.tiles[i+','+j]||[]){
   if(detailed.has(id)||outline.length<6||h<=0)continue
   const ring=[]
   let roof=-Infinity
   for(let k=0;k<outline.length;k+=2){
    const u=outline[k]*.1,v=outline[k+1]*.1
    roof=Math.max(roof,ground(u,v)+h)
    ring.push(new T.Vector2(u,v))
   }
   if(!T.ShapeUtils.isClockWise(ring))ring.reverse()
   const family=frontage(id,kind,h),pitch=baySize[family]
   const floors=kind===2?0:Math.max(1,Math.round(h/3.15))
   for(let k=0;k<ring.length;k++){
    const {x:u,y:v}=ring[k],end=ring[(k+1)%ring.length]
    const dx=end.x-u,dz=end.y-v,w=Math.hypot(dx,dz)
    if(w<.01)continue
    const t=T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/(w*w),0,1)
    const d=Math.hypot(x-u-t*dx,z-v-t*dz)
    if(d>72)continue
    rows.push({id,family,u,v,dx,dz,d,roof,h,cols:w<2.5?0:Math.max(1,Math.round(w/pitch)),floors})
   }
  }
 }
 return rows.sort((a,b)=>a.d-b.d).slice(0,limit)
}

const scenes=new WeakMap()
function state(scene){
 if(!scenes.has(scene)){
  const enabled=scene.userData.puddle12??={value:1}
  scenes.set(scene,{
   puddleEnabled12:enabled,wallCount12:{value:0},
   footprint12:{value:new Float32Array(limit*4)},
   elevation12:{value:new Float32Array(limit*4)}
  })
 }
 return scenes.get(scene)
}

export function createPuddles(scene,shell){
 const {wallCount12,footprint12,elevation12}=state(scene)
 let lastX,lastZ
 function update(x,z){
  const a=Math.floor(x/16)*16+8,b=Math.floor(z/16)*16+8
  if(a===lastX&&b===lastZ)return
  lastX=a;lastZ=b
  wallCount12.value=0
  if(!shell||Math.max(Math.abs(a),Math.abs(b))<R-100)return
  const walls=puddleWalls(shell,a,b)
  walls.forEach(({id,family,u,v,dx,dz,roof,h,cols,floors},k)=>{
   footprint12.value.set([u,v,dx,dz],k*4)
   // Integral parts hold bay and floor counts. Exact binary fractions
   // carry the paint index and facade family without another uniform array.
   elevation12.value.set([roof,h,cols+(id%6)/8,floors+family/16],k*4)
  })
  wallCount12.value=walls.length
 }
 update.dispose=()=>{wallCount12.value=0;lastX=lastZ=undefined}
 return update
}

// Trace only pixels already marked wet. Keep the world ray before the sky's
// azimuth transform. Wall spans and bay counts match shellGeometry, while
// the reflected material omits balcony projections and small sash details.
const trace=`
 uniform vec4 footprint12[${limit}], elevation12[${limit}];
 uniform int wallCount12;
 uniform float puddleEnabled12;
 float cross12(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
 vec3 facade12(vec3 origin,vec3 dir,vec3 sky,float energy){
  float best=64.;
  vec4 wall=vec4(0.);
  vec2 uv=vec2(0.);
  for(int i=0;i<${limit};i++){
   if(i>=wallCount12)break;
   vec4 side=footprint12[i];
   vec2 q=side.xy-origin.xz;
   float den=cross12(dir.xz,side.zw);
   if(abs(den)<.0001)continue;
   float t=cross12(q,side.zw)/den;
   if(t<=.02||t>=best)continue;
   float f=cross12(q,dir.xz)/den;
   if(f<0.||f>1.)continue;
   vec4 surface=elevation12[i];
   float y=surface.x-origin.y-t*dir.y;
   if(y<0.||y>surface.y+.45)continue;
   best=t;
   wall=surface;
   uv=vec2(f*floor(wall.z),y*floor(wall.w)/wall.y);
  }
  if(best>=64.)return sky;
  float paint=fract(wall.z)*8.;
  vec3 coat=paint<.5?vec3(.784,.687,.515):paint<1.5?vec3(.768,.745,.665):
    paint<2.5?vec3(.694,.54,.412):paint<3.5?vec3(.59,.59,.546):
    paint<4.5?vec3(.694,.618,.381):vec3(.503,.558,.565);
  float family=fract(wall.w)*16.;
  bool curtainWall=family==6.||family==10.;
  vec2 bay=fract(uv)-.5,q=abs(bay);
  vec2 edge=vec2(.218,.252);
  if(family==1.)edge=vec2(.268,.253);
  if(family==2.)edge=vec2(.201,.282);
  if(family==3.)edge=vec2(.282,.231);
  if(family==4.)edge=vec2(.245,.26);
  if(family==5.)edge=vec2(.211,.237);
  if(family==6.)edge=vec2(.479,.369);
  if(family==7.)edge=vec2(.242,.25);
  if(family==8.)edge=vec2(.28,.326);
  if(family==9.)edge=vec2(.372,.308);
  if(family==10.)edge=vec2(.466,.394);
  vec2 glass=1.-smoothstep(edge-.027,edge+.027,q);
  float pane=glass.x*glass.y;
  if(family>0.&&family<6.&&mod(floor(uv.x)+family,6.)<.5)
   coat*=vec3(.58,.69,.78);
  if(curtainWall){
   coat=family==6.?vec3(.18,.24,.27):vec3(.62,.56,.49);
   if(bay.y>.25)coat=vec3(.054,.071,.076);
  }
  float unit=fract(sin(dot(floor(uv),vec2(7.12,21.93)))*457.72);
  float night=1.-smoothstep(.2,1.35,energy);
  vec3 windowTint=vec3(.061,.105,.151)*(.72+.55*unit);
  if(curtainWall){
   windowTint=vec3(.148,.21,.255)*(.8+.4*unit);
   windowTint*=.48+.52*smoothstep(.002,.023,min(q.x,abs(bay.y+.21)));
  }else{
   float frame=family==1.||family==3.?abs(q.x-.36*edge.x):q.x;
   windowTint=mix(vec3(.3,.27,.24),windowTint,smoothstep(.002,.022,frame));
  }
  vec3 color=mix(coat,windowTint,pane)*energy*.46;
  color+=pane*night*step(.71,unit)*vec3(.42,.22,.078);
  return mix(color,sky,smoothstep(42.,64.,best));
 }
`
export function bindPuddles(shader,scene){
 Object.assign(shader.uniforms,state(scene))
 shader.fragmentShader=trace+shader.fragmentShader
  .replace('vec3 ray=reflect(incident,ripple);','vec3 ray=reflect(incident,ripple); vec3 reflectedRay12=ray;')
  .replace('float fresnel=',`
    if(puddleEnabled12>0.&&wallCount12>0&&dot(vViewPosition,vViewPosition)<576.){
     float range12=length(vViewPosition);
     vec3 waterOrigin12=vec3(worldXZ.x,cameraPosition.y+incident.y*range12,worldXZ.y);
     vec3 bounce12=facade12(waterOrigin12,reflectedRay12,light11,intensity11);
     light11=mix(light11,bounce12,1.-smoothstep(14.,24.,range12));
    }
    float fresnel=`)
}
