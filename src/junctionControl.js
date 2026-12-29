// Deterministic advisory control in metres and seconds. This is a simulation,
// not live signal timings or code for a real vehicle.
export const cycle = 36
export const step = .1
export const guard = 54
const wrap = (n,p) => ((n % p) + p) % p
const clip = (n,a,b) => Math.min(b,Math.max(a,n))
export function phaseAt(seconds, axis) {
  const t=wrap(seconds-18*axis,cycle)
  return t<14?'green':t<17?'amber':'red'
}
export function approachAspect(seconds,axis,occupied=[false,false]) {
  return occupied[axis ^ 1] ? 'red' : phaseAt(seconds,axis)
}
const clearance = 1.35, comfortBrake = 3.2
export function guideVehicle(seconds, car, leader, occupied=[false,false], granted) {
  const aspect=granted?.[car.axis] ?? approachAspect(seconds,car.axis,occupied)
  const front=car.position+car.half
  const downstream=car.position-car.half>=car.line+guard
  const canCross=downstream || car.admitted || aspect==='green'
  const lineRoom=canCross?Infinity:Math.max(0,car.line-front-.55)
  const leaderRoom=leader ? Math.max(0,leader.position-leader.half-front-clearance) : Infinity
  const gap=Math.min(lineRoom,leaderRoom)
  const desired=Math.min(car.limit,Math.sqrt(2*comfortBrake*gap))
  return {
    aspect,canCross,gap,
    acceleration:clip((desired-car.speed)/.55,-comfortBrake,2.35),
  }
}

const values = fleet => fleet.map(v=>({d:v.position,v:v.speed,b:v.braking,c:v.admitted}))
// Isolate mutable state from the renderer and input actors. Fixed little steps
// mean results don't depend on camera, frame rate or how often time is queried.
export function createJunctionReplay(input) {
  const fleet=input.map(a=>{
    const position=wrap(a.d,a.length)
    return {...a,position,admitted:position+a.half>a.line && position-a.half<a.line+guard,
      speed:a.speed,braking:false}
  })
  const laneMap=new Map()
  for(const a of fleet){
    const key=a.stream+':'+a.channel
    if(!laneMap.has(key))laneMap.set(key,[])
    laneMap.get(key).push(a)
  }
  const lanes=[...laneMap.values()], proposals=fleet.map(()=>[0,0,false])
  const occupied=()=>[0,1].map(axis=>fleet.some(a=>a.axis===axis&&a.admitted))
  let frame=0,before=values(fleet),after=before,prevOccupied=occupied(),nextOccupied=prevOccupied
  let activeAxis=0, halfStart=0, granted=['green','red']
  const signals=(t,held)=>{
    // Drain the previous direction and then grant the other direction a
    // full turn; never silently skip a whole nominal window for a slow bus.
    if(t-halfStart>=18-1e-8&&!held[activeAxis]){activeAxis^=1;halfStart=t}
    const age=t-halfStart
    const result=['red','red']
    if(!held[activeAxis^1])result[activeAxis]=age<14-1e-8?'green':age<17-1e-8?'amber':'red'
    return result
  }
  const one=()=>{
    before=after;prevOccupied=nextOccupied
    const t=frame*step
    granted=signals(t,prevOccupied)
    for(const lane of lanes){
      lane.sort((a,b)=>a.position-b.position)
      for(let i=0;i<lane.length;i++){
        const a=lane[i]
        let leader
        if(lane.length>1){
          leader=lane[(i+1)%lane.length]
          if(i===lane.length-1)leader={...leader,position:leader.position+a.length}
        }
        const recommendation=guideVehicle(t,a,leader,prevOccupied,granted)
        const next=Math.max(0,a.speed+recommendation.acceleration*step)
        const d=Math.min((a.speed+next)*step/2,recommendation.gap)
        const position=a.position+d
        const admitted=(a.admitted||(recommendation.canCross&&position+a.half>a.line&&a.position+a.half<=a.line))
          && position-a.half<a.line+guard && position<a.length
        const p=proposals[a.slot]
        p[0]=wrap(position,a.length);p[1]=d<(a.speed+next)*step/2-1e-8?0:next;p[2]=admitted
      }
    }
    for(const a of fleet){
      const p=proposals[a.slot]
      a.braking=p[1]<a.speed-.015 || p[1]<.12
      ;[a.position,a.speed,a.admitted]=p
    }
    after=values(fleet);nextOccupied=occupied();frame++
  }
  return {
    sample(seconds){
      const tick=Math.max(0,Math.floor(seconds/step+1e-9))
      if(tick<frame-1)throw new RangeError('Replay needs a new seed to rewind')
      while(frame<=tick)one()
      const f=clip(seconds/step-tick,0,1)
      return {poses:fleet.map((a,i)=>{
        const p=before[i],q=after[i],d=wrap(q.d-p.d+a.length,a.length)
        return {d:wrap(p.d+d*f,a.length),v:p.v+(q.v-p.v)*f,braking:q.b,admitted:p.c}
      }),occupied:prevOccupied,aspects:granted.slice()}
    },
  }
}
