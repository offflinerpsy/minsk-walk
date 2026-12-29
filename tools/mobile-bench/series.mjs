import { readFileSync as read } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { DURATION, nearest95 } from './measure.mjs'
const median=a=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null}
const validMs=value=>Number.isFinite(value)&&value>=0
const positive=value=>Number.isFinite(value)&&value>0
// The operator fills a text field; accept numbers in fixed-rate or explicit adaptive-range form.
// Browser screen telemetry, unlike the questionnaire, must already consist of JSON numbers.
function parseRefreshHz(value){
  if(positive(value))return [value]
  if(typeof value!=='string')return null
  const s=value.trim()
  const fixed=/^(\d+(?:\.\d+)?)\s*(?:Hz|Гц)?$/iu.exec(s)
  const adaptive=/^adaptive\s*,?\s*(?:диапазон\s+|range\s+)?(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)\s*(?:Hz|Гц)?$/iu.exec(s)
  const hz=fixed?[Number(fixed[1])]:adaptive?[Number(adaptive[1]),Number(adaptive[2])]:null
  return hz&&hz.every(positive)&&(hz.length===1||hz[0]<=hz[1])?hz:null
}
const validEvents=value=>Array.isArray(value)&&[...value].every(e=>
  e&&typeof e.kind==='string'&&e.kind.trim()!==''&&validMs(e.at))
const matchSum=(a,b,total,epsilon)=>Math.abs(a+b-total)<=epsilon
export function series(rows,device) {
  const issues=[],accepted=[],seen=new Set()
  if(!['physical-android','physical-ios'].includes(device))throw Error('physical-android | physical-ios')
  const required=['model','os','browser','refreshHz','network','cacheProtocol','buildSHA256']
  const selected=rows.filter(x=>x?.telemetry?.class===device)
  let key=null,eventLogComplete=true,lossEvents=0
  for(const r of selected) {
    const t=r.telemetry,a=r.operator||{},run=Number(t.run),problems=[]
    if(!Number.isInteger(run)||run<1||run>5||seen.has(run))problems.push('duplicate/invalid run')
    seen.add(run)
    if(required.some(k=>!a[k])||!/^([0-9a-f]{64})$/.test(a.buildSHA256??'')||a.powerSaverOff!==true)problems.push('incomplete operator attestation')
    if(a.coldStartConfirmed!==true)problems.push('coldStartConfirmed must be boolean true')
    if(!t.revision||!/^[0-9a-f]{40}$/.test(t.revision))problems.push('invalid/missing revision')
    if(!Array.isArray(t.screenAtStart)||t.screenAtStart.length!==3)
      problems.push('invalid/missing screenAtStart: expected [width, height, DPR]')
    else for(const [i,field] of ['width','height','DPR'].entries())
      if(!positive(t.screenAtStart[i]))problems.push('invalid screenAtStart.'+field+': expected a positive finite number')
    const hz=parseRefreshHz(a.refreshHz)
    if(!hz)problems.push('invalid/missing refreshHz: expected a positive finite rate or an ordered positive adaptive range')
    const identifier=JSON.stringify([t.revision,t.screenAtStart,...required.map(k=>k==='refreshHz'?hz:a[k])])
    key??=identifier;if(key!==identifier)problems.push('mixed configuration or artifact')
    const {sampleMs,firstFingerMoveMs,inputToCameraMs,navigationToCameraMs}=t
    const sampleValid=validMs(sampleMs)&&sampleMs>=DURATION
    const timeValid=[firstFingerMoveMs,inputToCameraMs,navigationToCameraMs].every(validMs)
    if(!sampleValid)problems.push(`invalid/missing sampleMs: expected at least ${DURATION} ms`)
    for(const k of ['firstFingerMoveMs','inputToCameraMs','navigationToCameraMs'])
      if(!validMs(t[k]))problems.push(`invalid/missing ${k}: expected finite nonnegative milliseconds`)
    if(timeValid&&(!matchSum(firstFingerMoveMs,inputToCameraMs,navigationToCameraMs,.001)||firstFingerMoveMs>navigationToCameraMs))
      problems.push('inconsistent motion timing: navigationToCameraMs must equal firstFingerMoveMs + inputToCameraMs')
    if(t.mode!=='webgl'||t.requestedStatic!==false||t.completed!==true||!Array.isArray(t.invalid)||t.invalid.length!==0)
      problems.push('incomplete scene measurement')
    if(!validEvents(t.events)){
      eventLogComplete=false
      problems.push('invalid/missing events: expected an array of timestamped events')
    } else {
      lossEvents+=t.events.filter(e=>e.kind==='webglcontextlost').length
    }
    const iv=t.intervalsMs
    if(!Array.isArray(iv)||!iv.length||iv.some(v=>!Number.isFinite(v)||v<=0)||iv.length!==t.frames||t.p95Ms!==nearest95(iv))
      problems.push('invalid intervals or p95')
    else if(sampleValid&&!matchSum(iv.reduce((s,v)=>s+v,0),0,sampleMs,.1))
      problems.push('frame intervals do not sum to sampleMs')
    if(!Array.isArray(t.motionBuckets5s)||t.motionBuckets5s.length!==6||[...t.motionBuckets5s].some((v,i)=>v!==i))
      problems.push('not a full motion route')
    if(problems.length)issues.push({run,problems});else accepted.push(t)
  }
  const complete=selected.length===5&&accepted.length===5&&issues.length===0
  return {device,submitted:selected.length,eligible:accepted.length,missing:[1,2,3,4,5].filter(i=>!seen.has(i)),issues,
    status:complete?'five operator-attested physical runs':'OPEN',
    medianNavigationToCameraMs:complete?median(accepted.map(x=>x.navigationToCameraMs)):null,
    medianOfRunP95Ms:complete?median(accepted.map(x=>x.p95Ms)):null,
    contextLossEvents:selected.length&&eventLogComplete?lossEvents:null}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 const rows=process.argv.slice(3).map(f=>JSON.parse(read(f,'utf8')))
 console.log(JSON.stringify(series(rows,process.argv[2]),null,2))
}
