import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
const tree=p=>readdirSync(p,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en')).flatMap(d=>d.isDirectory()?tree(p+'/'+d.name):[p+'/'+d.name])
export function fingerprint(){const sha=createHash('sha256'),files=[...tree('src'),...tree('data'),'package-lock.json','public/sky.jpg','public/evening.jpg','tools/kupala-crossing-frames.mjs'];for(const f of files)sha.update(f+'\0').update(readFileSync(f)).update('\0');return {sha256:sha.digest('hex'),count:files.length}}
