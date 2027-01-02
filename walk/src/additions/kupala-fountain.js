import * as T from 'three'
import { fountain20, sectorCentre, halfGap, wreathSite, smallJets } from './fountain20.js'
import { ground, rand } from '../geo.js'
import { retaining } from '../kupalaParkLayout.js'

// OSM way 487106828 has 13 nearly equidistant vertices and a repeated endpoint.
export const fountainWay = '487106828'
const anchors = retaining.find(w=>w.way===fountainWay).xz.slice(0,-1)
const mean = fn => anchors.reduce((sum,p)=>sum+fn(p),0)/anchors.length
const x = mean(p=>p[0]), z = mean(p=>p[1])
const radius = mean(([a,b])=>Math.hypot(a-x,b-z))
export const basin = {x,z,radius,level:ground(x,z)+.535}
const tau = 2*Math.PI
export const jet = { count:72, from:radius-.84, end:1.17, peak:3.69 }

// Leave the submerged stone clear. Share angles, pressure and travel
// times across meshes, spray particles and the corresponding water shader.
const stepAngle=(tau-2*halfGap)/(jet.count-1)
const streams20=Array.from({length:jet.count},(_,i)=>({
  angle:sectorCentre+halfGap+i*stepAngle,
  pressure:1+.044*Math.sin(i*2.872)+.021*Math.sin(i*1.31)
}))

