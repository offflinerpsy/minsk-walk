// Emit deterministic *walked* close-up poses for the normal 2.7 cm input
// in the review. Render through tools/check-manor-facade-frames.mjs, never changing game views.
import assert from 'node:assert/strict'
import {surface,walkStep} from '../src/geo.js'
import {toStreet} from '../src/manorSite.js'
const poses=[]
for(const [id,u,sign] of [['door',0,1],['left-window',-6.7,1]]){
 let v=2.4;for(let n=0;n<100;n++){
   const a=toStreet(u,v),b=toStreet(u,v-.027)
   if(walkStep(...a,surface(...a),...b)===null)break
   v-=.027
 }
 const finalStepV=v
 // Refine only the final 2.7 cm input. Each bisection is tested with the
 // real walker; the closest admissible location is now within 0.01 mm.
 let blocked=v-.027
 while(v-blocked>1e-5){
   const m=(v+blocked)/2,a=toStreet(u,v),b=toStreet(u,m)
   if(walkStep(...a,surface(...a),...b)===null)blocked=m;else v=m
 }
 const p=toStreet(u,v), y=surface(...p)+1.77
 assert(v>1.7 && v<1.9)
 // Looking obliquely along the jamb distinguishes the front face and recess,
 // which would fill almost the entire frame when looking straight ahead.
 const aim=toStreet(u+sign*2.6, v-1.0)
 // startWorld.present interprets BOTH heights relative to the walking surface.
 poses.push({id,local:[u,v],lastFullStepV:finalStepV,firstBlockedV:blocked,eye:y,pose:[...p,1.77,...aim,y-.05-surface(...aim)]})
}
console.log(JSON.stringify(poses,null,2))
