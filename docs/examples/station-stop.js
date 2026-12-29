import * as T from 'three'
import { stationStop as S, stationXYZ, stationStopState, createStationBus } from '../../src/additions/station-stop.js'
import { stationRiderPose, stationRiderDimensions } from '../../src/additions/station-stop-rider.js'
import { stationModels } from '../../src/station.js'
import { ground } from '../../src/geo.js'

const $ = id=>document.getElementById(id), qs=new URLSearchParams(location.search)
const canvas=$('world'), fallback=$('still')
const viewKeys=['street','door','top']
const labels={street:'С улицы',door:'У двери',top:'Сверху'}
const phases={approach:'Подъезд',brake:'Торможение',opening:'Открытие',boarding:'Посадка',closing:'Закрытие',departure:'Выезд',headway:'Свободная платформа'}
const cycle1=stationStopState(0,0,4).duration, cycle2=stationStopState(0,0,3).duration,total=cycle1+cycle2
const sceneState=t=>t<cycle1?stationStopState(t,0,4):{...stationStopState(t-cycle1,0,3),cycle:1}
function moments(q){
 const duration=stationStopState(0,0,q).duration
 let closes=0
 while(stationStopState(closes,0,q).phase!=='closing')closes+=.02
 return [2.8,5.1,7.9,10,closes+.71,closes+3.12,duration-.4]
}
const times=[...moments(4),...moments(3).map(x=>x+cycle1)]
function nearest(t) {const i=t>=cycle1?7:0;return times.slice(i,i+7).reduce((best,x,j)=>Math.abs(t-x)<Math.abs(t-times[best])?i+j:best,i)}
const localOrigin=stationXYZ(0,0), flat=ground(...localOrigin)
const scene = new T.Scene(), camera=new T.PerspectiveCamera(48,1,.035,540)
const lane=new T.Group();lane.rotation.y=S.routeYaw
scene.add(lane)
let webgl=null
function box(w,h,l,x,y,z,color){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,l),new T.MeshLambertMaterial({color}))
 mesh.position.set(x,y,z);return mesh
}
const bus=createStationBus()
const sun=new T.DirectionalLight(0xffeed0,2.1), sky=new T.HemisphereLight(0xc1d8f5,0x92a496,1.75)
sun.position.set(-36,65,44);scene.add(sun,sky)
const pointLights=[]
function lamp(x,z){
 const pole=new T.Group();pole.position.set(x,.14,z)
 pole.add(box(.18,6.9,.18,0,3.45,0,0x314349),box(.75,.11,.4,.29,6.9,0,0xe8d6ac))
 lane.add(pole)
 const light=new T.PointLight(0xffc291,65,26,1.55);light.position.set(x+.34,6.8,z);lane.add(light);pointLights.push(light)
}
// Camera is in the repository's projected world, local street furniture is drawn in metres.
lane.add(box(110,.2,170,8,-.105,0,0x7b827b))
lane.add(box(21.65,.065,142,9.275,-.033,0,0x595e61))
lane.add(box(18,.14,142,S.curb-9,.07,0,0xbcb9ac),box(.15,.14,142,S.curb-.075,.07,0,0xd9d1ba))
lane.add(box(15,.13,142,27.60,.065,0,0xbcb9ac),box(.15,.13,142,20.175,.065,0,0xbab9a6))
for(let z=-66;z<=66;z+=6)for(const x of [1.95,5.45,9.0,12.35,15.84])lane.add(box(.105,.007,2.76,x,.004,z,x===9?0xd2c17d:0xd3d6cc))
for(let z=-65;z<=65;z+=4)lane.add(box(3.1,.007,.035,-3.14,.142,z,0x92978a))
for(const z of [-26,-12,18.5,26])lamp(-5.75,z)
lane.add(box(.10,2.49,.10,-7.64,1.385,.8,0x345e61),box(.27,.53,.80,-7.64,2.36,.8,0x355f84))
const roof=new T.Group()
roof.add(box(2.12,.15,5.9,-9.26,2.9,-2.0,0x3e5e5b),box(.35,.10,4.40,-10.12,.54,-2,0x645344))
for(const z of [-4.65,.6])roof.add(box(.07,2.8,.12,-10.38,1.52,z,0x415a57),box(.07,2.8,.12,-8.26,1.52,z,0x415a57))
lane.add(roof,bus.bus)
const shadowDisk=new T.CircleGeometry(1,24)
function shadow(x, y, z, width, depth, opacity) {
 const m=new T.Mesh(shadowDisk,new T.MeshBasicMaterial({color:0x11151a,transparent:true,opacity,depthWrite:false}))
 m.rotation.x=-Math.PI/2;m.scale.set(width,depth,1);m.position.set(x,y,z);lane.add(m);return m
}
const busShadow=shadow(.09,.008,0,1.4,5.89,.19)