// Keep one horizontal waterline across the sloping terrain. All local Y values
// are relative to this datum. The foot is inside the existing collision buffer.
function coping() {
  const profile = [
    [.016,-.88],[.016,-.49],[-.016,-.455],[-.117,-.126],[-.13,-.115],
    [-.396,-.115],[-.406,-.152],[-.406,-.88],
  ]
  const cap = []
  for (let i=0;i<=24;i++) {
    const a = tau*i/24
    cap.push([-.258+.213*Math.cos(a),.015+.141*Math.sin(a)])
  }
  function turned(points,base) {
    const g = new T.LatheGeometry(points.map(([dr,h])=>new T.Vector2(radius+dr,h)),256)
    const colors = []
    for (let i=0;i<g.attributes.position.count;i++) {
      const segment = Math.floor(i/points.length)
      const [dr,h] = points[i%points.length]
      const shade = 1+.055*Math.cos(segment*1.33)+.035*Math.cos(segment*.37)
      const c = new T.Color(base ? 0xa77d70 : 0x77544e)
      const wet = dr<-.32 && h<.045
      c.multiplyScalar(shade*(wet ? .52 : base && h>-.17 ? .63 : 1))
      colors.push(c.r,c.g,c.b)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const m = new T.MeshStandardMaterial({vertexColors:true,roughness:base ? .66 : .26})
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 q = vec2(vModelStone.x+vModelStone.z*.65,vModelStone.y+vModelStone.z*.32)*165.;
        float inner20=1.-smoothstep(8.68,8.84,length(vModelStone.xz));
        float film20=inner20*(1.-smoothstep(.01,.084,vModelStone.y));
        diffuseColor.rgb*=1.-film20*.34;
        diffuseColor.rgb+=vec3(.058,.072,.081)*inner20*(1.-smoothstep(.0,.019,abs(vModelStone.y-.006)));
        float dust = fract(52.982*fract(dot(floor(q),vec2(.06711,.00584))));
        diffuseColor.rgb *= .855+.29*dust;
      `)
      shader.vertexShader = 'varying vec3 vModelStone;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vModelStone=position;')
      shader.fragmentShader = 'varying vec3 vModelStone;\n'+shader.fragmentShader
    }
    const mesh = new T.Mesh(g,m)
    mesh.name = base ? 'kupala-foot' : 'kupala-wet-lip'
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  return [turned(profile,true),turned(cap,false)]
}

function surface(clock) {
  const mesh = new T.Mesh(new T.CircleGeometry(radius-.39,256).rotateX(-Math.PI/2),
    new T.MeshPhongMaterial({color:0x548a86,specular:0xe0f2ed,shininess:52}))
  mesh.name = 'kupala-water'
  mesh.receiveShadow = true
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.poolTime = clock
    shader.vertexShader = 'varying vec2 pool;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n pool=position.xz;')
    shader.fragmentShader = 'varying vec2 pool; uniform float poolTime;\n'+shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      float r = length(pool);
      float t = poolTime;
      vec2 p = pool + .046*sin(pool.yx*5.2+t);
      float ripple = sin(23.*r-7.*t+sin(p.x*3.));
      vec2 slopes = vec2(cos(dot(p,vec2(8.,18.))+t*3.), sin(dot(p,vec2(14.,-9.))-t*2.));
      slopes += .65*cos(p.yx*29.+t*4.)+.8*ripple*p/max(.1,r);
      normal = normalize(normal + mat3(viewMatrix)*vec3(slopes.x,0.,slopes.y)*.078);
      float foam = (1.-smoothstep(.08,.49,abs(r-${jet.end.toFixed(3)}))) + 1.-smoothstep(.18,.77,r);
      // Fold azimuth to a single outlet for a ring of overlapping wavelets.
      float sector = ${stepAngle.toFixed(9)};
      vec2 side20=vec2(${Math.cos(wreathSite.yaw).toFixed(8)},${(-Math.sin(wreathSite.yaw)).toFixed(8)});
      vec2 local20=vec2(dot(pool,side20),dot(pool,vec2(-side20.y,side20.x)));
      float around20=abs(atan(local20.x,local20.y+.00001));
      float slot20=around20-${halfGap};
      float angle=slot20<0.?slot20:mod(slot20+sector*.5,sector)-sector*.5;
      float mouth = length(vec2(r-${(jet.from-.012).toFixed(5)},r*angle));
      float wave = 1.-smoothstep(.06,.34,mouth);
      foam += wave*(.36+.15*cos(79.*mouth-8.*t));
      vec2 rel20=local20-vec2(.086,${wreathSite.offset});
      vec2 gap20=abs(rel20)-vec2(1.22,.655);
      float edge20=length(max(gap20,vec2(0.)))+min(max(gap20.x,gap20.y),0.);
      float rim20=abs(r-${(radius-.47).toFixed(6)});
      float coast20=min(rim20,abs(edge20));
      float wake20=1.-smoothstep(.0,.34,coast20);
      float surge20=sin(coast20*97.-3.8*t+slopes.y);
      diffuseColor.rgb*=1.-.49*wake20;
      foam+=wake20*(.123+.098*surge20)+.34*(1.-smoothstep(.0,.029,coast20));
      ${smallJets.map(([x,z])=>`{
        float splash20=length(local20-vec2(${x},${z}));
        foam+=(1.-smoothstep(.09,.49,splash20))*(.57+.27*sin(65.*splash20-9.*t));
      }`).join('\n')}
      float fresnel = pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
      diffuseColor.rgb *= (.88+.08*ripple+.03*slopes.x)*mix(1.,.57,smoothstep(8.24,8.7,r));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.50,.71,.79),fresnel*.68);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.79,.93,.9),clamp(foam*(.53+.15*slopes.y),0.,1.));
    `)
  }
  return mesh
}

// Mechanical arc with a small immersed end. The same equation drives the spray.
export function arcPoint(t) {
  return new T.Vector3(jet.from+(jet.end-jet.from)*t,4*jet.peak*t*(1-t)-.025,0)
}

function streams() {
  class Arc extends T.Curve { getPoint(t) { return arcPoint(t) } }
  const g = new T.TubeGeometry(new Arc(),32,.014,5,false)
  const m = new T.MeshBasicMaterial({color:0xc6edff,transparent:true,opacity:.43,depthWrite:false})
  const mesh = new T.InstancedMesh(g,m,jet.count)
  mesh.name = 'kupala-jets'
  for(const [i,{angle,pressure}] of streams20.entries()){
    mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(-angle).scale(new T.Vector3(1,pressure,1)))
  }
  return mesh
}

