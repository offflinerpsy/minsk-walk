// Run with tools/green-light-r2-sources.mjs against R1 as well as R2. No WebGL required.
import * as T from 'three'
import {drawMap,canvas,paint} from './src/map.js'
import {groves} from './src/trees.js'
import {islandSpan,spanWidth,lengthOfSpan,walkStep,surface,onSpan,deckAt} from './src/geo.js'
const target=[-111.88287511467934,-309.5739919692278],same=(x,z)=>Math.hypot(x-target[0],z-target[1])<.02
const stamps={atlas:0,near:0};let stage='atlas'
const draw=CanvasRenderingContext2D.prototype.drawImage
CanvasRenderingContext2D.prototype.drawImage=function(src,x,z,w,h,...rest){
 if(src.width===96&&src.height===96&&Number.isFinite(h)&&same(x+w/2,z+h/2))stamps[stage]++
 return draw.call(this,src,x,z,w,h,...rest)
}
const {planted}=drawMap(true);stage='near';paint(canvas(1024),Math.round(target[0]/16)*16,Math.round(target[1]/16)*16,128,true,planted);CanvasRenderingContext2D.prototype.drawImage=draw
const scene=new T.Scene(),tick=groves(scene,planted)
const [ax,az,bx,bz]=islandSpan[3],L=lengthOfSpan,ux=(bx-ax)/L,uz=(bz-az)/L
const xy=(s,o)=>[ax+ux*s+uz*o,az+uz*s-ux*o],offset=(x,z)=>(x-ax)*uz-(z-az)*ux,line=offset(...target), local=planted.filter(p=>Math.hypot(p[0]-target[0],p[1]-target[1])<85)
async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(a=>a.toString(16).padStart(2,'0')).join('')}
const plantedWithout=planted.filter(p=>!same(p[0],p[1])).map(p=>p.slice(0,4)).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
const masks=[];for(const pos of [[-112,-310],[-100,-176],[-112,-115],[-112,-75],[-112,-310]]){
 tick(2,{x:pos[0],z:pos[1]})
 const matrices=[], culprits=[];const M=new T.Matrix4(),C=new T.Color()
 for(const m of scene.children.filter(m=>m.isInstancedMesh)){
  for(let i=0;i<m.count;i++){m.getMatrixAt(i,M);const a=M.elements
   if(Math.hypot(a[12]-target[0],a[14]-target[1])>82)continue
   if(m.instanceColor)m.getColorAt(i,C);else C.setRGB(-1,-1,-1)
   const label=[m.geometry.type,m.geometry.getAttribute('position').count,!!m.customDepthMaterial,m.castShadow,m.receiveShadow, ...a,...C.toArray()].join(',')
   if(same(a[12],a[14]))culprits.push([m.geometry.type,!!m.customDepthMaterial,m.castShadow]);else matrices.push(label)
  }
 }
 masks.push({camera:pos,instancesWithoutTarget:matrices.length,digest:await hash(matrices.sort().join('\n')),culpritMeshes:culprits})
}
const tracks=[];for(const lateral of [-1.9,-.95,0,line,.95,1.9]){
 let count=0,blocked=0,trunkHits=0,hitLoops=0,edgeCross=0,supportMismatch=0,minRoot=1e9,minRail=1e9
 for(let lap=0;lap<10;lap++)for(const dir of [1,-1]){let prev,pos,hit=false
  const N=Math.ceil(L/.05)
  for(let k=0;k<=N;k++){const s=(dir===1?k:N-k)/N*L;pos=xy(s,lateral);const [x,z]=pos,ht=surface(x,z),v=onSpan(x,z);count++
   if(prev&&walkStep(...prev,surface(...prev),x,z)===null)blocked++
   if(Math.abs(lateral)>spanWidth/2-.18+1e-7)edgeCross++
   // On exact end lines, roundoff can select the adjoining terrain instead of the bridge.
   if(s>.0001&&s<L-.0001&&(v<0||Math.abs(ht-deckAt(s/L))>1e-6))supportMismatch++
   minRail=Math.min(minRail,spanWidth/2-.07-.115-Math.abs(lateral))
   for(const [tx,tz,h] of local){const clearance=Math.hypot(x-tx,z-tz)-(.025*h+.08);minRoot=Math.min(minRoot,clearance);if(clearance<=0){trunkHits++;hit=true}}
   prev=pos
  }if(hit)hitLoops++
 }
 tracks.push({lateral,length:L,samples:count,trunkHits,hitLoops,blocked,supportMismatch,edgeCross,minRoot,minRail})
}
console.log('R2 '+JSON.stringify({viewport:[innerWidth,innerHeight],stamps,way:islandSpan[7],length:L,width:spanWidth,treeCount:planted.length,matchedTarget:planted.filter(p=>same(p[0],p[1])).map(p=>p.slice(0,3)),plantedWithout:await hash(JSON.stringify(plantedWithout)),masks,tracks}))