for(const object of stationModels){
 const g=object.make();const {x,z}=g.position
 g.position.set(x-localOrigin[0],ground(x,z)-flat,z-localOrigin[1]);scene.add(g)
}
const swatches=[0x9e543d,0x345571,0xb69561,0x576e60,0x888590,0x625252]
const people=swatches.map((c,i)=>{
 const pivot=new T.Group()
 const pieces=Object.fromEntries(Object.entries(stationRiderDimensions).map(([key,[w,h,d]])=>{
  let mesh
  if(key==='head'){
   mesh=new T.Mesh(new T.SphereGeometry(.113,12,8),
      new T.MeshLambertMaterial({color:[0xd5ab83,0xb88158,0xc89472][i%3]}))
  }else{
    mesh=box(w,h,d,0,0,0,key.endsWith('shoe')?0x252729:key.endsWith('arm')||key==='torso'?c:0x283139)
  }
  pivot.add(mesh);return [key,mesh]
 }))
 lane.add(pivot);return {pivot,pieces,shade:shadow(0,.148,0,.25,.19,.18)}
})
// Camera locations are local metres relative to the lane anchor. Real 1.70-m eyes
// on the curbside views, overview kept off the physical walking path.
export const cameras={
 street:[-6.00,1.84,14.3,-1.32,1.25,-1.7],
 door:[-3.56,1.84,3.28,-1.07,1.30,-.46],
 top:[-15.5,24.5,4.0,-1.5,.45,-1.6],
 // Technical crop of the threshold, enabled only through the local QA hook.
 step:[-2.8,.72,1.35,-1.35,.49,-.36],
}
let t=Number(qs.get('t'))||0,v=viewKeys.includes(qs.get('view'))?qs.get('view'):'street',
 dark=qs.get('time')==='night',playing=false,last=null,hold=qs.get('hold')==='1'
