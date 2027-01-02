// Metres; X east, Z south. OSM way, never change the city-wide terrain.
export const way=25327481, cx=548.15, cz=101.53, yaw=Math.atan2(24.6,24.7), c=Math.cos(yaw), s=Math.sin(yaw)
export const world=(x,z)=>[cx+c*x+s*z,cz-s*x+c*z]
export const local=(x,z)=>[(x-cx)*c-(z-cz)*s,(x-cx)*s+(z-cz)*c]

export const riser=.165,tread=.36,total=5,front=3.16, stairWidth=7.05, landingBack=.04
export const portalJambX=1.2087,portalJambWidth=.34,portalJambZ=.17,portalJambDepth=.57
const playerMargin=.10
// Authored jambs and their flutes reach v=.4855; keep the closed leaf beyond the stopping plane.
// These are local-only clearance shapes, not the footprint of the rest of the block.
const chamber=[[-3.57,-.38,3.57,.235],...[-1,1].map(side=>[
 side*portalJambX-portalJambWidth/2-playerMargin, -.18,
 side*portalJambX+portalJambWidth/2+playerMargin, .4855+playerMargin,
])]
export function museumNearby(x,z){return Math.abs(x-cx)<8&&Math.abs(z-cz)<8}
export function portalBlocked(x,z){
 const [u,v]=local(x,z)
 return chamber.some(([a,b,c,d])=>u>=a&&u<=c&&v>=b&&v<=d)
}
// Slab intersection in portal space handles oblique steps even when both endpoints lie outside a jamb.
export function portalCrossing(x,z,X,Z){
 if(!museumNearby(x,z)&&!museumNearby(X,Z))return false
 const [u,v]=local(x,z),[U,V]=local(X,Z)
 return chamber.some(([a,b,c,d])=>{
  let lo=0,hi=1
  for(const [value,diff,min,max] of [[u,U-u,a,c],[v,V-v,b,d]]){
   if(Math.abs(diff)<1e-12){if(value<min||value>max)return false;continue}
   const k=(min-value)/diff,l=(max-value)/diff
   lo=Math.max(lo,Math.min(k,l));hi=Math.min(hi,Math.max(k,l))
  }
  return lo<=hi
 })
}
export function museumRise(x,z){
  const [u,v]=local(x,z)
  if(Math.abs(u)>stairWidth/2 || v<landingBack-1e-8 || v>front+1e-8) return null
  const step=Math.min(total,1+Math.floor((front-v)/tread))
  return step*riser
}
export const cheek=(x,z)=>{const [u,v]=local(x,z);return Math.abs(Math.abs(u)-3.79)<.31 && v>.12 && v<3.14}

// Four trees evidenced by the forecourt photographs; locations and trunk envelopes are estimates.
export const parkTrees=[[-9,14,12.2],[9.4,13.4,12.3],[-16.1,6.4,10.3],[16.9,7.7,10.4]]
const parkBoles=parkTrees.map(([u,v])=>world(u,v))
export const treeStem=(x,z)=>Math.abs(x-cx)<32&&Math.abs(z-cz)<32&&parkBoles.some(([X,Z])=>(X-x)**2+(Z-z)**2<.48**2)

