import * as T from 'three'
import {ground,R} from '../../../src/geo.js'
import {shape,carBody,carTrim,spokes,lamps,brakeLights} from '../../../src/lifeModels.js'
import {aspect} from './signals11.js'

const {smoothstep,clamp}=T.MathUtils
const capacity=42
const paint=[0xcad4d5,0x445a72,0x99372d,0x44484e,0xe6e2d7,0x265a69,0xaeb7ba,0x853633,0xe4b443]
const key=(x,z)=>Math.floor(x/100)+','+Math.floor(z/100)
const distance=(x,z,s)=>{
  const d=clamp((x-s.x)*s.u+(z-s.z)*s.v,0,s.d)
  return Math.hypot(x-s.x-d*s.u,z-s.z-d*s.v)
}

// Use the already projected map, never download additional route data.
// A ribbon is eligible only between conflicts, with no interpolation over
// junctions. Extra 1 m compensates for the two-metre sampling interval.
function barriers(inv,map){
  const cells=new Map()
  function index(line,pad){
    const {x,z,u,v,d}=line,bx=x+u*d,bz=z+v*d
    for(let i=Math.floor((Math.min(x,bx)-pad)/100);i<=Math.floor((Math.max(x,bx)+pad)/100);i++)
      for(let j=Math.floor((Math.min(z,bz)-pad)/100);j<=Math.floor((Math.max(z,bz)+pad)/100);j++){
        const k=i+','+j
        if(!cells.has(k))cells.set(k,[])
        cells.get(k).push({...line,pad})
      }
  }
  for(const p of inv.crossings)index({x:p.x,z:p.z,u:0,v:0,d:0},9)
  for(const m of inv.markers)index({x:m.x,z:m.z,u:0,v:0,d:0,signal:m},10)
  for(const [x,z] of map?.crossings??[])index({x,z,u:0,v:0,d:0},7)
  for(const layer of ['bikePaths','bikeCrossings','bikeDesignatedCrossings','bikeLanes','unmarked','zebra']){
    for(const {points,tags={}} of map?.marked?.[layer]??[]){
      if(tags.tunnel==='yes'||tags.bridge==='yes')continue
      for(let n=1;n<points.length;n++){
        const [x,z]=points[n-1],[a,b]=points[n],d=Math.hypot(a-x,b-z)
        if(d>0)index({x,z,d,u:(a-x)/d,v:(b-z)/d},layer==='bikePaths'?5:8)
      }
    }
  }
  return (x,z)=>cells.get(key(x,z))||[]
}

function laneRuns(inv,obstacles,s){
  const runs=[]
  if(s.w<7||s.d<47)return runs
  const midX=s.x+s.d*s.u*.5,midZ=s.z+s.d*s.v*.5
  // Opposing parallel centre lines are commonly the separate carriageways
  // of one avenue. Use only the digitized direction on paired carriageways.
  const paired=inv.near(midX,midZ).some(q=>q.u*s.u+q.v*s.v<-.96&&q.w>=7&&distance(midX,midZ,q)<22)
  for(const sign of paired?[1]:[1,-1]){
    const u=s.u*sign,v=s.v*sign,offset=s.w>9?1.64:1.81
    const x=s.x+(sign<0?s.u*s.d:0)-v*offset,z=s.z+(sign<0?s.v*s.d:0)+u*offset
    let start=null
    function finish(end){
      if(start===null||end-start<35){start=null;return}
      const ex=x+end*u,ez=z+end*v
      let gap=24,phase=null
      // The approach is kept short of the stop line even on green.
      for(const q of obstacles(ex+u*10,ez+v*10)){
        if(!q.signal||Math.abs(q.signal.u*u+q.signal.v*v)<.9)continue
        const ahead=(q.x-ex)*u+(q.z-ez)*v,across=Math.abs((q.x-ex)*v-(q.z-ez)*u)
        if(ahead>0&&ahead<gap&&across<s.w*.5+3){gap=ahead;phase=q.signal.phase}
      }
      const seed=Math.abs(Math.round(x*79+z*43+start*31+u*999))
      runs.push({x:x+start*u,z:z+start*v,u,v,length:end-start,seed,phase})
      start=null
    }
    for(let p=5;p<s.d-4;p+=2){
      const a=x+p*u,b=z+p*v
      if(Math.max(Math.abs(a),Math.abs(b))<R+7 ||
         obstacles(a,b).some(q=>distance(a,b,q)<q.pad) ||
         inv.near(a,b).some(q=>q!==s&&distance(a,b,q)<q.w*.5+3.6)){
        finish(p-2)
      }else if(start===null)start=p
    }
    finish(s.d-6)
  }
  return runs
}

// Showcase timing shares the 32-second signal clock. Red arrivals lose
// speed continuously, dwell, then roll forward a few metres on green.
// No vehicle is sent across the excluded junction or onto another way.
export function districtMotion(run,time,emit){
  const {length:L,seed,phase}=run
  if(phase===null){
    const speed=7.5+seed%5,spacing=55+seed%29
    for(let d=(time*speed+seed)%spacing;d<L;d+=spacing)
      emit(d,smoothstep(Math.min(d,L-d),0,Math.min(12,L*.22)),false)
    return
  }
  const p=(time+16*phase)%32
  if(p<2.2){
    emit(L-5+5*(p/2.2)**2,1-smoothstep(p,1,2.2),false)
  }else if(p<11.8){
    const d=L-Math.min(8.7,L/10.8)*(11.8-p)
    emit(d,smoothstep(p,2.2,3.5)*(1-smoothstep(p,10.5,11.8)),false)
  }else{
    const approach=Math.min(L-5,86),speed=approach/8.5
    const remaining=Math.max(0,22-p)
    const d=L-5-speed*(remaining<3?remaining**2/6:remaining-1.5)
    emit(d,smoothstep(p,11.8,13.4),remaining<3&&aspect(time,phase)!==2)
  }
}

