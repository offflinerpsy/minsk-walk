// Compile and execute the literal bench loops from main, the reviewed revision,
// and the working copy. Observe every placed bench part via Three's own matrix
// update then InstancedMesh's Float32 storage, just as landscape() does.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {Object3D} from 'three'
import {city,rand} from '../src/geo.js'
import {roadHeight} from '../src/curbs.js'
import {bench as parkBench} from '../src/kupalaParkLayout.js'
const refs=['e9c43e75ee9b2eb7f4756a231c21072d0e93bb36','9e5e41655fd72eadd4f54f912639deb0b22a6c0a','checkout']
const get=ref=>ref==='checkout'?readFileSync('src/landscape.js','utf8'):execFileSync('git',['show',ref+':src/landscape.js'],{encoding:'utf8'})
function capture(ref){
 const s=get(ref), start=s.indexOf('  for (let [x, z] of city.benches)'), end=s.indexOf('\n  installUnderpasses',start)
 if(start<0||end<0)throw Error('No single source loop for '+ref)
 const scope=s.slice(start,end).replace('of city.benches) {','of city.benches) {\n begin(x,z)')
 const p=new Object3D(),m32=new Float32Array(16),rows=new Map(),r=rand(475)
 let row
 new Function('r','city','roadHeight','parkBench','begin','add','wood','iron',scope)(r,city,roadHeight,parkBench,(x,z)=>{row={xz:[x,z],parts:[]};rows.set([x,z].join(','),row)},(x,y,z,w,h,d,a,c)=>{
   p.position.set(x,y,z); p.rotation.y=a; p.scale.set(w,h,d); p.updateMatrix(); p.matrix.toArray(m32)
   row.angleDegrees=a/Math.PI*180; row.parts.push([...m32])
 },'#976641','#343f42')
 return rows
}
const [main,prior,done]=refs.map(capture)
const rows=[]
for(const [key,m] of main){
 const a=prior.get(key),b=done.get(key),replaced=key===parkBench.join(',')
 const delta=(l,r)=>!l.parts.length||!r.parts.length?null: l.parts.length!==r.parts.length?Infinity:Math.max(...l.parts.flatMap((f,i)=>f.map((v,j)=>Math.abs(v-r.parts[i][j]))))
 const before=delta(m,a),after=delta(m,b)
 if(main.size!==city.benches.length||prior.size!==main.size||done.size!==main.size)throw Error('bench points are no longer unique across the three captures')
 if(!replaced&&after!==0)throw Error('changed by patch: '+key)
 if(replaced&&(b.parts.length||a.parts.length))throw Error('second bench '+key)
 rows.push({xz:m.xz,parkReplacement:replaced,mainAngleDeg:m.angleDegrees,reviewedAngleDeg:a.angleDegrees??null,fixedAngleDeg:b.angleDegrees??null,parts:m.parts.length,before,after,mainWorldMatrices:m.parts,...(before>0?{reviewedWorldMatrices:a.parts}:{}),fixedWorldMatrices:b.parts})
}
if(rows.filter(r=>r.before>0).length!==16)throw Error('parent regression was not reproduced across exactly 16 benches')
console.log(JSON.stringify({method:'Literal source loops at pinned main, exact Draft parent, and working tree. Three.Object3D → Float32 world matrices for every part separately, no inferred angles.',pinned:refs.slice(0,2),sourceBenchCount:main.size,comparedWithMain:rows.length-1,partsMatchingMain:rows.filter(r=>!r.parkReplacement).reduce((a,b)=>a+b.parts,0),priorChanged:16,remainingChanged:0,rows},null,2))
