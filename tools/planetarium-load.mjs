// Compare the built, baked city buildings, not the unmerged authoring meshes.
// Two independent cold Chromium processes, no WebGL context. This measures
// CPU scene setup, vertex+index buffers and renderable groups, *not* FPS.
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
const [base,browser]=process.argv.slice(2);
if(!base||!browser)throw Error('supply clean base checkout with installed deps, then chromium path')
const temp=mkdtempSync(join(tmpdir(),'mw73-load-')),data={}
for(const [k,dir] of [['baseline',resolve(base)],['candidate',process.cwd()]]){
 const code=(await build({stdin:{resolveDir:dir,contents:`
 import * as T from 'three';import {blocks} from './src/blocks.js';
 const s=new T.Scene(),t=performance.now(),sky=[new T.Texture(),new T.Texture()];blocks(s,sky);
 const b={cpuConstructionMs:Math.round(performance.now()-t),meshes:0,triangles:0,attributeBytes:0,observatoryAlphaPanels:0,alphaOutsideOpaqueBatch:true},unique=new Set();
 s.traverse(o=>{if(!o.isMesh)return;b.meshes++;if(o.name==='observatory-guard-glass'){b.observatoryAlphaPanels++;b.alphaOutsideOpaqueBatch&&=o.material.transparent&&o.material.opacity<=.2&&!o.material.depthWrite&&!o.castShadow};const g=o.geometry;b.triangles+=(g.index?g.index.count:g.attributes.position.count)/3;for(const x of [...Object.values(g.attributes),g.index].filter(Boolean)){const a=x.array?.buffer;if(a&&!unique.has(a)){unique.add(a);b.attributeBytes+=a.byteLength}}});
 document.body.textContent='METRICS '+JSON.stringify(b)`},bundle:true,minify:true,format:'iife',write:false})).outputFiles[0].text
 const p=join(temp,k+'.html');writeFileSync(p,'<body><script>'+code.replaceAll('</script','<\\/script')+'</script></body>')
 const r=spawnSync('python',['tools/planetarium-load-browser.py',browser,p],{timeout:180000,maxBuffer:10e6,encoding:'utf8'})
 const m=r.stdout?.match(/METRICS (\{[^}]+\})/);if(!m)throw Error((r.stderr||r.error?.message||'Missing metrics').slice(-1800));data[k]=JSON.parse(m[1])
}
if(data.candidate.observatoryAlphaPanels!==66||!data.candidate.alphaOutsideOpaqueBatch)throw Error('Observatory glass was not in the actual alpha pass');
data.context='Same Chromium '+(spawnSync(browser,['--version'],{encoding:'utf8'}).stdout||'').trim()+' on the same Dot machine; CPU buildings-only; cold single samples under other CPU load; no FPS claim.'
for(const k of ['meshes','triangles','attributeBytes']){data.delta??={};data.delta[k]=data.candidate[k]-data.baseline[k]}
mkdirSync('docs/evidence/minsk-planetarium',{recursive:true})
writeFileSync('docs/evidence/minsk-planetarium/load.json',JSON.stringify(data,null,2)+'\n')
console.log(data);rmSync(temp,{recursive:true,force:true,maxRetries:3})