// Physical plan footprint of the two authored slatted museum benches (see
// additions/kupala-museum.js). Includes the tilted outer back slat and the
// slightly wider seat/underframe envelope, then the same 0.10 m body clearance
// as the portal. No OSM-wide bench rule; the entrance strip stays free.
const benchHalfWidth=.92, benchRear=.324+.034*Math.sin(.19)+.023*Math.cos(.19), benchFront=.29
export const museumBenchBounds=Object.freeze([-4.74,4.74].map(u=>Object.freeze([
 u-benchHalfWidth-playerMargin,19.6-benchRear-playerMargin,
 u+benchHalfWidth+playerMargin,19.6+benchFront+playerMargin
])))
function nearMuseumBenches(x,z,X=x,Z=z){
 return Math.min(x,X)<=cx+27&&Math.max(x,X)>=cx-27&&Math.min(z,Z)<=cz+27&&Math.max(z,Z)>=cz-27
}
export function museumBenchBlocked(x,z){
 if(!nearMuseumBenches(x,z))return false
 const [u,v]=local(x,z)
 return museumBenchBounds.some(([a,b,c,d])=>u>=a&&u<=c&&v>=b&&v<=d)
}
// Swept segment against the local rectangles. The broad phase uses the
// segment extent, not just either endpoint, so no diagonal/long-step tunneling.
export function museumBenchCrossing(x,z,X,Z){
 if(!nearMuseumBenches(x,z,X,Z))return false
 const [u,v]=local(x,z),[U,V]=local(X,Z)
 return museumBenchBounds.some(([a,b,c,d])=>{
   let lo=0,hi=1
   for(const [p,vv,min,max] of [[u,U-u,a,c],[v,V-v,b,d]]){
     if(Math.abs(vv)<1e-12){if(p<min||p>max)return false;continue}
     const t=(min-p)/vv,s=(max-p)/vv
     lo=Math.max(lo,Math.min(t,s));hi=Math.min(hi,Math.max(t,s))
   }
   return lo<=hi
 })
}

// The northeast detail has its own measured plan and 50 mm local clearance.
// The outer outlet is ~0.92 m from the face: the verified 1 m corridor must
// remain open. This does not reduce the 100 mm portal or bench clearances.
export const museumEndLayout=Object.freeze({
 u:34.72/2-1.32,v:-15.30/2,width:15.30,
 coverAxes:Object.freeze([-1.66,1.66]),
 pilasterAxes:Object.freeze([-7,-3.49,0,3.49,7]),
 hoodHalf:.87,hoodNear:.087,hoodFar:.78,pipeRadius:.084,pipeSides:10
})
export function museumEndPipePoints(side,floorAt){
 const {width,pipeRadius}=museumEndLayout,x=side*(width/2-.12)
 return [[x,10.43,.32],[x,9.94,.18],[x,1.18,.18],[x,.79,.42],
   [x,floorAt(x,.42)+.23,.42],[x,floorAt(x,.58)+.105,.58],[x,floorAt(x,.91)+pipeRadius,.91]]
}
export function createMuseumEndCollision(ground){
 const {u,v,width,coverAxes,pilasterAxes,hoodHalf,hoodNear,hoodFar,pipeRadius,pipeSides}=museumEndLayout
 const raw=[]
 // End-group coordinates (x,z) transform to museum local (u+z,v-x).
 const add=(name,x0,x1,z0,z1)=>raw.push({name,box:[u+z0,v-x1,u+z1,v-x0]})
 add('plinth',-width/2,width/2,-.49,.072)
 for(const x of coverAxes){
   add('end-cover-hood',x-hoodHalf,x+hoodHalf,hoodNear,hoodFar)
   // The low window sills are at body height, unlike the high cornice.
   add('sill',x-.955,x+.955,.04-.37/2,.04+.37/2)
 }
 for(const x of pilasterAxes){
   add('base-course',x-.565,x+.565,.03-.18/2,.03+.18/2)
   add('pilaster',x-.485,x+.485,.052-.18/2,.052+.18/2)
 }
 const floorAt=(x,z)=>ground(...world(u+z,v-x))-ground(cx,cz)
 const halfX=pipeRadius*Math.max(...Array.from({length:pipeSides},(_,i)=>Math.abs(Math.sin(2*Math.PI*i/pipeSides))))
 for(const side of [-1,1]){
   const points=museumEndPipePoints(side,floorAt)
   for(let j=1;j<points.length;j++){
     const [x,y,z]=points[j-1],[,Y,Z]=points[j]
     // Rotation is in the Y/Z plane. These are the extrema of the same
     // 10-sided cross-section, not an inflated full-radius terminal box.
     const halfZ=pipeRadius*Math.abs(Y-y)/Math.hypot(Y-y,Z-z)
     add('end-downpipe-'+(side<0?'front':'rear'),x-halfX,x+halfX,Math.min(z,Z)-halfZ,Math.max(z,Z)+halfZ)
   }
 }
 const margin=.05
 const boxes=raw.map(({box})=>[box[0]-margin,box[1]-margin,box[2]+margin,box[3]+margin])
 const near=(x,z,X=x,Z=z)=>Math.min(x,X)<=cx+27&&Math.max(x,X)>=cx-27&&Math.min(z,Z)<=cz+27&&Math.max(z,Z)>=cz-27
 const blocked=(x,z)=>{
   if(!near(x,z))return false
   const [a,b]=local(x,z)
   return boxes.some(([p,q,r,s])=>a>=p&&a<=r&&b>=q&&b<=s)
 }
 const crossing=(x,z,X,Z)=>{
   if(!near(x,z,X,Z))return false
   const [a,b]=local(x,z),[A,B]=local(X,Z)
   return boxes.some(([p,q,r,s])=>{
     let lo=0,hi=1
     for(const [g,d,min,max] of [[a,A-a,p,r],[b,B-b,q,s]]){
       if(Math.abs(d)<1e-12){if(g<min||g>max)return false;continue}
       const t=(min-g)/d,z=(max-g)/d
       lo=Math.max(lo,Math.min(t,z));hi=Math.min(hi,Math.max(t,z))
     }
     return lo<=hi
   })
 }
 return {blocked,crossing,raw,boxes,margin}
}

