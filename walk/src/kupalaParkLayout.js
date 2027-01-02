// Metres in the project projection. Coordinates are anchors, not an as-built survey.
import {bankLip, bankBuffer} from './kupalaShore.js'
import edges from '../data/kupala-park-edgings.json' with {type:'json'}
export const retaining = edges.filter(s=>s.kind==='wall')
export const lawns = edges.filter(s=>s.kind==='lawn')
const basin=retaining.find(w=>w.way==='487106828').xz
function insideBasin(x,z) {
 if(x<630||x>650||z<30||z>50)return false
 let odd=false
 for(let i=1;i<basin.length;i++) {
  const [a,b]=basin[i-1],[u,v]=basin[i]
  if ((b>z)!==(v>z) && x<a+(u-a)*(z-b)/(v-b))odd=!odd
 }
 return odd
}
export const statue = [628.29567,139.93949]
export const entrance = [620.24742,238.14861]
export const fountainJoin = [629.6,52.3]
export const museumJoin = [564.1,118.5]
export const bankside = [555.87,-68.1]
export const piers = [[613.7,237.58],[626.8,240.30]]
export const lamps = [[618.2,212.3],[629.3,197.5],[615.1,171.7],[646.9,154.1],[618.1,129.7],[637,103.3],[604,15.7],[581.1,-12.9],[546.3,-37.6],[570.9,119.4]]
// Foreground foliage studies for the same entrance shot in #75/#76. Only the
// density and setback are photo-informed; these three positions are not surveyed.
export const entranceTrees = [[617.2,225.9,11.4],[626.7,220.8,12.1],[626,204.9,10.6]]
// Only the accepted placements from drawMap(true). [541,142] in the walk
// and [562,106] in the museum forecourt are intentionally absent. Reserve
// these in the map before stochastic planting, even before the first render.
export const parkTreesAlongWalk = [[611,223,10],[630,214,8],[614,194,12],[637,188,7.2],[608,180,9],
    [614,150,11.4],[646.7,147.1,10.2],[616,122,9],[641,112,11],[642,95,8],[622,88,12],
    [626,75,9],[650,71,10],[606,15,8.5],[589,6,9],[574,-12,10.6],[580,-29,8],
    [563,-28,10],[558,-50,8],[570,-59,7],[565,127,9]]
