import street from '../data/kupala-crossing-walk.json' with {type:'json'};
import park from '../data/kupala-park-walk.json' with {type:'json'};
import museum from '../data/kupala-museum-walk.json' with {type:'json'};
import {world as museumWorld,local as museumLocal} from './kupalaThreshold.js';
import {surface,walkStep} from './geo.js';
import {crossingStep,crossingOccupancy,signals} from './additions/kupala-crossing-logic.js';
// Exact shared survey/model nodes: no interpolation corridor between separate files.
const eq=(a,b)=>a[0]===b[0]&&a[1]===b[1], p0=park.path.findIndex(p=>eq(p,museum.path[0]));
if(!eq(street.path.at(-1),park.path[0])||p0<1)throw Error('Control joins changed');
export const path=[...street.path,...park.path.slice(1,p0+1),...museum.path.slice(1,6)];
export const marks=[0];for(let i=1;i<path.length;i++)marks.push(marks.at(-1)+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
export const end=marks.at(-1),seams=[marks[street.path.length-1],marks[street.path.length-1+p0]];
export function sample(s){
 const d=Math.max(0,Math.min(end,s));let i=1;while(i<marks.length-1&&marks[i]<d)i++;
 const a=path[i-1],b=path[i],t=(d-marks[i-1])/(marks[i]-marks[i-1]);
 return {x:a[0]+t*(b[0]-a[0]),z:a[1]+t*(b[1]-a[1]),i,region:d<seams[0]?'street':d<seams[1]?'park':'museum'};
}
export function createWalker(){const p=sample(0);return {d:0,dir:1,...p,floor:surface(p.x,p.z),...routeLook(0,1),status:'paused',probes:0,redWait:0,hard:0}}
export function reverse(w){w.dir*=-1;w.status='moving';setHeading(w);return w}
// A symmetric chord turns the head through bends. Keep feet on the
// original route segments and derive the same look on reload and walking.
export function routeLook(d,dir){
 const a=sample(d-dir*2.9), b=sample(d+dir*2.9)
 let heading=Math.atan2(a.x-b.x,a.z-b.z),pitch=-.04
 if(dir===1&&d>seams[1]-8){
   // Begin to look towards the entrance before reaching the axis of the
   // alley. At the park join this matches the stored museum approach lens.
   const smooth=v=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t)}
   const weight=smooth((d-seams[1]+8)/8),near=smooth((d-end+12)/9)
   const p=sample(d),[u]=museumLocal(p.x,p.z),[tx,tz]=museumWorld(u*.91*near,-near)
   const delta=Math.atan2(p.x-tx,p.z-tz)-heading
   heading+=weight*Math.atan2(Math.sin(delta),Math.cos(delta))
   const farPitch=Math.atan2(surface(tx,tz)+4.7-surface(p.x,p.z)-1.77,Math.max(12,Math.hypot(p.x-tx,p.z-tz)))
   pitch+=(farPitch+(Math.atan(.26)-farPitch)*near-pitch)*weight
 }
 return {heading,pitch}
}
function setHeading(w){Object.assign(w,routeLook(w.d,w.dir))}
export function advance(w,budget,seconds){
 if(!(Number.isFinite(budget)&&budget>=0&&Number.isFinite(seconds)))throw Error('finite nonnegative budget and clock required');
 w.status='moving';
 while(budget>1e-8){
  const d=Math.max(0,Math.min(end,w.d+w.dir*Math.min(.05,budget)));
  if(Math.abs(d-w.d)<1e-9){
   // Browser frame intervals may cancel to a residual as small as 1.4e-17 m.
   // Return the canonical end sample; never leave the UI 'finished' with d!=0.
   if(d===0||d===end){const q=sample(d);Object.assign(w,q,{d,floor:surface(q.x,q.z),...routeLook(d,w.dir),status:'end'});}
   break;
  }
  // Explicitly touch every route vertex: do not cut corners on bends or at shared joins.
  const edge=w.dir===1?(marks.find(v=>v>w.d+1e-9)??end):(marks.findLast(v=>v<w.d-1e-9)??0);
  const target=w.dir===1?Math.min(edge,d):Math.max(edge,d),q=sample(target);
  w.probes++;
  if(!crossingStep(w.x,w.z,q.x,q.z,seconds)){w.status='signal';w.redWait++;break}
  const floor=walkStep(w.x,w.z,w.floor,q.x,q.z);
  if(floor===null){w.status='blocked';w.hard++;break}
  budget-=Math.abs(target-w.d);Object.assign(w,q,{d:target,floor});setHeading(w);
 }
 if((w.dir===1&&w.d===end)||(w.dir===-1&&w.d===0))w.status='end';
 return w;
}
export const occupied=w=>crossingOccupancy(w.x,w.z);
export const lampPhase=t=>{const s=signals(t);return s.enter?'walk':s.clear?'clear':s.car?'traffic':'wait'};
