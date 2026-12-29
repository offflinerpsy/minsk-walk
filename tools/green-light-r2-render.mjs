// Replays a true world camera; no UI, labels, invented frames, post-lighting or upscaling.
// Usage: CHROME=... node tools/green-light-r2-render.mjs 390 qaDir /absolute/repo [motion|still]
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const project=resolve(process.argv[4]||'.'),motion=process.argv[5]==='motion'
const source=readFileSync(new URL('green-light-check.mjs',import.meta.url),'utf8')
const start=source.indexOf(' for (let h=0;h<3;h++)'),end=source.indexOf(" console.log('PROBEDONE')",start)
if(start<0||end<0)throw Error('native renderer probe structure changed')
async function record(){
 const A=[-114.9,-168.7],B=[-114.77797731843249,-159.70082723439631]
 // Begin looking *at* the nearby 10.87 m crown, then ease to the lantern/kerb (and retrace). No off-path jump.
 const cam=k=>{const x=A[0]+k*(B[0]-A[0]),z=A[1]+k*(B[1]-A[1]),s=k*k*(3-2*k),yaw=-1.89+2.03*s
  return [x,z,1.77,x+10*Math.sin(yaw),z+10*Math.cos(yaw),6.0-5.65*s]}

 const eye=[['island',[-125,-312,1.77,-71,-297,3]],['shore',[-68.4,-295.5,1.77,-114.1,-310.5,2.2]],['canopy',cam(0)],['lit',cam(1)]]
 const frames=[]
 for(const [h,phase] of ['day','dusk','night'].entries()){
   world.light(h)
   for(const [label,p] of eye){const slug=label+'-'+phase;const sample=measure(p,slug);frames.push({slug,p,...sample})}
   if(motion && h===1){
    // Same fixed heading on the return; deliberately back away without a cut.
    const n=18
    for(let k=0;k<=n*2;k++){
      const t=Math.min(k,2*n-k)/n,p=cam(t),slug='walk-'+String(k).padStart(2,'0')
      const sample=measure(p,slug);frames.push({slug,p,...sample})
      await new Promise(r=>setTimeout(r,0))
    }
   }
 }
 console.log('MOTIONLOG '+JSON.stringify(frames))
}
const body=record.toString().replace(/^async function record\(\)\s*\{/,'').replace(/\}\s*$/,'')
const copy=new URL('.r2-render-'+process.pid+'.mjs',import.meta.url)
let s=source.slice(0,start)+body+'\n'+source.slice(end)
s=s.replace('const rounds=Number(process.env.ROUNDS||10)','const rounds=0')
 .replace('const poses=[','const motion='+motion+';\nconst project='+JSON.stringify(project)+';\nconst poses=[')
 .replace('rounds=\${rounds};','rounds=\${rounds},motion=\${motion};')
 .replace('resolveDir:process.cwd()','resolveDir:project').replace("read('public/'+k)","read(join(project,'public',k))")
 .replace('!metadata||laps.length!==rounds+1','!metadata')
 .replace('clearTimeout(timer);rmSync(work,{recursive:true,force:true})',"clearTimeout(timer);if(proc.exitCode===null&&!proc.signalCode)await new Promise(r=>proc.once('exit',r));rmSync(work,{recursive:true,force:true,maxRetries:6,retryDelay:160})")
 .replace(' const m=line.match(', " const extra=line.match(/MOTIONLOG (\\[.*?\\])\", source/); if(extra){write(join(out,'frames.json'),JSON.stringify(JSON.parse(extra[1]),null,2)+'\\n');continue}\n const m=line.match(")
 // Template's initial camera is left untouched to freeze the exact reference lighting + time sequence.
writeFileSync(copy,s);try{await import(copy)}finally{unlinkSync(fileURLToPath(copy))}
