import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {referenceFor} from '../tools/network/tours11.js'
test('Three facade views use the original, side-specific photographs with attribution',()=>{
 const hashes=new Set()
 for(const [view,side,dir,author] of [['east','east','r18','Gruszecki'],['inset','west','r18','DBatura'],['angle','corner','r16','Vedenei']]){
  const p=referenceFor('hall22-'+view)
  assert.ok(p.credit.startsWith(author)&&p.licenseUrl.startsWith('https:'))
  assert.equal(p,referenceFor('annex-'+side))
  const file=new URL('../../evidence/'+dir+'/'+p.photo,import.meta.url)
  hashes.add(createHash('sha256').update(readFileSync(file)).digest('hex'))
 }
 assert.equal(hashes.size,3)
 assert.equal(referenceFor('grove-south').id,'wreath20')
 assert.equal(referenceFor('gate22-path'),undefined)
})
