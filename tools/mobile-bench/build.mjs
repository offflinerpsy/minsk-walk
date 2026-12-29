import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { dirname } from 'node:path'
export function once(s, a, b) {
  if (s.split(a).length !== 2) throw Error('Mobile bench: renderer hook missing or ambiguous: '+a)
  return s.replace(a, () => b)
}
export const instrument = () => ({
  name:'station-bench-only',
  setup(build) {
    build.onLoad({filter:/\/src\/(main|world)\.js$/}, ({path}) => {
      let s=readFileSync(path,'utf8')
      if (path.endsWith('/world.js')) {
        const k='frame(camera, change, !!trip)'
        s=once(s,k,'window.stationBench.draw(camera, !!trip); '+k)
      } else {
        s="import '../tools/mobile-bench/client.js';\n"+s
        const k='world.turn(e.clientX - drag[0], e.clientY - drag[1])'
        s=once(s,k,'{ window.stationBench.input(e, e.clientX-drag[0], e.clientY-drag[1]); '+k+' }')
        s=once(s,"if (!app.getContext('webgl2',", "if (launch.get('static') === '1' || !app.getContext('webgl2',")
      }
      return {contents:s,resolveDir:dirname(path)}
    })
  }
})
export function output(online) {
  const dir='dist/mobile-performance'
  const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
  const html=once(online,'<head>','<head><meta name="bench-rev" content="'+commit+'">')
  mkdirSync(dir,{recursive:true});cpSync('public',dir+'/public',{recursive:true})
  writeFileSync(dir+'/index.html',html)
  const receipt={commit,indexSHA256:createHash('sha256').update(html).digest('hex'),bytes:Buffer.byteLength(html),assetLayout:'online HTML + original public/'}
  writeFileSync(dir+'/manifest.json',JSON.stringify(receipt,null,2)+'\n')
  console.log('Station bench (unpublished):',JSON.stringify(receipt))
}
