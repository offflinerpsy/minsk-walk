// Geometry/material lifetime check only. Full-world gl.finish figures remain separately labeled R1, not inferred from this simulation.
import * as T from 'three'
import {drawMap} from './src/map.js'
import {groves} from './src/trees.js'
const {planted}=drawMap(true),s=new T.Scene,tick=groves(s,planted),A=[-114.9,-168.7],B=[-114.77797731843249,-159.70082723439631]
const snapshots=[];let t=0
for(let rep=0;rep<=10;rep++){
 let max=0
 for(let k=0;k<=36;k++){const u=Math.min(k,36-k)/18;t+=.25
  tick(t,{x:A[0]+u*(B[0]-A[0]),z:A[1]+u*(B[1]-A[1])})
  max=Math.max(max,s.children.length)
 }
 const ms=s.children.filter(x=>x.isInstancedMesh),geoms=new Set(ms.map(m=>m.geometry.uuid)),materials=new Set(ms.flatMap(m=>[m.material?.uuid,m.customDepthMaterial?.uuid].filter(Boolean)))
 snapshots.push({rep,maxSceneObjects:max,instances:ms.reduce((v,m)=>v+m.count,0),geometries:geoms.size,materials:materials.size,liveRootBytes:ms.reduce((v,m)=>v+m.instanceMatrix.array.byteLength+(m.instanceColor?.array.byteLength||0),0),jsHeapBytes:performance.memory?.usedJSHeapSize})
}
const key=(s)=>[s.instances,s.geometries,s.materials,s.liveRootBytes,s.maxSceneObjects].join('/')
if(!snapshots.every(a=>key(a)===key(snapshots[0])))throw Error('plant resource lifetime did not plateau along the repeated short route')
console.log('R2 '+JSON.stringify({revision:'post-82fe67c/R2',viewport:[innerWidth,innerHeight],scope:'warm-up lap then ten complete round trips; actual groves() scene+instance buffers; JS heap is browser-reported, may be quantized and is not GPU VRAM; these do not replace the original whole-world SwiftShader p95',A,B,passes:20,snapshots}))
