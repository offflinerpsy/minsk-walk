import * as T from 'three'
import parks from '../../data/parkPaths12.json' with {type:'json'}
import {bikeFeatures} from './bike11.js'
import {insideRing} from './roam11.js'
import {ground,R} from '../../../src/geo.js'
import {pelvis,stepPose,stride,runStride} from '../../../src/life.js'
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
  out.cycle=d/((route.runner?runStride:stride)*size)+(route.phase??.25)
  out.motion=motion
  out.turn=turn
  out.facing=back?-1:1
  return out
}

// Work from the same OSM references and centimetre spans as park paving.
// No additional graph adjacency or path coordinates are shipped.
const cell=n=>Math.floor(n/100)
const code=(i,j)=>i*1024+j
const palette=[0xae4342,0x638490,0x357763,0xc57236,0x424d7e,0xd4bc85,0x905976,0xb49e4b,0x446374]
const trousers=[0x313541,0x475266,0x5f5348,0x323d59,0x414c42]
function hash(a,b){
  let n=Math.imul(a,73856093)^Math.imul(b,19349663)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  return (n^(n>>>15))>>>0
}

// Staged visitors on existing outdoor.bin edges. The first two entries are
// graph vertex IDs, followed by metres from the first vertex, cast and phase.
// IDs are checked as a pair while visiting the original edges. No new link.
const featured=[
  [29436,29440,12,52,'pair',21],     // Loshitsa
  [55328,55329,1,30,'runner',5],     // Park of the 900th anniversary
  [19747,61657,29,66,'pair',15],     // October
  [6962,39291,1,13.8,'walk',9],        // Writers
  [1582,104807,3,12,'pair',4],       // Pavlov
  [149611,151233,24,64,'runner',2],  // Vilkovshchina
  [30359,30360,1,26,'pair',4],       // Botanical
  [93992,93993,1,10,'walk',2],       // Tivali
  [45800,46270,1,21,'runner',2]      // Medvezhino
]
export function parkRoutes(map,graphData,inventory,lazy=false){
  if(!graphData||!inventory?.paved||!map?.base)return []
  const cells=new Map()
  function index(i,j){
    const k=code(i,j)
    if(!cells.has(k))cells.set(k,{masks:[],routes:[]})
    return cells.get(k)
  }
  // Road shoulders, cycle tracks and banks all need clearance for both
  // bodies, their swinging feet, and the interval between checks.
  for(const [paths,r,closed] of [[map.base.lake,2,true],[map.base.river,5.5,false],[bikeFeatures(map.marked).map(r=>r.points),2.8,false]]){
    for(const points of paths??[]){
      let lo=Infinity,hi=-Infinity,left=Infinity,right=-Infinity
      for(const [x,z] of points){
        lo=Math.min(lo,z);hi=Math.max(hi,z);left=Math.min(left,x);right=Math.max(right,x)
      }
      const mask={points,r,closed,lo,hi,left,right}
      for(let i=cell(left-r);i<=cell(right+r);i++)for(let j=cell(lo-r);j<=cell(hi+r);j++)
        index(i,j).masks.push(mask)
    }
  }
  function blocked(x,z){
    if(inventory.paved(x,z,3.8))return true
    for(const {points,r,closed,lo,hi,left,right} of cells.get(code(cell(x),cell(z)))?.masks??[]){
      if(x<left-r||x>right+r||z<lo-r||z>hi+r)continue
      if(closed&&insideRing(x,z,points))return true
      for(let i=closed?0:1;i<points.length;i++){
        const [a,b]=points[i-1]??points.at(-1),dx=points[i][0]-a,dz=points[i][1]-b
        const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1))
        if((a+dx*t-x)**2+(b+dz*t-z)**2<=r*r)return true
      }
    }
    return false
  }
  const bytes=typeof graphData==='string'?atob(graphData):graphData
  const view=typeof bytes==='string'?null:new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const read=view?i=>view.getInt32(i,true):i=>bytes.charCodeAt(i)|bytes.charCodeAt(i+1)<<8|
    bytes.charCodeAt(i+2)<<16|bytes.charCodeAt(i+3)<<24
  const n=read(0),m=read(4)
  if(bytes.length!==8*(1+n+m))throw Error('Ошибка размера графа')
  if(n!==parks.nodes||m!==parks.edges)return []
  const candidates=[]
  // The outdoor graph is stored in ascending order. Reject missing pairs,
  // including scripted ones, before reading their endpoints.
  function segment(id,limits,cast,phase){
    let lo=0,hi=m
    while(lo<hi){
      const mid=(lo+hi)>>>1,p=8*(1+n+mid),k=read(p)*n+read(p+4)
      if(k<id)lo=mid+1
      else if(k>id)hi=mid
      else{
        const a=read(p),b=read(p+4),x=read(8+8*a)/100,z=read(12+8*a)/100
        const u=read(8+8*b)/100-x,v=read(12+8*b)/100-z,d=Math.hypot(u,v)
        if(d<10)return
        const dx=u/d,dz=v/d
        const spans=limits??[0,-1]
        for(let j=0;j<spans.length;j+=2){
          const start=cast?spans[j]:spans[j]/100+1
          const end=cast?spans[j+1]:(spans[j+1]===-1?d:spans[j+1]/100)-1
          if(start<0||end>d||end-start<8)continue
          const count=Math.ceil((end-start)/60),pitch=(end-start)/count
          const length=Math.min(42,pitch)
          for(let i=0;i<count;i++){
            const mid=start+pitch*(i+.5),cx=x+dx*mid,cz=z+dz*mid
            const seed=hash(a^Math.round(mid),b)
            candidates.push({a,b,cx,cz,length,dx,dz,seed,cast,phase,
              score:cast?100:length+(seed%210)/10})
          }
        }
        return
      }
    }
  }
  for(const [a,b,start,end,cast,phase] of featured)segment(a*n+b,[start,end],cast,phase)
  for(const ways of Object.values(parks.ways))for(const row of ways)for(let i=1;i<row.length;i++){
    const part=row[i]
    if(Array.isArray(part))segment(part[0],part.slice(1))
    else segment(part)
  }
  const groups=[]
  for(const c of candidates.sort((a,b)=>b.score-a.score)){
    const {a,b,cx,cz,length,dx,dz,seed,cast}=c
    const i=cell(cx),j=cell(cz)
    let taken=routes.some(r=>(r.x-cx)**2+(r.z-cz)**2<60**2)
    for(let k=i-1;!taken&&k<=i+1;k++)for(let l=j-1;l<=j+1;l++)
      if(cells.get(code(k,l))?.routes.some(q=>(q.cx-cx)**2+(q.cz-cz)**2<57**2))taken=true
    if(taken)continue
    const x=cx-dx*length/2,z=cz-dz*length/2,steps=Math.ceil(length)
    const pair=cast?cast==='pair':seed%5<2
    const runner=cast?cast==='runner':!pair&&length>=21&&seed%5===2
    const speed=(runner?2.41:1.08)+(seed%27)*.01
    const offset=c.phase??(seed%1409)/1409*2*(length/speed+ramp+rest)
    const actors=[]
    for(const side of pair?[-1,1]:[0]){
      const id=hash(seed,side),coat=palette[(seed+(side+1)*2)%palette.length]
      actors.push({x:x+side*.445*dz,z:z-side*.445*dx,dx,dz,length,yaw:Math.atan2(dx,dz),
        size:.94+(id%15)*.01,style:runner?2:(seed+side+1)%3,coat,pants:trousers[id%trousers.length],
        speed,offset,phase:(id%100)/100,side,runner,park:true})
    }
    // Check only once and only when a sector comes into view.
    const group={a,b,cx,cz,length,actors,clear:null,cast,check(){
      if(this.clear!==null)return this.clear
      for(let s=0;s<=steps;s++)
        if(blocked(x+dx*length*s/steps,z+dz*length*s/steps))return this.clear=false
      return this.clear=true
    }}
    index(i,j).routes.push(group)
    groups.push(group)
  }
  return lazy?groups:groups.filter(g=>g.check())
}

