import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { visitFor } from '../src/visitData.js'
test('Five sightlines meet the correct first rendered surfaces',()=>{
 const a=JSON.parse(execFileSync(process.execPath,['tools/vianok-anchor-rays.mjs']))
 assert.deepEqual(a.receipts.map(x=>x.target),['wreath','coping','lower-figure','wreath','lower-figure'])
 assert.deepEqual(a,JSON.parse(readFileSync('docs/proof-77/anchor-rays-r3.json')))
})
test('Detail guides point to the complete open photograph and link externally to the actual publisher',()=>{
 const j=visitFor('vianok-fountain'),p='public/photos/vianok-basin-full.jpg'
 const s=JSON.parse(readFileSync('docs/proof-77/photo-register.json')).find(x=>x.file===p)
 assert.ok(s);assert.equal(s.fileSHA256,createHash('sha256').update(readFileSync(p)).digest('hex'))
 for(const a of j.views.slice(2,5)){
  assert.equal('public/'+a.match,p)
  assert.ok(a.photoGuide.at.every(x=>x>0&&x<1))
  assert.notEqual(a.photoGuide.direct,s.original)
  assert.ok(a.photoGuide.caveat&&a.photoGuide.caption)
 }
 assert.ok(j.views[3].photoGuide.caveat.includes('северный ракурс пока не подтверждён'))
})
