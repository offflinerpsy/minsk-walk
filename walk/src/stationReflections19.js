// The walkers on the square may be behind the camera. Stage their positions
// before frustum rejection, without drawing or animating any extra meshes.
const scenes = new WeakMap()
const limit = 8
export function stationWalkers(scene = {}) {
  let pool = scenes.get(scene)
  if (pool) return pool
  const data = new Float32Array(4 * limit)
  const tint = new Float32Array(4 * limit)
  const count = { value: 0 }
  pool = {
    uniforms: { squareFeet: { value: data }, squareCoat: { value: tint }, squareCount: count },
    begin(x,z) {
      count.value = 0
      return (x+395)**2 + (z-1782)**2 < 45**2
    },
    record(x,y,z,actor,d,len) {
      if (count.value >= limit || Math.abs(x+395)>29 || Math.abs(z-1782)>29) return
      const depth = .298385*(x+403) - .954445*(z-1808) - 27.047
      if (depth<.4 || depth>26) return
      const fade = Math.min(1,d/1.4,(len-d)/1.4,(26-depth)/5)
      if (fade<=0) return
      const i = 4*count.value++
      data[i]=x
      data[i+1]=y
      data[i+2]=z
      data[i+3]=actor.scale
      const c=actor.color
      tint[i]=(c>>>16&255)/255
      tint[i+1]=(c>>>8&255)/255
      tint[i+2]=(c&255)/255
      tint[i+3]=fade
    }
  }
  scenes.set(scene,pool)
  return pool
}

export const squareUniforms = `
  uniform vec4 squareFeet[${limit}], squareCoat[${limit}];
  uniform int squareCount;
`

// At this height the plinth generally hides the lower body. Trace only
// downward or nearly horizontal reflected rays through the lower lights.
export const squareLight = `
  if(door13 && height13<2.25 && ray13.y<.07 && squareCount>0){
    float denom19=1./max(dot(ray13.xz,ray13.xz),.01);
    float closest19=40.;
    for(int i19=0;i19<${limit};i19++){
      if(i19>=squareCount)break;
      vec4 body19=squareFeet[i19];
      vec3 delta19=body19.xyz-metre;
      float t19=dot(delta19.xz,ray13.xz)*denom19;
      if(t19<=0. || t19>=closest19)continue;
      vec3 diff19=(t19*ray13-delta19)/body19.w;
      float x19=length(diff19.xz);
      float y19=diff19.y;
      if(x19>.36 || y19<0. || y19>1.89)continue;
      float head19=length(vec2(x19,(y19-1.65)*.76))-.12;
      float torso19=length(vec2(x19,max(abs(y19-1.13)-.21,0.)))-.239;
      float legs19=length(vec2(abs(x19-.104),max(abs(y19-.435)-.32,0.)))-.092;
      float mask19=1.-smoothstep(-.025,.038,min(head19,min(torso19,legs19)));
      vec4 coat19=squareCoat[i19];
      vec3 color19=coat19.rgb*coat19.rgb*.4;
      if(legs19<torso19)color19=vec3(.032,.037,.043);
      if(head19<torso19)color19=y19>1.7?vec3(.029,.022,.021):vec3(.19,.111,.082);
      reflected13=mix(reflected13,color19*(1.-.66*night13),mask19*coat19.a);
      if(mask19>.5)closest19=t19;
    }
  }`
