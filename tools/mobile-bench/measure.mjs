// Timestamps are monotonic milliseconds on the navigation performance timeline.
export const DURATION = 30000
export function nearest95(intervals) {
  if (!intervals.length) return null
  const a=intervals.slice().sort((x,y)=>x-y)
  return a[Math.ceil(.95*a.length)-1]
}
export function measurement(duration=DURATION) {
  let pose=null,input=null,first=null,last=null,ended=false,invalid=[],frames=[],dragBuckets=new Set()
  function draw(at,current,transition=false) {
    if(input && first===null && !transition && input.pose.some((x,i)=>Math.abs(current[i]-x)>1e-5)) {
      first=at;last=at
    } else if(first!==null&&!ended&&at>last) {
      frames.push(at-last);last=at;ended=at-first>=duration
    }
    pose=current.slice()
  }
  return {
    draw,
    input(at,eligible) {
      if(!eligible||!pose)return
      if(!input)input={at,pose:pose.slice()}
      if(first!==null&&at-first<duration)dragBuckets.add(Math.floor((at-first)/5000))
    },
    invalidate(reason) { if(!ended&&!invalid.includes(reason))invalid.push(reason) },
    get() {return {firstFingerMoveMs:input?.at??null,navigationToCameraMs:first,
      inputToCameraMs:first===null?null:first-input.at,sampleMs:first===null?0:last-first,
      motionBuckets5s:[...dragBuckets].sort((a,b)=>a-b),completed:ended,invalid:[...invalid],frames:frames.length,intervalsMs:[...frames],
      p95Ms:ended&&!invalid.length?nearest95(frames):null}}
  }
}