export function createDistrictWalkers(scene,edges,map,graphData,inventory){
  let groups,nearby=[],prevX=Infinity,prevZ=Infinity
  function refresh(x,z){
    prevX=x;prevZ=z;nearby=[]
    if(!graphData||Math.max(Math.abs(x),Math.abs(z))<R-110)return
    groups??=parkRoutes(map,graphData,typeof inventory==='function'?inventory():inventory,true)
    for(const group of groups){
      const d=(group.cx-x)**2+(group.cz-z)**2
      if(d<(106+group.length/2)**2&&group.check())nearby.push({d,group})
    }
    nearby.sort((a,b)=>a.d-b.d)
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const batches=[],dummy=new T.Object3D(),col=new T.Color(),pose={},leg={}
  let disposed=false,rig
  function part(name,make,segments=10){
    // Twelve park actors, three district actors and two transit users.
    const mesh=new T.InstancedMesh(tailored(make,segments),material,34)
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
  const pavement=(x,z)=>ground(x,z)+(edges?.height(x,z)??0)
  function actor(route,t,cx,cz){
    const floor=route.support??pavement
    const {style,size:s,coat,pants,offset,runner=false}=route
    const {x,z,angle,cycle,motion,turn,facing}=route.pose??position(route,t,pose)
    // A first-person camera can move independently along the same pavement.
    // Suppress the near body before the eye clips through a head or backpack.
    const dist=(x-cx)**2+(z-cz)**2
    if(dist<.79**2||route.park&&dist>100**2)return 0
    const u=sin(angle),v=cos(angle),swing=motion*cos(2*PI*cycle)
    const twist=.089*swing,lean=.043+(runner?.141*motion:0)+.006*sin(2.1*t+offset)
    const sway=s*.022*motion*sin(2*PI*cycle)
    const tx=x+v*sway,tz=z-u*sway
    const y=floor(x,z),hip=y+s*pelvis(cycle,runner,motion)
    const look=.162*sin(.92*t+offset)+.19*sin(PI*turn)-(route.side||0)*.29*facing*motion
    draw(rig.jacket,tx,hip,tz,angle+twist,lean,s,coat)
    draw(rig.knit,tx,hip,tz,angle+twist,lean,s,style===2?0x324766:0xefe9df)
    draw(rig.waistband,x,hip,z,angle,0,s,pants)
    if(style===0)draw(rig.backpack,tx,hip,tz,angle+twist,lean,s,0x514538)
    draw(rig.head[style],tx+.55*u*lean*s,hip+.587*s,tz+.55*v*lean*s,angle+look,
      .018*motion*sin(4*PI*cycle),.926*s)
    for(const side of [-1,1]){
      const kx=x+.083*side*s*v,kz=z-.083*side*s*u
      const phase=cycle+(side===1?0:.5)
      stepPose(phase,0,leg,runner,motion)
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
      draw(rig.shoe,fx,ankle,fz,angle,leg.foot-pitch,s,runner?0xffab6a:0xffffff)
      // Opposite shoulder swing, flexed elbow, wrist anchored to the cuff.
      const run=runner?motion:0
      const shoulder=.115+.345*run+side*(.37+.29*run)*swing
      const elbow=shoulder-.378-run*(1+.15*side*swing),roll=side*.156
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
  function update(x,z,t=0,boarding=[]){
    if(disposed)return 0
    for(const m of batches)m.count=0
    let n=0
    for(const route of routes){
      if(Math.hypot(route.x-x,route.z-z)>78)continue
      rig??=build()
      n+=actor(route,t,x,z)
    }
    if((prevX-x)**2+(prevZ-z)**2>=25)refresh(x,z)
    let extra=0
    for(const {group} of nearby){
      if(extra+group.actors.length>12)continue
      rig??=build()
      for(const route of group.actors)extra+=actor(route,t,x,z)
    }
    n+=extra
    for(const rider of boarding.slice(0,2)){
      rig??=build()
      n+=actor(rider,t,x,z)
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
    disposed=true;groups=null;nearby=[]
    for(const m of batches){scene.remove(m);m.geometry.dispose();m.dispose()}
    material.dispose()
  }
  return update
}
