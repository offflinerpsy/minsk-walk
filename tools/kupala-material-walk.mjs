// Same 3D city and tile materials, one continuous camera path and no overlays/audio.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { crossingWalk as walk } from '../src/trail.js'
import { crossingOccupancy, signals } from '../src/additions/kupala-crossing-logic.js'
import { fingerprint } from './kupala-input-fingerprint.mjs'
const tmp=mkdtempSync(join(tmpdir(),'mw75-matwalk-')),out='docs/evidence/kupala-crossing/material-walk';
const count=65,fps=12,meters0=walk.marks[4]-2.55,meters1=walk.marks[8]+8.9,v=1.7,sceneInputs=fingerprint();
const plan=[];
for(let i=0;i<count;i++){
 const d=meters0+(meters1-meters0)*i/(count-1),t=6.6+(d-meters0)/v,p=walk.sample(d),a=walk.sample(Math.min(walk.length,d+4.4));
 assert.ok(!signals(t).car||!crossingOccupancy(...p),'frame in traffic phase');
 plan.push({id:'walk-'+String(i).padStart(3,'0'),pose:[...p,1.77,...a,.16],air:false,sceneSeconds:t,distanceM:d});
}
assert.ok(signals(6.6+(walk.marks[4]-meters0)/v).enter)
const minDelta=plan.slice(1).map((r,i)=>Math.hypot(r.pose[0]-plan[i].pose[0],r.pose[1]-plan[i].pose[1]));
assert.ok(Math.min(...minDelta)>.4&&Math.max(...minDelta)<.65)
const es=await build({stdin:{resolveDir:process.cwd(),contents:`
 import {startWorld} from './src/world.js';
 const w=startWorld(document.createElement('canvas'),()=>{},null,true);
 await w.renderFrames(${JSON.stringify(plan)},true,0);
 console.log('KUPALA_WALK_COMPLETE');`},plugins:[{name:'offline-video-resolution',setup(b){
 b.onLoad({filter:/src\/world\.js$/},a=>{
  const s=readFileSync(a.path,'utf8');assert.equal(s.split('offline ? 1280').length,2);assert.equal(s.split('offline ? 800').length,2);
  return{contents:s.replace('offline ? 1280','offline ? 576').replace('offline ? 800','offline ? 360'),loader:'js'};
 })
}}],bundle:true,format:'esm',minify:true,write:false});
const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(k=>[k,'data:image/jpeg;base64,'+readFileSync('public/'+k).toString('base64')]));
writeFileSync(join(tmp,'draw.html'),'<meta charset="utf-8"><script type="module">const ASSETS='+JSON.stringify(assets)+';'+es.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
if(process.env.MW75_COMPILE_ONLY==='1'){console.log('Prepared',plan.length,'ordered product scene frames');rmSync(tmp,{recursive:true,force:true});process.exit(0)}
const chrome=process.argv[2]??'chromium';
const cp=spawn(chrome,['--headless','--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-watchdog','--disable-background-networking','--no-first-run','--enable-logging=stderr','--user-data-dir='+join(tmp,'profile'),'file://'+join(tmp,'draw.html')]);
const timer=setTimeout(()=>cp.kill(),900000);
try{
 let images=0,complete=false;
 for await(const line of createInterface({input:cp.stderr})){
  const m=line.match(/FRAME walk-(\d{3}) data:image\/webp;base64,([a-zA-Z0-9+/=]+)/)
  if(m){assert.equal(+m[1],images);writeFileSync(join(tmp,m[1]+'.webp'),Buffer.from(m[2],'base64'));images++;if(images%10===0)console.log(images,'of',count,'full city frames')}
  else if(line.includes('KUPALA_WALK_COMPLETE')){complete=true;break}
  else if(line.includes('Shader Error')||line.includes('Uncaught'))throw Error(line.slice(0,350))
 }
 assert.ok(complete&&images===count);
 assert.equal(fingerprint().sha256,sceneInputs.sha256,'scene changed');
 mkdirSync(out,{recursive:true});
 const mp4=out+'/asphalt-to-park.mp4';
 const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',join(tmp,'%03d.webp'),'-map','0:v:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','21','-movflags','+faststart',mp4],{stdio:'inherit'});
 assert.equal(r.status,0);
 const probe=JSON.parse(spawnSync('ffprobe',['-v','quiet','-show_entries','stream=codec_type,width,height,nb_frames,duration','-of','json',mp4],{encoding:'utf8'}).stdout).streams;
 assert.equal(probe.length,1);assert.equal(probe[0].codec_type,'video');assert.equal(+probe[0].nb_frames,count);
 const milestones=[0,8,28,48,count-1];
 for(const i of milestones)writeFileSync(out+'/frame-'+String(i).padStart(3,'0')+'.webp',readFileSync(join(tmp,String(i).padStart(3,'0')+'.webp')));
 writeFileSync(out+'/check.json',JSON.stringify({fingerprint:sceneInputs,uninterrupted:true,noTitles:true,noAudio:true,sceneClock:[plan[0].sceneSeconds,plan.at(-1).sceneSeconds],modelWalkSpeedMps:v,frameTravelM:[Math.min(...minDelta),Math.max(...minDelta)],fps,probe:probe[0],sha256:createHash('sha256').update(readFileSync(mp4)).digest('hex'),frames:plan,milestones:milestones.map(i=>({index:i,time:i/fps,metres:plan[i].distanceM}))},null,2)+'\n');
 console.log(probe[0],mp4);
}finally{clearTimeout(timer);cp.kill();await new Promise(r=>setTimeout(r,300));rmSync(tmp,{recursive:true,force:true,maxRetries:5})}
