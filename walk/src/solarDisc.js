import * as T from 'three'

// A luminous disc at infinity, depth tested against the scene. The same
// world-space vector points at the shadow light. Radius in radians.
export function sunDisc(scene){
 const tint=new T.Color()
 const disc=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{tint:{value:tint}},
   vertexShader:`varying vec2 p;
   void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;uniform vec3 tint;
   void main(){
     float d=length(p);
     float a=1.-smoothstep(.011,.016,d);
     float fall=(.38*exp(-d*17.)+.35*exp(-d*5.))*(1.-smoothstep(.28,.5,d));
     gl_FragColor=vec4(mix(tint,vec3(1.,.974,.87),a),min(1.,a+fall));
     #include <colorspace_fragment>
   }`
 }))
 disc.name='Солнечный диск';disc.renderOrder=-1;disc.scale.setScalar(440)
 scene.add(disc)
 const axis=new T.Vector3()
 return (camera,sun,mode)=>{
  disc.visible=mode!==2
  tint.set(mode===1?0xffb35c:0xffedb0)
  disc.position.copy(camera.position).addScaledVector(axis.copy(sun).normalize(),1120)
  disc.lookAt(camera.position)
 }
}
