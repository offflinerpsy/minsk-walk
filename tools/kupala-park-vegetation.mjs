// Sample the actual seeded Canvas2D terrain and tree populations. No WebGL or Internet needed.
import {build} from 'esbuild'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
const dir=mkdtempSync(join(tmpdir(),'mw76-tree-')), target=join(dir,'check.html')
try {
const module=await build({stdin:{resolveDir:process.cwd(),contents:`
import {drawMap} from './src/map.js';import {R,ground} from './src/geo.js';import {pointSeg} from './src/kupalaParkLayout.js';
import {tracks} from './src/trail.js';import {visitFor} from './src/visitData.js';
const tree=drawMap(true),path=tracks.find(t=>t.key==='kupala-park'),v=visitFor('kupala-park')
const trees=tree.planted.filter(([x,z])=>x>430&&x<712&&z>-95&&z<260)
let minimum=Infinity, where=null;for(const [x,z,h] of trees){let d=Math.min(...path.path.slice(1).map((b,i)=>pointSeg(x,z,path.path[i],b)));if(d<minimum){minimum=d;where=[x,z,h]}}
const viewRays=v.views.map(({pose:[x,z,h,a,b,hh]},i)=>{
 const ux=a-x,uz=b-z,L=Math.hypot(ux,uz),obs=[];for(const [tx,tz,H] of trees){
  const t=((tx-x)*ux+(tz-z)*uz)/(L*L);if(t<=0||t>=1)continue;
  const dst=Math.hypot(tx-x-t*ux,tz-z-t*uz), y=ground(x,z)+h+t*(ground(a,b)+hh-ground(x,z)-h);
  if(dst<.48 && y<ground(tx,tz)+H*.69)obs.push({trunk:[tx,tz,H],t,axisOffsetM:dst})
 }
 return {view:i+1,solidTrunkCandidates:obs}
})
const colors=[];const tex=tree.image.getContext('2d'),S=tex.canvas.width/(R*2)
for(let d=0;d<=path.length;d+=5){const [x,z]=path.sample(d), rgb=[...tex.getImageData(Math.floor((R+x)*S),Math.floor((R+z)*S),1,1).data].slice(0,3)
 colors.push([Math.round(d),...rgb])}
const result={method:'Deterministic Canvas2D scene; trunk-centre safety envelope and upper-height proxy, not alpha-tested foliage visibility or lux measurement. RGB samples from baked ground, not the final lit screen.',treesInEnvelope:trees.length,closestTrunkToWalkM:minimum,closestXYZHeight:where,viewRays,bakedGroundRGBevery5m:colors};document.getElementById('result').textContent=JSON.stringify(result)
`},format:'iife',bundle:true,minify:true,write:false})
writeFileSync(target,'<!doctype html><meta charset=utf-8><pre id=result></pre><script>'+module.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
const code=`import sys,json;from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=sys.argv[1],args=['--disable-webgl','--disable-gpu','--disable-background-networking','--no-sandbox','--disable-dev-shm-usage']);q=b.new_page();q.goto('file://'+sys.argv[2],timeout=180000);v=json.loads(q.locator('#result').inner_text());print(json.dumps(v,indent=2));b.close()
`
const r=spawnSync('python3',['-c',code,process.env.CHROME||'chromium',target],{encoding:'utf8'});if (r.status!==0)throw Error(r.stderr)
process.stdout.write(r.stdout)
}finally{rmSync(dir,{recursive:true,force:true})}
