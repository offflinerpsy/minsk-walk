// Compare true scene planting against the ground colour map before it receives
// shadows. A separate canvas sampling oracle: no polygons or turfMask inside it.
import {build} from 'esbuild'
import {spawn,spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
// Measure the whole mapped deck, not only the separate landing test below.
if(process.argv.includes('--full-span')){
 const worker=new URL('green-light-r2-sources.mjs',import.meta.url),probe=new URL('green-light-r2-bridge-probe.js',import.meta.url)
 const p=spawnSync(process.execPath,[worker.pathname,probe.pathname,process.cwd()],{encoding:'utf8',env:{...process.env,CANVAS_BACKEND:'swift'},maxBuffer:4e6})
 if(p.status!==0)throw Error(p.stderr||'span oracle failed')
 const r=JSON.parse(p.stdout);console.log(JSON.stringify(r,null,2))
 if(r.length<52.9||r.width!==4.8||r.tracks.length!==6||r.matchedTarget.length||r.stamps.atlas||r.stamps.near||r.tracks.some(t=>t.samples<21200||t.trunkHits||t.blocked||t.supportMismatch||t.edgeCross))process.exit(2)
 process.exit(0)
}
const source=`
 import {drawMap} from './src/map.js'
 import {city,walkStep,surface,houseAt,islandSpan,spanWidth} from './src/geo.js'
 import {railAxis} from './src/oldTownRails.js'
 const trees=drawMap(true).planted
 const roads=city.roads.filter(([k,w,b])=>b&&k===0)
 const fences=[]
 for(const [k,w,b,p,,,,id] of roads){
   const pp=railAxis(p,id)
   for(let i=2;i<pp.length;i+=2){
    const dx=pp[i]-pp[i-2],dz=pp[i+1]-pp[i-1],l=Math.hypot(dx,dz);if(!l)continue
    for(const side of [-1,1]){
      const offset=p===islandSpan[3]?(spanWidth/2-.07):w/2
      const ox=side*dz/l*offset,oz=-side*dx/l*offset
      fences.push([pp[i-2]+ox,pp[i-1]+oz,pp[i]+ox,pp[i+1]+oz])
    }
   }
 }
 const dist=(x,z,[a,b,c,d])=>{const u=c-a,v=d-b,t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));return Math.hypot(x-a-t*u,z-b-t*v)}
 const lines=[
  ['curb',[47.5,769],[52.5,765]], ['canopy',[170.7,749.2],[167.3,744.8]],
  ['shore',[-148,-91],[-154,-105]], ['alley',[-158,-126],[-156,-134]],
  ['island',[-125,-312],[-128.3,-314]], ['span-landing',[-120.9,-313.3],[-124.7,-314.6]]
 ]
 const rows=lines.map(([id,a,b])=>{
  let rootGap=Infinity,railGap=Infinity,inside=0,blocked=0
  for(const dir of [1,-1]){let prev=dir===1?a:b
   for(let j=0;j<=100;j++){let t=dir===1?j/100:1-j/100,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
    if(houseAt(x,z))inside++
    if(walkStep(...prev,surface(...prev),x,z)===null)blocked++
    prev=[x,z]
    for(const [tx,tz,h] of trees){rootGap=Math.min(rootGap,Math.hypot(x-tx,z-tz)-.025*h-.08)}
    for(const wall of fences)railGap=Math.min(railGap,dist(x,z,wall)-.115)
   }
  }
  return {id,rootGap,railGap,inside,blocked,probes:202}
 })
 console.log('CLEAR '+JSON.stringify({rows,scope:'conservative trunk envelope .025*h+.08 m; model rails minus 0.115 m, two directions; not a guard against deliberate off-route penetration'}))
`
const dest=fs.mkdtempSync(join(tmpdir(),'mw82-clear-'))
try{
 const js=(await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'esm',minify:true})).outputFiles[0].text
 fs.writeFileSync(join(dest,'beds.html'),'<script type=module>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
 const proc=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking','--user-data-dir='+join(dest,'profile'),'--enable-logging=stderr',pathToFileURL(join(dest,'beds.html')).href])
 const timer=setTimeout(()=>proc.kill(),60000);let data
 for await(const line of createInterface({input:proc.stderr})){
  const m=line.match(/"CLEAR (\{.*\})", source/);if(m){data=JSON.parse(m[1]);proc.kill();break}
 }
 clearTimeout(timer);if(!data)throw Error('no evidence');console.log(JSON.stringify(data,null,2))
 if(data.rows.some(k=>k.rootGap<=0||k.railGap<=0||k.inside||k.blocked))process.exitCode=2
}finally{fs.rmSync(dest,{recursive:true,force:true})}
