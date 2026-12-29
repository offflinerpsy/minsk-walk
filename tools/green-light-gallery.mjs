// Validate the shipped offline comparison page, 24 selectable pairs and two rights-tracked thumbnails.
import {readFileSync,writeFileSync,unlinkSync,mkdtempSync,rmSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
const folder=resolve('docs/minsk-green-light'),file=join(folder,'.qa-compare-'+process.pid+'.html'),tmp=mkdtempSync(join(tmpdir(),'mw82-gallery-'))
const fn=async()=>{
 let pairs=0,photos=new Set,hrefs=new Set
 for(const id of [...document.querySelectorAll('nav a')].map(a=>a.hash.slice(1)))for(const w of ['390','1350'])for(const t of ['day','dusk','night']){
  location.hash=id;document.querySelector('#width').value=w;document.querySelector('#time').value=t;window.onhashchange()
  for(const k of ['before','after']){
   const im=document.getElementById(k);await im.decode()
   if(im.naturalWidth!==Number(w)||im.naturalHeight!==(w==='390'?844:875))throw Error(im.src)
   hrefs.add(im.src)
  }
  if(!document.getElementById('photo').hidden){
   const im=document.getElementById('thumb');await im.decode();if(im.naturalWidth<100||!im.alt.includes('CC BY-SA'))throw Error('missing photo credit')
   photos.add(im.src)
  }pairs++
 }if(pairs!==24||hrefs.size!==48||photos.size!==2)throw Error('missing comparison')
 console.log('CHECK 24 pairs, 48 native frames, 2 offline attributed reference photographs')
}
try{
 writeFileSync(file,readFileSync(join(folder,'compare.html'),'utf8').replace('</html>','<script>('+fn+')().catch(e=>console.log("FAIL "+e.message))</script></html>'))
 const proc=spawn(process.env.CHROME||'chromium',['--headless','--disable-webgl','--disable-background-networking','--no-first-run','--user-data-dir='+tmp,'--enable-logging=stderr',pathToFileURL(file).href],{stdio:['ignore','ignore','pipe']})
 const timeout=setTimeout(()=>proc.kill(),65000);let good=false
 for await(const line of createInterface({input:proc.stderr})){if(line.includes('"FAIL ')){console.error(line);break}if(line.includes('"CHECK 24 pairs')){console.log(line.slice(line.indexOf('"CHECK'),line.lastIndexOf('", source')+1));good=true;break}}
 clearTimeout(timeout);if(!proc.signalCode&&proc.exitCode===null){proc.kill();await new Promise(r=>proc.once('exit',r))}if(!good)throw Error('comparison UI failed')
}finally{unlinkSync(file);rmSync(tmp,{recursive:true,force:true,maxRetries:3})}
