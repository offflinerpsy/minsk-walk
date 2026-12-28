import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createInterface } from 'node:readline'
import {resolve} from 'node:path'
const [revision,reportPath,outDir]=process.argv.slice(2)
if(!revision||!outDir)throw Error('Usage: node tools/gum-belt-frames.mjs SOURCE_TREE BEFORE_OR_AFTER_JSON OUTPUT_DIR')
const root=resolve(revision), report=JSON.parse(readFileSync(reportPath)), output=resolve(outDir)
const work=mkdtempSync(join(tmpdir(),'minsk-gum-belt-')),files=[]
const convert=([u,v])=>[43+Math.cos(.693)*u+Math.sin(.693)*v,716-Math.sin(.693)*u+Math.cos(.693)*v]
const sampled=(key,useEye=false)=>{const p=report.cases.find(x=>x.name===key);return useEye&&p.firstEye?p.firstEye.uv:p.last}
const settings=[
 ['rear-straight',sampled('review-rear-120',true),[52.1,-1.15],1.1],
 ['front-straight',sampled('review-front'),[53.72,31.85],.9],
 ['rear-oblique',sampled('rear-end-on-54.29-1.1'),[53.95,1.85],1.46],
 ['front-oblique',sampled('front-end-on-54.17-1.1'),[53.60,29.15],1.48],
 ['rear-context',[56.65,-4.65],[54.04,.2],1.5],
 ['front-context',[57.4,37.15],[53.88,31.7],1.6]
]
const v=settings.map(([id,uv,to,y])=>({id,pose:[...convert(uv),1.77,...convert(to),y],quiet:true,air:false}))
mkdirSync(output,{recursive:true});writeFileSync(join(output,'camera-positions.json'),JSON.stringify(v,null,2)+'\n')
for(const phase of ['day','night'])for(const view of v)files.push([join(output,view.id+'-'+phase+'.webp'),view.id,'webp'])
const { outputFiles } = await build({
  stdin: {
    resolveDir: root,
    contents: `
import {startWorld} from './src/world.js'

const w=startWorld(document.createElement('canvas'),()=>{},null,true)
for(const phase of [0,2]){
  await w.renderFrames(${JSON.stringify(v)},false,phase)
}`,
  },
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
})
const assets = Object.fromEntries(
  ['sky.jpg', 'evening.jpg'].map((x) => [
    x,
    'data:image/jpeg;base64,' + readFileSync(join(root,'public',x)).toString('base64'),
  ]),
)
writeFileSync(
  join(work, 'frames.html'),
  '<!doctype html><meta charset=utf-8><script>onunhandledrejection=e=>console.error("FAILED:",e.reason)</script><script type=module>const ASSETS=' +
    JSON.stringify(assets) +
    ';' +
    outputFiles[0].text +
    '</script>',
)
const p = spawn(process.env.CHROME || 'chromium', [
  '--headless','--no-sandbox',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-dev-shm-usage',
  '--disable-background-networking',
  '--no-first-run',
  '--user-data-dir=' + join(work, 'profile'),
  '--enable-logging=stderr',
  'file://' + join(work, 'frames.html'),
])
p.on('error',e=>console.error(e.message))
const timer = setTimeout(() => p.kill(), 900000)
let i = 0
try {
  for await (const line of createInterface({ input: p.stderr })) {
    const m = line.match(/FRAME ([\w-]+) data:image\/(jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
    if (!m) {
      if (line.includes('FAILED:') || line.includes('Uncaught') || line.includes('Shader Error'))
        throw Error(line.slice(0, 500))
      continue
    }
    const [file, id, mime] = files[i]
    if (id !== m[1] || mime !== m[2])
      throw Error('Unexpected frame: ' + m[1] + ' ' + m[2] + '; expected ' + file)
    const b = Buffer.from(m[3], 'base64')
    const dest=file
    mkdirSync(dirname(dest),{recursive:true})
    writeFileSync(dest, b)
    console.log(id, dest.split('/').pop(), b.length)
    i++
    if (i === files.length) break
  }
  if (i !== files.length) throw Error('Incomplete: ' + i + '/' + files.length)
} finally {
  clearTimeout(timer)
  p.kill()
  await new Promise((r) => (p.exitCode !== null ? r() : p.once('exit', r)))
  rmSync(work, { recursive: true, force: true, maxRetries: 4 })
}
