import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2]),load=p=>import(pathToFileURL(resolve(root,p)))
const [{surface},{visits}]=await Promise.all([load('src/geo.js'),load('src/visitData.js')])
const {PerspectiveCamera,Vector3}=await load('node_modules/three/build/three.module.js')
const pos=([x,z,h])=>new Vector3(x,surface(x,z)+h,z)
const known=['music','zybitskaya','bridge','trinity','bogdanovich','island']
const hash=p=>createHash('sha256').update(readFileSync(resolve(root,'public',p))).digest('hex')
const scenarios=known.map(id=>{
 const v=visits.find(w=>w.id===id)
 return {id, views:v.views.map((q,i)=>{
   const camera=new PerspectiveCamera()
   camera.position.copy(pos(q.pose))
   camera.lookAt(pos(q.pose.slice(3)))
   camera.updateMatrixWorld(true)
   const target=v.photos.find(f=>f.photo===q.match)
   assert.ok(target && target.credit && target.source)
   return {ordinal:i+1,title:q.title,documentary:!!q.documentary,
    eyes:camera.position.toArray(),viewMatrix:camera.matrixWorldInverse.toArray(),
    originalPhoto:target.photo, photo:q.compareCrop || target.photo,photoSha256:hash(q.compareCrop || target.photo),
    dayPoster:hash(q.documentary?q.match:'visits/'+id+'-'+(i+1)+'.webp'),
    nightPoster:hash(q.documentary?q.match:'visits/'+id+'-'+(i+1)+'-night.webp')}
 })}
})
assert.equal(scenarios.reduce((n,v)=>n+v.views.length,0),42)
console.log(JSON.stringify(scenarios,null,2))
