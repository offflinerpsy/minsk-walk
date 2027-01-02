// All distances are metres. Absolute scene time is not a timetable.
import {ground} from '../../../src/geo.js'
import {stride} from '../../../src/life.js'
const clamp=t=>Math.max(0,Math.min(1,t))
const S=t=>(t=clamp(t),t*t*(3-2*t))
const speed=7.2,ramp=6.2,dwell=10.2
const distance=t=>t<ramp?speed*(t*t*t/(ramp*ramp)-.5*t**4/(ramp**3)):speed*(t-ramp*.5)
const duration=d=>d/speed+.5*ramp
export function toWorld(r,along,lateral=0){
 return [r.x+r.u*along-r.v*lateral,r.z+r.v*along+r.u*lateral]
}
export function local(r,x,z){
 return [(x-r.x)*r.u+(z-r.z)*r.v-r.at,(z-r.z)*r.u-(x-r.x)*r.v]
}
export function stationFrame(r){
 const [x,z]=toWorld(r,r.at)
 return {x,z,yaw:-Math.atan2(r.v,r.u),y:ground(x,z)+.009}
}
export function checkRun(r){
 if(Math.min(r.at,r.length-r.at)<speed*ramp*.5||Math.abs(r.u*r.u+r.v*r.v-1)>.00001||r.curb<1.33)
   throw Error('Invalid bus approach '+r.id)
}
export function vehicleState(r,time){
 const approach=duration(r.at),departure=duration(r.length-r.at)
 const period=approach+dwell+departure+3
 const t=((time+approach)%period+period)%period-approach
 const arriving=t<0,leaving=t>dwell
 const elapsed=arriving?-t:leaving?t-dwell:0
 const d=Math.max(0,Math.min(r.length,r.at+(arriving?-1:1)*distance(elapsed)))
 const doors=S((t-.46)/1.02)*(1-S((t-8.46)/1.1))
 const [x,z]=toWorld(r,d)
 const [fx,fz]=toWorld(r,d+3.29),[bx,bz]=toWorld(r,d-2.61)
 const yf=ground(fx,fz),yb=ground(bx,bz)
 const yaw=-Math.atan2(r.v,r.u),pitch=Math.atan2(yf-yb,5.90)
 const alpha=S(Math.min(d,r.length-d)/9)
 const state=alpha===0?'gap':arriving?'approach':leaving?'depart':doors>0?'open':'hold'
 return {x,z,d,t,yaw,pitch,y:yb+(yf-yb)*2.61/5.9+.011,alpha,
   speed:speed*S(elapsed/ramp),braking:arriving?t>-ramp:t<=dwell-.22,
   distance:d,doors,state,period,approach,departure}
}
// Separating axes for the swept rectangles of a car and a bus.
export function shareLane(car,bus){
 const dx=car.x+car.u*car.length/2-bus.x-bus.u*bus.length/2
 const dz=car.z+car.v*car.length/2-bus.z-bus.v*bus.length/2
 function span(r,u,v,front,side){
  return Math.abs(r.u*u+r.v*v)*(r.length*.5+front)+Math.abs(r.u*v-r.v*u)*side
 }
 for(const {u,v} of [car,bus]){
  if(Math.abs(dx*u+dz*v)>span(car,u,v,2.7,1.16)+span(bus,u,v,6.3,1.53))return false
  if(Math.abs(dz*u-dx*v)>span(car,-v,u,2.7,1.16)+span(bus,-v,u,6.3,1.53))return false
 }
 return true
}
export function travellers(r,b){
 const t=b.t,people=[]
 const floor=(x,z)=>{
   const [a,l]=local(r,x,z)
   if(l<1.29&&Math.abs(a+r.at-b.d)<6)return b.y+(a+r.at-b.d)*Math.tan(b.pitch)+.335
   return ground(x,z)+(l>r.curb?.13:.011)
 }
 const cast=(a,l,u,v,d,speed,i,onBus)=>{
   const [x,z]=toWorld(r,a+r.at,l),size=i?.974:1.011
   const angle=Math.atan2(r.u*u-r.v*v,r.v*u+r.u*v)
   people.push({style:i?2:0,size,offset:i+2,coat:i?0x397977:0xbf5432,pants:i?0x42485c:0x314459,
    support:floor,onBus,pose:{x,z,angle,cycle:.25+d/(stride*size),turn:0,facing:1,motion:clamp(speed/1.2)}})
 }
 const offset=b.d-r.at
 function ease(t,len,secs){
   const q=Math.min(.32,secs*.24),v=len/(secs-q)
   return {pos:t<=0?0:t>=secs?len:t<q?v*t*t/(2*q):t>secs-q?len-v*(secs-t)**2/(2*q):v*(t-q*.5),
           vel:v*clamp(Math.min(t,secs-t)/q)}
 }
 if(t<=5.55||b.alpha>.985){
   const approach=ease(t+.6,3.5,3.34)
   const step=ease(t-3.05,2.26,2.5),heading=S((t-2.68)/.47)
   const inside=t>=5.55
   cast(4.815+3.5-approach.pos+(inside?offset:0),2.66-step.pos,heading-1,-heading,
     approach.pos+step.pos,approach.vel+step.vel,0,inside)
 }
 if(b.alpha>.985&&t<1.8||t>=1.8&&t<dwell+3.8){
   const step=ease(t-2.65,2.26,2.64),away=ease(t-5.6,9,7.35)
   const heading=S((t-5.23)/.44),inside=t<2.65
   cast(-4.33-away.pos+(inside?offset:0),.36+step.pos,-heading,1-heading,
     step.pos+away.pos,step.vel+away.vel,1,inside)
 }
 return people
}
