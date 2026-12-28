// Local QA harness; uses the same unmodified runtime controller and scene as the build.
// node docs/qa-48/rail-camera.mjs /tmp/rail-check.html
import {build} from 'esbuild'
import {readFileSync, writeFileSync} from 'node:fs'
const src=await build({stdin:{resolveDir:process.cwd(),contents:`
import {startWorld} from './src/world.js';
import {spanPoint,lengthOfSpan as L,surface,deckAt} from './src/geo.js';
let frames=0; const w=startWorld(document.getElementById('world'),()=>{frames++},()=>{window.loaded=true});
const a=spanPoint(0),b=spanPoint(L),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
window.captureRail=async (end,sign,phase)=>{
 const dir=end==='mainland'?1:-1, s=end==='mainland'?5:L-5, at=spanPoint(s),
  heading=Math.atan2(-dir*dx,-dir*dz);
 w.walkAt({x:at[0],z:at[1],heading,pitch:-.135});
 w.light(phase);
 // Face the crest; step strictly sideways from the centre to the rail, then
 // keep applying pressure. Actual translate() includes its X then Z slide.
 const local=()=>{const p=w.camera.position;return {s:(p.x-a[0])*dx+(p.z-a[1])*dz,w:-(p.x-a[0])*dz+(p.z-a[1])*dx,foot:p.y-1.77,x:p.x,z:p.z}};
 const samples=[]; let maxGap=0;
 for(let i=0;i<42;i++){w.translate(.08*sign*dir,0,0);const p=local();samples.push(p);
 if(Math.abs(p.w)>2.20001)throw Error('outside rail '+JSON.stringify(p));maxGap=Math.max(maxGap, Math.abs(p.foot-deckAt(p.s/L)))}
 const last=samples.at(-1);if(Math.abs(last.w)<2.12||last.w*sign<0||maxGap>.00001)throw Error('invalid pressure end: '+JSON.stringify(last));
 const f=frames;while(frames<f+2)await new Promise(requestAnimationFrame);
 return {end,sign,phase,step:.08,steps:samples.length,startS:s,last,maxFootToDeckDelta:maxGap,netLongitudinalSlide:last.s-s,drawFrames:frames-f}
}
`},bundle:true,format:'esm',minify:true,write:false})
const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(f=>[f,'data:image/jpeg;base64,'+readFileSync('public/'+f).toString('base64')]))
writeFileSync(process.argv[2], '<!doctype html><meta charset="utf-8"><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas id="world"></canvas><script type="module">const ASSETS='+JSON.stringify(assets)+';'+src.outputFiles[0].text+'</script>')
