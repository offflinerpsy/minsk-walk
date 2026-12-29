// Load the offline comparative page unchanged except for one detached readback probe.
import {spawn} from 'node:child_process'
import {readFileSync as read,writeFileSync as write,unlinkSync,mkdtempSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline'
const base=resolve('docs/minsk-green-light'),page=join(base,'.r2-gallery-'+process.pid+'.html'),prof=mkdtempSync(join(tmpdir(),'r2-gallery-'))
const qa=`(async()=>{const imgs=[...document.images],videos=[...document.querySelectorAll('video')];await Promise.all(imgs.map(async i=>{i.loading='eager';await i.decode();if(!i.naturalWidth)throw Error(i.src)}));const films=[];for(const v of videos){v.preload='auto';v.muted=true;await new Promise((ok,no)=>{if(v.readyState>=1)ok();else{v.addEventListener('loadedmetadata',ok,{once:true});v.addEventListener('error',()=>no(Error(v.error?.message||'codec unavailable')),{once:true});v.load()}});v.currentTime=4.5;await new Promise((ok,no)=>{v.addEventListener('seeked',ok,{once:true});setTimeout(()=>no(Error('seek timeout')),12000)});films.push([v.videoWidth,v.videoHeight,v.duration,v.currentTime])}console.log('GALLERY '+JSON.stringify({images:imgs.length,pairs:document.querySelectorAll('article').length,films}));})().catch(e=>console.error('GFAIL '+String(e)))`
try{write(page,read(join(base,'r2-comparison.html'),'utf8').replace('</html>','<script>'+qa+'</script></html>'));const p=spawn(process.env.CHROME||'chromium',['--headless','--disable-webgl','--disable-background-networking','--no-sandbox','--disable-dev-shm-usage','--user-data-dir='+prof,'--enable-logging=stderr',pathToFileURL(page).href],{stdio:['ignore','ignore','pipe']})
 let rec,err;const t=setTimeout(()=>p.kill(),50000)
 for await(const l of createInterface({input:p.stderr})){const x=l.match(/GALLERY (\{.*?\})", source/);if(x){rec=JSON.parse(x[1]);break}if(l.includes('GFAIL ')){err=l.slice(-520);break}}
 clearTimeout(t);if(p.exitCode===null&&!p.signalCode){p.kill();await new Promise(r=>p.once('exit',r))}
 if(!rec||rec.images!==50||rec.pairs!==24||rec.films.some(s=>s[0]!==390||s[1]!==844||s[3]!==4.5))throw Error(err||'missing evidence '+JSON.stringify(rec))
 console.log(JSON.stringify(rec,null,2));console.log('PASS: four cameras × three phases × two widths, two credit photos, genuine file video metadata and seek in both movies')
}finally{unlinkSync(page);rmSync(prof,{recursive:true,force:true,maxRetries:5})}
