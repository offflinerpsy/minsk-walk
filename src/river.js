import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { city, R } from './geo.js'

const shader = {
  name: 'Svislach',
  uniforms: {
    ...Reflector.ReflectorShader.uniforms,
    time: { value: 0 },
    lightLevel: { value: 1 },
    strength: { value: 0 },
  },
  vertexShader: `
 uniform mat4 textureMatrix;
 varying vec4 reflection;
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   reflection=textureMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
  fragmentShader: `
 uniform sampler2D tDiffuse;
 uniform float time,lightLevel,strength;
 varying vec4 reflection;
 varying vec3 world;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+31.32);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
   vec3 eye=cameraPosition-world;
   float d=length(eye);
   vec3 V=eye/d;
   vec2 p=world.xz+vec2(.08,.15)*time;
   float broad=noise(p*.7+vec2(0.,time*.15));
   float a=noise(p*vec2(1.9,6.1)+broad*1.2);
   float b=noise((p.yx*.65-p.xy)*vec2(6.,2.)+vec2(a,-time*.82));
   float wave=(a-.5)*.57+(b-.5)*.43;
   vec3 N=normalize(vec3((a-.5)*.16,1.,(b-.5)*.19));
   vec2 uv=reflection.xy/max(.001,reflection.w);
   vec2 ripple=vec2(wave,b-.5)*mix(.046,.012,smoothstep(25.,180.,d));
   vec3 sky=vec3(.45,.62,.75)*lightLevel;
   vec3 reflected=mix(sky,texture2D(tDiffuse,clamp(uv+ripple,.002,.998)).rgb,strength);
   float fresnel=pow(1.-max(0.,dot(V,N)),3.);
   vec3 deep=vec3(.024,.101,.114)*lightLevel*(.87+.26*broad+.45*wave);
   vec3 col=mix(deep,reflected*vec3(.78,.91,.93),.24+.64*fresnel);
   float shine=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.78,.6,.165)))),370.);
   col+=vec3(1.,.91,.72)*lightLevel*(1.9*shine+smoothstep(.28,.48,wave)*.045);
   col=mix(col,sky,1.-exp(-.0000032*d*d));
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`,
}
export function river(scene) {
  // The terrain texture contains a transparent river cutout except for bridge decks.
  const small = innerWidth < 750
  const plane = new Reflector(new T.PlaneGeometry(R * 2, R * 2), {
    textureWidth: small ? 384 : 768,
    textureHeight: small ? 256 : 512,
    shader,
    multisample: 0,
    clipBias: 0.0007,
  })
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -0.62
  plane.renderOrder = 10
  scene.add(plane)
  const u = plane.material.uniforms,
    reflect = plane.onBeforeRender
  let last = -100,
    enabled = false
  const prev = new T.Vector3(1e5, 0, 0)
  plane.onBeforeRender = (renderer, scene, camera) => {
    const now = performance.now(),
      moved = prev.distanceToSquared(camera.position) > 24 * 24
    if (!enabled || (!moved && now - last < (small ? 145 : 82))) return
    if (!renderer.extensions.has('EXT_color_buffer_float')) {
      u.strength.value = 0
      return
    }
    last = now
    prev.copy(camera.position)
    reflect.call(plane, renderer, scene, camera)
  }
  const banks = city.water.flat()
  let bx = Infinity,
    bz = Infinity
  return {
    tick(t, { x, z }) {
      u.time.value = t
      if (Math.abs(x - bx) + Math.abs(z - bz) < 9) return
      bx = x
      bz = z
      let d = Infinity
      for (const p of banks)
        for (let i = 0; i < p.length; i += 2) d = Math.min(d, (p[i] - x) ** 2 + (p[i + 1] - z) ** 2)
      u.strength.value = 1 - T.MathUtils.smoothstep(Math.sqrt(d), small ? 90 : 165, small ? 190 : 310)
      enabled = u.strength.value > 0
    },
    light(phase) {
      u.lightLevel.value = [1, 0.63, 0.12][phase]
      last = -100
    },
  }
}
