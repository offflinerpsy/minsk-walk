import test from 'node:test'
import assert from 'node:assert/strict'
import {measurement,nearest95} from '../tools/mobile-bench/measure.mjs'
import {once} from '../tools/mobile-bench/build.mjs'
test('no motion from loading, untrusted/mouse gestures, camera transition or unchanged pose',()=>{
 let m=measurement(100),d=t=>m.draw(t,[t])
 m.input(0,true);d(1);m.input(2,false);d(3);assert.equal(m.get().navigationToCameraMs,null)
 m.input(5,true);m.draw(10,[3]);m.draw(12,[8],true);assert.equal(m.get().navigationToCameraMs,null)
 m.draw(20,[9]);assert.equal(m.get().navigationToCameraMs,20);assert.equal(m.get().inputToCameraMs,15)
})
test('30-second window is not approximated by frame count; nearest-rank contains slow frames',()=>{
 const m=measurement(100);m.draw(1,[0]);m.input(2,true);m.draw(3,[1]);m.draw(53,[1])
 assert.equal(m.get().p95Ms,null);m.draw(104,[1]);assert.equal(m.get().p95Ms,51)
 m.draw(1000,[1]);m.invalidate('late event');assert.equal(m.get().frames,2);assert.equal(nearest95([]),null)
 assert.equal(nearest95([...Array(19).fill(8),200]),8)
})
test('backgrounding or context loss invalidates the timing, no zero FPS in fallback',()=>{
 const m=measurement(5);m.draw(1,[0]);m.input(2,true);m.draw(3,[1]);m.invalidate('hidden');m.draw(9,[1])
 assert.equal(m.get().p95Ms,null);assert.equal(m.get().completed,true);assert.deepEqual(m.get().invalid,['hidden'])
 assert.equal(measurement().get().navigationToCameraMs,null)
})
test('renderer hooks refuse to instrument a duplicate or removed seam',()=>{
 assert.equal(once('ah','h','b'),'ab');for(const s of ['aa','hh'])assert.throws(()=>once(s,'h','b'))
})
import {series} from '../tools/mobile-bench/series.mjs'
// Synthetic fixtures exercise the validator only. No device or measured cold launch is implied.
function syntheticReceipts(device='physical-ios') {
 return [1,2,3,4,5].map(i=>({
  operator:{model:'synthetic test phone',os:'test OS',browser:'test browser',
   refreshHz:60,network:'test LAN',cacheProtocol:'test cleared',powerSaverOff:true,
   coldStartConfirmed:true,buildSHA256:'a'.repeat(64)},
  telemetry:{class:device,run:String(i),revision:'0'.repeat(40),screenAtStart:[390,844,3],
   mode:'webgl',requestedStatic:false,completed:true,invalid:[],sampleMs:30000,
   firstFingerMoveMs:100+i*10,inputToCameraMs:i*2,navigationToCameraMs:100+i*12,
   frames:1860,intervalsMs:[...Array(1800).fill(16),...Array(60).fill(20)],
   motionBuckets5s:[0,1,2,3,4,5],p95Ms:16,events:[]}
 }))
}
test('five complete same-device synthetic fixtures produce both expected medians',()=>{
 for(const device of ['physical-android','physical-ios']){
  const rows=syntheticReceipts(device)
  rows[2].telemetry.events.push({kind:'webglcontextlost',at:30500},{kind:'webglcontextrestored',at:31000})
  const report=series(rows,device)
  assert.equal(report.status,'five operator-attested physical runs')
  assert.equal(report.eligible,5)
  assert.equal(report.medianNavigationToCameraMs,136)
  assert.equal(report.medianOfRunP95Ms,16)
  assert.equal(report.contextLossEvents,1)
  assert.deepEqual(report.issues,[])
 }
})
test('a five-launch receipt never counts emulation, duplicates, missing metadata or a different binary',()=>{
 const rows=syntheticReceipts()
 const run=structuredClone(rows[4])
 rows[4].telemetry.class='emulation';assert.equal(series(rows,'physical-ios').status,'OPEN')
 rows[4]=structuredClone(run);rows[4].telemetry.run='4';assert.equal(series(rows,'physical-ios').status,'OPEN')
 rows[4]=structuredClone(run);delete rows[4].operator.browser;assert.equal(series(rows,'physical-ios').status,'OPEN')
 rows[4]=structuredClone(run);rows[4].operator.buildSHA256='b'.repeat(64);assert.equal(series(rows,'physical-ios').status,'OPEN')
})
for(const [field,reason] of [
 ['sampleMs','invalid/missing sampleMs: expected at least 30000 ms'],
 ['firstFingerMoveMs','invalid/missing firstFingerMoveMs: expected finite nonnegative milliseconds'],
 ['events','invalid/missing events: expected an array of timestamped events']
]){
 test(`review 8170692817: five rows missing ${field} remain OPEN with an explicit reason`,()=>{
  const rows=syntheticReceipts()
  rows.forEach(r=>delete r.telemetry[field])
  const report=series(rows,'physical-ios')
  assert.equal(report.status,'OPEN')
  assert.equal(report.eligible,0)
  assert.equal(report.issues.length,5)
  for(const issue of report.issues)assert.ok(issue.problems.includes(reason))
  assert.equal(report.medianNavigationToCameraMs,null)
  assert.equal(report.medianOfRunP95Ms,null)
  if(field==='events')assert.equal(report.contextLossEvents,null)
 })
}
test('review 8170692817: a fourth run with coldStartConfirmed "false" leaves the series OPEN',()=>{
 const rows=syntheticReceipts()
 rows[3].operator.coldStartConfirmed='false'
 const report=series(rows,'physical-ios')
 assert.equal(report.status,'OPEN')
 assert.equal(report.eligible,4)
 assert.deepEqual(report.issues,[{run:4,problems:['coldStartConfirmed must be boolean true']}])
 assert.equal(report.medianNavigationToCameraMs,null)
 assert.equal(report.medianOfRunP95Ms,null)
})
test('duration, frame interval sum and timestamps must be coherent finite numbers, not coercions',()=>{
 for(const [field,value] of [
  ['sampleMs',NaN], ['sampleMs',Infinity], ['sampleMs','30000'], ['sampleMs',29999], ['sampleMs',30250],
  ['firstFingerMoveMs',-0.001], ['firstFingerMoveMs','110'], ['firstFingerMoveMs',Infinity],
  ['inputToCameraMs',-1], ['inputToCameraMs',null], ['inputToCameraMs',NaN], ['inputToCameraMs',1],
  ['navigationToCameraMs',NaN], ['navigationToCameraMs',-1], ['navigationToCameraMs',Infinity],
  ['navigationToCameraMs',-10], ['navigationToCameraMs',111],
  ['events',null], ['events',{}], ['events',[null]], ['events',[{kind:'webglcontextlost',at:'120'}]]
 ]){
  const rows=syntheticReceipts()
  rows[0].telemetry[field]=value
  assert.equal(series(rows,'physical-ios').status,'OPEN',field+' '+String(value))
 }
})
test('no submitted device means no summary or context-loss count, not a passing zero',()=>{
 for(const device of ['physical-android','physical-ios']){
  const report=series([],device)
  assert.equal(report.status,'OPEN')
  assert.deepEqual(report.missing,[1,2,3,4,5])
  assert.equal(report.medianNavigationToCameraMs,null)
  assert.equal(report.contextLossEvents,null)
 }
})

