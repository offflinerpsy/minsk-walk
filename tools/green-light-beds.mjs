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
 import {drawMap,canvas,paint} from './src/map.js'
 import {city,R,rand} from './src/geo.js'
 import {turfMask,studied} from './src/greenLight.js'
 const {planted}=drawMap(true); const mask=turfMask(city)
 const c=canvas(4096),scale=4096/(2*R);paint(c,0,0,R,true)
 const px=c.getImageData(0,0,4096,4096).data, r=rand(7403)
 const count={all:planted.length,studied:0,rootOnly:0,turf:0,samples:0,paving:0}
 for(const [x,z,h,rasterTurf] of planted){
  r();const w=.85+.23*r(),q=r(),n=q<.24?1:q<.52?2:0; r()
  if(!studied(x,z))continue
  count.studied++;const radius=h*w*[.018,.016,.021][n]/.18*1.05
  if(!rasterTurf||!mask(x,z,radius)){count.rootOnly++;continue}
  count.turf++
  for(let rings=0;rings<=3;rings++)for(let i=0;i<(rings?24:1);i++){
   const a=i*2*Math.PI/24,tx=x+Math.cos(a)*radius*rings/3,tz=z+Math.sin(a)*radius*rings/3
   const k=4*(Math.floor((tz+R)*scale)*4096+Math.floor((tx+R)*scale))
   count.samples++;if(px[k+1]<=px[k]||px[k+1]<px[k+2]*1.25)count.paving++
  }
 }
 console.log('BEDS '+JSON.stringify(count))
`
const dest=fs.mkdtempSync(join(tmpdir(),'mw82-beds-'))
try{
 const js=(await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'esm',minify:true})).outputFiles[0].text
 fs.writeFileSync(join(dest,'beds.html'),'<script type=module>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
 const proc=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking','--user-data-dir='+join(dest,'profile'),'--enable-logging=stderr',pathToFileURL(join(dest,'beds.html')).href])
 const timer=setTimeout(()=>proc.kill(),60000);let data
 for await(const line of createInterface({input:proc.stderr})){
  const m=line.match(/"BEDS (\{.*\})", source/);if(m){data=JSON.parse(m[1]);proc.kill();break}
 }
 clearTimeout(timer);if(!data)throw Error('no evidence');console.log(JSON.stringify(data,null,2))
 if(data.paving>0)process.exitCode=2
}finally{fs.rmSync(dest,{recursive:true,force:true})}
