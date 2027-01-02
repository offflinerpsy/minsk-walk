// Low stone reach at the Kupala bridge. Keep the water mask and terrain intact.
// Station is measured on the original polyline, including through the eased bends.
import {ShapeUtils, Vector2} from 'three'
import {city,crossingBase} from './geo.js'

export function bankFrames(points, normals){
  const marks=[0]
  const dirs=points.slice(1).map(([x,z],i)=>{
    const dx=x-points[i][0],dz=z-points[i][1],l=Math.hypot(dx,dz)
    marks.push(marks[i]+l)
    return [dx/l,dz/l]
  })
  // The outer face of the actual 2 m foot deck, with a small overlap
  // under its rail. Solve along the continued first course, not the roadway.
  const [,width,,[x,z,X,Z]]=city.roads.find(r=>r[7]===25738208&&r[2])
  const n=[z-Z,X-x],l=Math.hypot(...n)
  const start=((width/2-.035)*l-(points[0][0]-x)*n[0]-(points[0][1]-z)*n[1])/
    (dirs[0][0]*n[0]+dirs[0][1]*n[1])
  const end=marks.at(-1)
  function frame(s){
    let i=0
    while(i+1<dirs.length&&s>marks[i+1])i++
    const t=(s-marks[i])/(marks[i+1]-marks[i])
    const axis=points[i].map((x,k)=>x+(s-marks[i])*dirs[i][k])
    const normal=normals[i].map((x,k)=>x+t*(normals[i+1][k]-x))
    // Quadratic fillet over 1.20 m each way. Match position and tangent
    // at both tangency points, and use one common normal at each joint.
    for(let j of [i,i+1]){
      const d=s-marks[j],r=1.2
      if(j===0||j===dirs.length||Math.abs(d)>=r)continue
      const lift=(r-Math.abs(d))**2/(4*r)
      for(let k=0;k<2;k++){
        const delta=dirs[j][k]-dirs[j-1][k]
        axis[k]+=lift*delta
        const eased=(k?-1:1)*(dirs[j-1][k]+(.5+d/(2*r))*delta)
        normal[1-k]+=(eased-normal[1-k])*(1-(d/r)**2)
      }
    }
    const h=crossingBase(...axis)
    // Lose the exposed lip over the last two stones so the end is buried.
    const f=Math.min(1,(end-s)/2.85)
    const top=h-.036+.129*f*f*(3-2*f)
    const at=(u,y)=>[axis[0]+u*normal[0],y,axis[1]+u*normal[1]]
    return {at,top,h,axis}
  }
  return {frame,start,end,marks}
}

const shades=[0x595950,0x88877c,0x393832,0x787671,0xa2a09b,0x68665f,
  0x57534f,0x908b83,0xb1ada5,0xcac6bd,0xbfbab1,0xd0cbc3,0xa4a098,
  0x88837a,0x504f49,0x55534e,0x565450]
const core=[0x494640,0x514f49,0x494640,0x494640]
export function layBank(layout,courses,tri,quad,tint,uv){
  const {frame,start,end}=layout
  // Cap triangulation is in section coordinates, never in a world projection.
  function section(s,depth,bevel,back,t){
    const {at,top}=frame(s)
    const d=depth-bevel*.45,y=top-bevel
    const xy=back?[[-.073,-.88],[-.073,top-.066],[.534,top-.066],[.534,-.88]]:
      [[-.13,-.85],[-.13,-.39],[-.102,-.367],[-.102,-.344],[-.126,-.319],
       [-.126,y-.218],[-.094,y-.198],[-.094,y-.176],[-d+.023,y-.149],
       [-d,y-.108],[-d,y-.042],[-d+.012,y-.017],[-d+.047,y],
       [.468,y],[.502,y-.013],[.519,y-.042],[.519,y-.134],[.014,y-.134],[.014,-.85]]
    const p=xy.map(([u,v])=>{
      const point=at(u,v)
      uv.set(point,[s,u,t??-.5])
      return point
    })
    return {p,xy}
  }
  function seal({p,xy},last,col){
    const faces=ShapeUtils.triangulateShape(xy.map(([u,v])=>new Vector2(u,v)),[])
    for(const [a,b,c] of faces)tri(p[a],p[last?c:b],p[last?b:c],col)
  }
  function strip(a,b,palette,k){
    for(let j=0;j<a.p.length;j++){
      const m=(j+1)%a.p.length
      quad(a.p[j],a.p[m],b.p[m],b.p[j],tint(palette[j]??0x57554e,k))
    }
  }
  const blocks=[],sections=[]
  let prior
  for(const [a,b,depth,k] of [[start,0,.171,.93],...courses]){
    const divisions=layout.marks.slice(1,-1).some(v=>Math.abs(v-a)<1e-6||Math.abs(v-b)<1e-6)||a>end-3?5:1
    const from=a+(a===start?0:.009),to=b-(b===end?0:.009)
    const rows=[],cuts=[]
    for(let m=0;m<=divisions;m++){
      const t=m/divisions
      rows.push(section(a+(b-a)*t,0,0,true))
      const station=from+.022+(to-from-.044)*t
      cuts.push(section(station,depth,0,false,(station-from)/(to-from)))
    }
    cuts.unshift(section(from,depth,.013,false,0))
    cuts.push(section(to,depth,.013,false,1))
    if(prior)rows[0]=prior
    else seal(rows[0],false,tint(core[0],1))
    prior=rows.at(-1)
    for(let m=1;m<rows.length;m++){
      strip(rows[m-1],rows[m],core,.78)
      if(a>=0)sections.push([rows[m-1].p.slice(0,3),rows[m].p.slice(0,3)])
    }
    for(let m=1;m<cuts.length;m++)strip(cuts[m-1],cuts[m],shades,k*(m===1||m===cuts.length-1 ? .81 : 1))
    seal(cuts[0],false,tint(0x77746f,k))
    seal(cuts.at(-1),true,tint(0x77746f,k))
    blocks.push([from,to])
  }
  seal(prior,true,tint(core[0],1))
  return {sections,blocks}
}