try{if(qs.get('static')!=='1')webgl=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})}catch{}
if(webgl){
 webgl.setPixelRatio(1);webgl.setClearColor(0);webgl.outputColorSpace=T.SRGBColorSpace
 webgl.toneMapping=T.ACESFilmicToneMapping;webgl.toneMappingExposure=1.26
}else{canvas.hidden=true;fallback.hidden=false}
function cam(){
 const [x,y,z,l,h,k]=cameras[v]
 const a=stationXYZ(x,z),b=stationXYZ(l,k)
 camera.position.set(a[0]-localOrigin[0],y,a[1]-localOrigin[1])
 camera.lookAt(b[0]-localOrigin[0],h,b[1]-localOrigin[1])
 const w=canvas.parentElement.clientWidth,hp=canvas.parentElement.clientHeight
 camera.aspect=w/hp;camera.fov=camera.aspect<.99?65:48;camera.updateProjectionMatrix();webgl?.setSize(w,hp,false)
}
function draw(value=t){
 t=Math.max(0,Math.min(value,total-.02))
 const snapped=nearest(t),sample=webgl?t:times[snapped],s=sceneState(sample)
 cam()
 bus.bus.visible=s.busVisible;bus.bus.position.z=s.offset;bus.opening(s.opening)
 busShadow.visible=s.busVisible;busShadow.position.z=s.offset;busShadow.material.opacity=dark?.26:.19
 for(const [i,p] of people.entries()){
  const rider=s.riders[i]
  if(!rider){p.pivot.visible=false;p.shade.visible=false;continue}
  const [x,y,z]=rider.local
  const pose=stationRiderPose(rider,s.time)
  p.pivot.rotation.y=pose.yaw
  p.pivot.position.set(x,y,z+(rider.phase==='riding'?s.offset:0))
  p.pivot.visible=rider.visible
  p.shade.visible=rider.visible&&rider.phase!=='riding'&&x<S.curb-.02
  p.shade.position.set(x,.146,z)
  for(const [key,part] of Object.entries(pose.parts)){
   const m=p.pieces[key]
   m.position.fromArray(part.p)
   m.quaternion.fromArray(part.q)
   m.scale.y=part.length!==null?part.length/stationRiderDimensions[key][1]:1
  }
 }
 if(webgl) {
  sun.intensity=dark?.34:2.1; sun.color.set(dark?0x96bdff:0xffeed0)
  sky.intensity=dark?.57:1.55;scene.background=new T.Color(dark?0x162745:0xabc5dc)
  scene.fog=new T.FogExp2(dark?0x162745:0xabc5dc,.0075)
  for(const l of pointLights)l.visible=dark
  webgl.render(scene,camera)
 }else{
  const file=`frames/${v}-${dark?'night':'day'}-${snapped+1}.jpg`
  if(!fallback.src.endsWith(file))fallback.src=file
  fallback.alt=labels[v]+' · '+phases[s.phase]+', цикл '+(s.cycle+1)
 }
 $('phase').textContent=phases[s.phase]+(s.opening>0?' · двери '+Math.round(s.opening*100)+'%':' · двери закрыты')
 $('scene').textContent=`Цикл ${s.cycle+1}/2 · ${s.speed.toFixed(1)} м/с · ждут ${s.waiting} · сели ${s.boarded}`+(webgl?'':' · кадр без WebGL')
 $('clock').value=`${sample.toFixed(2)} / ${total.toFixed(2)} с`; $('scrub').value=sample
 $('time').textContent=dark?'Ночь':'День'
 for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',button.dataset.view===v)
 return {renderer:webgl?'webgl':'fallback', view:v, dark, time:sample, ...s}
}
function address(){
 const u=new URL(location.href);u.searchParams.set('view',v);u.searchParams.set('t',t.toFixed(2))
 u.searchParams.set('time',dark?'night':'day');history.replaceState(null,'',u)
}
$('scrub').max=total-.05
$('scrub').oninput=e=>{playing=false;$('play').textContent='▶ Пуск';draw(+e.target.value);address()}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{v=b.dataset.view;draw();address()}
$('time').onclick=()=>{dark=!dark;draw();address()}
$('home').onclick=()=>{playing=false;$('play').textContent='▶ Пуск';draw(0);address()}
$('play').onclick=()=>{
 if(playing){playing=false;$('play').textContent='▶ Пуск';return}
 if(t>=total-.07) t=0
 playing=true;last=null;$('play').textContent='Пауза';requestAnimationFrame(watch)
}
function watch(now){
 if(!playing)return
 const next=t+(last===null?0:Math.min(.1,(now-last)/1000))
 last=now
 if(next>=total-.04){draw(total-.03);playing=false;$('play').textContent='▶ Пуск';address();return}
 if(webgl)draw(next);else {t=next;draw(next);t=next}
 requestAnimationFrame(watch)
}
for(const [i,k] of ['approach','brake','opening','boarding','closing','departure','headway'].entries()){
 const b=document.createElement('button');b.type='button';b.textContent=phases[k]
 b.onclick=()=>{playing=false;$('play').textContent='▶ Пуск';draw(times[(t>=cycle1?7:0)+i]);address()};$('chapters').append(b)
}
addEventListener('resize',()=>draw());canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();webgl=null;canvas.hidden=true;fallback.hidden=false;draw()})
if(hold)window.stationStopQA={draw:(value,view,night)=>{v=view;dark=night;return draw(value)},times,total,cameras,
 png:()=>canvas.toDataURL('image/png'),live:()=>!!webgl}
draw()
