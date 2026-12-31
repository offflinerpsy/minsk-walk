import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,pass,surface,walkStep,crossingBase} from '../src/geo.js'
import {path,crossingBlocked} from '../src/additions/kupala-crossing-logic.js'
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
