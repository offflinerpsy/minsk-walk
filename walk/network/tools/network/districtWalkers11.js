import * as T from 'three'
import {ground} from '../../../src/geo.js'
import {pelvis,stepPose,stride} from '../../../src/life.js'
import {tailored} from '../../../src/lifeTailoring.js'
import * as models from '../../../src/lifeModels.js'

// Short, separate stretches of path. Never turn a pedestrian signal into
// permission to step onto a road. Endpoints leave room for the leading shoe.
const routes=[
  // West crossing, two paths on the far side and the near pavement beyond the cones.
  [-7795.98,2494.11,-7789.98,2492.36,1.08,1.02,1,0xb94043,0x3a4052,2.15],
  [-7791.49,2482.43,-7789.42,2489.48,1.26,1.06,0,0x436583,0x2d353e,1.68],
  [-7805.01,2505.85,-7800.91,2519.97,1.27,.99,2,0xe3a246,0x344752,18.15],
  // Separate pavements on the two sides of the avenue.
  [-5054.52,-3432.60,-5035.01,-3429.28,1.32,1.04,0,0xd46c48,0x364451,30.1],
  [-5056.74,-3416.09,-5039.24,-3413.11,1.17,.96,1,0x418378,0x413a43,4.25],
  // The yard has furniture between the mapped paths. Keep to the three paths.
  [5732.39,-2892.53,5743.37,-2897.69,1.14,1.01,2,0xbe4757,0x374252,18.45],
  [5734.48,-2885.47,5740.47,-2888.28,1.02,1.08,0,0x397477,0x3a414b,1.9],
  [5730.61,-2901.37,5739.49,-2905.44,1.22,.97,1,0xe1a455,0x514b50,4.08],
].map(([x,z,a,b,speed,size,style,coat,pants,offset])=>{
  const length=Math.hypot(a-x,b-z),yaw=Math.atan2(a-x,b-z)
  return {x,z,a,b,speed,size,style,coat,pants,offset,length,yaw,
    dx:(a-x)/length,dz:(b-z)/length}
})

const {sin,cos,PI}=Math
const ramp=.62,rest=1.94
const clamp=n=>Math.max(0,Math.min(1,n))

// Integrate a trapezoidal velocity profile. Clock phase follows distance,
// not wall time. Full-speed stance cancels body translation exactly.
function position(route,seconds,out){
  const {x,z,speed,length,size,yaw,dx,dz,offset}=route
  const travel=length/speed+ramp,period=travel+rest
  const t=(seconds+offset)%(2*period),back=t>=period,p=t%period
  const remaining=Math.max(0,travel-p)
  const motion=clamp(Math.min(p,remaining)/ramp)
  const d=p<ramp?speed*p*p/(2*ramp):remaining<ramp?
    length-speed*remaining*remaining/(2*ramp):speed*(p-ramp/2)
  const turn=T.MathUtils.smoothstep(p,travel+.34,travel+rest-.22)
  out.angle=yaw+PI*(back?1-turn:turn)
  out.x=x+dx*(back?length-d:d)
  out.z=z+dz*(back?length-d:d)
  out.cycle=d/(stride*size)+.25
  out.motion=motion
  out.turn=turn
  return out
}

