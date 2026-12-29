// Asset/instance inspector: tests the actual scene's generated instance matrices without a GPU.
import {build} from 'esbuild'
import {mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
const tmp=mkdtempSync(join(tmpdir(),'mw72-tree-'))
const root=resolve(process.argv[2]),candidate=existsSync(join(root,'src/parkAlleys.js'))
const code=`
import * as T from 'three';import{landscape}from'./src/landscape.js';import{blocks}from'./src/blocks.js';import{ground}from'./src/geo.js';
${candidate?"import{installGorky}from'./src/additions/gorky-park-gates.js';":""}
const started=performance.now(),scene=new T.Scene(),park=landscape(scene),sky=[new T.Texture(),new T.Texture()];
blocks(scene,sky); ${candidate?'installGorky(scene,ground,{riverSpan:false});':''}
const built=performance.now(),orientations=[];
for(const [x,z] of [[1038.79,181.05],[1081.4,248.8]]){
 let start=performance.now();park.tick(4.2,new T.Vector3(x,ground(x,z)+1.77,z),false);const coldTick=performance.now()-start;
 let count=0,tris=0,shadow=0,bytes=0,unique=new Set();scene.traverse(o=>{if(!o.isMesh)return;count++;const g=o.geometry,n=o.isInstancedMesh?o.count:1;tris+=n*(g.index?.count??g.attributes.position.count)/3;if(o.castShadow)shadow++;for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor].filter(Boolean)){const b=a.array?.buffer;if(b&&!unique.has(b)){bytes+=b.byteLength;unique.add(b)}}});
 let ts=[];for(let i=0;i<8;i++){const t=performance.now();park.tick(4.4+i*.1,new T.Vector3(x+.002*i,ground(x,z)+1.77,z),false);ts.push(performance.now()-t)}
 orientations.push({x,z,meshes:count,instancedTriangles:Math.round(tris),shadowCasterMeshes:shadow,uniqueAttributeBytes:bytes,coldTickMs:coldTick,warmTickMs:ts})
}
console.log('METRICS '+JSON.stringify({sceneConstructionMs:built-started,ua:navigator.userAgent,orientations}));
`
const out=await build({stdin:{resolveDir:root,contents:code},bundle:true,minify:true,format:'esm',write:false})
writeFileSync(join(tmp,'test.html'),'<body><script>onerror=(e)=>console.error(e);onunhandledrejection=e=>console.error(e.reason)</script><script type="module">'+out.outputFiles[0].text+'</script>')
const c=spawn(process.env.CHROME||'chromium',['--no-sandbox','--headless','--disable-gpu','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking','--enable-logging=stderr','--user-data-dir='+join(tmp,'profile'),'file://'+join(tmp,'test.html')]);let ok=false
const timeout=setTimeout(()=>c.kill(),180000)
for await(const l of createInterface({input:c.stderr})){const m=l.match(/METRICS (\{.*\})", source:/);if(m){const data=JSON.parse(m[1]);console.log(JSON.stringify(data,null,2));ok=data.orientations.length===2&&data.orientations.every(o=>o.meshes>0&&o.instancedTriangles>0);c.kill();break}if(l.includes('CONSOLE'))console.log(l.slice(0,340))}
clearTimeout(timeout);rmSync(tmp,{recursive:true,force:true,maxRetries:3});if(!ok)process.exitCode=1