function fadeShader(s){
  s.vertexShader='attribute float reveal; varying float opacity11;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n opacity11=reveal;')
  s.fragmentShader='varying float opacity11;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    if(opacity11<1. && opacity11<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
  `)
}

export function createDistrictCars(scene,getInventory,map=globalThis.minskLayers?.map){
  const group=new T.Group(),pose=new T.Object3D(),tint=new T.Color()
  group.name='District cars';scene.add(group)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.onBeforeCompile=fadeShader
  function batch(name,model,lights=false,caster=false){
    const g=shape(model),limit=model===spokes?capacity*2:capacity
    g.setAttribute('reveal',new T.InstancedBufferAttribute(new Float32Array(limit),1).setUsage(T.DynamicDrawUsage))
    const common={vertexColors:true,side:T.DoubleSide}
    const mat=lights?new T.MeshBasicMaterial({...common,toneMapped:false}):
      new T.MeshPhongMaterial({...common,shininess:51,specular:0x686f79})
    mat.onBeforeCompile=fadeShader
    const mesh=new T.InstancedMesh(g,mat,limit)
    mesh.name=name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.castShadow=caster;mesh.receiveShadow=!lights
    if(caster)mesh.customDepthMaterial=depth
    mesh.frustumCulled=false;mesh.count=0;group.add(mesh)
    return mesh
  }
  const cars=[false,true].map(long=>[
    batch(long?'Estate':'Sedan',carBody(long),false,true),
    batch(long?'Estate glass':'Sedan glass',(...args)=>carTrim(...args,long),false,true)])
  const rims=batch('Rolling rims',spokes),led=batch('Headlamps',lamps,true),stop=batch('Stop lamps',brakeLights,true)
  // A soft contact patch also works when the sun's shadow map is far from
  // the car. Keep the outer silhouette inside the lane, below the tyres.
  const contact=batch('Underbody contact',(_,face)=>{
    face(0xffffff,[-1.16,.009,-2.45],[-1.16,.009,2.45],[1.16,.009,2.45],[1.16,.009,-2.45])
  },true)
  contact.material.transparent=true
  contact.material.depthWrite=false
  contact.material.onBeforeCompile=s=>{
    fadeShader(s)
    s.vertexShader='varying vec2 patch11;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n patch11=position.xz/vec2(1.16,2.45);')
    s.fragmentShader='varying vec2 patch11;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 margin=1.-smoothstep(vec2(.53,.64),vec2(1.),abs(patch11));
      diffuseColor=vec4(.012,.013,.014,.65*margin.x*margin.y);
    `)
  }
  const cache=new WeakMap()
  let last,inv,obstacles,runs=[],count=0
  function refresh(cx,cz){
    runs=[]
    if(Math.max(Math.abs(cx),Math.abs(cz))<R-240)return
    inv??=getInventory()
    obstacles??=barriers(inv,map)
    const local=new Set()
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)
      for(const s of inv.near(cx+i*100,cz+j*100))local.add(s)
    for(const s of local){
      if(!cache.has(s))cache.set(s,laneRuns(inv,obstacles,s))
      runs.push(...cache.get(s))
    }
  }
  function put(mesh,alpha,colour){
    const i=mesh.count++
    mesh.setMatrixAt(i,pose.matrix)
    mesh.geometry.attributes.reveal.setX(i,alpha)
    if(colour!==undefined)mesh.setColorAt(i,tint.setHex(colour))
  }
  function update(cx,cz,time=0){
    const tile=key(cx,cz)
    if(tile!==last){last=tile;refresh(cx,cz)}
    const active=[]
    for(const run of runs)districtMotion(run,time,(d,alpha,braking)=>{
      const x=run.x+run.u*d,z=run.z+run.v*d,r=Math.hypot(x-cx,z-cz)
      alpha*=smoothstep(r,6,10)*(1-smoothstep(r,205,240))
      if(alpha>.001)active.push({x,z,r,run,d,alpha,braking})
    })
    active.sort((a,b)=>a.r-b.r)
    for(const m of group.children)m.count=0
    count=0
    for(const {x,z,run:{u,v,seed},d,alpha,braking} of active){
      if(count>=capacity)break
      const front=ground(x+1.39*u,z+1.39*v),rear=ground(x-1.4*u,z-1.4*v)
      const pitch=Math.atan2(rear-front,2.79),yaw=Math.atan2(u,v),y=(front+rear)*.5+.017
      const [skin,trim]=cars[seed%3===0?1:0]
      pose.position.set(x,y,z);pose.rotation.set(pitch,yaw,0,'YXZ');pose.updateMatrix()
      put(skin,alpha,paint[seed%paint.length]);put(trim,alpha);put(led,alpha);put(contact,alpha)
      if(braking)put(stop,alpha)
      for(const axle of [-1.4,1.39]){
        const along=axle*Math.cos(pitch)+.33*Math.sin(pitch)
        pose.position.set(x+along*u,y+.33*Math.cos(pitch)-axle*Math.sin(pitch),z+along*v)
        pose.rotation.set(pitch+d/.33,yaw,0,'YXZ');pose.updateMatrix()
        put(rims,alpha)
      }
      count++
    }
    for(const m of group.children){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=true
      m.geometry.attributes.reveal.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
    return count
  }
  update.dispose=()=>{
    scene.remove(group)
    for(const m of group.children){m.dispose();m.geometry.dispose();m.material.dispose()}
    group.clear();depth.dispose();runs=[];inv=obstacles=null
  }
  return update
}
