import {createRequire} from 'node:module';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const bd=resolve(process.argv[2]),from=r=>pathToFileURL(resolve(bd,r)).href,req=createRequire(from('package.json')),T=await import(pathToFileURL(req.resolve('three')).href);
const [{squares},{siteXY,siteUV,zero},{ground,surface,walkStep}]=await Promise.all(['src/squares.js','src/octoberSite.js','src/geo.js'].map(r=>import(from(r))));
const g=squares.find(s=>s.id==='october').make();g.position.y=ground(g.position.x,g.position.z);g.updateMatrixWorld(true);const tr=[];g.traverse(m=>{if(m.name.startsWith('october-tread-'))tr.push(m)});
const rc=new T.Raycaster(),down=new T.Vector3(0,-1,0),vr=new T.Vector3();
let sample=0,miss=0,maxFloorDiff=0,worst=null;const tref=[];
for(const m of tr){let b=m.geometry.boundingBox;if(!b){m.geometry.computeBoundingBox();b=m.geometry.boundingBox};tref.push([m.name,b.min.x,b.max.x,b.min.z,b.max.z]);
for(let k=0;k<=256;k++)for(const t of [.002,.19,.50001,.701,.998]){const u=b.min.x+.25+(b.max.x-b.min.x-.5)*(k+.003)/256.006,v=b.min.z+(b.max.z-b.min.z)*t,[x,z]=siteXY(u,v);sample++;rc.set(vr.set(x,70,z),down);const touching=rc.intersectObject(m,false)[0];if(!touching){miss++;continue}const h=surface(x,z),diff=Math.abs(touching.point.y-h);if(diff>maxFloorDiff){maxFloorDiff=diff;worst={u,v,h,mesh:touching.point.y}}}}
function walk(a,b,interval){let [x,z]=a,h=surface(x,z);let maxRise=0,samples=0;
const n=Math.ceil(Math.hypot(b[0]-x,b[1]-z)/interval);for(let j=1;j<=n;j++){const xx=a[0]+(b[0]-a[0])*j/n,zz=a[1]+(b[1]-a[1])*j/n,y=walkStep(x,z,h,xx,zz);if(y===null)return {success:false,samples,at:siteUV(xx,zz),worldAt:[xx,zz],firstH:surface(...a),lastH:h,maxRise}; samples++;maxRise=Math.max(maxRise,Math.abs(y-h));x=xx;z=zz;h=y;}return {success:true,samples,firstH:surface(...a),lastH:h,maxRise}}
const doors=[];for(const u of [-19,-13,-4.3,4.3,13,19])for(const d of [-.6,0,.6]){const a=siteXY(u+d,78.7),b=siteXY(u,60.7);doors.push({u,d,direction:'up',...walk(a,b,.081)},{u,d,direction:'down',...walk(b,a,.081)})}
const circ=[],ent=[];const N=72;for(let i=0;i<N;i++){const t=2*Math.PI*i/N,next=2*Math.PI*(i+1)/N,a=[zero.x+2.65*Math.cos(t),zero.z+2.65*Math.sin(t)],b=[zero.x+2.65*Math.cos(next),zero.z+2.65*Math.sin(next)],c=[zero.x,zero.z];circ.push(walk(a,b,.075));ent.push(walk(a,c,.06))}
console.log(JSON.stringify({actualTreads:tref,rayChecks:sample,miss,maxFloorDiff,worst,doors,circ,ent},null,1));