// Independent photo 2/10 southeast frontage detail. All dimensions here are
// model estimates; the central entrance and approved stairs are excluded.
export const museumFrontLayout=Object.freeze({
 // Cross ratio of the four inner axes is .0904 (photos 2/7/10:
 // .0892/.0912/.0964). Keep the two nearest openings and OSM corners.
 axes:Object.freeze([-16.35,-12.8,-9.25,-4.98,4.98,8.78,11.6,14.42]),
 left:-18.68,right:16.04,portalGap:4.12,basementLow:.76,basementHigh:1.42,beltFront:.16,
 coverAxes:Object.freeze([-10.75,-5.35,5.35,10.75]),coverHalf:.58,coverNear:.15,coverFar:.81
})
export function createMuseumFrontCollision(){
 const {axes,left,right,portalGap,beltFront,coverAxes,coverHalf,coverNear,coverFar}=museumFrontLayout
 const margin=.05
 const raw=[[left,-.09,-portalGap,beltFront],[portalGap,-.09,right,beltFront],
    ...axes.map(x=>[x-.955,.04-.37/2,x+.955,.04+.37/2]),
    ...coverAxes.map(u=>[u-coverHalf,coverNear,u+coverHalf,coverFar])]
 const boxes=raw.map(([a,b,c,d])=>[a-margin,b-margin,c+margin,d+margin])
 const near=(x,z,X=x,Z=z)=>Math.min(x,X)<=cx+27&&Math.max(x,X)>=cx-27&&Math.min(z,Z)<=cz+27&&Math.max(z,Z)>=cz-27
 const blocked=(x,z)=>{
   if(!near(x,z))return false
   const [u,v]=local(x,z)
   return boxes.some(([a,b,c,d])=>u>=a&&u<=c&&v>=b&&v<=d)
 }
 const crossing=(x,z,X,Z)=>{
   if(!near(x,z,X,Z))return false
   const [u,v]=local(x,z),[U,V]=local(X,Z)
   return boxes.some(([a,b,c,d])=>{
     let lo=0,hi=1
     for(const [p,q,min,max] of [[u,U-u,a,c],[v,V-v,b,d]]){
       if(Math.abs(q)<1e-12){if(p<min||p>max)return false;continue}
       const t=(min-p)/q,s=(max-p)/q
       lo=Math.max(lo,Math.min(t,s));hi=Math.min(hi,Math.max(t,s))
     }
     return lo<=hi
   })
 }
 return {blocked,crossing,raw,boxes}
}
