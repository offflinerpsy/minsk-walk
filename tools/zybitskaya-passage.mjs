// Reproduce the reviewer's walk in world space. Derive centres from rendered
// meshes, not the collision array (a wrong frame must fail these checks).
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {city,ground,walkStep,pass} from '../src/geo.js'
import {zybStreetElevation,zybShopId} from '../src/zybFront.js'
export function checkApproaches(){
  const L=Math.hypot(48.8,21.4),u=-48.8/L,v=-21.4/L,
    xy=(x,d)=>[193.9-u*x+v*d,139.5-v*x-u*d],
    building=city.buildings.find(b=>b[0]===zybShopId),base=ground(building.cx,building.cz),
    model=zybStreetElevation(zybShopId,L,u,v,(x,d)=>ground(...xy(x,d))-base)
  const front=model.children.filter(a=>['glass-door','display-window'].includes(a.name)),
    door=model.getObjectByName('glass-door'),pipes=model.children.filter(a=>a.name==='pier-downpipe')
  const posts=model.children.filter(a=>a.name==='awning-post')
  assert.equal(posts.length,4);assert.equal(front.length,14);assert.equal(pipes.length,5)
  let minPierClear=Infinity, minDoorClear=Infinity
  for(const pipe of pipes)for(const pane of front){
    const d=Math.abs(pane.position.x-pipe.position.x)-(pane.scale.x+pipe.scale.x)/2
    assert(d>0,'exterior pipe inside an opening');minPierClear=Math.min(minPierClear,d)
    if(pane===door)minDoorClear=Math.min(minDoorClear,d)
  }
  const stats={posts:[],directAndDiagonalStops:0,tangentCrossingsBlocked:0,acceptedBypassSegments:0,acceptedDoorSegments:0,axisSlideSegmentsChecked:0,minAxisSlideClearanceM:Infinity,minPipeToOpeningM:minPierClear,minPipeToDoorM:minDoorClear}
  const sweep=(a,b,r)=>{const [x,z]=a,dx=b[0]-x,dz=b[1]-z,q=dx*dx+dz*dz
    const t=q?Math.max(0,Math.min(1,((r[0]-x)*dx+(r[1]-z)*dz)/q)):0
    return Math.hypot(x+t*dx-r[0],z+t*dz-r[1])}
  const attempt=(a,b)=>walkStep(...a,ground(...a),...b)!==null
  function free(a,b,k){
    const A=xy(...a),B=xy(...b),n=Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/.1)
    let p=A;assert(pass(...p))
    for(let j=1;j<=n;j++){const next=A.map((v,i)=>v+(B[i]-v)*j/n);assert(attempt(p,next),'walkable detour or open door');stats[k]++;p=next}
  }
  for(const mesh of posts){
    const x=mesh.position.x,z=mesh.position.z,P=xy(x,z)
    stats.posts.push({local:[x,z],world:P});assert(!pass(...P))
    for(let a=0;a<360;a+=15)for(const step of [.10,.36]){
      const t=a*Math.PI/180,dx=Math.cos(t),dz=Math.sin(t)
      let p=P.map((v,i)=>v-2*(i?dz:dx)),stopped=false
      for(let j=0;j<Math.ceil(4/step);j++){
        const n=[p[0]+dx*step,p[1]+dz*step]
        if(!attempt(p,n)){stopped=true;break}p=n
      }
      assert(stopped);stats.directAndDiagonalStops++
      // Reproduce actual diagonal + two independent axis fallbacks in world.js.
      p=[P[0]-2*dx,P[1]-2*dz]
      for(let j=0;j<Math.ceil(4/step);j++){
        const n=[p[0]+step*dx,p[1]+step*dz]
        const advance=(to)=>{if(!attempt(p,to))return false
          const d=sweep(p,to,P);assert(d>.22+Math.SQRT2*.0325-1e-9,'axis slide clipped a post')
          stats.minAxisSlideClearanceM=Math.min(stats.minAxisSlideClearanceM,d)
          stats.axisSlideSegmentsChecked++;p=to;return true}
        if(!advance(n)){advance([n[0],p[1]]);advance([p[0],n[1]])}
      }
    }
    // A 36 cm chord grazes the player envelope: BOTH endpoints are legal.
    for(let a=0;a<360;a+=15){
      const t=a*Math.PI/180,c=Math.cos(t),s=Math.sin(t),A=[P[0]+.25*c-.18*s,P[1]+.25*s+.18*c],B=[P[0]+.25*c+.18*s,P[1]+.25*s-.18*c]
      assert(pass(...A)&&pass(...B));assert(!attempt(A,B));stats.tangentCrossingsBlocked++
    }
    for(const side of [-1,1]){
      free([x,5.04],[x+side*.70,3.85],'acceptedBypassSegments')
      free([x+side*.70,3.85],[x+side*.70,2.24],'acceptedBypassSegments')
      free([x+side*.70,2.24],[x,1.04],'acceptedBypassSegments')
    }
  }
  for(let j=0;j<=36;j++){const x=door.position.x+door.scale.x*(j/36-.5)
    for(const dx of [-2.5,0,2.5]) free([x+dx,5.1],[x,.03],'acceptedDoorSegments')
  }
  return stats
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(checkApproaches(),null,2))
