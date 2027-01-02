import access from '../../data/access19.json' with {type:'json'}
import services from '../../data/bus18.json' with {type:'json'}
import {createShelter} from './busStation18.js'
import {createCityBus} from './cityBus18.js'
import {local,travellers,vehicleState,checkRun} from './stopMotion18.js'

const runs=services.runs
for(const r of runs)checkRun(r)
const places=[...runs,access.site]
export const playsArrival=key=>runs.some(r=>'bus-'+r.id===key)
const stages={hold:'На остановке',open:'Посадка',approach:'Подъезжает',depart:'Отъезжает',gap:'До прибытия'}
const footprint=(r,a,l,margin)=>{
 const [u,v]=local(r,r.sx,r.sz)
 const hits=(x,z,w,d)=>Math.abs(a-u-x)<w*.5+margin&&Math.abs(l-v-z)<d*.5+margin
 return hits(0,.70,4.71,.08)||hits(2.31,.37,.09,.72)||hits(-2.31,.37,.09,.72)||
        hits(-.54,.31,2.61,.53)||hits(-2.97,.48,.45,.45)||hits(6.51,.44,.08,.08)
}
export function stopObstacle(r,x,z,bus,margin=.24){
 const [a,l]=local(r,x,z)
 return footprint(r,a,l,margin)||!!bus&&bus.alpha>.03&&Math.abs(l)<1.27+margin&&Math.abs(a+r.at-bus.d)<6.04+margin
}

// Fade only the unmodelled ends of a run, not the stop or any door animation.
// One uniform is shared by all materials of a bus, including its glazing.
function clipEnds(group){
 const cover={value:1},materials=new Set()
 group.traverse(o=>{
  if(!o.isMesh||materials.has(o.material))return
  const m=o.material;materials.add(m)
  const previous=m.onBeforeCompile,cache=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>cache+'bus18'
  m.onBeforeCompile=(s,renderer)=>{
   previous.call(m,s,renderer)
   s.uniforms.cover18=cover
   s.fragmentShader='uniform float cover18;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    if(cover18<1. && cover18<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
   `)
  }
 })
 return cover
}
export function createBusService(scene){
 let active=null,model,shelter,cover,vehicle,offset=0,last=0
 const state={people:[],bus:null,stop:null,label:''}
 function reset(){
   model?.dispose();shelter?.dispose()
   active=model=shelter=vehicle=state.bus=state.stop=null
   offset=0;state.people.length=0;state.label=''
 }
 function update(x,z,time,phase){
   last=time
   const r=places.find(site=>Math.hypot(x-site.sx,z-site.sz)<(site.length||0)+161)
   if(active!==r){
     if(active)reset()
     if(r){
      active=r
      shelter=createShelter(r)
      scene.add(shelter.group)
      // A confirmed walking destination need not have an animated run.
      if(r.length){
        model=createCityBus({line:r.ref});cover=clipEnds(model.group)
        scene.add(model.group)
      }
     }
   }
   if(!r)return state
   if(!model){
     state.stop=r
     state.label='№'+r.ref+' · '+r.name+' · подход к остановке'
     return state
   }
   vehicle=vehicleState(r,time+offset)
   const {pitch,x:X,y:Y,z:Z,yaw,alpha}=vehicle
   model.group.position.set(X,Y,Z)
   model.group.rotation.set(0,yaw,pitch,'YXZ')
   model.group.visible=alpha>.001
   cover.value=alpha
   model.update({...vehicle,night:phase===2||phase===1})
   state.people=Math.hypot(x-r.sx,z-r.sz)<90?travellers(r,vehicle):[]
   state.bus=vehicle
   state.stop=r
   state.label='№'+r.ref+' · '+r.name+' → '+r.to+' · '+stages[vehicle.state]
   return state
 }
 function replay(key){
   if(!active||!model||key!=='bus-'+active.id)return
   offset=-4.5-last
 }
 return {update,replay,dispose:reset,
    blocked:(x,z)=>!!active&&stopObstacle(active,x,z,vehicle),
    active:()=>state}
}
