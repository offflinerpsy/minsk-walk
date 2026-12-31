import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,pass,surface,walkStep,crossingBase} from '../src/geo.js'
import {path,crossingBlocked,crossingStep} from '../src/additions/kupala-crossing-logic.js'
import {entranceFrame,entranceBeds,entranceRail,railLength,lampAnchor,parkEntranceBlocked,installParkEntrance,entranceBands,entranceBandAt,entranceBandShader} from '../src/additions/kupala-entrance.js'
test('the estimated entrance furniture leaves the mapped footpaths and both crossing directions unobstructed',()=>{
 function clear(A,B,width){
  if(Math.max(A[0],B[0])+width<619||Math.min(A[0],B[0])-width>652||Math.max(A[1],B[1])+width<243||Math.min(A[1],B[1])-width>276)return 0
  const dx=B[0]-A[0],dz=B[1]-A[1],l=Math.hypot(dx,dz)
  if(l<1e-9)return 0
  const N=Math.ceil(l/.12);let count=0
  for(let i=0;i<=N;i++)for(const n of [-width/2,0,width/2]){
   const x=A[0]+dx*i/N-dz*n/l,z=A[1]+dz*i/N+dx*n/l
   if(x<619||x>652||z<243||z>276)continue
   assert.ok(!parkEntranceBlocked(x,z),`mapped walk blocked at ${x},${z}`);count++
  }
  return count
 }
 let sampled=0
 for(let i=1;i<path.length;i++)sampled+=clear(path[i-1],path[i],1.6)
 for(const r of city.roads)if(r[0]===0)for(let i=0;i<r[3].length-2;i+=2)
  sampled+=clear(r[3].slice(i,i+2),r[3].slice(i+2,i+4),r[1])
 assert.ok(sampled>1000)
 for(const B of entranceBeds){
  const [a,b,c,d]=B,mid=(a+b)/2,to=entranceFrame.at(mid,c+.05),from=entranceFrame.at(mid,c-.65)
  assert.ok(parkEntranceBlocked(...to)&&crossingBlocked(...to))
  assert.ok(!pass(...to)&&!parkEntranceBlocked(...from));assert.equal(walkStep(...from,surface(...from),...to),null)
 }
 for(let s=.5;s<railLength;s+=.43)assert.ok(crossingBlocked(...entranceRail.at(s,0)))
 assert.ok(crossingBlocked(...lampAnchor))
});
test('the two stone bed rims, square lamp base and short white rail are actual terrain-following meshes',()=>{
 const scene=new T.Scene(),g=installParkEntrance(scene,crossingBase);scene.updateMatrixWorld(true)
 for(const [i,B] of entranceBeds.entries()){
  const [a,b,c,d]=B,mid=(a+b)/2,to=entranceFrame.at(mid,c),from=entranceFrame.at(mid,c-.25)
  const target=new T.Vector3(to[0],crossingBase(...to)+.05,to[1]),start=new T.Vector3(from[0],target.y,from[1])
  const stone=g.getObjectByName('entrance-bed-'+i+'-edge-0')
  const hit=new T.Raycaster(start,target.clone().sub(start).normalize(),0,.35).intersectObject(stone)[0]
  assert.ok(hit&&Math.abs(hit.distance-.25)<.003)
 }
 for(const name of ['entrance-lamp-plinth-0','entrance-rail-lower-0','entrance-rail-cap-2','entrance-balusters','entrance-rail-post-2-2']){
  const m=g.getObjectByName(name);assert.ok(m?.isMesh&&m.geometry.attributes.position.count>0)
 }
 assert.equal(g.getObjectByName('entrance-red-band-0'),undefined);
 assert.equal(g.getObjectByName('entrance-red-band-1'),undefined);
});

test('both terracotta bands are a tint in the same pavement, with no physical step or separate mesh',()=>{
 assert.match(entranceBandShader,/diffuseColor\.rgb/);
 for(const [a,b,c,d]of entranceBands){
  assert.ok(entranceBandAt(...entranceFrame.at((a+b)/2,(c+d)/2)));
  assert.ok(!entranceBandAt(...entranceFrame.at(a-.05,(c+d)/2)));
  assert.ok(!entranceBandAt(...entranceFrame.at((a+b)/2,d+.05)));
  for(let i=0;i<=26;i++)for(let j=0;j<=180;j++){
   const p=entranceFrame.at(a+(b-a)*i/26,c+(d-c)*j/180);
   assert.ok(entranceBandAt(...p));assert.ok(pass(...p));assert.ok(!crossingBlocked(...p));
   assert.ok(Math.abs(surface(...p)-crossingBase(...p))<=.002);
  }
 }
});

