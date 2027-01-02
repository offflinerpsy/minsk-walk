import map from '../../data/kupala-crossing-osm.json' with { type:'json' }
import {parkEntranceBlocked} from './kupala-entrance.js'
export const path=map.routeNodeIDs.map(n=>map.nodes[n].xz), C=path[4],P=path[7];
const roadLength=Math.hypot(P[0]-C[0],P[1]-C[1]);
export const axis=[(P[0]-C[0])/roadLength,(P[1]-C[1])/roadLength], norm=[-axis[1],axis[0]],length=roadLength;
export const at=(s,n=0)=>[C[0]+s*axis[0]+n*norm[0],C[1]+s*axis[1]+n*norm[1]];
export const local=(x,z)=>[(x-C[0])*axis[0]+(z-C[1])*axis[1],(x-C[0])*norm[0]+(z-C[1])*norm[1]];
export const period=80, mod=(x,n)=>((x%n)+n)%n, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// Model schedule, not municipal timing. The 30-second clearance after the
// short invitation is long enough for a walker starting at the very end.
export function signals(seconds){const t=mod(seconds,period);return {t,enter:t>=8&&t<12,clear:t>=12&&t<42,car:t>=44&&t<75,amber:t>=75&&t<78}}
export const owns=(x,z,car)=>{const [s,n]=local(x,z);return car?s>-2&&s<length+2&&Math.abs(n)<62:s>-8&&s<length+6&&Math.abs(n)<3.4}
export function actors(seconds){
 const {t}=signals(seconds), walkers=[[-1,.95,8.25],[1,1.70,9.15]].map(([dir,v,start])=>{
   const place=clamp((t-start)*v,0,length+2.4),s=dir>0?place-1.2:length+1.2-place
   return {dir,walking:place>0&&place<length+2.4,s,p:at(s,dir*.55)}
 });
 const lanes=[local(...path[5])[0],local(...path[6])[0]];
 const cars=lanes.map((a,i)=>{const dir=i? -1:1;
   // A smooth braking and launch trajectory separated by a real dwell.
   const n=t<8?(-7.1-30*(1-t/8)**2):t<44?-7.1:
     t<49?(-7.1+.45*(t-44)**2):t<68?(4.15+(t-49)*4.5):(-80+(t-68)*3.575);
   const p=at(a,dir*n);return {dir,p,s:a,n:n*dir,stop:t>=8&&t<=44,visible:t<64||t>=69}
 });
 return {walkers,cars}
}
// Refuse an automatic entry until an invitation. The caller keeps an actual
// pedestrian occupying the carriageway protected if its simulation pauses.
const shoulders=marks=>[marks[4]-.9,marks[7]+.9]
// Both the first-person gate and the clock use the same open interval.
const kerbTolerance=1e-8, passageHalf=2.08, motorReach=82;
const inCarriageway=s=>s>kerbTolerance&&s<length-kerbTolerance;
// Map clicks and changing from air to street cannot spawn a person in a live lane.
export function crossingRoad(x,z){const [s,n]=local(x,z);return inCarriageway(s)&&Math.abs(n)<=motorReach+kerbTolerance}
export function crossingLanding(x,z){
 const [s,n]=local(x,z);
 return crossingRoad(x,z)?at(s<=length/2?-.9:length+.9,n):[x,z];
}
export function crossingOccupancy(x,z){
 const [s,n]=local(x,z);
 // A person waiting just outside the kerb must not hold the all-red phase.
 // Even there the first lane leaves more than a full personal radius of clearance.
 return inCarriageway(s)&&Math.abs(n)<=passageHalf+kerbTolerance
}
// The scrubber is an inspection control, not a pedestrian movement command.
// It's safe to inspect either bank, never to teleport directly into a live lane.
// Use the approach side, not the displayed walking direction after Reverse.
// A cold deep link has no previous position, so its direction selects a bank.
export function safeSeekDistance(wanted,from,dir,marks){
 const [near,far]=shoulders(marks)
 if(wanted<=near||wanted>=far)return wanted;
 const bank=Number.isFinite(from)?from<=(near+far)/2:dir>0;
 return bank?near:far;
}
export function permittedDistance(d,next,dir,marks,seconds){
 if(signals(seconds).enter)return next;
 const waiting=shoulders(marks)[dir>0?0:1],kerb=dir>0?marks[4]:marks[7];
 const crosses=end=>dir>0?d<=end&&next>end:d>=end&&next<end;
 // Reapply the light at the physical edge: someone might pause between
 // the 0.9 m waiting point and the kerb, then continue on the next red.
 if(crosses(waiting))return waiting;
 return crosses(kerb)?kerb-dir*.001:next;
}
export function edgeProfile(s,n){
 const near=Math.abs(n),curb=.135*clamp((near-1.6)/2.2,0,1);
 const c=s<=0&&s>=-2.1?(.015+curb)*clamp(-s/.75,0,1)*clamp((2.1+s)/.45,0,1):0;
 const p=s>=length&&s<=length+2.1?curb*clamp((s-length)/.68,0,1)*clamp((length+2.1-s)/.45,0,1):0;
 return near<=8?c+p:0
}
export function stepShape(x,z){
 const lo=path[11],hi=path[10],len=Math.hypot(hi[0]-lo[0],hi[1]-lo[1]),u=(hi[0]-lo[0])/len,v=(hi[1]-lo[1])/len;
 const along=(x-lo[0])*u+(z-lo[1])*v,cross=-(x-lo[0])*v+(z-lo[1])*u;
 return Math.abs(cross)<1.08&&along>=len*.36&&along<2.35 ? .085*clamp((2.35-along)/.6,0,1) : 0
}
export function lift(x,z){if(x<614||x>650||z<254||z>311)return 0;return edgeProfile(...local(x,z))+stepShape(x,z)}