// Root collar, leaning bole and pedestrian clearance. These are collision
// envelopes around the same world-space axes used to instance the trunks.
const parkStems=[...entranceTrees,...parkTreesAlongWalk].map(([x,z,h])=>({
 x,z,r:Math.max(.31,.029*h+.072)
}))
export function parkTreeCrossing(x,z,X,Z) {
 const left=Math.min(x,X)-.5,right=Math.max(x,X)+.5,near=Math.min(z,Z)-.5,far=Math.max(z,Z)+.5
 if(right<530||left>655||far< -76||near>241)return false
 const dx=X-x,dz=Z-z,length2=dx*dx+dz*dz
 for(const stem of parkStems){
  if(stem.x<left||stem.x>right||stem.z<near||stem.z>far)continue
  const u=stem.x-x,v=stem.z-z
  const t=length2?Math.max(0,Math.min(1,(u*dx+v*dz)/length2)):0
  if((u-dx*t)**2+(v-dz*t)**2<=stem.r**2)return true
 }
 return false
}
// OSM node 14098215175 is retained separately for attribution and to suppress
// its generic landscape instance. The actual 2 m imported path has a centre
// line only 1.021 m from this node. Rotate the model with that line, facing
// the path, and give the whole footway (not merely the centreline) clearance.
// The 0.609 m placement adjustment is a model estimate, not a change to OSM.
export const benchSource = [598.1,-2.2]
export const benchPath = [[594.9,8.2],[601.6,-24.1]]
const [benchA,benchB]=benchPath,bx=benchB[0]-benchA[0],bz=benchB[1]-benchA[1],bl=Math.hypot(bx,bz)
const bu=[-bx/bl,-bz/bl],bv=[-bu[1],bu[0]]
const along=(benchSource[0]-benchA[0])*bx/bl+(benchSource[1]-benchA[1])*bz/bl
export const bench = [benchA[0]+bx/bl*along-bv[0]*1.63,benchA[1]+bz/bl*along-bv[1]*1.63]
export const benchYaw=Math.atan2(-bu[1],bu[0])
export const benchWorld=(u,v)=>[bench[0]+bu[0]*u+bv[0]*v,bench[1]+bu[1]*u+bv[1]*v]
export const benchLocal=(x,z)=>[(x-bench[0])*bu[0]+(z-bench[1])*bu[1],(x-bench[0])*bv[0]+(z-bench[1])*bv[1]]
// Footprint covers every modeled foot, bracket and wood surface. Add 0.1 m
// body clearance to the footprint; this still lies wholly beside the footway.
export const benchFootprint={u0:-.99,u1:.99,v0:-.49,v1:.40}
const benchMargin=.1
export function parkBenchBlocked(x,z) {
 if(Math.abs(x-bench[0])>2||Math.abs(z-bench[1])>2)return false
 const [u,v]=benchLocal(x,z),b=benchFootprint
 return u>=b.u0-benchMargin && u<=b.u1+benchMargin && v>=b.v0-benchMargin && v<=b.v1+benchMargin
}
export function parkBenchCrossing(x,z,X,Z) {
 if(Math.min(x,X)>bench[0]+2||Math.max(x,X)<bench[0]-2||Math.min(z,Z)>bench[1]+2||Math.max(z,Z)<bench[1]-2)return false
 const a=benchLocal(x,z),b=benchLocal(X,Z),f=benchFootprint
 let entry=0,leave=1
 for(const [i,lo,hi] of [[0,f.u0-benchMargin,f.u1+benchMargin],[1,f.v0-benchMargin,f.v1+benchMargin]]) {
  const d=b[i]-a[i]
  if(Math.abs(d)<1e-12){if(a[i]<lo||a[i]>hi)return false;continue}
  let p=(lo-a[i])/d,q=(hi-a[i])/d
  if(p>q)[p,q]=[q,p]
  entry=Math.max(entry,p);leave=Math.min(leave,q)
  if(entry>leave)return false
 }
 return entry<=leave
}
export function benchGround(ground){
 // Keep the seat level; the cast foot bottoms individually meet the DEM.
 return Math.max(...[-.88,.88].flatMap(u=>[-.10,.10].flatMap(du=>[-.34,.30].map(v=>ground(...benchWorld(u+du,v))))))
}
export function parkBenchParts(ground) {
 const y=benchGround(ground),rows=[]
 const put=(material,part,u,v,Y,w,h,d,pitch=0)=>rows.push({material,part,u,v,Y,w,h,d,pitch})
 // Wood seats and a series of back slats match the photographed type, but
 // neither the photograph nor the OSM node proves an exact design/height.
 for(const v of [-.22,-.07,.08,.23])put('wood','seat-slat',0,v,y+.48,1.95,.09,.115)
 for(let i=0;i<4;i++)put('wood','back-slat',0,-.28-.025*i,y+.59+.114*i,1.95,.108,.085,-.216)
 for(const u of [-.88,.88]){
  const foot=Math.min(...[-.10,.10].flatMap(a=>[-.34,.30].map(v=>ground(...benchWorld(u+a,v)))))-.008
  put('iron','cast-foot',u,-.02,(foot+y+.105)/2,.20,y+.105-foot,.64)
  put('iron','cast-pedestal',u,-.07,y+.245,.14,.34,.19)
  put('iron','seat-rail',u,-.01,y+.434,.12,.09,.62)
  // The rear support physically overlaps the runner and every back slat.
  const dv=-.138,dh=.60
  put('iron','back-support',u,-.307,y+.695,.12,Math.hypot(dv,dh),.087,Math.atan2(dv,dh))
 }
 return rows
}
// Derived from the mapped river boundary; centerline lies on its dry side.
export const lip = bankLip
export const pointSeg=(x,z,a,b)=>{
 const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)))
 return Math.hypot(x-a[0]-t*u,z-a[1]-t*v)
}
export function parkBarrier(x,z){
 if(x<530||x>655||z< -76||z>241)return false
 if(parkTreeCrossing(x,z,x,z))return true
 if(insideBasin(x,z))return true
 if(x>statue[0]-6.21 && x<statue[0]+3.17 && Math.abs(z-statue[1])<1.84)return true
 if(retaining.some(w=>w.xz.slice(1).some((b,i)=>pointSeg(x,z,w.xz[i],b)<.31)))return true
 if(piers.some(([a,b])=>Math.hypot(x-a,z-b)<.79))return true
 if(lamps.some(([a,b])=>Math.hypot(x-a,z-b)<.39))return true
 if(lip.slice(1).some((b,i)=>pointSeg(x,z,lip[i],b)<bankBuffer))return true
 return parkBenchBlocked(x,z)
}

// The map identifies these four flights, but does not give riser counts or
// surveys. The geometry expresses shallow stone treads at the model grade.
export const stairs = [{"way": "689916461", "a": [622.86, 210.92], "b": [623.23, 206.19], "width": 2.5}, {"way": "689913763", "a": [639.51, 140.29], "b": [639.73, 135.37], "width": 2.8}, {"way": "689913753", "a": [610.1, 161.41], "b": [613.05, 163.39], "width": 3.2}, {"way": "689919852", "a": [636.8, 200.65], "b": [639.83, 200.1], "width": 2.6}]
export function treads(s, ground) {
 const [x,z]=s.a, dx=s.b[0]-x,dz=s.b[1]-z,l=Math.hypot(dx,dz), n=Math.ceil(l/1.15), out=[]
 for(let i=0;i<n;i++) {
  const u=(i+.5)/n, a=x+dx*u,b=z+dz*u
  // Above the highest paving corner so sloping terrain never masks the tread.
  const hw=s.width/2, hl=l/(2*n)
  let height=-Infinity
  for(const side of [-hw,hw])for(const along of [-hl,hl])
   height=Math.max(height,ground(a+(dx*along-dz*side)/l,b+(dz*along+dx*side)/l))
  out.push({x:a,z:b,top:height+.012,width:s.width,depth:l/n,yaw:Math.atan2(dx,dz)})
 }
 return out
}
export function treadAt(x,z,ground){
 if(x<608 || x>644 || z<132 || z>215)return null
 for(const s of stairs){
  const [a,b]=s.a,u=s.b[0]-a,v=s.b[1]-b,l=Math.hypot(u,v),t=((x-a)*u+(z-b)*v)/(l*l)
  if(t<0||t>1||Math.abs((x-a)*v-(z-b)*u)/l>s.width/2)continue
  let items=stairCache.get(s);if(!items){items=treads(s,ground);stairCache.set(s,items)}
  return items[Math.min(items.length-1,Math.floor(t*items.length))].top
 }
 return null
}
const stairCache=new Map()
