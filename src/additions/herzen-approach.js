// Street-side proportions, not surveyed heights. From the junction at the
// north end of Herzen the left gable is a street house, not the church.
import * as T from 'three'
export function herzenGable(a,b) {
  const w=a.distanceTo(b)
  if(!(w>20&&w<25&&a.x<80&&b.x>a.x&&a.y>b.y+18))return null
  const g=new T.Group(), cube=new T.BoxGeometry(), front=0xede7d5, trim=0xfbefe0
  const mat=c=>new T.MeshLambertMaterial({color:c})
  const box=(c,x,y,z,W,H,D)=>{const m=new T.Mesh(cube,mat(c));m.position.set(x,y,z);m.scale.set(W,H,D);g.add(m);return m}
  box(front,0,1.6,-.10,w,6.8,.28)
  const roof=new T.Shape();roof.moveTo(-w/2,4.9);roof.lineTo(w/2,4.9);roof.lineTo(0,8.8);roof.closePath()
  const end=new T.Mesh(new T.ExtrudeGeometry(roof,{depth:.2,bevelEnabled:false}),mat(front));g.add(end)
  box(trim,0,4.85,.12,w+.15,.21,.41)
  for(const k of [-1,1]) {
    box(0x667166,k*w/4,6.88,-1.2,Math.hypot(w/2,3.9)+.2,.16,3.0).rotation.z=-k*Math.atan2(3.9,w/2)
  }
  for(const [y,count,step] of [[2.25,7,w/7.6],[6.02,4,w/8.4]]){
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*step
      box(0xa69479,x,y,.15,1.12,1.60,.15);box(0x475348,x,y,.24,.91,1.40,.10)
      box(0x85745c,x,y,.31,.055,1.40,.04);box(0x85745c,x,y+.27,.31,.91,.06,.04)
    }
  }
  return g
}
// Cut original roof faces at the same cross section as the two clipped wall
// outlines. No second overlapping full-size volume under the lower wing.
export function splitHerzenWing(b) {
  const cutZ=138
  function slice(poly,lo) {
    const out=[]
    for(let j=0;j<poly.length;j++){
      const a=poly[j], c=poly[(j+1)%poly.length], av=a[1]-cutZ,cv=c[1]-cutZ
      if(lo?av<=0:av>=0)out.push(a)
      if(av*cv<0)out.push(a.map((v,k)=>v+(c[k]-v)*(-av)/(cv-av)))
    }
    return out
  }
  const raw=b[1][0], ring=[]
  for(let j=0;j<raw.length-2;j+=2)ring.push([raw[j],raw[j+1]])
  return [true,false].map(lo=>{
    const r=slice(ring,lo), vertices=[],faces=[]
    for(const f of b[5][1]){
      const p=slice(f.map(i=>b[5][0][i]),lo)
      if(p.length>=3){faces.push(p.map(q=>{vertices.push(q);return vertices.length-1}))}
    }
    const out=[b[0],[[...r,r[0]].flat()],lo?3.18:b[2],lo?1:b[3],b[4],[vertices,faces],...b.slice(6)]
    out.cx=b.cx;out.cz=b.cz;return out
  })
}
