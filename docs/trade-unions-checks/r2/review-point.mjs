// Run: node docs/trade-unions-checks/r2/review-point.mjs /path/to/generated/example
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const directory = resolve(process.argv[2] || '.')
const moduleAt = path => import(pathToFileURL(join(directory,path)))
const {at} = await moduleAt('src/additions/trade-unions.js')
const {surface,ground,walkStep} = await moduleAt('src/geo.js')
function measure(p) {
 const [x,z]=at(...p)
 return {uv:p,terrain_m:ground(x,z),feet_m:surface(x,z),eyes_m:surface(x,z)+1.77}
}
function walk(path,expectComplete) {
 let [a,b]=path[0], [x,z]=at(a,b),floor=surface(x,z),steps=0,last=[a,b]
 for (const [A,B] of path.slice(1)) {
  const n=Math.ceil(Math.hypot(A-a,B-b)/.05)
  for(let j=1;j<=n;j++) {
   const next=[a+(A-a)*j/n,b+(B-b)*j/n], [X,Z]=at(...next),h=walkStep(x,z,floor,X,Z)
   if(h===null){assert.equal(expectComplete,false);return {complete:false,steps,last:measure(last),blocked:measure(next)}}
   steps++;last=next;x=X;z=Z;floor=h
  }
  a=A;b=B
 }
 assert.equal(expectComplete,true)
 return {complete:true,steps,last:measure(last)}
}
const reach=walk([[0,10],[0,.75],[-19,.75]],true)
assert.ok(Math.abs(reach.last.feet_m-16.294752)<1e-6)
const retreat=walk([[-19,.75],[0,.75],[0,10]],true)
const straight=walk([[-19,9],[-19,.75]],false)
const central=walk([[0,10],[0,-4]],true)
console.log(JSON.stringify({origin:'PR #59 left approach',units:'metres; projected (u,v)',reach,retreat,straight,central},null,2))
