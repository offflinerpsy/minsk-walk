// Metres in the project projection. Coordinates are anchors, not an as-built survey.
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
export const bench = [598.1,-2.2] // bench from the base extract, not a surveyed style
// Broad upper bank: model its low stone lip on the water side; leave the promenade unobstructed.
export const lip = [[551.05,-72.3],[548.55,-70.12],[543.78,-65.98],[538.96,-61.84]]
export const pointSeg=(x,z,a,b)=>{
 const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)))
 return Math.hypot(x-a[0]-t*u,z-a[1]-t*v)
}
export function parkBarrier(x,z){
 if(x<530||x>655||z< -74||z>241)return false
 if(insideBasin(x,z))return true
 if(x>statue[0]-6.21 && x<statue[0]+3.17 && Math.abs(z-statue[1])<1.84)return true
 if(retaining.some(w=>w.xz.slice(1).some((b,i)=>pointSeg(x,z,w.xz[i],b)<.31)))return true
 if(piers.some(([a,b])=>Math.hypot(x-a,z-b)<.79))return true
 if(lamps.some(([a,b])=>Math.hypot(x-a,z-b)<.39))return true
 if(lip.slice(1).some((b,i)=>pointSeg(x,z,lip[i],b)<.43))return true
 return Math.abs(x-bench[0])<1.32 && Math.abs(z-bench[1])<.58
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