// Supports are illustrative. Both heads sit behind their respective kerbs
// and outside the crossing, with collisions using the very same anchors.
export const motorSignalPositions=[at(length+.95,6.2),at(-.95,-6.2)];
export const pedestrianSignalSupports=[[-.52,2.74,-1],[length+.52,-2.74,1]];
export const poles=[...motorSignalPositions,...pedestrianSignalSupports.map(([s,n])=>at(s,n))];
export function crossingBlocked(x,z){
 if(parkEntranceBlocked(x,z))return true;
 if(x<615||x>646||z<277||z>326)return false;
 return poles.some(([a,b])=>(x-a)**2+(z-b)**2<.32**2)
}

// Physically crossing a controlled kerb is different from moving along it.
// Entry is gated in first-person and along the guided route; clearing the
// carriageway is always possible. Authorised opening is in model metres.
export function crossingStep(x,z,X,Z,t){
 const [s,n]=local(x,z),[a,b]=local(X,Z), ds=a-s;
 // Beyond the two cars' complete swept range (max |n| < 77 m plus body and
 // pedestrian clearance) this local crossing has no authority.
 if((n>motorReach&&b>motorReach)||(n< -motorReach&&b< -motorReach))return true;
 // Clip the movement segment to the road interior, then test its lateral span.
 // The lateral caps matter: a visitor approaching down a traffic lane must
 // not be able to enter the painted crossing after the cars have launched.
 let lo=0,hi=1;
 if(Math.abs(ds)<1e-12){if(!inCarriageway(s))return true}
 else {
   const u=(kerbTolerance-s)/ds,v=(length-kerbTolerance-s)/ds;
   lo=Math.max(0,Math.min(u,v));hi=Math.min(1,Math.max(u,v));
   if(hi<=lo)return true;
 }
 const n0=n+(b-n)*lo,n1=n+(b-n)*hi,low=Math.min(n0,n1),high=Math.max(n0,n1);
 const offPassage=(high>passageHalf+kerbTolerance&&low<motorReach)||
                  (low< -passageHalf-kerbTolerance&&high> -motorReach);
 if(offPassage)return false;
 if(!inCarriageway(s))
   return signals(t).enter;
 return true
}
// Interrupt the model at the all-red handover if a real visitor is still in
// the crossing. Its clock resumes without teleporting a car when they leave.
export function createSignalClock(resume=null){
 let last=null,sim=0;
 return (now,occupied,offline=false)=>{
  if(offline){last=now;sim=now;return sim}
  if(!Number.isFinite(now))return sim;
  if(last===null){
    last=now
    sim=Number.isFinite(resume) && resume>=0 ? resume : now
    if(occupied&&mod(sim,period)>43)sim=Math.floor(sim/period)*period+43
    return sim
  }
  if(now<=last)return sim;
  const dt=now-last;last=now;
  // A suspended tab or slow frame must not jump a vehicle across the crossing.
  // Advance only a normal frame-sized step after the pause; never rewind.
  const next=sim+Math.min(dt,.085),release=Math.floor(sim/period)*period+43;
  if(occupied&&sim<=release&&next>=release)sim=release;else sim=next;
  return sim
 }
}
