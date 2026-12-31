// Asset/instance inspector: tests the actual scene's generated instance matrices without a GPU.
import {build} from 'esbuild'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
const tmp=mkdtempSync(join(tmpdir(),'mw72-tree-'))
const code=`
import * as T from 'three';import{drawMap}from'./src/map.js';import{groves}from'./src/trees.js';import{gorkyAlleys as walk}from'./src/trail.js';import{alleyClear,alleyBlocked,inAlleySector}from'./src/parkAlleys.js';
const {planted}=drawMap(true),scene=new T.Scene(),tick=groves(scene,planted),mat=new T.Matrix4();
const centers=[[962.77,51.1],[981.1,93.2],[1038.79,181.05],[1069.9,202.3],[1081.4,248.8],[1109.7,423.6]];
const samples=[];
for(const [x,z] of centers){
 const p={x,z};tick(0,p);
 function inspect(dx=0,dz=0){const rows=new Map();for(const mesh of scene.children){
 if(!mesh.isInstancedMesh||mesh.material.customProgramCacheKey?.()!=='tree-trunk')continue;
 for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,mat);const xx=mat.elements[12],zz=mat.elements[14];if(Math.hypot(xx-x,zz-z)>23)continue;
 rows.set(xx+','+zz,[...mat.elements,Number(mesh.castShadow),Number(!!mesh.customDepthMaterial)]);}
 }return rows}
 const a=inspect(),sample={x,z,nearTrunks:a.size,missing:0,changed:0,notCasting:0,ghost:0,outsideSector:0};
 for(const [xx,zz] of [[x,z],[x+8,z-3],[x+18,z+5],[x,z]]){
   tick(3.2,{x:xx,z:zz});const b=inspect();for(const [k,j] of a){const v=b.get(k);if(!v)sample.missing++;else if(String(v)!==String(j))sample.changed++;if(!j[16]||!j[17])sample.notCasting++;
   const [u,vv]=k.split(',').map(Number);if(!inAlleySector(u,vv))sample.outsideSector++;else if(!alleyBlocked(u,vv))sample.ghost++;}
 }samples.push(sample)
}
let occupied=0,checks=0;for(let k=0;k<=4000;k++){const d=walk.length*k/4000,[x,z]=walk.sample(d),a=walk.sample(d-.012),b=walk.sample(d+.012),u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v)||1;for(const y of [0,-.35,.35]){checks++;if(alleyBlocked(x+y*v/l,z-y*u/l))occupied++}}
console.log('GROVE '+JSON.stringify({fullRouteWithActualTrees:{checks,occupied},renderer:'isolated production tree builder; no GPU or fake trees',samples}));
`
const out=await build({stdin:{resolveDir:process.cwd(),contents:code},bundle:true,minify:true,format:'esm',write:false})
writeFileSync(join(tmp,'test.html'),'<body><script>onerror=(e)=>console.error(e);onunhandledrejection=e=>console.error(e.reason)</script><script type="module">'+out.outputFiles[0].text+'</script>')
const c=spawn(process.env.CHROME||'chromium',['--no-sandbox','--headless','--disable-gpu','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking','--enable-logging=stderr','--user-data-dir='+join(tmp,'profile'),'file://'+join(tmp,'test.html')]);let ok=false
const timeout=setTimeout(()=>c.kill(),100000)
for await(const l of createInterface({input:c.stderr})){const m=l.match(/GROVE (\{.*\})", source:/);if(m){const data=JSON.parse(m[1]);console.log(JSON.stringify(data,null,2));ok=!data.fullRouteWithActualTrees.occupied&&data.samples.every(s=>s.nearTrunks>1&&!s.missing&&!s.changed&&!s.notCasting&&!s.ghost);c.kill();break}if(l.includes('CONSOLE'))console.log(l.slice(0,340))}
clearTimeout(timeout);rmSync(tmp,{recursive:true,force:true,maxRetries:3});if(!ok)process.exitCode=1
