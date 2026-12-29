// The underpass renderer and the junction pedestrian share this physical
// tread layout. The general visitor floor and #16 crossing are separate.
import { halfWidth } from './underpasses.js'

export function stairTreadBlocks(stair) {
  const {count,run,edge,sign,rise,depth,split,tread}=stair, blocks=[]
  for(let i=0;i<=count;i++){
    // Half treads meet the pavement and hall; 1 mm of overlap keeps
    // the visible blocks joined. A small insert is 8 mm above the stone.
    const a=i===0?0:depth(i)-tread/2
    const b=i===count?run:depth(i+1)-tread/2
    const top=rise*(1-i/count)
    blocks.push({d:edge+sign*((a+b)/2),y:top-.15,length:b-a+.001,height:.3,
      width:2*halfWidth+.02,material:'stone',color:0xa39a92})
    if(i===count)break
    const warning=i===0||i===count-1||i===split
    blocks.push({d:edge+sign*(b-.029),y:top+.002,length:.048,height:.012,
      width:2*halfWidth-.08,material:'strip',color:warning?0xe4be6b:0x696966})
  }
  return blocks
}

const layouts=new WeakMap()
export function renderedTreads(c) {
  let boxes=layouts.get(c)
  if(!boxes){
    // InstancedMesh stores these transforms in Float32Array; round the
    // coefficients before evaluating the same extents, not after. The
    // narrow overlap can otherwise shift at the far end of a long hall.
    boxes=c.stairs.flatMap(stairTreadBlocks).map(b=>{
      const x=Math.fround(b.d), half=Math.fround(b.length)/2
      return {start:x-half,end:x+half, halfWidth:Math.fround(b.width)/2,
        top:c.floor+Math.fround(b.y)+Math.fround(b.height)/2, stone:b.material==='stone'}
    })
    layouts.set(c,boxes)
  }
  return boxes
}

export function visibleStairTop(c,d,r) {
  let highest=null
  for(const b of renderedTreads(c))
    if(d>=b.start&&d<=b.end&&Math.abs(r)<=b.halfWidth)
      highest=highest===null?b.top:Math.max(highest,b.top)
  return highest
}