function checkRejected(set,reason){
 const rows=syntheticReceipts()
 rows.forEach(set)
 const report=series(rows,'physical-ios')
 assert.equal(report.status,'OPEN')
 assert.equal(report.eligible,0)
 assert.equal(report.issues.length,5)
 for(const issue of report.issues)assert.ok(issue.problems.some(p=>p.includes(reason)),reason)
 assert.equal(report.medianNavigationToCameraMs,null)
 assert.equal(report.medianOfRunP95Ms,null)
}
test('review 8171925757: all-zero screen and negative refresh each leave five rows OPEN',()=>{
 checkRejected(r=>{r.telemetry.screenAtStart=[0,0,0]},'screenAtStart.width')
 checkRejected(r=>{r.operator.refreshHz=-60},'refreshHz')
})
test('width, height and DPR must each be a positive finite number from the browser',()=>{
 for(const [index,field] of ['width','height','DPR'].entries()){
  for(const value of [0,-1,null,'390',NaN,Infinity,true,undefined]){
   checkRejected(r=>{r.telemetry.screenAtStart[index]=value},'screenAtStart.'+field)
  }
 }
 checkRejected(r=>{r.telemetry.screenAtStart=[390,844]},'screenAtStart')
})
test('operator form: reject impossible rates, nonnumeric input and incomplete or inverted ranges',()=>{
 for(const value of [0,-60,'-60','0',null,true,[],Infinity,NaN,'Infinity','0xff','120junk','adaptive',
    'adaptive, 120-30 Hz','adaptive, 0–120 Hz','adaptive, -30–120 Hz','adaptive, 30–0 Hz']){
  checkRejected(r=>{r.operator.refreshHz=value},'refreshHz')
 }
})
test('operator form: accept a positive fixed or documented adaptive numeric rate and fractional DPR',()=>{
 for(const value of [59.94,'59.94',' 60 Hz ','adaptive, 48–120 Hz','adaptive, диапазон 1–120 Гц']){
  const rows=syntheticReceipts('physical-android')
  rows.forEach(r=>{r.operator.refreshHz=value;r.telemetry.screenAtStart[2]=2.625})
  const report=series(rows,'physical-android')
  assert.equal(report.status,'five operator-attested physical runs',String(value))
  assert.equal(report.eligible,5)
  assert.equal(report.medianOfRunP95Ms,16)
 }
})
