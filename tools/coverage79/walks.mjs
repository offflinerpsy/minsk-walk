// Verify the three actual baseline pedestrian tracks in model space, not roads drawn in OSM.
import { tracks } from '../../src/trail.js'
import assert from 'node:assert/strict'
const out = tracks.map(t=>{
 const checks=[0,0]; let maxReturn=0
 for(let slot=0;slot<2;slot++){
  let dir=slot ? -1 : 1, d=slot ? t.length : 0, prev=null, mark=0;
  while(true){
   const v=t.trailView(d,dir,null,0);
   assert([v.x,v.z,v.pitch,v.heading,v.floor].every(Number.isFinite));
   if(prev)assert(Math.hypot(prev.x-v.x,prev.z-v.z)<.501)
   const opposite=t.trailView(d,-dir,null,0)
   maxReturn=Math.max(maxReturn,Math.hypot(v.x-opposite.x,v.z-opposite.z,v.floor-opposite.floor))
   checks[slot]++;if(d===(slot?0:t.length))break;
   d=Math.max(0,Math.min(t.length, (slot?t.length:0)+dir*(++mark)*.5));prev=v;
  }
 }
 assert(maxReturn<1e-8)
 return {id:t.key,modelMetres:t.length,checks,maxReturn,stops:t.stops.map(x=>x.id),coords:t.path.map(([x,z])=>[27.557+x/65700,53.907-z/111300])};
})
console.log(JSON.stringify(out))
