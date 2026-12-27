// Exercise the production camera.translate (including axis sliding), not just a collision proxy.
// CHROME=/path/to/chromium node tools/check-court-walk.mjs
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

function probe(world,pass) {
  const point=()=>[world.camera.position.x,world.camera.position.z]
  const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  const post=[2.79834,-197.71414], start=[-7.8,-191.2]
  const place=([x,z])=>world.walkAt({x,z,heading:0,pitch:0})
  const go=(p,q)=>{
    for(let i=0;i<320;i++){
      world.translate((q[0]-p[0])/320,-(q[1]-p[1])/320,0)
      if(!pass(...point()))throw Error('Camera inside non-walkable surface: '+point())
    }
    return point()
  }
  place(start)
  const blocked=go(start,post)
  if(dist(blocked,post)<.22)throw Error('Post penetrated: '+blocked)
  const path=[start,[1.0450332434723912,-196.42929282151997],[2.7509512489562806,-199.86956079924582],[3.646854368155719,-199.42531131865107]]
  place(start)
  for(const steps of [path,[...path].reverse()])for(let i=1;i<steps.length;i++){
    const p=go(steps[i-1],steps[i])
    if(dist(p,steps[i])>1e-6)throw Error('Detour blocked at '+p)
  }
  console.log('CAMERA PASS '+JSON.stringify({post,blocked,clearanceMeters:dist(blocked,post),outAndBackSteps:1920,returned:point()}))
}
const dir=mkdtempSync(join(tmpdir(),'trinity-camera-'))
try{
  const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(f=>[f,'data:image/jpeg;base64,'+readFileSync('public/'+f).toString('base64')]))
  const js=await build({stdin:{resolveDir:process.cwd(),contents:`
import {startWorld} from './src/world.js'; import {pass} from './src/geo.js';
const world=startWorld(document.querySelector('canvas'),()=>{},()=>{try{(${probe})(world,pass)}catch(e){console.log('CAMERA FAIL '+e)}});
`},bundle:true,format:'esm',write:false,minify:true})
  const file=join(dir,'test.html');writeFileSync(file,'<canvas></canvas><script>const ASSETS='+JSON.stringify(assets)+'</script><script type=module>'+js.outputFiles[0].text+'</script>')
  const p=spawn(process.env.CHROME||'chromium',['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--window-size=390,844','--enable-logging=stderr','--user-data-dir='+join(dir,'profile'),pathToFileURL(file).href])
  const timer=setTimeout(()=>p.kill(),240000)
  let ok=false
  try {
    for await(const line of createInterface({input:p.stderr})){
      if(line.includes('CAMERA PASS ')){console.log(line.slice(0,600));ok=true;break}
      if(line.includes('CAMERA FAIL ')||line.includes('Uncaught ')){console.error(line.slice(0,600));break}
    }
  } finally{clearTimeout(timer);p.kill()}
  if(!ok)throw Error('Camera test did not pass')
}finally{rmSync(dir,{recursive:true,force:true,maxRetries:4})}
