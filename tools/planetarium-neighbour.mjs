// Optional independent cross-check only. Building, testing and running #73
// do not depend on any other PR. Argument: local checkout containing #72.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import * as own from '../src/geo.js'
import {planetariumWalk} from '../src/trail.js'
const root=resolve(process.argv[2]),other=await import(pathToFileURL(resolve(root,'src/geo.js'))),{gorkyAlleys}=await import(pathToFileURL(resolve(root,'src/trail.js')))
const p=planetariumWalk.path[0];const i=gorkyAlleys.path.findIndex(q=>q[0]===p[0]&&q[1]===p[1]);assert.ok(i>0)
const path=[gorkyAlleys.path[i-1],p,planetariumWalk.path[1]],offsets=[-.35,0,.35],N=500
const digest=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
const result={sourceDigest:{parkGeo:digest(resolve(root,'src/geo.js')),planetariumGeo:digest(new URL('../src/geo.js',import.meta.url))},path,floorMaxDeltaM:0,probes:0,blocked:0,offsets,floorAtJoin:own.surface(...p),eyeWorldY:own.surface(...p)+1.77}
for(const [A,B] of [path.slice(0,2),path.slice(1)]){
 for(const sign of [1,-1])for(const lateral of offsets){
  const [x,z]=sign>0?A:B,[X,Z]=sign>0?B:A,l=Math.hypot(Z-z,X-x)
  for(let f=0;f<=N;f++){
   const u=f/N,where=[x+u*(X-x)+lateral*(Z-z)/l,z+u*(Z-z)-lateral*(X-x)/l]
   result.probes++;result.blocked+=Number(!own.pass(...where)||!other.pass(...where))
   result.floorMaxDeltaM=Math.max(result.floorMaxDeltaM,Math.abs(own.surface(...where)-other.surface(...where)))
  }
 }
}
assert.equal(result.probes,6012);assert.equal(result.blocked,0);assert.equal(result.floorMaxDeltaM,0)
console.log(JSON.stringify(result,null,2))
