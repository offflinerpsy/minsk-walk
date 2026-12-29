import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const script=resolve(process.argv[2]),root=resolve(process.argv[3]||'.')
const work=mkdtempSync(join(tmpdir(),'mw82-r2-cpu-'))
try{
 const js=(await build({stdin:{contents:readFileSync(script,'utf8'),resolveDir:root},write:false,bundle:true,format:'esm',minify:true,plugins:[{name:'cpu-qa',setup(b){b.onLoad({filter:/[/\\]landscape\.js$/},a=>({contents:readFileSync(a.path,'utf8')+'\nexport { terrain as qaTerrain };',loader:'js'}))}}]})).outputFiles[0].text
 writeFileSync(join(work,'receipt.html'),'<script type=module>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
 const proc=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox',...(process.env.CANVAS_BACKEND==='swift'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:process.env.CANVAS_BACKEND==='cpu'?['--disable-gpu']:['--disable-webgl']),...(process.env.PROFILE_SIZE?['--window-size='+process.env.PROFILE_SIZE]:[]),'--disable-background-networking','--disable-dev-shm-usage','--user-data-dir='+join(work,'profile'),'--enable-logging=stderr',pathToFileURL(join(work,'receipt.html')).href],{stdio:['ignore','ignore','pipe']})
 const timeout=setTimeout(()=>proc.kill(),180000);let ok=false
 for await(const line of createInterface({input:proc.stderr})){if(/Uncaught|R2FAIL /.test(line)){console.error(line.slice(-900));break}
  const m=line.match(/"R2 (\{.*\})", source/);if(!m)continue
  console.log(JSON.stringify(JSON.parse(m[1]),null,2));ok=true;break}
 clearTimeout(timeout);if(!proc.signalCode&&proc.exitCode===null){proc.kill();await new Promise(r=>proc.once('exit',r))}if(!ok)throw Error('no receipt')
}finally{rmSync(work,{force:true,recursive:true,maxRetries:4})}
