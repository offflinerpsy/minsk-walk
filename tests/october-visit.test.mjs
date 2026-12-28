import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {visitFor} from '../src/visitData.js'
import {ground,pass,surface,walkStep} from '../src/geo.js'
import {siteXY,siteUV,zero,stairs,outsideV,palaceFrame,palacePiers} from '../src/octoberSite.js'
import {squares} from '../src/squares.js'
import {tracks} from '../src/trail.js'
const v=visitFor('october'), model=squares.find(s=>s.id==='october').make()
model.position.y=ground(palaceFrame.x,palaceFrame.z);model.updateMatrixWorld(true)
test('october: stop identity, unchanged avenue and independently selectable eight views',()=>{
 assert.equal(tracks.find(t=>t.key==='avenue').stops.filter(s=>s.id==='october').length,1)
 assert.equal(v.views.length,8)
 assert.ok(v.views.every(x=>x.pose[2]>=1.60&&x.pose[2]<=1.8&&pass(...x.pose.slice(0,2))))
 const s=tracks.find(t=>t.key==='avenue').stops.find(s=>s.id==='october')
 assert.ok(s && !v.views.some(x=>x.interior))
 for(let i of [2,3])assert.match(v.views[i].comparisonSource,/commons.wikimedia.org/)
})
test('october: all fourteen actual tread meshes coincide with the walking height',()=>{
 const caster=new Raycaster(),down=new Vector3(0,-1,0);let hits=0,max=0
 for(let k=1;k<=stairs.count;k++){
   const stair=model.getObjectByName('october-tread-'+k);assert.ok(stair)
   for(let n=0;n<=80;n++)for(const frac of [.12,.55,.91]){
    const u=-44.75+n*89.5/80,z=outsideV-(k-1+frac)*stairs.run/stairs.count,[X,Z]=siteXY(u,z)
    caster.set(new Vector3(X,55,Z),down);const hit=caster.intersectObject(stair)[0]
    assert.ok(hit);hits++;const err=Math.abs(hit.point.y-surface(X,Z));max=Math.max(max,err);assert.ok(err<.003,err)
   }
 }
 console.log('October tread ray contacts:',hits,'max difference (m):',max)
})
test('october: walking between piers, route to the closed doors, reverse paths and marker apron',()=>{
 for(const u of [-34.52+3,-25.89+3,-17.26+3,-8.63+3,3,8.63+3,17.26+3,25.89+3,34.52+3]){
   const path=Array.from({length:142},(_,k)=>siteXY(u,82-k*.15))
   for(const pts of [path,path.toReversed()])for(let k=1;k<pts.length;k++){
      const [x,z]=pts[k-1],[X,Z]=pts[k]
      assert.notEqual(walkStep(x,z,surface(x,z),X,Z),null,'blocked at '+[u,k])
   }
   assert.equal(pass(...siteXY(u,60.36)),false)
 }
 for(const p of palacePiers)assert.equal(pass(...siteXY(p.u,p.v)),false)
 assert.equal(pass(zero.x,zero.z),false)
 for(let i=0;i<72;i++){const t=i*Math.PI/36;assert.ok(pass(zero.x+3.2*Math.cos(t),zero.z+3.2*Math.sin(t)))}
})
test('october: hierarchy and exterior roof overhang, no invented halls, entrance compatible with existing palace',()=>{
 assert.ok(squares.find(s=>s.id==='october').skip.includes(25327560))
 const group=model.getObjectByName('october-zero'); assert.ok(group)
 for(const [name,n] of [['october-medallion',4],['october-bollard-cap',4],['october-rib',4],['october-octagonal-foot',3]])
 assert.equal(group.children.flatMap(x=>[x,...x.children,...x.children.flatMap(y=>y.children)]).filter(x=>x.name===name).length,n)
 const [u,w]=siteUV(zero.x,zero.z);assert.ok(Math.abs(w-155.25584)<.001&&Math.abs(u-.45057)<.001)
})

test('october: no duplicate 3.7m generic house at the monument; all mesh vertices/normal finite',()=>{
 assert.ok(squares.find(s=>s.id==='october').skip.includes(1149985543))
 let count=0;model.traverse(mesh=>{if(!mesh.isMesh)return
  for(const k of ['position','normal']){const a=mesh.geometry.getAttribute(k);assert.ok(a);assert.ok(a.array.every(Number.isFinite),mesh.name+': '+k)}
  count++
 });assert.ok(count>300)
})

import {bearingAudit} from '../tools/october-bearing-audit.mjs'
test('lower octagon bears on slabs and on mortar at every edge and corner',()=>{
 const q=bearingAudit()
 assert.equal(q.counts.rays,6427); assert.equal(q.counts.unsupported,0); assert.equal(q.counts.open,0)
 assert.ok(q.counts.onJoint>100 && q.counts.onTile>5000)
 assert.ok(q.maxGapMM<=0 && q.minGapMM>=-2.10)
 assert.equal(q.clearWalk,360)
 assert.ok(q.profileTopY.every(y=>Math.abs(y-17.375296940745066)<.00001))
 assert.ok(q.reviewWorld.every(p=>p.gapMM<=0));console.log('Perimeter contacts:',q.counts,'signed separation mm:',q.minGapMM,q.maxGapMM)
})
test('entrance view identifies step 13 outside roof and references the front elevation',()=>{
 const q=v.views[5],[,station]=siteUV(q.pose[0],q.pose[1]);assert.equal(Math.floor((outsideV-station)/(stairs.run/stairs.count))+1,13)
 assert.ok(station>70.52 && Math.abs(station-70.6)<.001);assert.match(q.title,/13-й ступени/)
 assert.match(q.comparisonSource,/Minsk_98/);assert.match(q.comparisonNote,/1370…2640/);assert.equal(q.match,'photos/october.jpg')
})

test('camera 8 moves exactly five metres on same exterior stair, looking at the same entrance',()=>{
 const a=v.views[5].pose,b=v.views[7].pose;assert.deepEqual(a.slice(2),b.slice(2))
 const [u,v0]=siteUV(...a.slice(0,2)),[u2,v2]=siteUV(...b.slice(0,2));assert.ok(Math.abs(v2-v0)<.0001 && Math.abs(u-u2-5)<.0001)
 for(let j=0;j<=250;j++){const p=siteXY(u+(u2-u)*j/250,v0);assert.ok(pass(...p))}
})
