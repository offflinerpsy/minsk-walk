import * as T from 'three'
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
        vec2 q = vModelStone.xy*165.;
        float dust = fract(52.982*fract(dot(floor(q),vec2(.06711,.00584))));
        diffuseColor.rgb *= .855+.29*dust;
      `)
      shader.vertexShader = 'varying vec3 vModelStone;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vModelStone=vec3(position.x+position.z*.65,position.y+position.z*.32,position.z);')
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
      float sector = ${(tau/jet.count).toFixed(9)};
      float angle = mod(atan(pool.y,pool.x+.0001)+sector*.5,sector)-sector*.5;
      float mouth = length(vec2(r-${(jet.from-.012).toFixed(5)},r*angle));
      float wave = 1.-smoothstep(.06,.34,mouth);
      foam += wave*(.36+.15*cos(79.*mouth-8.*t));
      float fresnel = pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
      diffuseColor.rgb *= (.88+.08*ripple+.03*slopes.x)*mix(1.,.57,smoothstep(8.24,8.7,r));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.50,.71,.79),fresnel*.68);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.79,.93,.9),foam*(.49+.18*slopes.y));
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
  for(let i=0;i<jet.count;i++) mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(-tau*i/jet.count))
  return mesh
}

// Particle attributes encode local angle, time offset and a repeatable variation.
// No per-frame geometry uploads. Plumes and splash fans return to the surface.
function droplets(clock) {
  const data = [], kind = [], random = rand(487106828)
  function emit(a,t,type) {
    data.push(a,t,random()*2-1)
    kind.push(type,random()*2-1)
  }
  for (let i=0;i<jet.count;i++) {
    for (let k=0;k<180;k++) emit(tau*i/jet.count,(k+random())/180,0)
    for (let k=0;k<30;k++) emit(tau*i/jet.count,random(),1)
  }
  for (let k=0;k<2100;k++) emit(random()*tau,random(),2)
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data,3))
  g.setAttribute('kind',new T.Float32BufferAttribute(kind,2))
  g.boundingSphere = new T.Sphere(new T.Vector3(),radius)
  const mat = new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock,viewport:{value:800},brightness:{value:1}},
    vertexShader:`
      attribute vec2 kind;
      uniform float clock,viewport;
      varying float glint;
      void main(){
        float a=position.x, j=position.z, k=kind.y;
        float period=kind.x<.5 ? ${Math.sqrt(8*jet.peak/9.81).toFixed(5)} : (kind.x<1.5 ? .39 : 1.1);
        float t=fract(position.y+clock/period), b=4.*t*(1.-t);
        float r=mix(${jet.from.toFixed(5)},${jet.end.toFixed(5)},t);
        float h=${jet.peak}*b-.025;
        if(kind.x<.5){
          a+=k*t*t*.20;
          h+=j*b*(.03+.22*t);
          r+=t*t*j*.49;
        }else if(kind.x<1.5){
          r=${jet.end}+t*j*.69;
          h=(.11+.08*k)*b;
          a+=k*.25*t;
        }else{
          r=.16+.49*t*j;
          h=(1.49+.56*k)*b;
        }
        vec4 mv=modelViewMatrix*vec4(cos(a)*r,h,sin(a)*r,1.);
        gl_Position=projectionMatrix*mv;
        float pixels=viewport*projectionMatrix[1][1]*(.014+.007*j)/max(1.,-mv.z);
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
  group.add(...coping(),surface(clock),jets,spray)
  parent.add(group)
  return mode => {
    const amount = [1,.64,.21][mode] ?? 1
    spray.material.uniforms.brightness.value = amount
    jets.material.color.setHex(0xc6edff).multiplyScalar(amount)
  }
}
