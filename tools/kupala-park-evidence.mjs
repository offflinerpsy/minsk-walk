// Replay in model metres, independently of browser wall-clock performance.
import {Scene,Raycaster,Vector3} from 'three'
import {tracks} from '../src/trail.js'
import {pass,ground,surface,inRiver} from '../src/geo.js'
import {stairs,treads,retaining,lawns,pointSeg} from '../src/kupalaParkLayout.js'
import {installKupalaPark} from '../src/additions/kupala-park.js'
import joints from '../docs/evidence/kupala-park/route-sources.json' with {type:'json'}
import route from '../data/kupala-park-walk.json' with {type:'json'}
const t=tracks.find(t=>t.key==='kupala-park'),g=new Scene();installKupalaPark(g);g.updateMatrixWorld(true)
const ray=new Raycaster(),down=new Vector3(0,-1,0),stone=g.children.filter(m=>m.name==='kupala-park-a99e8e')
let rays=0,maxErr=0,miss=0,probes=0,blocked=0,wet=0,minWall=Infinity,maxDy=0
for(const s of stairs)for(const v of treads(s,ground))for(const off of [-.75,0,.75]){
 const x=v.x+Math.cos(v.yaw)*off,z=v.z-Math.sin(v.yaw)*off;ray.set(new Vector3(x,v.top+1,z),down)
 const hit=ray.intersectObjects(stone)[0];rays++;if(!hit)miss++;else maxErr=Math.max(maxErr,Math.abs(hit.point.y-surface(x,z)))
}
for(const dir of [1,-1])for(let k=0;k<Math.ceil(t.length/.1);k++){
 const d=dir===1?k*.1:Math.max(0,t.length-k*.1),p=t.sample(d),q=t.sample(Math.max(0,Math.min(t.length,d+.1*dir))),a=q[0]-p[0],b=q[1]-p[1],l=Math.hypot(a,b)
 if(!l)continue
 maxDy=Math.max(maxDy,Math.abs(surface(...q)-surface(...p)))
 for(const off of [-.45,0,.45]){
  const x=p[0]+b/l*off,z=p[1]-a/l*off; probes++;if(!pass(x,z))blocked++;if(inRiver(x,z))wet++;
  for(const w of retaining)for(let i=1;i<w.xz.length;i++)minWall=Math.min(minWall,pointSeg(x,z,w.xz[i-1],w.xz[i]))
 }
}
const result={scope:'Model coordinates only, 1.77 m eye reference, not a field-accessibility assessment.',track:t.key,lengthM:t.length,stops:t.stops.length,distinctRouteViews:9,standaloneCloseViews:1,routeWayCount:new Set(route.sourceWays).size,edges:route.sourceWays.length,routeNodeCount:route.sourceNodes.length,distinctNodes:new Set(route.sourceNodes).size,level:0,routeSamples:{stepM:.1,lateralOffsetsM:[-.45,0,.45],directions:['forward','reverse'],probes,blocked,wet,maxCenterFloorChangeM:maxDy,nearestSweptSampleToRetainingAxisM:minWall},geometry:{lawns:lawns.length,retainingWalls:retaining.length,flights:stairs.length,treads:stairs.reduce((n,s)=>n+treads(s,ground).length,0),footRays:rays,missingHits:miss,maxModelTreadHeightErrorM:maxErr},joints:joints.joins.map(j=>({peer:j.peer,node:j.node,position:j.xz,d:t.marks[route.sourceNodes.indexOf(j.node)],pass:pass(...j.xz),y:surface(...j.xz)}))}
if(blocked||wet||miss||maxErr>=.001||maxDy>=.13)throw new Error(JSON.stringify(result))
console.log(JSON.stringify(result,null,2))
