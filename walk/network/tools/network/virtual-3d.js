import {cameraTrack22} from './clearance22.mjs'
import {blocksGate22} from './gate22.js'
import {stepReview21} from './stepReview21.js'
import {createBusService,playsArrival} from './busService18.js'
import {createUnderstory} from './understory14.js'
import {createPark} from './park12.js'
import {createDistrictCars} from './districtCars11.js'
import {createDistrictWalkers} from './districtWalkers11.js'
import {roamControl} from './roam11.js'
import {createGarden} from './garden11.js'
import {createFurniture} from './furniture11.js'
import {createGreenery} from './green11.js'
import {createStreetEdges} from './edges11.js'
import {createSignals} from './signals11.js'
import {createBikeLanes} from './bike11.js'
import {createTours} from './tours11.js'
import {sightChoices} from './virtual-sights.js'
import * as T from 'three'
import {startWorld} from '../../../src/world.js'
import {underpassFloor,surface,R} from '../../../src/geo.js'
import {measureWalk} from './virtual-route.mjs'
import {aircraft} from './virtual-3d-flight.js'
import {coverageLayer} from './virtual-3d-cells.js'
const {clamp,smoothstep}=T.MathUtils
let engine
function createEngine(){
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-label','Виртуальный маршрут. Перетащите, чтобы осмотреться')
 const world=startWorld(canvas,()=>{},null,false,null,true)
 const helicopter=aircraft()
 world.scene.add(helicopter.body)
 const cells=coverageLayer(world.scene,SHELL,window.minskLayers)
 const {map,graphData}=window.minskLayers
 const edges=createStreetEdges(world.scene,map,graphData)
 const greenery=createGreenery(world.scene,SHELL,map,graphData)
 const woods=createUnderstory(world.scene)
 const signals=createSignals(world.scene,map)
 const bike=createBikeLanes(world.scene,map,graphData,edges)
 const garden=createGarden(world.scene,map,graphData,edges)
 const park=createPark(world.scene,edges)
 const furniture=createFurniture(world.scene,signals.inventory,SHELL,map)
 const service=createBusService(world.scene)
 const cars=createDistrictCars(world.scene,signals.inventory,map)
 const walkers=createDistrictWalkers(world.scene,edges,map,graphData,signals.inventory)
 return {canvas,world,helicopter,cells,greenery,woods,edges,signals,bike,garden,park,furniture,cars,walkers,service}
}
const short=a=>Math.atan2(Math.sin(a),Math.cos(a))
function bearing(track,d,span){
 const [x,z]=track.sample(d-span*.35).position
 const [a,b]=track.sample(d+span).position
 return Math.atan2(x-a,z-b)
}
window.createVirtual3D=function(container,exit,hold,routeToPark){
 const {canvas,world,helicopter,cells,greenery,woods,edges,signals,bike,garden,park,furniture,cars,walkers,service}=engine??=createEngine()
 const camera=world.camera,plane=helicopter.body
 // Keep millimetres of relief distinguishable in the 24-bit depth buffer.
 // Return to the street near plane before moving past scenery or landing.
 function depthRange(height){
  const near=height>25?Math.min(4,height*.05):.18
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let track,state,raf,previous,arc=0,heading=null,pan=0,tilt=0,drag,sun=0,closed=false
 const hud=document.createElement('div')
 hud.style.cssText='position:absolute;left:10px;bottom:10px;right:10px;display:flex;align-items:center;gap:8px;pointer-events:none;flex-wrap:wrap'
 const label=document.createElement('span')
 label.style.cssText='background:#092e34d9;color:#fff;border-radius:10px;padding:7px 11px;font:600 12px system-ui;max-width:100%'
 function button(title,fn){
  const b=document.createElement('button');b.type='button';b.textContent=title
  b.style.cssText='pointer-events:auto;background:#fff;color:#194847;border:none;border-radius:10px;padding:7px 11px;font:600 12px system-ui;min-height:34px'
  b.onclick=fn;hud.append(b);return b
 }
 const light=button('Свет · день',()=>setSun((sun+1)%4))
 function setSun(phase){
  if(sun===phase)return
  sun=phase;world.light(sun);cells.light(sun)
  light.textContent='Свет · '+['день','закат','ночь','утро'][sun]
 }
 const choices=document.createElement('select'),lenses=new Map()
 choices.id='sightLens';choices.setAttribute('aria-label','Осмотр достопримечательностей')
 choices.style.cssText='pointer-events:auto;background:white;border-radius:10px;width:178px;max-width:100%;height:34px;font:600 12px system-ui;color:#194847;padding:0 8px'
 choices.add(new Option('Осмотреть места…',''))
 const groups=sightChoices()
 for(const [name,rows] of groups){
  const group=document.createElement('optgroup')
  group.label=name
  for(const [id,title,pose,zoom=1,phase,,,stop] of rows){
   group.append(new Option(title,id))
   lenses.set(id,{pose,zoom,phase,stop})
  }
  choices.append(group)
 }
 const stepReview=stepReview21(container)
 let lens=null
 function resetView(){
  stepReview.select(false)
  delete canvas.dataset.pedestrianTime
  roam.stop();explore.textContent='Гулять'
  tours.clear();arrival.hidden=true;lens=null;choices.value='';pan=tilt=0;camera.zoom=1;camera.updateProjectionMatrix()
  reset.textContent='По ходу'
 }
 function select(selection){
  if(!selection)return resetView()
  roam.stop();explore.textContent='Гулять'
  hold()
  lens=lenses.get(selection)
  delete canvas.dataset.pedestrianTime
  stepReview.select(selection.startsWith("walk-"))
  arrival.hidden=!playsArrival(lens.stop)
  if(lens.phase!==undefined)setSun(lens.phase)
  choices.value=selection
  pan=tilt=0
  reset.textContent='К маршруту'
 }
 hud.prepend(choices)
 const reset=button('По ходу',resetView)
 function exploreAtCamera(){
  if(roam.active)return resetView()
  if(!state)return
  const [x,z]=lens?lens.pose:state.position
  const yaw=camera.rotation.y,pitch=clamp(camera.rotation.x,-.5,.55)
  hold()
  resetView()
  roam.start(x,z,yaw,pitch)
  reset.textContent='К маршруту'
  explore.textContent='Выйти'
 }
 const explore=button('Гулять',exploreAtCamera)
 explore.id='explore11'
 explore.title='Свободная прогулка · WASD или экранный джойстик'
 const arrival=button('К прибытию',()=>{tours.pause();service.replay(lens?.stop)})
 arrival.id='repeatBus';arrival.title='Повторить подъезд автобуса к остановке';arrival.hidden=true
 const roam=roamControl(container,canvas,SHELL,window.minskLayers.map,exploreAtCamera,(x,z)=>service.blocked(x,z)||blocksGate22(x,z))
 const tours=createTours(container,hud,button,groups,choices,select,routeToPark)
 hud.append(label)
 container.append(canvas,hud)
 world.resize();world.light(sun);cells.light(sun)
 const resizer=new ResizeObserver(()=>{if(!closed)world.resize()})
 resizer.observe(container)
 canvas.onpointerdown=e=>{tours.pause();canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId]}
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag[2])return
  pan-=(e.clientX-drag[0])*.005/(lens?.zoom||1)
  tilt=clamp(tilt-(e.clientY-drag[1])*.005/(lens?.zoom||1),-1,1)
  drag=[e.clientX,e.clientY,e.pointerId]
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null}
 function draw(now){
  if(closed)return
  raf=requestAnimationFrame(draw)
  if(!state||document.hidden)return
  const dt=Math.min(.18,(now-(previous??now-16))/1000)
  previous=now
  const {position:[x,z],distance:d,vehicle,playing,total}=state
  delete canvas.dataset.pedestrianTime
  tours.update(now)
  const circuitFrame=tours.step(dt)
  if(circuitFrame)lens=circuitFrame
  const free=roam.step(dt,pan)
  const [cx,cz]=free?[free.x,free.z]:lens?lens.pose:[x,z]
  edges(cx,cz)
  canvas.dataset.plants=greenery(cx,cz,reduced?0:now*.001)
  canvas.dataset.woods=woods(cx,cz)
  canvas.dataset.signals=signals(cx,cz,now*.001)
  bike(cx,cz)
  garden(cx,cz,reduced?0:now*.001)
  canvas.dataset.park=park(cx,cz,reduced?0:now*.001)
  canvas.dataset.lamps=furniture(cx,cz,sun)
  canvas.dataset.cars=cars(cx,cz,now*.001)
  const line=service.update(cx,cz,now*.001,sun)
  canvas.dataset.walkers=walkers(cx,cz,now*.001,line.people)
  if(line.stop)canvas.dataset.platform=line.stop.id
  else if(canvas.dataset.platform)delete canvas.dataset.platform
  if(line.bus){
    canvas.dataset.bus=line.stop.ref
    canvas.dataset.busState=line.bus.state
    canvas.dataset.busDoors=line.bus.doors.toFixed(3)
    canvas.dataset.busMetres=line.bus.d.toFixed(3)
    canvas.dataset.transitActors=line.people.length
  }else if(canvas.dataset.bus){
    for(const k of ['bus','busState','busDoors','busMetres','transitActors'])delete canvas.dataset[k]
  }
  if(free||lens)depthRange(free?0:lens.pose[2])
  if(free){
   plane.visible=false
   delete canvas.dataset.lens
   const bob=reduced?0:.018*Math.sin(8*free.walked)
   world.walkAt({x:cx,z:cz,floor:free.y+edges.height(cx,cz)+bob,heading:free.yaw+pan,pitch:clamp(free.pitch+tilt,-1.45,1.42)})
   label.textContent='WASD · Shift · '+Math.floor(free.walked)+' м'
   canvas.dataset.mode='roam'
   canvas.dataset.distance=d.toFixed(2)
   canvas.dataset.tiles=cells(cx,cz)
   world.update(now)
   canvas.dataset.frame=world.renderer.info.render.frame
   return
  }
  if(lens){
   plane.visible=false
   const {pose,zoom}=lens
   world.present(pose,false)
   if(camera.zoom!==zoom){
    camera.zoom=zoom
    camera.updateProjectionMatrix()
   }
   camera.rotation.y+=pan
   camera.rotation.x=clamp(camera.rotation.x+tilt,-1.49,1.49)
   label.textContent=lens.stop?line.label:circuitFrame?'Обход ратуши':'Осмотр · маршрут на паузе'
   canvas.dataset.mode='detail'
   canvas.dataset.lens=choices.value
   canvas.dataset.distance=d.toFixed(2)
   canvas.dataset.tiles=cells(pose[0],pose[1])
   const reviewTime=stepReview.sample(now)
   if(reviewTime!==null)canvas.dataset.pedestrianTime=reviewTime.toFixed(3)
   world.update(now,reviewTime)
   canvas.dataset.frame=world.renderer.info.render.frame
   return
  }
  delete canvas.dataset.lens
  const want=vehicle==='fly'&&d<total?1:0
  arc=reduced?want:clamp(arc+(want?1:-1)*dt*.56,0,1)
  const lift=smoothstep(arc,0,1)
  // At the town hall the OSM entrance is only centimetres from glass.
  // Stay on the last clear graph node, then look up towards the tower.
  const [endX,endZ]=track.sample(total).position
  const hall=Math.abs(endX+41.9)<.01&&Math.abs(endZ-403.15)<.01
  const gaze=hall?(1-lift)*(1-smoothstep(total-d,0,12)):0
  const along=bearing(track,d,4+lift*45)
  const yaw=along+short(Math.atan2(x+58,z-383)-along)*gaze
  const delta=short(yaw-(heading??yaw))
  heading=heading===null||reduced?yaw:heading+delta*(1-Math.exp(-dt*(8-5*lift)))
  const floor=underpassFloor(x,z)+edges.height(x,z),base=surface(x,z),angle=heading+pan
  const rise=lift*(114+Math.max(0,base-floor))
  depthRange(rise)
  const bob=playing&&!reduced?.024*Math.sin(8.5*d):0
  plane.visible=lift>.18
  if(plane.visible){
   plane.position.set(x,floor+rise+1.9,z)
   plane.rotation.set(playing?-.07:0,heading,clamp(delta*.22,-.28,.28),'YXZ')
   helicopter.spin(now*.001)
  }
  if(lift>0){
   const range=lift*15.7
   const pos=[x+Math.sin(angle)*range,z+Math.cos(angle)*range]
   world.present([pos[0],pos[1],floor+rise+1.77+lift*9.4-surface(...pos),x,z,1.77+rise+floor-base],true)
   camera.rotation.set(clamp(-.08-.33*lift+tilt,-1.45,1.33),angle,0,'YXZ')
  }else world.walkAt({x,z,heading:angle,pitch:clamp(tilt-.06+.47*gaze,-1.45,1.43),floor:floor+bob})
  const count=cells(x,z)
  const district=Math.max(Math.abs(x),Math.abs(z))>=R
  const message=(lift>.02?'Полёт · '+Math.round(rise)+' м':'Пешком')+(district?' · Схематичная застройка':' · Центр')
  if(label.textContent!==message)label.textContent=message
  world.update(now)
  canvas.dataset.mode=lift>.5?'fly':'walk'
  canvas.dataset.tiles=count
  canvas.dataset.distance=d.toFixed(2)
  canvas.dataset.frame=world.renderer.info.render.frame
 }
 function lost(){engine=null;exit()}
 canvas.addEventListener('webglcontextlost',lost,{once:true})
 raf=requestAnimationFrame(draw)
 return {
  startTour:tours.start,
  visitStop(key){
   if(!lenses.has(key))return false
   resetView()
   select(key)
   return true
  },
  update(s){
   if((lens||roam.active)&&(s.playing||state.distance!==s.distance||state.vehicle!==s.vehicle||s.path!==state.path))resetView()
   if(track?.path!==s.path){track=cameraTrack22(measureWalk(s.path));heading=null}
   if(state&&Math.abs(state.distance-s.distance)>70)heading=null
   state={...s,position:track.sample(s.distance).position}
  },
  // Lift clear before advancing, even at 64×. Hold position on descent.
  followRoute:resetView,
  readyForTravel(){return reduced|| (state.vehicle==='fly'?arc>=1:arc<=0)},
  close(){
   resetView();closed=true;cancelAnimationFrame(raf);resizer.disconnect()
   canvas.removeEventListener('webglcontextlost',lost)
   canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=null
   canvas.remove();stepReview.dispose();tours.dispose();roam.dispose();hud.remove()
  }
 }
}
