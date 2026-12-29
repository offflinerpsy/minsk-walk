import {build}from'esbuild';import{readFileSync,writeFileSync,mkdtempSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join,dirname}from'node:path';import{spawn}from'node:child_process';import{createInterface}from'node:readline'
const d=mkdtempSync(join(tmpdir(),'mw74-plant-')),src=readFileSync('src/map.js','utf8'),mark='if (!wheelCanopyOverlap(x,z,h)) add(x,z,h)';
if(!src.includes(mark))throw Error('Planting rule not found')
const code=`import{drawMap}from'./src/map.js';import{localAt,wheelCanopyOverlap}from'./src/wheelGround.js';import{gorkyWheelWalk as w}from'./src/trail.js';window.rejected=[];const {planted}=drawMap(true);
const near=planted.filter(([x,z,h])=>Math.hypot(x-1138.09482,z-401.73735)<100),remain=near.filter(p=>wheelCanopyOverlap(...p));let min=Infinity,occupied=0,feet=[];
for(let k=0;k<=4000;k++){let d=w.length*k/4000,[x,z]=w.sample(d),a=w.sample(d-.05),b=w.sample(d+.05),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
 for(const y of [0,.35,-.35]){const xx=x+y*dz/l,zz=z-y*dx/l;let n=Math.min(...near.map(([u,v,h])=>Math.hypot(u-xx,v-zz)));if(n<.42)occupied++;min=Math.min(min,n)}
}
console.log('PLANTING '+JSON.stringify({mechanicalEnvelopeOccupied:remain,excludedProposals:window.rejected,within100m:near.length,publicPathChecks:12003,within042mOfTreeCenter:occupied,nearestCenterM:min}));`
const buildOut=await build({stdin:{resolveDir:process.cwd(),contents:code},bundle:true,write:false,minify:true,format:'esm',plugins:[{name:'log-candidates-without-changing-selection',setup(b){b.onLoad({filter:/\/src\/map\.js$/},a=>({contents:src.replace(mark,mark+';else window.rejected.push([x,z,h])'),resolveDir:dirname(a.path),loader:'js'}))}}]})
writeFileSync(join(d,'test.html'),'<script type=module>'+buildOut.outputFiles[0].text+'</script>');const c=spawn(process.env.CHROME||'chromium',['--no-sandbox','--headless','--disable-gpu','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking','--enable-logging=stderr','--user-data-dir='+join(d,'profile'),'file://'+join(d,'test.html')]);let ok=false;const timeout=setTimeout(()=>c.kill(),150000)
for await(const line of createInterface({input:c.stderr})){const m=line.match(/PLANTING (\{.*\})", source:/);if(m){const r=JSON.parse(m[1]);ok=!r.mechanicalEnvelopeOccupied.length&&!r.within042mOfTreeCenter;console.log(JSON.stringify(r,null,2));c.kill();break}if(line.includes('CONSOLE'))console.log(line.slice(0,320))}
clearTimeout(timeout);rmSync(d,{recursive:true,force:true,maxRetries:4});if(!ok)process.exitCode=1
