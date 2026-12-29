// The slow walker travels along the local d axis of the GUM corridor. Plant
// on a real tread and clear the *whole* shoe over the riser. Do not bias the
// visitor floor or change gumWalker's measured 12 mm body-path datum.
import {passages,surface} from './geo.js'
import {renderedTreads} from './underpassTreads.js'
const c=passages.find(p=>p.name==='gum')
const blocks=renderedTreads(c), stones=blocks.filter(b=>b.stone)
export const stairStride=.70  // two steps, approximately two tread widths
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const blend=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
function plant(nominal,lo,hi) {
  const stone=stones.find(b=>nominal>=b.start&&nominal<=b.end)
  if(!stone)return nominal
  // Short half treads at the landings can carry a sole across the join;
  // the support envelope below also samples the adjoining paving.
  const from=stone.start-lo+.004,to=stone.end-hi-.004
  if(from<=to)return clamp(nominal,from,to)
  // Do not balance on a half-tread at a mouth: plant the complete sole on
  // the adjoining sidewalk / hall rather than straddling a narrow nosing.
  if(stone.start<0)return -hi-.012
  if(stone.end>c.length)return c.length-lo+.012
  return nominal<c.length/2?stone.end-lo+.012:stone.start-hi-.012
}
function envelope(start,end,r,halfWidth){
  let y=c.floor
  for(const b of blocks)if(end>=b.start&&start<=b.end&&Math.abs(r)-halfWidth<=b.halfWidth)y=Math.max(y,b.top)
  for(const d of [start,end,(start+end)/2])if(d<=0||d>=c.length){
    for(const shift of [-halfWidth,0,halfWidth])y=Math.max(y,surface(...c.xy(d,r+shift)))
  }
  return y
}
export function visualRoot(p) {
  return (p.d<0||p.d>c.length?surface(p.x,p.z):c.y(p.d))+.012
}
export function stairFoot(p,cycle,side,bounds,groundY,out){
  const f=cycle-Math.floor(cycle),s=p.scale,dir=p.dir
  // The pose uses a level sole, so the bounding rectangle is conservative
  // for every triangle, including toe, heel and the space between vertices.
  const lo=(dir>0?bounds.min.z:-bounds.max.z)*s,hi=(dir>0?bounds.max.z:-bounds.min.z)*s
  const r=dir*(.55-side*.093*s),width=Math.max(-bounds.min.x,bounds.max.x)*s
  const nominal=p.d+dir*stairStride*(.25-f)
  const A=plant(nominal,lo,hi)
  const rest=envelope(A+lo,A+hi,r,width)
  let d=A,y=rest
  if(f>.5){
    const B=plant(nominal+dir*stairStride,lo,hi),goal=envelope(B+lo,B+hi,r,width)
    const q=2*f-1
    // Heel lift at the fixed launch point, then travel across every nosing
    // with 59+ mm clearance, then lower onto the fixed receiving tread.
    const apex=envelope(Math.min(A,B)+lo,Math.max(A,B)+hi,r,width)+.059
    const rise=blend(q/.25),forward=blend((q-.25)/.50),land=blend((q-.75)/.25)
    d=A+(B-A)*forward
    y=rest+(apex-rest)*rise+(goal-apex)*land
  }
  out.z=(d-p.d)*dir/s
  out.h=(y+.003-groundY)/s-bounds.min.y // 3 mm nominal sole contact
  out.foot=0
  return out
}
