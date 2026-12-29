import { readFileSync as read } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { nearest95 } from './measure.mjs'
const median=a=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null}
export function series(rows,device) {
  const issues=[],accepted=[],seen=new Set()
  if(!['physical-android','physical-ios'].includes(device))throw Error('physical-android | physical-ios')
  const required=['model','os','browser','refreshHz','network','cacheProtocol','buildSHA256']
  const selected=rows.filter(x=>x?.telemetry?.class===device)
  let key=null
  for(const r of selected) {
    const t=r.telemetry,a=r.operator||{},run=Number(t.run),problems=[]
    if(!Number.isInteger(run)||run<1||run>5||seen.has(run))problems.push('duplicate/invalid run')
    seen.add(run)
    if(required.some(k=>!a[k])||!/^([0-9a-f]{64})$/.test(a.buildSHA256??'')||!a.coldStartConfirmed||a.powerSaverOff!==true)problems.push('incomplete operator attestation')
    if(!t.revision||!/^[0-9a-f]{40}$/.test(t.revision)||!Array.isArray(t.screenAtStart)||t.screenAtStart.length!==3)problems.push('missing revision/screen')
    const identifier=JSON.stringify([t.revision,t.screenAtStart,...required.map(k=>a[k])])
    key??=identifier;if(key!==identifier)problems.push('mixed configuration or artifact')
    if(t.mode!=='webgl'||t.requestedStatic||!t.completed||t.invalid?.length!==0||t.sampleMs<30000||!(t.inputToCameraMs>=0)||!Number.isFinite(t.navigationToCameraMs)||!Number.isFinite(t.inputToCameraMs)||Math.abs(t.firstFingerMoveMs+t.inputToCameraMs-t.navigationToCameraMs)>.001)problems.push('incomplete scene measurement')
    const iv=t.intervalsMs
    if(!Array.isArray(iv)||!iv.length||iv.some(v=>!Number.isFinite(v)||v<=0)||iv.length!==t.frames||t.p95Ms!==nearest95(iv)||Math.abs(iv.reduce((s,v)=>s+v,0)-t.sampleMs)>.1)problems.push('invalid intervals or p95')
    if(t.motionBuckets5s?.join()!=='0,1,2,3,4,5')problems.push('not a full motion route')
    if(problems.length)issues.push({run,problems});else accepted.push(t)
  }
  const complete=selected.length===5&&accepted.length===5&&issues.length===0
  return {device,submitted:selected.length,eligible:accepted.length,missing:[1,2,3,4,5].filter(i=>!seen.has(i)),issues,
    status:complete?'five operator-attested physical runs':'OPEN',
    medianNavigationToCameraMs:complete?median(accepted.map(x=>x.navigationToCameraMs)):null,
    medianOfRunP95Ms:complete?median(accepted.map(x=>x.p95Ms)):null,
    contextLossEvents:selected.length?selected.flatMap(r=>r.telemetry.events||[]).filter(e=>e.kind==='webglcontextlost').length:null}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 const rows=process.argv.slice(3).map(f=>JSON.parse(read(f,'utf8')))
 console.log(JSON.stringify(series(rows,process.argv[2]),null,2))
}
