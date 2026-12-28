// Exercise the production camera.translate (including axis sliding), not just a collision proxy.
// CHROME=/path/to/chromium node tools/check-island-walk.mjs
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

function probe(world,pass,surface,span,stone,route,roadHeight) {
  const [a,b,c,d] = span[3], L=Math.hypot(c-a,d-b), ux=(c-a)/L, uz=(d-b)/L
  const point=(t,l)=>[a+ux*t-uz*l,b+uz*t+ux*l]
  const approach=-3.167, departure=L+3.083, n=1000
  let biggest=0, steps=0,maxUnderEye=0,seams={},passes=[]
  const camera=world.camera.position, eye=1.77
  for(const side of [-1.55,0,1.55]) for(const dir of [1,-1]){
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
  if(Object.keys(seams).length!==4)throw Error('both seams must actually be crossed in both directions')
  const paths={
    // Existing OSM fork arm and the upper ring.
    mapped:[[-121.4,-313.4],[-125,-314],[-126.3,-313.5],[-134.2,-306.4],[-140.4,-302.4],[-146.8,-314]],
    // Collision clearances, not two new claimed paved walks. Approach the OSM stone
    // from the same forecourt on each side, rejoining the same point behind it.
    left:[[-121.4,-313.4],[-129.9,-316.8],[stone.x+1.1,stone.z+1.8],[stone.x-.9,stone.z+1.85],[-139.4,-320.2],[-143,-318.8]],
    right:[[-121.4,-313.4],[-130.4,-321.2],[stone.x+1.15,stone.z-1.85],[stone.x-.9,stone.z-1.85],[-139.4,-320.2],[-143,-318.8]]
  }
  const detours=[]
  for(const [name,path] of Object.entries(paths))for(const dir of [1,-1]){
    const list=dir===1?path:[...path].reverse()
    world.walkAt({x:list[0][0],z:list[0][1],heading:0,pitch:0})
    let nSteps=0,minM=Infinity,minContactRatio=Infinity,maxDy=0,maxGroundError=0
    for(let k=1;k<list.length;k++){
      const [x,z]=list[k-1],[X,Z]=list[k],n=Math.ceil(Math.hypot(X-x,Z-z)/.06)
      for(let j=1;j<=n;j++){
        const tx=x+(X-x)*j/n,tz=z+(Z-z)*j/n, prev=camera.y
        world.translate(tx-camera.x,-(tz-camera.z),0)
        if(Math.hypot(tx-camera.x,tz-camera.z)>1e-6)throw Error('detour mismatch '+name)
        const dx=tx-stone.x,dz=tz-stone.z, d=Math.hypot(dx,dz)
        const ratio=Math.hypot(dx/(stone.rx+.19),dz/(stone.rz+.19))
        minContactRatio=Math.min(minContactRatio,ratio)
        minM=Math.min(minM,d-d/ratio)
        maxDy=Math.max(maxDy,Math.abs(prev-camera.y))
        maxGroundError=Math.max(maxGroundError,Math.abs(camera.y-eye-roadHeight(tx,tz)))
        nSteps++
      }
    }
    if(minM<.45||maxDy>.10||maxGroundError>.08)throw Error('detour clearance/floor '+name)
    detours.push({name,dir,nSteps,minM,minContactRatio,maxDy,maxGroundError})
  }
  let routeSteps=0,routeMaxDy=0
  for(const dir of [1,-1]){
    const start=dir===1?route.length-100:route.length, p=route.sample(start)
    world.walkAt({x:p[0],z:p[1],heading:0,pitch:0})
    for(let i=1;i<=1000;i++){
      const [x,z]=route.sample(start+dir*i*.1),prev=camera.y
      world.translate(x-camera.x,-(z-camera.z),0)
      if(Math.hypot(x-camera.x,z-camera.z)>1e-6 || Math.abs(surface(x,z)+eye-camera.y)>1e-6)throw Error('last100m route mismatch')
      routeMaxDy=Math.max(routeMaxDy,Math.abs(prev-camera.y));routeSteps++
    }
  }
  if(routeMaxDy>.095)throw Error('last100m step')
  world.walkAt({x:stone.x+2,z:stone.z,heading:0,pitch:0})
  for(let i=0;i<25;i++)world.translate(-.08,0,0)
  const clearance=Math.abs(camera.x-stone.x)
  if(clearance<stone.rx||!pass(camera.x,camera.z))throw Error('stone collision')
  console.log('CAMERA PASS '+JSON.stringify({metres:L,eye,stepMax:(departure-approach)/n,steps,passes,seamsMeters:seams,maxDeltaMeters:biggest,maxFloorErrorMeters:maxUnderEye,detours,routeSteps,routeMaxDy,stoneClearanceMeters:clearance}))
}
const dir=mkdtempSync(join(tmpdir(),'island-camera-'))
try{
  const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(f=>[f,'data:image/jpeg;base64,'+readFileSync('public/'+f).toString('base64')]))
  const js=await build({stdin:{resolveDir:process.cwd(),contents:`
import {startWorld} from './src/world.js'; import {pass,surface,islandSpan} from './src/geo.js'; import {entryStone} from './src/islandFootprint.js'; import {oldTown} from './src/trail.js'; import {roadHeight} from './src/curbs.js';
const world=startWorld(document.querySelector('canvas'),()=>{},()=>{try{(${probe})(world,pass,surface,islandSpan,entryStone,oldTown,roadHeight)}catch(e){console.log('CAMERA FAIL '+e)}});
`},bundle:true,format:'esm',write:false,minify:true})
  const file=join(dir,'test.html');writeFileSync(file,'<canvas></canvas><script>const ASSETS='+JSON.stringify(assets)+'</script><script type=module>'+js.outputFiles[0].text+'</script>')
  const p=spawn(process.env.CHROME||'chromium',['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--window-size=390,844','--enable-logging=stderr','--user-data-dir='+join(dir,'profile'),pathToFileURL(file).href])
  const timer=setTimeout(()=>p.kill(),240000)
  let ok=false
  try {
    for await(const line of createInterface({input:p.stderr})){
      if(line.includes('CAMERA PASS ')){console.log(line.split('CAMERA PASS ')[1].split('\", source:')[0]);ok=true;break}
      if(line.includes('CAMERA FAIL ')||line.includes('Uncaught ')){console.error(line.slice(0,1050));break}
    }
  } finally{clearTimeout(timer);p.kill()}
  if(!ok)throw Error('Camera test did not pass')
}finally{rmSync(dir,{recursive:true,force:true,maxRetries:4})}
