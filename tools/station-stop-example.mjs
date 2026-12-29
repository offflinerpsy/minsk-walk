import { build } from 'esbuild'
import { cpSync, existsSync, mkdirSync } from 'node:fs'
const out='dist/station-stop'
mkdirSync(out,{recursive:true})
cpSync('docs/examples/station-stop.html',out+'/index.html')
if(existsSync('docs/qa/station-stop/frames'))cpSync('docs/qa/station-stop/frames',out+'/frames',{recursive:true})
await build({entryPoints:['docs/examples/station-stop.js'],bundle:true,minify:true,format:'iife',outfile:out+'/station-stop.js',target:'es2022'})
console.log('Isolated station stop:',out+'/index.html')
