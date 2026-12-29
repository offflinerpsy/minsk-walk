// Compare true scene planting against the ground colour map before it receives
// shadows. A separate canvas sampling oracle: no polygons or turfMask inside it.
import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const source=`
 import * as T from 'three'
 import {drawMap} from './src/map.js'
 import {groves} from './src/trees.js'
 const {planted}=drawMap(true), scene=new T.Scene(),tick=groves(scene,planted), tracks=[]
 const matrix=new T.Matrix4()
 for(const [x,z] of [[167.7,742.1],[-158,-126]]){
  const pick=planted.reduce((best,p)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(best[0]-x,best[1]-z)?p:best,planted[0]);
  const [tx,tz]=pick, key=(v)=>Math.round(v*100)
  let accepted=0,maxDelta=0,near=0,far=0,initial
  for(let lap=0;lap<10;lap++) for(const off of [0,45,98,146,170,220,170,146,98,45,0]){
    tick(2+lap*.15,{x:tx+off,z:tz})
    const matching=[]
    for(const m of scene.children){
      const close=Boolean(m.customDepthMaterial&&m.material.alphaTest===0),distant=m.geometry?.type==='CylinderGeometry'
      if(!m.isInstancedMesh||(!close&&!distant))continue
      for(let n=0;n<m.count;n++){m.getMatrixAt(n,matrix);const a=matrix.elements
       if(key(a[12])===key(tx)&&key(a[14])===key(tz))matching.push({root:[a[12],a[13],a[14]],close})}
    }
    if(matching.length!==1)throw Error('expected one true trunk, got '+matching.length+' at '+tx+','+tz)
    const {root,close}=matching[0];initial??=root;maxDelta=Math.max(maxDelta,...root.map((v,i)=>Math.abs(v-initial[i])));accepted++;if(close)near++;else far++
  }
  if(!near||!far||maxDelta>1e-6)throw Error('LOD root not tested')
  tracks.push({tree:pick.slice(0,3),near,far,accepted,maxDelta})
 }
 console.log('LODRESULT '+JSON.stringify({tracks}))
`
const dest=fs.mkdtempSync(join(tmpdir(),'mw82-lod-'))
try{
 const js=(await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'esm',minify:true})).outputFiles[0].text
 fs.writeFileSync(join(dest,'beds.html'),'<script type=module>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
 const proc=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking','--user-data-dir='+join(dest,'profile'),'--enable-logging=stderr',pathToFileURL(join(dest,'beds.html')).href])
 const timer=setTimeout(()=>proc.kill(),60000);let data
 for await(const line of createInterface({input:proc.stderr})){
  const m=line.match(/"LODRESULT (\{.*\})", source/);if(m){data=JSON.parse(m[1]);proc.kill();break}
 }
 clearTimeout(timer);if(!data)throw Error('no evidence');console.log(JSON.stringify(data,null,2))

}finally{fs.rmSync(dest,{recursive:true,force:true})}
