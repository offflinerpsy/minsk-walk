// Unpinned, continuously interpolated eye-level camera paths in the real world renderer.
// Offline deterministic render (10 snapshots/s for playback), not a hardware FPS test.
// Do not count frames from this receipt as performance samples. No screenshots are repeated.
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const source=readFileSync(new URL('green-light-check.mjs',import.meta.url),'utf8')
const start=source.indexOf(' for (let h=0;h<3;h++)'),end=source.indexOf(" console.log('PROBEDONE')",start)
if(start<0||end<0)throw Error('base harness changed')
const scenes=` const films=[{i:2,mode:1,id:'trinity-edge-dusk',steps:25,frac:.54}]
 for(const shot of films){
   world.light(shot.mode)
   const q=poses[shot.i]
   for(let i=0;i<shot.steps;i++){
     const k=i/(shot.steps-1)*shot.frac
     // Time of day is constant within a continuous shot. No pin, UI, cuts, zoom or LUT.
     const p=q.p.map((x,j)=>x+k*(q.d[j]-x))
     const slug=shot.id+'-'+String(i).padStart(3,'0')
     const sample=measure(p,slug)
     console.log('FILMFRAME '+JSON.stringify({slug,p,draws:sample.calls,triangles:sample.tris}))
     await new Promise(r=>setTimeout(r,0))
   }
 }`
const transformed=(source.slice(0,start)+scenes+'\n'+source.slice(end))
 .replace('const m=line.match(', "if(line.includes('FILMFRAME ')){const k=line.match(/FILMFRAME (\\{.*?\\})\", source/);if(k)console.log(k[1]);continue}\n const m=line.match(")
 .replace("!metadata||laps.length!==rounds+1","!metadata")
 .replace('world.update(frame+=16.67)','world.update(frame+=16.67)') // fixed step for shadows, independent from SwiftShader wall time
const copy=new URL('.film-green-'+process.pid+'.mjs',import.meta.url)
writeFileSync(copy,transformed);try{await import(copy)}finally{unlinkSync(fileURLToPath(copy))}
