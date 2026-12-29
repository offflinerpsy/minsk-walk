// Run: node docs/gum-junction-checks/stairs-r2/scan.mjs [--check]
// Raycast the actual rendered instances, not the nominal height calculation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {installUnderpasses} from '../../../src/underpassModel.js'
import {passages,surface} from '../../../src/geo.js'
import {gumWalker,gumCrossingDuration,gumPedestrianLegs,pace} from '../../../src/junctionWalker.js'

const no=()=>{};globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>no})})}
const scene=new T.Scene()
installUnderpasses(scene,{value:0});scene.updateMatrixWorld(true)
const current=passages.find(c=>c.name==='gum')
const rendered=scene.getObjectByName('underpass-gum')
const kind=rendered.geometry.getAttribute('finishType')
const matrix=new T.Matrix4(), ray=new T.Raycaster(undefined,undefined,0,.8), down=new T.Vector3(0,-1,0)
const matrixParts=[]
for(let i=0;i<rendered.count;i++){
  rendered.getMatrixAt(i,matrix)
  const e=matrix.elements,key=kind.getX(i)
  const stone=key===3&&Math.abs(e[5]-.3)<1e-7&&Math.abs(e[10]-4.34)<1e-5
  const strip=key===4&&Math.abs(e[5]-.012)<1e-7&&Math.abs(e[10]-4.24)<1e-5
  if(e[14]!==0||!(stone||strip))continue
  const entry=current.stairs.find(s=>Math.abs(e[12]-s.edge)<s.run+.01)
  matrixParts.push({i,type:stone?'tread':'strip',entry:entry.way,center:e[12],length:e[0],
    min:e[12]-e[0]/2,max:e[12]+e[0]/2})
}
assert.equal(matrixParts.length,124) // 31+30 strips, 32+31 treads.
const rangeSeconds=2*gumCrossingDuration+12

function snapshot(t,join = false){
  const p=gumWalker(t)
  if(!p||(!join&&p.kind!=='stair'))return null
  ray.set(new T.Vector3(p.x,p.y+.35,p.z),down)
  const hit=ray.intersectObject(rendered,false).find(x=>[1,3,4].includes(kind.getX(x.instanceId)))
  // Immediately outside the mouth, the open street terrain is unchanged;
  // verify the higher of its support datum and any overlapping rendered brick.
  const y=join&&(p.d<0||p.d>current.length)
    ?Math.max(hit?.point.y??-Infinity,surface(p.x,p.z)):hit?.point.y??null
  return {t,dir:p.dir,x:p.x,z:p.z,d:p.d,y:p.y,surface:y,
    clearanceMm:y===null?null:(p.y-y)*1000,instance:hit?.instanceId??null,role:p.kind}
}
function timeAt(d,dir){
  let start=dir===1?0:gumCrossingDuration+6
  for(const leg of dir===1?gumPedestrianLegs:[...gumPedestrianLegs].reverse()){
    if(d>=leg.from&&d<=leg.to) return start+(dir===1?d-leg.from:leg.to-d)/pace[leg.kind]
    start+=leg.span
  }
  throw new Error('No walker route for stair sample')
}
function measure(){
  const summary={samples:0,penetrations:0,missing:0,minClearanceMm:Infinity,maxClearanceMm:-Infinity,maxErrorMm:0,failed:[],groups:{}}
  function add(row,group){
    if(!row)return
    summary.samples++
    const counts=summary.groups[group]??={samples:0,penetrations:0}
    counts.samples++
    if(row.clearanceMm===null){summary.missing++;summary.failed.push(row);return}
    summary.minClearanceMm=Math.min(summary.minClearanceMm,row.clearanceMm)
    summary.maxClearanceMm=Math.max(summary.maxClearanceMm,row.clearanceMm)
    summary.maxErrorMm=Math.max(summary.maxErrorMm,Math.abs(row.clearanceMm-12))
    if(row.clearanceMm<0){summary.penetrations++;counts.penetrations++}
    if(Math.abs(row.clearanceMm-12)>.001)summary.failed.push(row)
  }
  return {summary,add}
}
const timed=measure()
for(let j=0;j<20000;j++){
  const row=snapshot(rangeSeconds*j/20000)
  if(row)timed.add(row,row.dir===1?'outbound':'inbound')
}

const bounded=measure(), offsets=[-.001,-.0005,-.00025,-.000001,.000001,.00025,.0005,.001]
for(const box of matrixParts)for(const side of ['min','max'])for(const offset of offsets)
  for(const dir of [1,-1]){
    const d=box[side]+offset
    const entrance=current.stairs.find(s=>s.way===box.entry),local=(d-entrance.edge)*entrance.sign
    if(local<=0||local>=entrance.run)continue // preserve existing street/landing tests outside the flights
    const row=snapshot(timeAt(d,dir))
    assert.ok(row&&row.dir===dir&&Math.abs(row.d-d)<1e-10)
    bounded.add({...row,kind:box.type,edge:side,offsetMm:offset*1000,entry:entrance.way,box:box.i},
      [entrance.way,box.type,dir].join('/'))
  }
const joins=measure()
for(const stair of current.stairs)
  for(const [edge,local] of [['street',0],['hall',stair.run]])
    for(const q of [-.001,-.0005,-.000001,.000001,.0005,.001])
      for(const dir of [1,-1]){
        const d=stair.edge+(local+q)*stair.sign
        const row=snapshot(timeAt(d,dir),true)
        assert.ok(row&&row.dir===dir&&Math.abs(row.d-d)<1e-10)
        joins.add({...row,edge,offsetMm:q*1000,entry:stair.way},[stair.way,edge,dir].join('/'))
      }
const originalTimes=[11.45690418460067,130.93604782400766].map(t=>snapshot(t))
const issuesAtJoins=joins.summary.failed.length
const digest=createHash('sha256')
for(const a of [rendered.instanceMatrix.array,rendered.instanceColor.array,kind.array])
  digest.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength))
const instanceSHA256=digest.digest('hex')
const issuesInTime=timed.summary.failed.length
const issuesOnEdges=bounded.summary.failed.length
for(const group of [timed.summary,bounded.summary,joins.summary])group.failed=group.failed.slice(0,20)
const out={purpose:'PR66 8170772574',timing:{samplesTotal:20000,rangeSeconds},blocks:matrixParts.length,
  boundsSource:'matrix attribute of the inspected rendered tread/strip boxes',
  offsetsMm:offsets.map(x=>x*1000),instanceSHA256,timed:timed.summary,edges:bounded.summary,joins:joins.summary,reviewerTimes:originalTimes}
console.log(JSON.stringify(out,null,2))
if(process.argv.includes('--check')){
  assert.equal(issuesInTime,0,'missing support or 12 mm clearance in the review sweep')
  assert.equal(issuesOnEdges,0,'support width and 12 mm clearance at actual block/strip boundaries')
  assert.equal(issuesAtJoins,0,'12 mm clearance at the street/hall interface on both staircases')
}
