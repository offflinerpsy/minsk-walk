import {Raycaster,Vector3} from 'three'
import {ground,pass} from '../src/geo.js'
import {squares} from '../src/squares.js'
import {palaceFrame,siteXY,siteUV,zero} from '../src/octoberSite.js'
export function bearingAudit() {
  const group=squares.find(s=>s.id==='october').make()
  group.position.y=ground(palaceFrame.x,palaceFrame.z);group.updateMatrixWorld(true)
  const base=group.getObjectByName('october-octagonal-foot'), slabs=[], bed=[]
  group.traverse(m=>{if(m.name==='october-apron')slabs.push(m);if(m.name==='october-joint-bed')bed.push(m)})
  const rc=new Raycaster(),down=new Vector3(0,-1,0),up=new Vector3(0,1,0),[u,v]=siteUV(zero.x,zero.z)
  const Y=(x,z,meshes,reverse)=>{rc.set(new Vector3(x,reverse?-40:55,z),reverse?up:down);return rc.intersectObjects(meshes,false)[0]?.point.y}
  const vertices=Array.from({length:8},(_,i)=>{const t=Math.PI/8+i*Math.PI/4;return [Math.sin(t),Math.cos(t)]})
  const result={vertices:[],reviewWorld:[],counts:{rays:0,onTile:0,onJoint:0,unsupported:0,open:0},minGapMM:Infinity,maxGapMM:-Infinity,clearWalk:0,profileTopY:[],thresholdMM:.02}
  function sample(x,z) {
    const a=Y(x,z,[base],true),b=Y(x,z,slabs,false),c=Y(x,z,bed,false);result.counts.rays++
    if(a===undefined||(!Number.isFinite(b)&&!Number.isFinite(c))){result.counts.unsupported++;return null}
    if(b===undefined)result.counts.onJoint++;else result.counts.onTile++
    const delta=(a-Math.max(b??-Infinity,c??-Infinity))*1000
    if(delta>result.thresholdMM)result.counts.open++
    result.minGapMM=Math.min(result.minGapMM,delta);result.maxGapMM=Math.max(result.maxGapMM,delta)
    return +delta.toFixed(5)
  }
  for(let i=0;i<8;i++){
    const [a,b]=vertices[i],[c,d]=vertices[(i+1)%8]
    const vertex=siteXY(u+1.364*a,v+1.364*b)
    result.vertices.push({x:vertex[0],z:vertex[1],gapMM:sample(...vertex)})
    result.profileTopY.push(Y(...vertex,[base],false))
    for(const r of [1.364,1.36995])for(let k=0;k<401;k++){const s=k/401;sample(...siteXY(u+r*(a+(c-a)*s),v+r*(b+(d-b)*s)))}
  }
  for(const [x,z] of [[320.929165,531.133507],[320.101254,531.769445],[321.964262,531.269252]])result.reviewWorld.push({x,z,gapMM:sample(x,z)})
  for(let i=0;i<360;i++){const t=i*Math.PI/180;if(pass(zero.x+2.75*Math.cos(t),zero.z+2.75*Math.sin(t)))result.clearWalk++}
  return result
}
if(process.argv[1]?.endsWith('october-bearing-audit.mjs'))console.log(JSON.stringify(bearingAudit(),null,2))
