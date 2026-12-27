// Exercise the production camera.translate (including axis sliding), not just a collision proxy.
// CHROME=/path/to/chromium node tools/check-island-walk.mjs
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

function probe(world,pass,surface,span,stone) {
  const [a,b,c,d] = span[3], L=Math.hypot(c-a,d-b), ux=(c-a)/L, uz=(d-b)/L
  const point=(t,l)=>[a+ux*t-uz*l,b+uz*t+ux*l]
  const approach=-3.167, departure=L+3.083, n=Math.ceil((departure-approach)/.12)
  let biggest=0, steps=0,maxUnderEye=0,seams={},passes=[]
  const camera=world.camera.position, eye=1.77
  for(const side of [-.82,0,.82]) for(const dir of [1,-1]){
    const start=dir===1?approach:departure
    const [x,z]=point(start,side);world.walkAt({x,z,heading:0,pitch:0})
    let last=start
    for(let i=1;i<=n;i++){
      const next=start+dir*(departure-approach)*i/n, [X,Z]=point(next,side)
      const oldY=camera.y
      world.translate(X-camera.x,-(Z-camera.z),0)
      if(Math.hypot(X-camera.x,Z-camera.z)>1e-6||!pass(X,Z))throw Error('route blocked '+JSON.stringify({next,side,dir,X,Z}))
      const dy=Math.abs(camera.y-oldY), groundError=Math.abs(camera.y-eye-surface(X,Z))
      biggest=Math.max(biggest,dy);maxUnderEye=Math.max(maxUnderEye,groundError);steps++
      for(const [where,t] of [['mainland',0],['island',L]])if((last-t)*(next-t)<0){
        const k=where+'_'+dir;seams[k]=Math.max(seams[k]||0,dy)
      }
      if(dy>.095||groundError>1e-6)throw Error('height discontinuity '+JSON.stringify({dy,groundError,next,side}))
      last=next
    }
    passes.push([side,dir])
  }
  const path=[[-125.01,-313.96],[-126.33,-313.47],[-134.19,-306.36],[-140.38,-302.38]]
  let detour=0
  for(const list of [path,[...path].reverse()]){
    world.walkAt({x:list[0][0],z:list[0][1],heading:0,pitch:0})
    for(let k=1;k<list.length;k++){
      const [x,z]=list[k-1],[X,Z]=list[k],n=Math.ceil(Math.hypot(X-x,Z-z)/.12)
      for(let j=0;j<n;j++){world.translate((X-x)/n,-(Z-z)/n,0);detour++}
      if(Math.hypot(X-camera.x,Z-camera.z)>1e-6)throw Error('mapped fork blocked')
    }
  }
  world.walkAt({x:stone.x+2,z:stone.z,heading:0,pitch:0})
  for(let i=0;i<25;i++)world.translate(-.08,0,0)
  const clearance=Math.abs(camera.x-stone.x)
  if(clearance<stone.rx||!pass(camera.x,camera.z))throw Error('stone collision')
  console.log('CAMERA PASS '+JSON.stringify({metres:L,eye,stepMax:.12,steps,passes,seamsMeters:seams,maxDeltaMeters:biggest,maxFloorErrorMeters:maxUnderEye,detour,stoneClearanceMeters:clearance}))
}
const dir=mkdtempSync(join(tmpdir(),'island-camera-'))
try{
  const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(f=>[f,'data:image/jpeg;base64,'+readFileSync('public/'+f).toString('base64')]))
  const js=await build({stdin:{resolveDir:process.cwd(),contents:`
import {startWorld} from './src/world.js'; import {pass,surface,islandSpan} from './src/geo.js'; import {entryStone} from './src/islandFootprint.js';
const world=startWorld(document.querySelector('canvas'),()=>{},()=>{try{(${probe})(world,pass,surface,islandSpan,entryStone)}catch(e){console.log('CAMERA FAIL '+e)}});
`},bundle:true,format:'esm',write:false,minify:true})
  const file=join(dir,'test.html');writeFileSync(file,'<canvas></canvas><script>const ASSETS='+JSON.stringify(assets)+'</script><script type=module>'+js.outputFiles[0].text+'</script>')
  const p=spawn(process.env.CHROME||'chromium',['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--window-size=390,844','--enable-logging=stderr','--user-data-dir='+join(dir,'profile'),pathToFileURL(file).href])
  const timer=setTimeout(()=>p.kill(),240000)
  let ok=false
  try {
    for await(const line of createInterface({input:p.stderr})){
      if(line.includes('CAMERA PASS ')){console.log(line.slice(0,1050));ok=true;break}
      if(line.includes('CAMERA FAIL ')||line.includes('Uncaught ')){console.error(line.slice(0,1050));break}
    }
  } finally{clearTimeout(timer);p.kill()}
  if(!ok)throw Error('Camera test did not pass')
}finally{rmSync(dir,{recursive:true,force:true,maxRetries:4})}
