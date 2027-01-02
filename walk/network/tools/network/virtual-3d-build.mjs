import {build} from 'esbuild'
import {readFileSync,existsSync} from 'node:fs'
import {materialFiles,materialCredits,reliefCredit} from '../../../tools/material-assets.mjs'
export async function bundle3D(){
 const assets={}
 for(const k of [...materialFiles,'sky.jpg','evening.jpg','gallery/station-entrance.jpg','gallery/fountain20-full.jpg','gallery/kupala-03.jpg','gallery/kupala-04.jpg','gallery/tower-clock.jpg','gallery/hall-right.jpg','gallery/hall-columns.jpg','gallery/hall-facade.jpg','gallery/hall-clock.jpg','gallery/gates-emblem.jpg','gallery/belarus-flag.png']){
  const mime=k.endsWith('.png')?'png':k.endsWith('.jpg')?'jpeg':'webp'
  assets[k]='data:image/'+mime+';base64,'+readFileSync('../public/'+k).toString('base64')
 }
 for(const [dir,name] of [['r18','annex-east.jpg'],['r18','annex-west.jpg'],['r16','hall-vedenei.jpg']]){
  assets[name]='data:image/jpeg;base64,'+readFileSync('../evidence/'+dir+'/'+name).toString('base64')
 }
 const shell=JSON.parse(readFileSync('data/city-shell.json'))
 if(existsSync("data/outer-trees.json"))shell.trees=JSON.parse(readFileSync("data/outer-trees.json"))
 // Retain named features
 const bundle=await build({entryPoints:['tools/network/virtual-3d.js'],format:'iife',bundle:true,write:false,minify:true,target:'es2022',charset:'utf8'})
 const notice=[materialCredits,reliefCredit,readFileSync('../licenses/three.txt','utf8')].join('\n')
 return '/* '+notice.replaceAll('*/','* /')+' */\n(function(ASSETS,SHELL){window.minskShell=SHELL;'+bundle.outputFiles[0].text+'})('+JSON.stringify(assets)+','+JSON.stringify(shell)+');'
}
