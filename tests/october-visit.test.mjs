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
test('october: stop identity, unchanged avenue and independently selectable seven views',()=>{
 assert.equal(tracks.find(t=>t.key==='avenue').stops.filter(s=>s.id==='october').length,1)
 assert.equal(v.views.length,7)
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