export function createDistrictWalkers(scene,edges){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const batches=[],dummy=new T.Object3D(),col=new T.Color(),pose={},leg={}
  let disposed=false,rig
  function part(name,make,segments=10){
    // At most three walkers share a district.
    const mesh=new T.InstancedMesh(tailored(make,segments),material,6)
    mesh.name='District walker '+name
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    batches.push(mesh)
    scene.add(mesh)
    return mesh
  }
  function build(){
    const r={}
    for(const key of ['jacket','knit','waistband','sleeve','cuff','hand','thigh','calf','shoe','backpack'])
      r[key]=part(key,models[key])
    r.head=[0,1,2].map(i=>part('head '+i,models.portrait(i),12))
    return r
  }
  function draw(mesh,x,y,z,yaw,pitch,size,tint=0xffffff,roll=0,height=size){
    dummy.position.set(x,y,z)
    dummy.rotation.set(pitch,yaw,roll,'YXZ')
    dummy.scale.set(size,height,size)
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix)
    mesh.setColorAt(mesh.count++,col.setHex(tint))
  }
  const floor=(x,z)=>ground(x,z)+(edges?.height(x,z)??0)
  function actor(route,t,cx,cz){
    const {style,size:s,coat,pants,offset}=route
    const {x,z,angle,cycle,motion,turn}=position(route,t,pose)
    // A first-person camera can move independently along the same pavement.
    // Suppress the near body before the eye clips through a head or backpack.
    if((x-cx)**2+(z-cz)**2<.79**2)return 0
    const u=sin(angle),v=cos(angle),swing=motion*cos(2*PI*cycle)
    const twist=.089*swing,lean=.043+.006*sin(2.1*t+offset)
    const sway=s*.022*motion*sin(2*PI*cycle)
    const tx=x+v*sway,tz=z-u*sway
    const y=floor(x,z),hip=y+s*pelvis(cycle,false,motion)
    const look=.162*sin(.92*t+offset)+.19*sin(PI*turn)
    draw(rig.jacket,tx,hip,tz,angle+twist,lean,s,coat)
    draw(rig.knit,tx,hip,tz,angle+twist,lean,s,style===2?0x324766:0xefe9df)
    draw(rig.waistband,x,hip,z,angle,0,s,pants)
    if(style===0)draw(rig.backpack,tx,hip,tz,angle+twist,lean,s,0x514538)
    draw(rig.head[style],tx+.55*u*lean*s,hip+.587*s,tz+.55*v*lean*s,angle+look,
      .018*motion*sin(4*PI*cycle),.926*s)
    for(const side of [-1,1]){
      const kx=x+.083*side*s*v,kz=z-.083*side*s*u
      const phase=cycle+(side===1?0:.5)
      stepPose(phase,0,leg,false,motion)
      const fx=kx+u*leg.z*s,fz=kz+v*leg.z*s
      const support=floor(fx,fz)
      const pitch=Math.atan2(floor(fx+.09*u,fz+.09*v)-floor(fx-.09*u,fz-.09*v),.18)
      // Alternate the lifting foot while turning on the landing. Resolve both
      // joints against the actual height beneath each sole, including kerb ramps.
      const lift=.057*Math.max(0,side*sin(4*PI*turn))**2
      const ankle=support+(leg.h+lift)*s
      const reach=Math.hypot(hip-ankle,leg.z*s)
      const length=Math.max(.394*s,reach/2)
      const bend=Math.acos(Math.min(1,reach/(2*length)))
      const direction=Math.atan2(-leg.z*s,hip-ankle)
      const upper=direction-bend,lower=direction+bend
      const knee=-length*sin(upper)
      draw(rig.thigh,kx,hip,kz,angle,upper,s,pants,0,length/.394)
      draw(rig.calf,kx+u*knee,hip-length*cos(upper),kz+v*knee,angle,lower,s,pants,0,length/.394)
      draw(rig.shoe,fx,ankle,fz,angle,leg.foot-pitch,s)
      // Opposite shoulder swing, flexed elbow, wrist anchored to the cuff.
      const shoulder=.115+side*.37*swing,elbow=shoulder-.378,roll=side*.156
      const sx=tx+.185*side*s*v,sz=tz-.185*side*s*u
      const sy=hip+.444*s,forward=s*(.444*lean-.185*side*twist)
      const ex=sx+v*.293*s*sin(roll),ez=sz-u*.293*s*sin(roll)
      const ey=sy-.293*s*cos(roll)*cos(shoulder)
      const fore=forward-.293*s*cos(roll)*sin(shoulder)
      const wrist=fore-.241*s*sin(elbow)
      draw(rig.sleeve,sx+u*forward,sy,sz+v*forward,angle,shoulder,s,coat,roll)
      draw(rig.cuff,ex+u*fore,ey,ez+v*fore,angle,elbow,s,coat)
      draw(rig.hand,ex+u*wrist,ey-.241*s*cos(elbow),ez+v*wrist,angle,elbow,s)
    }
    return 1
  }
  function update(x,z,t=0){
    if(disposed)return 0
    for(const m of batches)m.count=0
    let n=0
    for(const route of routes){
      if(Math.hypot(route.x-x,route.z-z)>78)continue
      rig??=build()
      n+=actor(route,t,x,z)
    }
    for(const m of batches){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
    }
    return n
  }
  update.dispose=()=>{
    if(disposed)return
    disposed=true
    for(const m of batches){scene.remove(m);m.geometry.dispose();m.dispose()}
    material.dispose()
  }
  return update
}
