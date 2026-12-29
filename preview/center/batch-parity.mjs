// Verify the actual submitted triangles, vertex order, world position and normal,
// separated by material/lighting state, before and after static batching.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const req=createRequire(resolve('package.json'))
const T=req('three')
const src=name=>import(pathToFileURL(resolve('src',name)))
const {createAlexanderSquare}=await src('additions/alexander-square.js')
const {batchFountain}=await src('batchFountain.js')
const {group}=createAlexanderSquare(()=>7.431)
function submitted(){
  let meshes=0,triangles=0
  const streams=new Map(), p=new T.Vector3(), n=new T.Vector3()
  group.updateWorldMatrix(true,true)
  group.traverse(o=>{
    if(!o.isMesh)return
    ++meshes
    const g=o.geometry,m=new T.Matrix3().getNormalMatrix(o.matrixWorld),nv=g.index?.count??g.attributes.position.count
    triangles+=nv/3
    const key=[o.material.uuid,o.castShadow,o.receiveShadow].join('/')
    if(!streams.has(key))streams.set(key,[])
    const a=streams.get(key)
    for(let j=0;j<nv;j++){
      const i=g.index?g.index.getX(j):j
      p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld)
      n.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(m)
      a.push(p.x,p.y,p.z,n.x,n.y,n.z)
    }
  })
  return {meshes,triangles,streams}
}
const before=submitted();batchFountain(group);const after=submitted()
assert.deepEqual([...before.streams.keys()].sort(),[...after.streams.keys()].sort())
let maxWorldMetres=0,maxNormal=0,vertices=0
for(const [k,a] of before.streams){
  const b=after.streams.get(k);assert.equal(a.length,b.length)
  for(let i=0;i<a.length;i+=6){
    ++vertices
    maxWorldMetres=Math.max(maxWorldMetres,Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]))
    maxNormal=Math.max(maxNormal,Math.hypot(a[i+3]-b[i+3],a[i+4]-b[i+4],a[i+5]-b[i+5]))
  }
}
assert.equal(before.triangles,after.triangles);assert(maxWorldMetres<.00001);assert(maxNormal<.00001);assert(after.meshes<before.meshes/10)
console.log(JSON.stringify({sourceMeshes:before.meshes,batchedMeshes:after.meshes,sameTriangles:after.triangles,vertices,maxWorldMetres,maxNormal,identicalMaterialAndShadowGroups:before.streams.size},null,2))
