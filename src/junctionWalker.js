import { passages, surface } from './geo.js'
import { visibleStairTop } from './underpassTreads.js'

export const demoMouths=[53039877,28473428]
const demo=passages.find(c=>c.name==='gum')
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export const pace={approach:.82,stair:.51,hall:.72}
const rim=3
export const gumPedestrianLegs=[
  [-rim,0,'approach'],[0,demo.down,'stair'],[demo.down,demo.length-demo.up,'hall'],
  [demo.length-demo.up,demo.length,'stair'],[demo.length,demo.length+rim,'approach'],
].map(([from,to,kind])=>({from,to,kind,span:(to-from)/pace[kind]}))
export const gumCrossingDuration=gumPedestrianLegs.reduce((n,a)=>n+a.span,0)

// Walk on the highest actual top at this coordinate. On the tiny overlap
// both blocks exist, so the lower block never takes precedence. At either
// mouth the terrain remains available beyond the edge of the opening.
export function stepSupport(c,d,r=0) {
  const tread=visibleStairTop(c,d,r)
  if(d<0||d>c.length)return Math.max(surface(...c.xy(d,r)),tread??-Infinity)
  return tread??c.floor
}

// The current model allows only the existing pair of mouths. "Blocked" is an
// explicit exercise flag, not a claim of real-time closure at the location.
export function gumWalker(seconds, { closedMouths=[], timeFactor=1 }={}) {
  if (demoMouths.some(id=>closedMouths.includes(id))) return null
  if(!(timeFactor>0)||!Number.isFinite(seconds))return null
  const travel=gumCrossingDuration/timeFactor, cycle=(travel+6)*2
  let age=((seconds%cycle)+cycle)%cycle
  const dir=age<travel+6?1:-1
  if(dir<0)age-=travel+6
  if(age>=travel)return null
  let s=age*timeFactor,d
  const legs=dir===1 ? gumPedestrianLegs : [...gumPedestrianLegs].reverse()
  let kind
  for(const a of legs){
    if(s<=a.span){
      d=dir>0?a.from+s*pace[a.kind]:a.to-s*pace[a.kind];kind=a.kind;break
    }
    s-=a.span
  }
  d=limit(d??(dir>0?demo.length+rim:-rim),-rim,demo.length+rim)
  const r=.55*dir, [x,z]=demo.xy(d,r)
  const floor=stepSupport(demo,d,r)
  const grade=(stepSupport(demo,d+.32*dir,r)-stepSupport(demo,d-.32*dir,r))/.64
  return {x,y:floor+.012,z,u:demo.dx*dir,v:demo.dz*dir,dir,d,grade,kind,
    speed:pace[kind]*timeFactor,depth:surface(x,z)-floor,
    reveal:limit(Math.min(d+rim,demo.length+rim-d),0,1)}
}
