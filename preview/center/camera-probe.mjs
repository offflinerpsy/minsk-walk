// Run from staged root, as "node path/to/camera-probe.mjs [--require-smooth]".
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const {pairs}=await import(pathToFileURL(resolve('src/trail.js')))
const dt=.04,bound=4.2*dt+1e-8, tests=[]
for(const t of pairs) for(const dir of [1,-1]){
  let d=dir>0?0:t.length, v=t.trailView(d,dir,null,dt,null), st=null,dwell=0,arrived=0
  const rows=[], stopRows=new Map(), counters={}, mapFrames=createHash('sha256')
  function record(prior,next,m0,m1,phase,s){
    const [mx,mz]=t.sample(m1);const raw=Buffer.alloc(24);[m1,mx,mz].forEach((x,i)=>raw.writeDoubleLE(x,i*8));mapFrames.update(raw)
    const metres=Math.hypot(next.x-prior.x,next.z-prior.z)
    const item={d0:m0,d1:m1,dxz:metres,from:[prior.x,prior.z],to:[next.x,next.z],map:t.sample(m1)}
    const stat=k=>{let a=counters[k]??={frames:0,maxXZ:0,overLimit:0};a.frames++;a.maxXZ=Math.max(a.maxXZ,metres);if(metres>bound)a.overLimit++}
    stat(phase)
    if(s){
      let row=stopRows.get(s.index)
      if(!row){row={index:s.index,id:s.id,d:s.at};stopRows.set(s.index,row);rows.push(row)}
      if(phase==='arrival'||(phase==='resume'&&!row.firstResume)) row[phase==='arrival'?'arrival':'firstResume']=item
      if(phase==='hold') row.maxHold=Math.max(row.maxHold??0,metres)
      if(phase==='resume') row.maxResume=Math.max(row.maxResume??0,metres)
    }
  }
  let resume=null
  for(let f=0;f<180000;f++){
    const prior=v,m0=d;let phase='approach',active=st
    if(dwell>0){--dwell;phase='hold';if(!dwell){resume=st;st=null;phase='resume'}}
    else if(v.overviewMotion && Math.abs(v.cameraMetres-d)>1e-5){phase='resume';active=resume}
    else if((dir>0&&d>=t.length)||(dir<0&&d<=0))break
    else{let move=t.advance(d,dir,dt,1);d=move.d;st=move.arrived
      if(st){dwell=175;arrived++;phase='arrival';active=st}else if(resume){phase='resume';active=resume;resume=null}}
    v=t.trailView(d,dir,v,dt,st);record(prior,v,m0,d,phase,active)
  }
  assert.equal(arrived,t.stops.length-1)
  tests.push({route:t.key,dir,mapFramesSHA256:mapFrames.digest('hex'),counters,stops:rows})
}
console.log(JSON.stringify({dt,rates:1,dwellSeconds:7,limitXZ:bound,tests},null,2))
if(process.argv.includes('--require-smooth'))for(const t of tests)for(const a of Object.values(t.counters)) assert.equal(a.overLimit,0,t.route+' '+t.dir+' '+JSON.stringify(a))
