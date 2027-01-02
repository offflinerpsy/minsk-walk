import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {reach22} from '../tools/network/reach22.mjs'
const read=k=>readFileSync(new URL('../data/'+k,import.meta.url))
const json=k=>JSON.parse(read(k+'.json'))
const data=json('reach22'),register=json('district-register').rows,bytes=read('outdoor.bin')
const graph=createFootGraph(bytes),existing=register.filter(p=>p.route)
const rows=reach22(graph,data,existing)
const inside=([x,z],ring)=>{
 let ok=false
 for(let j=0;j+1<ring.length;j++){
  const [a,b]=ring[j],[u,v]=ring[j+1]
  if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)ok=!ok
 }
 return ok
}
test('Every alias is a separate unlinked OSM record inside its own parent site',()=>{
 const index=new Map(register.map(p=>[p.key,p]))
 assert.equal(existing.length,2806)
 assert.equal(rows.length,51)
 const keys=rows.flatMap(r=>r.aliases)
 assert.equal(keys.length,54)
 assert.equal(new Set(keys).size,54)
 assert.equal(new Set(rows.map(r=>r.node)).size,6)
 assert.deepEqual(rows.filter(r=>r.aliases.length>1).map(r=>r.title.split(' · ')[0]).sort(),['Граффити','Карнотавр','Стегозавр'])
 for(const {site,ring,matches} of data.sites){
  assert.deepEqual(ring[0],ring.at(-1))
  for(const [key,title,kind,area,pt] of matches){
   const p=index.get(key)
   assert.deepEqual([p.title,p.kind,p.area,p.route],[title,kind,area,null])
   if(pt){
     assert.ok(inside(pt,ring))
     assert.ok(Math.hypot((p.lon-27.557)*65700-pt[0],(53.907-p.lat)*111300-pt[1])<.2)
   }else assert.equal(site,key)
   assert.ok(rows.some(row=>row.site===site&&row.aliases.includes(key)))
  }
 }
})
test('Six actual pedestrian destinations remain reachable in both directions on unmodified outdoor.bin',t=>{
 const sum=()=>createHash('sha256').update(bytes).digest('hex')
 assert.equal(sum(),data.graph)
 assert.equal(json('city-shell').meta.sha256,data.pbf)
 const start=graph.nearest([-392.12,1768.22],.02).id
 for(const {name,node,gate,meters,proof,matches} of data.sites){
   const there=graph.route(start,node),back=graph.route(node,start)
   assert.equal(there.ids.at(-1),node)
   assert.equal(back.ids[0],node)
   assert.ok(Math.abs(there.meters-back.meters)<1e-6)
   assert.equal(proof.at(-1)[3],gate)
   assert.ok(meters<=60)
   t.diagnostic([name,node,matches.length,there.meters.toFixed(2),meters].join(' / '))
 }
 assert.equal(sum(),data.graph)
})
test('The zoo track only accounts for the remainder, never a rendered graph tail',()=>{
 const zoo=data.sites.find(s=>s.site==='r14620332')
 assert.deepEqual(zoo.proof.map(r=>r[1]),['path','track','footway'])
 assert.equal(zoo.gate,5176353587)
 assert.equal(zoo.matches.length,34)
 assert.equal(zoo.meters,13.6277)
 assert.ok(rows.filter(r=>r.site===zoo.site).every(r=>r.track&&r.fee&&r.node===126183&&r.offset===14))
 for(const s of data.sites)for(const [,,,v,[x,z],[u,w]] of s.proof){
  for(let i=0;i<=100;i++){
   if(i===100&&v===s.gate)continue
   assert.ok(!inside([x+(u-x)*i/100,z+(w-z)*i/100],s.ring))
  }
 }
})
test('Missing or stale graph edges, duplicate OSM IDs and a fake shortcut are rejected',()=>{
 assert.throws(()=>reach22({...graph,pairs(){}},data))
 for(const change of [r=>r.node++,r=>r.gate++,r=>r.meters=61,r=>r.proof[1][2]++,r=>r.matches.push(r.matches[0])]){
   const alt=structuredClone(data)
   change(alt.sites[0])
   assert.throws(()=>reach22(graph,alt))
 }
})
