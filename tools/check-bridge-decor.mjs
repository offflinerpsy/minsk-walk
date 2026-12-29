// Audit the actual landscape instance matrices. Chromium uses the same
// accelerated Canvas2D rasterization as the final screenshot runs; this tool
// doesn't initialize a 3D renderer or capture synthetic screenshots.
import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const code=`
import * as T from 'three'
import {landscape} from './src/landscape.js'
import {bridgeDeckPlant} from './src/routeDecor.js'
import {drawMap} from './src/map.js'
const exact=[-111.88287511467934,-309.5739919692278,13.925299355760217]
const camera={x:-107.21853,z:-308.70139},scene=new T.Scene(),layer=landscape(scene);
const source=drawMap(true).planted.filter(v=>bridgeDeckPlant(...v));
function audit(enabled){
 layer.tick(0,camera,false,enabled);scene.updateMatrixWorld(true)
 const m=new T.Matrix4(), log=[], removed=[], inspect=[...scene.children].filter(m=>m.isInstancedMesh && m.material.customProgramCacheKey()?.startsWith('tree-'))
 for(const mesh of inspect){for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m)
  const [x,,z]=m.elements.slice(12,15)
  if(Math.hypot(x-camera.x,z-camera.z)>90) continue;
  const row=[mesh.material.customProgramCacheKey(),...m.elements];
  if(Math.hypot(x-exact[0],z-exact[1])<.001)removed.push(row);else log.push(row)
 }}
 return {matches:removed,count:log.length,fingerprint:JSON.stringify(log.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))}
}
const old=audit(false),fixed=audit(true),restored=audit(false)
console.log('BRIDGE_INSTANCE_AUDIT '+JSON.stringify({
 source,count:source.length,old:old.matches,fixed:fixed.matches,restored:restored.matches,
 counts:[old.count,fixed.count,restored.count],
 neighborsUnchanged:old.fingerprint===fixed.fingerprint&&old.fingerprint===restored.fingerprint
}))
`;
const {outputFiles:[file]}=await build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})
const tmp=mkdtempSync(join(tmpdir(),'mw81-bridge-decor-')),html=join(tmp,'index.html')
writeFileSync(html,'<!doctype html><meta charset=utf-8><body><script>'+file.text.replace(/<\/script/gi,'<\\/script')+'</script>')
const browser=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox','--enable-logging=stderr','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--user-data-dir='+tmp+'/profile',pathToFileURL(html).href])
const timeout=setTimeout(()=>browser.kill(),240000)
let receipt
try {
 for await(const line of createInterface({input:browser.stderr})){
  if(line.includes('Uncaught'))throw Error(line.slice(0,500))
  const result=line.match(/"BRIDGE_INSTANCE_AUDIT (.+)", source:/)
  if(result){receipt=JSON.parse(result[1]);break}
 }
}finally{
 clearTimeout(timeout);if(browser.exitCode===null&&!browser.signalCode){browser.kill();await new Promise(resolve=>browser.once('exit',resolve))}
 rmSync(tmp,{recursive:true,force:true,maxRetries:4})
}
if(!receipt||receipt.count!==1||receipt.old.length!==2||receipt.fixed.length!==0||JSON.stringify(receipt.old)!==JSON.stringify(receipt.restored)||!receipt.neighborsUnchanged)throw Error('Plant isolation check failed: '+JSON.stringify(receipt))
console.log(JSON.stringify(receipt,null,2))
