import assert from 'node:assert/strict'
import test from 'node:test'
import {pairs} from '../src/trail.js'
globalThis.document={querySelectorAll:()=>[]}
const {walkPanel} = await import('../src/walkPanel.js')
delete globalThis.document

const DT = 40, EPS = 1e-8, MAX = .168 + EPS
const hypot = (a,b) => Math.hypot(a.x-b.x, a.z-b.z)
const angular = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
const SITES = [['circus-gates',8],['square-theatre',62]]
const knownBad = process.env.MW71_MEASURE_R2 === '1'
function instrument() {
  let now=1000, seq=0
  const queue=new Map(), nodes=new Map(), applied=[]
  function el() {
    const classes = new Set()
    return {hidden:true, children:[], classList:{
      add:n=>classes.add(n), remove:n=>classes.delete(n),
      toggle:(n,v)=>v?classes.add(n):classes.delete(n), contains:n=>classes.has(n)
    },style:{setProperty(){}},setAttribute(){},append(n){this.children.push(n)},replaceChildren(){this.children=[]}}
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)}
  const saves={}
  const add=(key,value)=>{saves[key]=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true,writable:true})}
  add('document',{getElementById:get,createElement:el,body:el(),hidden:false})
  add('ASSETS',{})
  add('matchMedia',()=>({matches:false}))
  add('performance',{now:()=>now})
  add('requestAnimationFrame',fn=>{const id=++seq;queue.set(id,fn);return id})
  add('cancelAnimationFrame',id=>queue.delete(id))
  const world={walkAt:pose=>applied.push({...pose}),reset(){}}
  const panel=walkPanel({getWorld:()=>world,map:{follow(){},update(){},show(){}},
    openPhoto(){},changePlace(){},night:()=>false,before(){},after(){}})
  const snapshot=()=>({pose:applied.at(-1),foot:panel.track.sample(panel.position().d),...panel.position()})
  return {panel,applied,
    snapshot, click:id=>get(id).onclick(),
    mark:i=>get('trailMarks').children[i].onclick(),
    frame(n=DT){now+=n;const tasks=[...queue.values()];queue.clear();for(const task of tasks)task(now);return snapshot()},
    close(){panel.leave();for(const [k,v] of Object.entries(saves)){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}}
  }
}
function trial({key,index,dir,delay,kind,cadence=DT}) {
  const t=pairs.find(t=>t.key===key), stop=t.stops.find(s=>s.index===index)
  assert(stop && (stop.cameraRetreat_m || stop.cameraIndex != null), key)
  const a=instrument(), {panel,click,frame,snapshot}=a
  const observation={key,index,direction:dir,delayFrames:delay,cadence_ms:cadence,kind}
  let prev, largest=0, courseStep=0, counted=0
  function check(next,bound,label) {
    const step=hypot(prev.pose,next.pose)
    const yaw=angular(prev.pose.heading,next.pose.heading)
    const pitch=angular(prev.pose.pitch,next.pose.pitch)
    if(!knownBad){
      assert(step<=bound+EPS,`${key}/${dir}/${delay}/${kind}/${label}: camera ${step} (max ${bound})`)
      assert(Math.max(yaw,pitch)<=bound/4.2*1.85+EPS,`${key}/${kind}/${label} angle ${yaw}/${pitch}`)
    }
    largest=Math.max(largest,step);courseStep=Math.max(courseStep,yaw);counted++
    prev=next
    assert(next.pose.cameraMetres>=0 && next.pose.cameraMetres<=t.length)
    const position=t.sample(next.pose.cameraMetres)
    assert(Math.hypot(next.pose.x-position[0],next.pose.z-position[1])<EPS,'camera stayed on surveyed path')
    return step
  }
  const tick=(label,interval=cadence)=>check(frame(interval),4.2*interval/1000,label)
  try {
    const directionAtOpen = stop.at === t.length && dir < 0 ? 1 : dir
    panel.start(stop.id,(kind==='motionless'?dir:directionAtOpen)<0,null,t)
    a.mark(t.stops.indexOf(stop))
    prev=snapshot()
    if(kind==='arrival'){
      const d=stop.at-dir*.113
      if(d>=0&&d<=t.length)panel.seek(d,true)
      prev=snapshot()
    }
    if(kind==='motionless') {
      panel.seek(Math.min(t.length-.19,stop.at+.61),true)
      prev=snapshot()
    }
    click('trailPlay')
    assert.equal(snapshot().dir,dir)
    check(snapshot(),0,'play-handler')
    for(let i=0;i<delay;i++)tick('initial-'+i,kind==='simultaneous'?0:cadence)
    const before=snapshot()
    click('trailReverse')
    const after=snapshot()
    observation.handlerJump_m=check(after,0,'reverse-handler')
    observation.before={camera_m:before.pose.cameraMetres,route_m:before.d,heading:before.pose.heading,foot:before.foot}
    observation.after={camera_m:after.pose.cameraMetres,route_m:after.d,heading:after.pose.heading,foot:after.foot}
    assert.equal(before.d,after.d,'reversal must not teleport walker')
    assert.deepEqual(before.foot,after.foot)
    assert.equal(after.dir,-dir)
    observation.firstDraw_m=tick('first-draw')
    assert.equal(snapshot().d,before.d)
    if(kind==='repeated'){
      click('trailReverse')
      check(snapshot(),0,'second-reverse-handler')
      assert.equal(snapshot().dir,dir)
    }
    if(kind==='paused'){
      // Restart while the camera is still offset, then pause again mid-glide.
      click('trailPlay');check(snapshot(),0,'restart-handler')
      tick('restart-frame')
      assert.equal(snapshot().d,before.d)
      click('trailPlay');check(snapshot(),0,'pause-handler')
      for(let i=0;i<5;i++){check(frame(),0,'paused-frame');assert.equal(snapshot().d,before.d)}
    }
    if(!knownBad){
      // Resume. The eyes must reach the path before the feet leave the door.
      click('trailPlay');check(snapshot(),0,'resume-handler')
      let progressed=false
      for(let i=0;i<370;i++){
        const s=snapshot()
        tick('resume-frame')
        const n=snapshot()
        if(n.d!==s.d){
          assert(Math.abs(s.pose.cameraMetres-s.d)<1e-5,'feet moved before camera returned')
          assert((n.d-s.d)*n.dir>0,'walker reversed the wrong way')
          progressed=true;break
        }
      }
      assert(progressed,'cannot get stuck after reversing')
    }
    return {...observation,maxStep_m:largest,maxYawStep_rad:courseStep,samples:counted}
  } finally {a.close()}
}
const results=[]
for(const [key,index] of SITES)for(const dir of [1,-1]){
  // The theatre doorway is the end of the pair. The same button cannot walk
  // forwards *out of* the endpoint; its label/actions correctly reverse there.
  if(key==='square-theatre'&&dir===1){
    if(!knownBad)test('square-theatre endpoint arrival in forward direction',()=>results.push(trial({key,index,dir,delay:5,kind:'arrival'})))
    continue
  }
  for(const delay of [1,5,10])for(const kind of knownBad?['normal']:['normal','paused','repeated']){
    test(`${key} ${dir}: ${kind} at frame ${delay}`,()=>results.push(trial({key,index,dir,delay,kind})))
  }
  if(!knownBad)for(const [kind,delay,cadence] of [['arrival',4,40],['motionless',3,40],['simultaneous',1,40],
    ['normal',5,8],['normal',2,250],['normal',48,40]]){
    // A simultaneous event (zero simulated interval) is followed by 40ms ticks.
    test(`${key} ${dir}: ${kind} (${delay} × ${cadence} ms)`,()=>results.push(trial({key,index,dir,delay,kind,cadence})))
  }
}
test('print machine-readable controls/frames summary',()=>{
  if(knownBad){
    for(const key of ['circus-gates','square-theatre']){
      const ex=results.find(x=>x.key===key&&x.delayFrames===5&&x.kind==='normal')
      assert(ex.handlerJump_m>3.8,JSON.stringify(ex))
    }
  } else {
    assert(results.every(r=>r.handlerJump_m<=EPS))
    assert(results.filter(r=>r.cadence_ms===DT).every(r=>r.maxStep_m<=MAX))
  }
  console.log('MW71_REVERSE '+JSON.stringify({version:knownBad?'R2 before':'R3 fix',cases:results.length,observations:results}))
})