// Particle attributes encode local angle, time offset and a repeatable variation.
// No per-frame geometry uploads. Plumes and splash fans return to the surface.
function droplets(clock) {
  const data = [], kind = [], random = rand(487106828)
  function emit(a,t,type,pressure=1) {
    data.push(a,t,random()*2-1)
    kind.push(type,random()*2-1,pressure)
  }
  for (const {angle,pressure} of streams20) {
    for (let k=0;k<180;k++) emit(angle,(k+random())/180,0,pressure)
    for (let k=0;k<30;k++) emit(angle,random(),1)
  }
  for (let k=0;k<2100;k++) emit(random()*tau,random(),2)
  for(const [x,z,h] of smallJets){
    for(let k=0;k<260;k++)emit(Math.atan2(z,x)-wreathSite.yaw,(k+random())/260,Math.hypot(x,z),h)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data,3))
  g.setAttribute('kind',new T.Float32BufferAttribute(kind,3))
  g.boundingSphere = new T.Sphere(new T.Vector3(),radius)
  const mat = new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock,viewport:{value:800},brightness:{value:1}},
    vertexShader:`
      attribute vec3 kind;
      uniform float clock,viewport;
      varying float glint;
      void main(){
        float a=position.x, j=position.z, k=kind.y;
        float period=kind.x<.5 ? ${Math.sqrt(8*jet.peak/9.81).toFixed(5)}*sqrt(kind.z) : (kind.x<1.5 ? .39 : 1.1);
        if(kind.x>2.5)period=sqrt(8.*kind.z/9.81);
        float t=fract(position.y+clock/period), b=4.*t*(1.-t);
        float r=mix(${jet.from.toFixed(5)},${jet.end.toFixed(5)},t);
        float h=(${jet.peak}*b-.025)*kind.z;
        if(kind.x<.5){
          a+=k*t*t*.129;
          h+=j*b*(.027+.126*t);
          r+=t*t*j*.36;
        }else if(kind.x<1.5){
          r=${jet.end}+t*j*.69;
          h=(.11+.08*k)*b;
          a+=k*.25*t;
        }else if(kind.x>2.5){
          r=kind.x+j*(.036+.285*t*t);
          a+=k*(.007+.066*t*t);
          h=kind.z*(1.+.26*k)*b-.012;
        }else{
          r=.087+.46*t*j;
          h=(1.62+.71*k)*b;
        }
        vec4 mv=modelViewMatrix*vec4(cos(a)*r,h,sin(a)*r,1.);
        gl_Position=projectionMatrix*mv;
        float pixels=viewport*projectionMatrix[1][1]*(.014+.007*j+(kind.x>1.5?.009:0.))/max(1.,-mv.z);
        gl_PointSize=clamp(pixels,1.,8.);
        glint=min(1.,pixels)*(.61+.31*k);
      }`,
    fragmentShader:`
      uniform float brightness;
      varying float glint;
      void main(){
        vec2 d=2.*gl_PointCoord-1.;
        gl_FragColor=vec4(vec3(1.23,1.43,1.56)*brightness,glint*(1.-smoothstep(.12,1.,dot(d,d))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mist = new T.Points(g,mat)
  mist.name = 'kupala-spray'
  mist.renderOrder = 1
  const size = new T.Vector2()
  mist.onBeforeRender = renderer => { mat.uniforms.viewport.value=renderer.getDrawingBufferSize(size).y }
  return mist
}

export function installBasin(parent,clock={value:0}) {
  const group = new T.Group()
  group.name = 'kupala-fountain'
  group.position.set(x,basin.level,z)
  const spray = droplets(clock), jets = streams()
  group.add(...coping(),surface(clock),fountain20(),jets,spray)
  parent.add(group)
  return mode => {
    const amount = [1,.64,.21][mode] ?? 1
    spray.material.uniforms.brightness.value = amount
    jets.material.color.setHex(0xc6edff).multiplyScalar(amount)
  }
}