test('all eleven measured rail-post joints are continuous through the cap and the plinth',()=>{
 const scene=new T.Scene(),g=installParkEntrance(scene,crossingBase);scene.updateMatrixWorld(true)
 const along=entranceRail.at;
 function point(s,n,h){const [x,z]=along(s,n);return new T.Vector3(x,crossingBase(x,z)+h,z)}
 const structural=g.children.filter(o=>o.name.startsWith('entrance-rail-')||o.name.startsWith('entrance-lamp-plinth-'));
 function solidAt(s,h,objects){const A=point(s,-1,h),D=point(s,1,h).sub(A);return new T.Raycaster(A,D.clone().normalize(),0,D.length()).intersectObjects(objects,true).length>0}
 // Exact previously empty intervals identified by the independent model review.
 const joins=[[.70,.38,.43],[.70,3.02,3.075],[.70,3.525,3.73],[.70,6.32,6.375],[.70,6.825,7.03],[.70,9.62,9.675],
              [.06,3.02,3.025],[.06,3.575,3.73],[.06,6.32,6.325],[.06,6.875,7.03],[.06,9.62,9.625]];
 let samples=0
 for(const [h,a,b]of joins)for(let j=0;j<Math.round((b-a)*1000);j++){const s=a+(j+.5)/1000;assert.ok(solidAt(s,h,g.children),`air in reviewed joint at ${s}, ${h}`);samples++}
 assert.equal(samples,950)
 // Check the entire run, not just the eleven reported intervals.
 let full=0
 for(const h of [.06,.13,.66,.70,.73])for(let s=.001;s<railLength;s+=.002){assert.ok(solidAt(s,h,structural),`air at ${s}, ${h}`);full++}
 assert.equal(full,24750)
});
test('a visitor retains 290 mm clearance from the projecting last pillar and can walk both confirmed approaches',()=>{
 const scene=new T.Scene(),g=installParkEntrance(scene,crossingBase);scene.updateMatrixWorld(true)
 const end=railLength,along=entranceRail.at
 let outer=-Infinity
 for(const mesh of g.children.filter(o=>o.name.startsWith('entrance-rail-post-2-'))){
  const p=mesh.geometry.attributes.position
  for(let i=0;i<p.count;i++)outer=Math.max(outer,entranceRail.local(p.getX(i),p.getZ(i))[0])
 }
 assert.ok(Math.abs(outer-(end+.285))<.0001);
 assert.ok(!pass(...along(10.20,0)));assert.ok(!pass(...along(10.474,0)));assert.ok(pass(...along(10.476,0)))
 for(const dir of [-1,1]){assert.ok(!pass(...along(end,dir*.574)));assert.ok(pass(...along(end,dir*.576)))}
 let p=along(11.2,0),floor=surface(...p),last=11.2
 for(let i=1;i<=250;i++){
  const d=11.2-i*.005,q=along(d,0),f=walkStep(...p,floor,...q);
  if(f===null||!crossingStep(...p,...q,8.8))break
  p=q;floor=f;last=d
 }
 assert.ok(last-outer>=.29&&last-outer<.296,`terminal body clearance ${last-outer}`)
 const seq=[path[9],along(-5,5),along(3.6275,5),along(6.9275,5)]
 for(const P of [seq,[...seq].reverse()]){
  let p=P[0],floor=surface(...p),count=0
  for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j],N=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.03);
   for(let i=1;i<=N;i++){
    const q=[a[0]+(b[0]-a[0])*i/N,a[1]+(b[1]-a[1])*i/N],f=walkStep(...p,floor,...q)
    assert.notEqual(f,null);assert.ok(crossingStep(...p,...q,8.8));p=q;floor=f;count++
   }
  }
  assert.equal(count,594)
 }
});
