// Evaluate the actual deterministic vegetation drawn by the cartography canvas.
// The roof cone is a conservative analytical screen, not a claim that every leaf is opaque.
import {build} from 'esbuild';import {spawnSync} from 'node:child_process';import{mkdtempSync,writeFileSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';
const dir=mkdtempSync(join(tmpdir(),'mw75-canopy-')),out=join(dir,'index.html');try{
const code=(await build({stdin:{resolveDir:process.cwd(),contents:`
import {drawMap}from './src/map.js';import {path} from './src/additions/kupala-crossing-logic.js';import {ground}from './src/geo.js';
const {planted}=drawMap(true),p=path.at(-1),q=[710.51,326.257];function nearest(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l));return [Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz),t]}
const near=planted.map(([x,z,h])=>{const c=Math.min(...path.slice(1).map((v,i)=>nearest(x,z,path[i],v)[0])),[d,t]=nearest(x,z,p,q);return {x,z,h,distanceToTrail:c,distanceRoofSightline:d,lineFraction:t,sightHeight:ground(...p)+1.77+t*(ground(...q)+18-ground(...p)-1.77),top:ground(x,z)+h}}).filter(v=>v.distanceToTrail<40||v.distanceRoofSightline<6);
const trees=near.filter(v=>v.distanceToTrail<3).sort((a,b)=>a.distanceToTrail-b.distanceToTrail),sight=near.filter(v=>v.lineFraction>.01&&v.lineFraction<.98&&v.distanceRoofSightline<4&&v.top>=v.sightHeight);document.body.textContent='VEGETATION '+JSON.stringify({trees,sight,nearbyVegetation:near.filter(v=>v.distanceToTrail<40).sort((a,b)=>a.distanceToTrail-b.distanceToTrail).slice(0,6),allTrees:planted.length})`},bundle:true,minify:true,write:false,format:'iife'})).outputFiles[0].text;writeFileSync(out,'<body><script>'+code.replaceAll('</script','<\\/script')+'</script></body>');
const r=spawnSync('python',['tools/kupala-crossing-load-browser.py',process.argv[2],out],{encoding:'utf8',maxBuffer:1e6,timeout:90000});if(r.status!==0)throw Error(r.stderr);
const j=JSON.parse(r.stdout.split('VEGETATION ')[1]);console.log(JSON.stringify(j,null,2));}finally{rmSync(dir,{recursive:true,force:true})}
