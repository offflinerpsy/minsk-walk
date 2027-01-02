import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const version=process.argv[2]||'13'
assert.ok(['13','15','16','17','18','19','20'].includes(version))
const root='evidence/r'+version+'/'
const hash=buf=>createHash('sha256').update(buf).digest('hex')
const {['frames'+version]:frames}=await import('../../network/tools/network/stops'+version+'.js')
const shots=['before','after'].map(dir=>JSON.parse(readFileSync(root+dir+'/manifest.json')))
const out=[]
for(const [id,label,pose,zoom,sun,,ms=4200] of frames){
 const raster=await Promise.all(['before','after'].map(async(dir,j)=>{
   const bytes=readFileSync(root+dir+'/'+id+'.webp')
   assert.deepEqual(shots[j][id],{id,label,pose,zoom,sun,ms,width:960,height:640,gl:0,sha256:hash(bytes)})
   return sharp(bytes).removeAlpha().raw().toBuffer()
 }))
 const [a,b]=raster
 assert.equal(a.length,960*640*3)
 assert.equal(b.length,a.length)
 let substantial=0,absolute=0,peak=0
 for(let i=0;i<a.length;i+=3){
  const diff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
  absolute+=diff
  if(diff>=18)substantial++
  peak=Math.max(diff,peak)
 }
 out.push({id,meanPeakChannel:+(absolute/(960*640)).toFixed(4),max:peak,pixelsAtLeast18:substantial})
}
writeFileSync(root+'delta.json',JSON.stringify({definition:'max absolute sRGB channel delta (0–255) between decoded WebP pixels, including compression effects. Not a quality score.',rows:out},null,2)+'\n')
console.table(out)
