import {parkAnchors} from './parkRoute12.mjs'
// Insert the stop on an existing outdoor edge. Never connect a footway to
// the bus centre, platform marker or shelter by adding a straight line.
export function walkingTargets(graph,parks,stops){
 const selected=stops.filter(r=>r.walk.behindShelter&&r.walk.distance<6)
 const extra=selected.map(r=>['bus-'+r.id,r.name+' · автобус №'+r.ref,[r.walk.x,r.walk.z]])
 const anchors=parkAnchors(graph,[...parks,...extra])
 for(const [i,r] of selected.entries()){
   const point=anchors[i+parks.length],x=point.x/100,z=point.z/100
   const behind=(z-r.sz)*r.u-(x-r.sx)*r.v
   if(point.edge!==r.walk.segment||behind<1.25||Math.hypot(x-r.sx,z-r.sz)>6)
    throw Error('Unverified link to bus '+r.ref)
   point.key=extra[i][0];point.bus=true;point.offset=+Math.hypot(x-r.sx,z-r.sz).toFixed(1)
 }
 return anchors
}
