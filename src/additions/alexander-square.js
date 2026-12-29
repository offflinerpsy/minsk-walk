import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { fountainCentre, rimProfile, northScale, waterLevel, basinDatum } from '../alexanderGeometry.js'

const bronze = new T.MeshStandardMaterial({ color: 0x646c59, roughness: 0.53, metalness: 0.42 })
const raisedBronze = new T.MeshStandardMaterial({ color: 0x778071, roughness: 0.56, metalness: 0.42 })
const eye = new T.MeshStandardMaterial({ color: 0x434d42, roughness: .72 })
const grout = new T.MeshStandardMaterial({ color: 0x5d6359, roughness: .99 })
const cap = new T.MeshStandardMaterial({ color: 0x88877c, roughness: .94 })
const concrete = new T.MeshStandardMaterial({ color: 0x829086, roughness: .99 })
const stone = [0x888878,0x707365,0x9a9787,0x7d8075,0xa2a096,0x686f66].map(c => new T.MeshStandardMaterial({color:c,roughness:.975}))
function mesh(parent, geometry, material, name = '', shadows = true) {
  const m = new T.Mesh(geometry, material)
  m.name = name
  m.castShadow = shadows
  m.receiveShadow = true
  parent.add(m)
  return m
}
function unit(parent,name,p,s,material=bronze) {
  const m = mesh(parent,new T.SphereGeometry(1,20,12),material,name)
  m.position.set(...p)
  m.scale.set(...s)
  return m
}
const point = (p) => new T.Vector3(...p)
function stroke(parent,name,controls,material=bronze,resolution=28,n=12) {
  const curve = new T.CatmullRomCurve3(controls.map(([v]) => point(v)))
  const frames=curve.computeFrenetFrames(resolution,false), p=[], faces=[]
  for(let i=0;i<=resolution;i++){
    const c=curve.getPointAt(i/resolution), at=i/resolution*(controls.length-1)
    const j=Math.min(controls.length-2,Math.floor(at)),f=at-j
    const r=T.MathUtils.lerp(controls[j][1],controls[j+1][1],f)
    const scale=T.MathUtils.lerp(controls[j][2]??1,controls[j+1][2]??1,f)
    for(let a=0;a<n;a++){
      const t=a/n*Math.PI*2
      p.push(...c.clone().addScaledVector(frames.normals[i],r*Math.cos(t)).addScaledVector(frames.binormals[i],r*scale*Math.sin(t)))
      if(i<resolution){ const b=i*n+a,d=i*n+(a+1)%n; faces.push(b,d,b+n,d,d+n,b+n) }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(faces);g.computeVertexNormals()
  const m=mesh(parent,g,material,name);m.material.side=T.DoubleSide
  return m
}
function feather(parent,p,q,width,material=raisedBronze) {
  const P=point(p),Q=point(q),dir=Q.clone().sub(P), centre=P.clone().lerp(Q,.53)
  const f=unit(parent,'',centre.toArray(),[width,dir.length()*.57,width*.28],material)
  f.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
}
function swan(root) {
  const s = new T.Group(); s.name='Лебедь';root.add(s)
  unit(s,'Корпус',[0,.43,.05],[.335,.288,.50])
  unit(s,'Грудь',[0,.562,.31],[.234,.215,.25],raisedBronze)
  stroke(s,'S-образная шея',[[[.007,.55,.34],.149],[[.006,.74,.40],.103],[[.012,.90,.37],.076],[[.017,1.08,.335],.064],[[.022,1.18,.395],.062],[[.026,1.26,.524],.064],[[.031,1.37,.56],.075]],raisedBronze,40,16)
  const head=unit(s,'Голова',[.033,1.391,.565],[.086,.104,.098]); head.rotation.x=-.22
  for(const sign of [-1,1]) unit(s,'Глаз',[.033+sign*.079,1.41,.603],[.012,.014,.013],eye)
  stroke(s,'Клюв верх',[[[.033,1.422,.623],.059,.45],[[.033,1.52,.692],.041,.43],[[.035,1.62,.711],.008,.55]],raisedBronze)
  stroke(s,'Клюв низ',[[[.033,1.383,.624],.047,.37],[[.036,1.491,.718],.024,.53],[[.037,1.594,.774],.006,.65]],bronze)
  for(const sign of [-1,1]){
    const wing=new T.Group();wing.name=sign<0?'Ближнее крыло':'Дальнее крыло';s.add(wing)
    // Irregular wings form different daylight silhouettes from opposite sides.
    const R=(x,y,z)=>[sign*x,y+(sign>0?.15*x:0),z+(sign<0?-.07*x:0)]
    stroke(wing,'Плечо крыла',[[R(.15,.455,.20),.196,.56],[R(.44,.554,.139),.265,.49],[R(.67,.716,-.015),.219,.385],[R(.92,.934,-.21),.113,.52],[R(1.127,1.041,-.31),.032,.45]],bronze,28,14)
    for(let i=0;i<10;i++){
      const t=i/9
      feather(wing,R(.37+t*.61,.68+t*.29,.1-t*.30),R(.445+t*.685,.405+t*.555,-.28-.10*Math.sin(t*3.14)),.069-t*.026,i%3!==0?raisedBronze:bronze)
    }
    for(let i=0;i<8;i++){
      const t=i/7
      feather(wing,R(.22+t*.62,.53+t*.355,.27-t*.41),R(.26+t*.69,.457+t*.45,.051-t*.32),.056,i%3===0?raisedBronze:bronze)
    }
  }
  for(let i=0;i<5;i++) feather(s,[(i-2)*.047,.34,-.27],[(i-2)*.086,.17,-.66+.02*Math.abs(i-2)],.059)
  stroke(s,'Лапы',[[[.12,.345,.08],.059],[[.143,.185,.10],.045],[[.15,.125,.18],.062],[[.16,.114,.24],.034]],bronze,15)
}
function boy(root) {
  const m=new T.Group();m.name='Мальчик';root.add(m)
  // An independently modelled historical sculpture, deliberately without a
  // photogrammetric or anatomical-completeness claim.
  unit(m,'Торс',[.123,.938,-.284],[.248,.365,.177]).rotation.z=-.18
  unit(m,'Наклон корпуса',[.157,.699,-.238],[.219,.218,.172]).rotation.z=-.24
  stroke(m,'Шея',[[[.150,1.154,-.266],.106],[[.127,1.276,-.238],.091]],raisedBronze,15)
  const h=unit(m,'Голова',[.115,1.318,-.24],[.123,.149,.138]);h.rotation.x=-.24
  for(let i=0;i<20;i++){
    const t=i*.85, a=(i%4)/3
    const hp=[.108+(.09+.012*Math.sin(t*3))*Math.cos(t),1.348+.085*a,-.263+(.103-.023*a)*Math.sin(t)]
    unit(m,'',hp,[.031,.03,.035],i%3?bronze:raisedBronze)
  }
  unit(m,'Лицо',[.112,1.309,-.122],[.082,.101,.047],raisedBronze)
  unit(m,'Нос',[.112,1.334,-.074],[.022,.024,.031])
  stroke(m,'Рука поднята',[[[.303,1.105,-.223],.106],[[.343,1.265,-.216],.079],[[.318,1.432,-.220],.060],[[.350,1.587,-.143],.044],[[.329,1.613,-.095],.043]],bronze,30)
  unit(m,'Кисть',[.33,1.619,-.097],[.045,.071,.036],raisedBronze).rotation.x=.6
  for(let j=0;j<4;j++) stroke(m,'',[[[.314+j*.014,1.65,-.09],.0095],[[.316+j*.016,1.694-j*.009,-.057+j*.005],.0065]],raisedBronze,6,6)
  stroke(m,'Рука у птицы',[[[-.045,1.123,-.236],.091],[[-.151,.923,-.092],.078],[[-.09,.84,.100],.061],[[.028,.827,.258],.043],[[.074,.861,.326],.032]],raisedBronze)
  unit(m,'Кисть у шеи',[.075,.859,.326],[.047,.048,.078])
  stroke(m,'Опорная нога',[[[.273,.657,-.269],.130],[[.378,.473,-.239],.117],[[.389,.343,-.199],.082],[[.404,.177,-.206],.064],[[.422,.116,-.221],.064]],bronze,30)
  unit(m,'Ступня',[.422,.102,-.150],[.089,.050,.126])
  stroke(m,'Отставленная нога',[[[.055,.650,-.298],.119],[[.025,.46,-.43],.088],[[.101,.365,-.559],.081],[[.14,.195,-.642],.058],[[.110,.116,-.641],.046]],bronze,30)
  unit(m,'Ступня',[.094,.104,-.603],[.065,.041,.097])
}
function granite() {
  const m = new T.MeshStandardMaterial({color:0xa3897a,roughness:.69,metalness:.10})
  m.onBeforeCompile = (s) => {
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 localStone;').replace('#include <begin_vertex>','#include <begin_vertex>\nlocalStone=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 localStone;\nfloat fleck(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,7.733)))*43758.5453);}')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float grain=fleck(floor(localStone*183.));
        float chip=fleck(floor(localStone*72.));
        float grainMix=1.-smoothstep(.003,.019,length(fwidth(localStone)));
        diffuseColor.rgb*=.91+.18*chip+grainMix*(.25*grain-.13);
        float rad=atan(localStone.z,localStone.x);
        float seam=abs(fract(.5+rad*7.639)-.5);
        diffuseColor.rgb*=1.-.31*(1.-smoothstep(.002,.009,seam));`)
  }
  return m
}
export function createAlexanderSquare(land) {
  const g=new T.Group();g.name='Александровский сквер · Мальчик с лебедем'
  const [x,z]=fountainCentre;g.position.set(x,land(x,z)+basinDatum,z);g.scale.z=northScale
  const rim=mesh(g,new T.LatheGeometry(rimProfile.map(([r,y])=>new T.Vector2(r,y)),96),granite(),'Профилированный гранитный борт')
  rim.material.side=T.DoubleSide
  const floor=mesh(g,new T.CylinderGeometry(4.0,4.0,.07,96),concrete,'Чашa',false);floor.position.y=.085
  const stand=new T.Group();stand.name='Каменный конус';g.add(stand)
  const st=mesh(stand,new T.CylinderGeometry(.62,1.28,1.27,24,1,false),grout,'Опора под кладкой')
  st.position.y=.788
  let seed=8307491
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  for(let row=0;row<7;row++){
    const n=24-row
    for(let i=0;i<n;i++){
      const phi=(i+(row%2)*.49)*2*Math.PI/n
      const y=.247+row*.179+(rand()-.5)*.04,r=1.28-row*.093+(rand()-.5)*.06
      const t=.91*2*Math.PI/n*(.91+rand()*.11),pts=[]
      for(let j=0;j<8;j++){
        const angle=phi+(j%4<2?-1:1)*t/2+(rand()-.5)*t*.20
        const rad=r+(.018+rand()*.09)*(j<4?1:-1)
        pts.push(new T.Vector3(rad*Math.cos(angle),y+(j%2?1:-1)*(.075+rand()*.027),rad*Math.sin(angle)))
      }
      mesh(stand,new ConvexGeometry(pts),stone[Math.floor(rand()*stone.length)],'')
    }
  }
  // The historic date on the original plinth is visible in the 2005 west
  // photograph and documented as retained by the Belarusian architects' union.
  // The small treatment is not an exact tracing of the original lettering.
  const date=new T.Group();date.name='Отметка 1874';stand.add(date)
  const angle=3.27
  date.position.set(.984*Math.cos(angle),.722,.984*Math.sin(angle));date.rotation.y=Math.PI/2-angle
  mesh(date,new T.BoxGeometry(.54,.32,.074,1,1,1),stone[0],'Камень с датой')
  const digits=[
    [[.006,.078],[.043,.113],[.043,-.101]],
    [[.08,.008],[.035,.028],[.007,.076],[.029,.112],[.066,.114],[.094,.083],[.072,.034],[.042,.016],[.01,-.013],[.005,-.068],[.026,-.104],[.066,-.104],[.098,-.069],[.094,-.02],[.08,.008]],
    [[.007,.105],[.101,.105],[.060,.006],[.026,-.104]],
    [[.075,.102],[.006,-.036],[.114,-.036],[.082,-.035],[.082,-.106],[.082,.105]]
  ]
  for(const [i,digit] of digits.entries()){
    for(let j=1;j<digit.length;j++){
      const p=digit[j-1],q=digit[j],x=-.234+i*.118
      stroke(date,'',[[[x+p[0],p[1],.038],.006],[[x+q[0],q[1],.038],.006]],grout,4,6)
    }
  }
  const slab=mesh(stand,new T.CylinderGeometry(.68,.665,.104,14),cap,'Плита под бронзой');slab.position.y=1.442
  const group=new T.Group();g.add(group);group.name='Бронзовая группа';group.position.y=1.455;group.rotation.y=.72
  swan(group);boy(group)
  const frogs=new T.Group();frogs.name='Шесть лягушек';g.add(frogs)
  const starts=[]
  for(let n=0;n<6;n++){
    const a=n*Math.PI/3+.19,r=4.08,x=Math.sin(a)*r,z=Math.cos(a)*r
    const f=new T.Group();f.position.set(x,.50,z);f.rotation.y=a+Math.PI;f.name='Лягушка '+(n+1);frogs.add(f)
    const pad=unit(f,'Лист кувшинки',[0,.013,-.02],[.169,.019,.164]);pad.material=bronze
    unit(f,'Тело',[0,.072,-.035],[.096,.068,.122])
    unit(f,'Голова',[0,.123,.043],[.086,.066,.083],raisedBronze).rotation.x=.26
    for(const sign of [-1,1]){
      unit(f,'Глаз',[sign*.050,.169,.065],[.025,.022,.026],raisedBronze)
      unit(f,'Лапа',[sign*.09,.044,-.073],[.047,.034,.064])
    }
    starts.push([x*.975,.639,z*.975, Math.sin(a)*1.65,waterLevel,Math.cos(a)*1.65,.77])
  }
  const beak=new T.Vector3(.036,3.053,.761).applyAxisAngle(new T.Vector3(0,1,0),.72)
  starts.push([beak.x,beak.y,beak.z,.59,waterLevel,1.36,1.7])
  return {group:g,sources:starts}
}

const waterShader={
  name:'AlexanderBasin',
  uniforms:{...Reflector.ReflectorShader.uniforms,time:{value:0},phase:{value:0},strength:{value:1}},
  vertexShader:`uniform mat4 textureMatrix; varying vec4 refl; varying vec3 world; varying vec2 basinUV; void main(){
    world=(modelMatrix*vec4(position,1.)).xyz; refl=textureMatrix*vec4(position,1.);basinUV=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`uniform sampler2D tDiffuse; uniform float time,phase,strength; varying vec4 refl; varying vec3 world; varying vec2 basinUV;
    void main(){
      float a=sin(dot(basinUV,vec2(6.0,3.4))+time*1.23), b=sin(dot(basinUV,vec2(-2.8,9.))+time*1.73);
      vec3 V=normalize(cameraPosition-world);float f=pow(1.-clamp(V.y,0.,1.),3.4);
      vec3 base=mix(vec3(.135,.184,.141),vec3(.036,.057,.057),phase);
      vec2 uv=clamp(refl.xy/refl.w+vec2(a,b)*.0071,.005,.995);
      vec3 reflected=mix(base,texture2D(tDiffuse,uv).rgb,strength);
      gl_FragColor=vec4(mix(base*(.91+.07*a+.045*b),reflected,.32+.54*f),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}
// A fixed-time postcard series moves the view without advancing the scene clock.
export function refreshBasinReflection(capture, elapsed, distanceSquared) {
  return capture || (elapsed >= .055 && (distanceSquared >= .14 || elapsed >= .18))
}
export function installAlexanderSquare(scene,land,small=false) {
  const {group:g,sources}=createAlexanderSquare(land)
  scene.add(g)
  const water=new Reflector(new T.CircleGeometry(3.987,96),{
    textureWidth:small?384:640,textureHeight:small?256:448,clipBias:.0015,multisample:0,shader:waterShader,
  })
  water.name='Отражение чаши';water.rotation.x=-Math.PI/2;water.position.y=waterLevel
  g.add(water)
  const reflect=water.onBeforeRender
  let reflectedAt=-1e4, capture=false
  const prev=new T.Vector3(1e5,0,0),u=water.material.uniforms
  water.onBeforeRender=(renderer,s,camera)=>{
    if(!renderer.extensions.has('EXT_color_buffer_float')){u.strength.value=0;return}
    // Postcards render unrelated cameras at the same fixed simulation time.
    // Never reuse the previous camera's projective texture in that mode.
    if(!refreshBasinReflection(capture,u.time.value-reflectedAt,camera.position.distanceToSquared(prev))) return
    prev.copy(camera.position);reflectedAt=u.time.value
    reflect.call(water,renderer,s,camera)
  }
  const count=47, n=sources.length*count, coords=new Float32Array(n*3),light=new Float32Array(n)
  const geom=new T.BufferGeometry()
  const attr=new T.BufferAttribute(coords,3);attr.setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position',attr);geom.setAttribute('spark',new T.BufferAttribute(light,1))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{night:{value:0},screen:{value:600}},
    vertexShader:`attribute float spark;uniform float screen;varying float alpha;void main(){
      vec4 face=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*face;
      float s=clamp(screen*projectionMatrix[1][1]*.0095/max(.5,-face.z),1.,9.);
      gl_PointSize=s;alpha=spark;
    }`,
    fragmentShader:`uniform float night; varying float alpha;void main(){
      vec2 d=gl_PointCoord*2.-1.;float f=1.-smoothstep(.02,1.,dot(d,d));
      gl_FragColor=vec4(mix(vec3(.82,.96,1.),vec3(.78,.78,.66),night),f*alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const jets=new T.Points(geom,material);jets.name='Струи летнего состояния';jets.frustumCulled=false;g.add(jets)
  return (camera, time, phase, height, offline=false) => {
    capture=offline
    const d = Math.hypot(camera.position.x-g.position.x,camera.position.z-g.position.z)
    water.visible=d<105; jets.visible=d<80
    const old=u.phase.value,next=phase===2?1:phase===1?.52:0
    if(next!==old){u.phase.value=next;reflectedAt=-1e4}
    u.time.value=time
    if(!jets.visible)return
    material.uniforms.night.value=next;material.uniforms.screen.value=height
    for(let j=0;j<sources.length;j++){
      const [a,b,c,x,y,z,arc]=sources[j]
      for(let i=0;i<count;i++){
        const k=j*count+i,t=(i/count+time*(j===6?.71:.86)+j*.179)%1
        coords[k*3]=a+(x-a)*t+.009*Math.sin(i*2.351+j)*t
        coords[k*3+1]=b+(y-b)*t+arc*t*(1-t)*4
        coords[k*3+2]=c+(z-c)*t+.012*Math.cos(i*2.13-j)*t
        light[k]=.49+.28*Math.cos(i*3.27+j)
      }
    }
    geom.attributes.spark.needsUpdate=true;attr.needsUpdate=true
  }
}
