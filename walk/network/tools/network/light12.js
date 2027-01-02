import * as T from 'three'

// A metre per texel. The 100 m camera grid translates by whole texels, so
// neither the footprint nor the reflection drifts at a streaming boundary.
const size=512
const scenes=new WeakMap()
function state(scene){
 let uniforms=scenes.get(scene)
 if(!uniforms){
  uniforms={pool12:{value:null},origin12:{value:new T.Vector2()},power12:{value:0}}
  scenes.set(scene,uniforms)
 }
 return uniforms
}

// R: irradiance. GBA: vector to the luminaire, in metres, for the wet
// reflection. Use the brighter footprint where two tapered tails overlap.
function stamp(data,x,z,{lx,lz,h,u,v}){
 const a=lx-x-.5,b=lz-z-.5
 const length=1.96*h,width=1.22*h
 const i0=Math.max(0,Math.ceil(a-length)),i1=Math.min(size-1,Math.floor(a+length))
 const j0=Math.max(0,Math.ceil(b-length)),j1=Math.min(size-1,Math.floor(b+length))
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const dx=a-i,dz=b-j
  const along=(dx*u+dz*v)/length,across=(dz*u-dx*v)/width
  const r=along*along+across*across
  if(r>=1)continue
  const level=Math.round(255*(1-r)*(1-r)/(1+3.2*r)),k=4*(j*size+i)
  if(level<=data[k])continue
  data[k]=level
  data[k+1]=Math.round(128+6*dx)
  data[k+2]=Math.round(128+6*dz)
  data[k+3]=Math.round(16*h)
 }
}

export function streetLight(scene){
 const {pool12,origin12,power12}=state(scene)
 let previous
 function update(x,z,lamps,sun){
  power12.value=lamps.length?(sun===2?1:sun===1?.58:0):0
  if(!power12.value||previous===lamps)return
  if(!pool12.value){
   const tex=new T.DataTexture(new Uint8Array(size*size*4),size,size)
   tex.minFilter=tex.magFilter=T.LinearFilter
   tex.name='District lamp irradiance'
   pool12.value=tex
  }
  previous=lamps
  const data=pool12.value.image.data
  data.fill(0)
  const ox=x-size/2,oz=z-size/2
  origin12.value.set(ox,oz)
  for(const lamp of lamps)stamp(data,ox,oz,lamp)
  pool12.value.needsUpdate=true
 }
 update.dispose=()=>{
  pool12.value?.dispose()
  pool12.value=null;power12.value=0;previous=null
 }
 return update
}

// Evaluated on the visible receiving triangles, before fog and colour
// conversion. No geometry above the surface and no shadow-map passes.
export function bindStreetLight(shader,scene,terrain=false){
 Object.assign(shader.uniforms,state(scene))
 const reflection=terrain?'':`
    if(street.x<.5){
      vec3 toLamp=normalize(vec3((tex12.g*255.-128.)/6.,tex12.a*15.9375,(tex12.b*255.-128.)/6.));
      vec3 toEye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 halfRay=normalize(toLamp+toEye);
      vec2 slope=halfRay.xz+.048*vec2(speck,smudge);
      // Narrower and brighter specular lobe in the mapped puddle shader.
      float sheen=exp2(-mix(12.,38.,wet11)*dot(slope,slope));
      float grain=1.+.45*fleck+.24*grit+.29*speck;
      reflected12=grain*sheen*(.19+.69*wet11);
    }
 `
 shader.fragmentShader=`
  uniform sampler2D pool12;
  uniform vec2 origin12;
  uniform float power12;
 `+shader.fragmentShader.replace('#include <opaque_fragment>',`
  if(power12>0.){
   vec2 coord12=(${terrain?'metres':'worldXZ'}-origin12)/${size}.;
   vec4 tex12=texture2D(pool12,coord12);
   if(tex12.r>0.){
    float fade12=1.-smoothstep(122.,182.,length(cameraPosition.xz-${terrain?'metres':'worldXZ'}));
    float reflected12=0.;
    ${reflection}
    vec3 warm12=vec3(1.,.665,.322)*power12*fade12;
    outgoingLight+=warm12*(1.74*diffuseColor.rgb*tex12.r+reflected12*sqrt(tex12.r));
   }
  }
  #include <opaque_fragment>
 `)
}
