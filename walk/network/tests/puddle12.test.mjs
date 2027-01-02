import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {createPuddles,puddleWalls} from '../tools/network/puddle12.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import shell from '../data/city-shell.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}

// Same uint hash as cell11, so the comparison cameras have real wet pixels.
function basin(x,z){
 const i=Math.floor(x/13),j=Math.floor(z/13)
 function cell(seed){
  let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(seed,2246822519)
  h=Math.imul((h^(h>>>13)),1274126177)
  return ((h^(h>>>16))>>>0)/4294967296
 }
 assert.ok(cell(311)<.24)
 assert.ok(Math.hypot(13*i+2+9*cell(321)-x,13*j+2+9*cell(331)-z)<.001)
 assert.ok(.38+.95*cell(341)>1.2)
}

test('both low camera views hit asphalt pools and reflect the mapped shell facade',()=>{
 const scene=new T.Scene(),edges=createStreetEdges(scene,{edges11}),update=createPuddles(scene,shell)
 for(const [x,z,X,Z,id,floors,cols] of [
  [-2831.158,-96.663,-2830.637,-99.617,260288042,3,13],
  [-2772.942,-85.947,-2772.421,-88.901,260288037,9,16]
 ]){
  basin(X,Z)
  edges(x,z)
  assert.ok(Math.abs(edges.height(X,Z)-.009)<.0002)
  const material=scene.children.find(m=>m.name.startsWith('Minsk streets')).material
  const s={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader}
  material.onBeforeCompile(s)
  update(x,z)
  const {footprint12,elevation12,wallCount12,puddleEnabled12}=s.uniforms
  assert.equal(puddleEnabled12,scene.userData.puddle12)
  assert.match(s.fragmentShader,/vec3 reflectedRay12=ray;/)
  assert.match(s.fragmentShader,/facade12\(waterOrigin12,reflectedRay12,light11,intensity11\)/)
  const walls=puddleWalls(shell,Math.floor(x/16)*16+8,Math.floor(z/16)*16+8)
  assert.equal(walls.length,wallCount12.value)
  assert.ok(walls.length<=48)
  // Trace the central ray against the actual Float32 rows sent to the GPU,
  // before the procedural ripple perturbation.
  const dx=X-x,dz=Z-z,y=ground(X,Z)+.009,dy=ground(x,z)+.59-y
  let closest=Infinity,hit
  for(let k=0;k<walls.length;k++){
   const [a,b,u,v]=footprint12.value.slice(4*k,4*k+4)
   const [roof,h]=elevation12.value.slice(4*k,4*k+2)
   const det=dx*v-dz*u
   if(Math.abs(det)<.0001)continue
   const t=((a-X)*v-(b-Z)*u)/det,f=((a-X)*dz-(b-Z)*dx)/det
   const level=y+dy*t
   if(t>0&&t<closest&&f>=0&&f<=1&&level<=roof&&level>=roof-h-.45){
    closest=t;hit=walls[k]
   }
  }
  assert.equal(hit.id,id)
  assert.equal(hit.floors,floors)
  assert.equal(hit.cols,cols)
  assert.ok(closest*Math.hypot(dx,dz)<42)
  update(0,0)
  assert.equal(wallCount12.value,0)
 }
 update.dispose()
 edges.dispose()
})
