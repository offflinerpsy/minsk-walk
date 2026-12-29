import { strict as assert } from 'node:assert'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import {coord,inScene,kinds,matches,normalize,state,title} from '../src/coverage79.js'
import m from '../data/coverage79/manifest.json' with {type:'json'}
const src=(n)=>new URL('../data/coverage79/'+n,import.meta.url)
const rows=m.files.flatMap(([file,bytes,compressed,sha])=>{const gz=Buffer.from(JSON.parse(readFileSync(src(file))),'base64'),raw=gunzipSync(gz);assert.equal(gz.length,compressed);assert.equal(raw.length,bytes);assert.equal(createHash('sha256').update(raw).digest('hex'),sha);return JSON.parse(raw)})
test('nine district administrative relations cover the independent two-enclave city; never the centre rectangle',()=>{assert.equal(m.districts.length,9);assert.equal(m.cityRings.length,3);assert.equal(m.districtSymmetricDifferenceM2,0);assert.ok(m.fullCover);assert.ok(m.bbbikeMissingKm2>13&&m.extent[2]>28);assert.equal(m.sourceCity,'r59195')})
test('offline chunk lengths, checksums, source IDs, masks and six classes',()=>{assert.equal(rows.length,m.rowCount);assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);assert.deepEqual([...new Set(rows.map(r=>r[1]))].sort(),[0,1,2,3,4,5]);assert(rows.every(r=>r[2]>0&&r[2]<512));assert(rows.every(r=>/^(?:[nwr]\d+|visit:[a-z-]+)$/.test(r[0])))})
for(const [i,d] of m.districts.entries())test(d.ru+': street, greenery, landmark, language aliases, incorrect match, private access',()=>{const a=rows.filter(r=>r[2]>>i&1);for(const k of [0,3,4,5]){const r=a.find(r=>r[1]===k&&(r[5]||r[6]||r[7]));assert(r);assert(matches(r,normalize(title(r)),i,k,''));assert(!matches(r,'яяяa79-nonexistent',i,k,''))}
const privateObj=a.find(r=>r[9]);assert(privateObj);assert(matches(privateObj,'',i,-1,'closed'));assert(!matches(privateObj,'',i,-1,'published'));const alias=a.find(r=>r[8].length);assert(alias);assert(matches(alias,normalize(alias[8][0]),i,-1,''));assert(d.stats.streets>50&&d.stats.footM>0)})
test('locations outside 3D are not clamped; unknown is not an open visit',()=>{let airport=rows.find(r=>r[3]>60000&&[r[5],r[6],r[7]].some(v=>v.toLowerCase().includes('национальный аэропорт')));assert(airport);assert(!inScene(coord(airport)));assert.equal(state(airport),'mapped');assert.equal(rows.filter(r=>state(r)==='published').length,5)})
test('per-district street numbers are distinct name keys, not way or street-segment totals',()=>{let names=new Set();for(const r of rows.filter(r=>r[1]===0))names.add(title(r).toLocaleLowerCase().replaceAll('ё','е'));assert.equal(names.size,m.totalStreetKeys);assert(m.districts.reduce((a,d)=>a+d.stats.streets,0)>names.size)})
test('bidirectional walks evidence is measured separately from nominal footway lengths',()=>{for(const t of m.walks){assert(t.checks.every(v=>v>300));assert.equal(t.maxReturn,0)}assert(m.districts.some(d=>d.stats.walkM===0&&d.stats.footM>1000));assert(m.districts.every(d=>d.stats.crossProof<=d.stats.osmFeatures[2]));const found=m.districts.reduce((s,d)=>s+d.stats.walkM,0);assert(found>2800&&found<3200)})
test('source heritage conflicts and compound reference are not inferred from an untagged record',()=>{assert.deepEqual(m.heritageRefs['713Г000275'],['w25327619']);assert(m.heritageRefs['713Г000381'].includes('w100418249'));assert(!Object.hasOwn(m.heritageRefs,'712Г000381'));assert(Object.values(m.heritageRefs).some(v=>v.length>1))})
test('unquoted airport search finds official name with guillemets',()=>{const a=rows.find(r=>r[0]==='w168118478');assert(matches(a,normalize('Национальный аэропорт Минск'),0,5,''))})

test('six owner-approved revisions match the separate external readback and are not public',()=>{
 const receipt=readFileSync(new URL('../docs/coverage79/r2-owner-receipt.md',import.meta.url),'utf8')
 assert(receipt.includes('issuecomment-8196141915'))
 const confirmed=[...receipt.matchAll(/^- №(\d+) · visit:([a-z-]+) · PR #(\d+) · `([0-9a-f]{40})`$/gm)]
 assert.deepEqual(confirmed.map(x=>+x[1]).sort((a,b)=>a-b),[25,26,27,28,29,37])
 for(const [_,n,id,pr,sha] of confirmed){
  const r=rows.find(x=>x[0]==='visit:'+id)
  assert.equal(r[2],32,'Central: #'+n)
  assert.equal(m.accepted[id],+pr)
  assert.equal(m.acceptedHeads[id],sha)
  assert.equal(state(r),'accepted')
  assert(matches(r,normalize(r[0]),-1,-1,'accepted'))
  assert(matches(r,normalize(r[0]),5,5,'accepted'))
  assert(!matches(r,normalize(r[0]),5,5,'published'))
 }
})
test('city and district counters agree with separate accepted and public rows',()=>{
 const known=rows.filter(r=>r[0].startsWith('visit:')), draft=known.filter(r=>state(r)==='accepted'),live=known.filter(r=>state(r)==='published')
 assert.equal(known.length,27)
 assert.equal(draft.length,22)
 assert.deepEqual(live.map(r=>r[0]).sort(),['visit:gates','visit:opera','visit:red-church','visit:station','visit:town-hall'])
 assert.deepEqual(Object.keys(m.accepted).sort(),Object.keys(m.acceptedHeads).sort())
 assert.equal(m.districts[5].stats.accepted.length,15)
 assert.equal(m.districts[5].stats.open.length,2)
 for(const [i,d] of m.districts.entries()){
  const at=(group)=>group.filter(r=>r[2]&(1<<i)).map(r=>r[0].slice(6)).sort()
  assert.deepEqual(at(draft),[...d.stats.accepted].sort())
  assert.deepEqual(at(live),[...d.stats.open].sort())
 }
})
