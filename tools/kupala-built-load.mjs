import {build} from 'esbuild'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
const base=path.resolve(process.argv[2]),candidate=process.cwd(),tmp=mkdtempSync(path.join(tmpdir(),'museum-final-geo-'))
const probe=`import * as T from 'three';import {blocks} from './src/blocks.js';
const t=performance.now(),s=new T.Scene(),skies=[new T.Texture(),new T.Texture(),new T.Texture()];blocks(s,skies);let mem=new Set(),rows=[];s.traverse(o=>{if(!o.isMesh)return;let g=o.geometry;const tri=(g.index?.count??g.getAttribute('position').count)/3;rows.push(tri);for(let v of [...Object.values(g.attributes),g.index])if(v)mem.add(v.array.buffer)});document.body.textContent=JSON.stringify({meshes:rows.length,triangles:rows.reduce((a,b)=>a+b,0),typedGeometryBytes:[...mem].reduce((s,b)=>s+b.byteLength,0),preparationMs:performance.now()-t});`
let pages=[];for(let [label,folder]of [['base',base],['candidate',candidate]]){
 const b=await build({stdin:{contents:probe,resolveDir:folder},bundle:true,format:'iife',minify:true,write:false});const f=path.join(tmp,label+'.html');writeFileSync(f,'<meta charset=utf-8><body><script>'+b.outputFiles[0].text+'</script>');pages.push(pathToFileURL(f).href)
}
const cmd=`import json,sys
from playwright.sync_api import sync_playwright
out={'method':'Same Chromium executable, viewport and device, final city building scene from blocks(scene, skies); includes default OSM geometry in baseline and removal/replacement by the authored model in candidate; no GPU raster or field FPS claimed. Shared attribute buffers counted once; textures excluded.','trials':[]}
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-gpu','--disable-webgl','--disable-background-networking'])
 out['chromium']=b.version
 for i in [0,1,1,0]:
  p=b.new_page(viewport={'width':390,'height':844});p.goto(sys.argv[2+i],wait_until='load',timeout=180000);s=json.loads(p.locator('body').inner_text());out['trials'].append(dict(label=['base','candidate'][i],**s));p.close()
 b.close()
a,c=out['trials'][:2];out['delta']={k:c[k]-a[k] for k in ['meshes','triangles','typedGeometryBytes']};print(json.dumps(out,indent=2))`
const p=spawnSync('python',['-c',cmd,process.env.CHROME??'chromium',...pages],{encoding:'utf8'});if(p.status!==0)throw Error(p.stderr||String(p.status));process.stdout.write(p.stdout)
