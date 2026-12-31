// Optional independent A/B check: pass the path to the #74 branch only to reproduce the cross-PR report.
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import * as a from '../src/geo.js'
import {gorkyAlleys as x} from '../src/trail.js'
const other=resolve(process.argv[2]),b=await import(pathToFileURL(join(other,'src/geo.js'))),{gorkyWheelWalk:y}=await import(pathToFileURL(join(other,'src/trail.js')))
const p=x.path.at(-1),q=x.path.at(-2),len=Math.hypot(q[0]-p[0],q[1]-p[1]),dx=(q[0]-p[0])/len,dz=(q[1]-p[1])/len
assert.deepEqual(y.path.slice(0,2),[p,q])
const stats={sharedWay:'326579615 v5',from:p,to:q,edgeLengthM:len,samplesPerPass:501,offsetsM:[-.35,0,.35],directions:[1,-1],probes:0,floorDeltaMaxM:0,blockedInEither:0,
 sourceDigest:{parkGeo:createHash('sha256').update(readFileSync('src/geo.js')).digest('hex'),wheelGeo:createHash('sha256').update(readFileSync(join(other,'src/geo.js'))).digest('hex')},entries:{}}
for(const offset of stats.offsetsM)for(const dir of stats.directions)for(let i=0;i<=500;i++){
 let t=(dir>0?i:500-i)/500; const r=[p[0]+t*(q[0]-p[0])+dz*offset,p[1]+t*(q[1]-p[1])-dx*offset]
 stats.floorDeltaMaxM=Math.max(stats.floorDeltaMaxM,Math.abs(a.surface(...r)-b.surface(...r)));stats.blockedInEither+=Number(!a.pass(...r)||!b.pass(...r));stats.probes++
}
for(const [key,v] of [['alleys',x.trailView(x.length,1,null,0,x.stops.at(-1))],['wheel',y.trailView(0,1,null,0,y.stops[0])]])stats.entries[key]={...v,eyeHeightM:1.77,eyeWorldY:v.floor+1.77}
assert.equal(stats.floorDeltaMaxM,0);assert.equal(stats.blockedInEither,0)
writeFileSync('docs/evidence/gorky-alleys/cross-floor.json',JSON.stringify(stats,null,2)+'\n');console.log(JSON.stringify(stats))
if(process.argv[3]){
 const root=resolve(process.argv[3]),z=await import(pathToFileURL(join(root,'src/geo.js'))),{planetariumWalk:track}=await import(pathToFileURL(join(root,'src/trail.js')))
 const ap=x.path[20],p=x.path[21],bp=track.path[1]
 assert.deepEqual(track.path[0],p)
 const report={sourceDigest:{parkGeo:stats.sourceDigest.parkGeo,planetariumGeo:createHash('sha256').update(readFileSync(join(root,'src/geo.js'))).digest('hex')},path:[ap,p,bp],floorMaxDeltaM:0,probes:0,blocked:0,offsets:[-.35,0,.35],floorAtJoin:a.surface(...p),eyeWorldY:a.surface(...p)+1.77}
 for(const [s,t] of [[ap,p],[p,bp]]){const dx=t[0]-s[0],dz=t[1]-s[1],L=Math.hypot(dx,dz);for(const off of report.offsets)for(const dir of [-1,1])for(let j=0;j<=500;j++){
 const u=(dir>0?j:500-j)/500,v=[s[0]+dx*u+off*dz/L,s[1]+dz*u-off*dx/L];report.probes++;report.floorMaxDeltaM=Math.max(report.floorMaxDeltaM,Math.abs(a.surface(...v)-z.surface(...v)));report.blocked+=Number(!a.pass(...v)||!z.pass(...v))}}
 assert.equal(report.floorMaxDeltaM,0);assert.equal(report.blocked,0)
 writeFileSync('docs/evidence/gorky-alleys/cross-floor-planetarium.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}
