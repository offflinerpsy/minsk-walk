// The shell is a triangle soup with mirrored winding. Blend the normals
// only across shallow folds sharing an actual vertex. Invert the neighbour
// on mirrored faces, leaving the flat trim, gaps and wheel liners sharp.
export function paintNormals(geometry){
  const {position:p,normal:n}=geometry.attributes
  const groups=new Map()
  for(let i=0;i<p.count;i++){
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i)
  }
  const raw=n.array.slice()
  for(const group of groups.values())for(const i of group){
    const x=raw[3*i],y=raw[3*i+1],z=raw[3*i+2]
    let a=0,b=0,c=0
    for(const j of group){
      const u=raw[3*j],v=raw[3*j+1],w=raw[3*j+2]
      const dot=u*x+v*y+w*z
      if(Math.abs(dot)<.82)continue
      a+=Math.sign(dot)*u;b+=Math.sign(dot)*v;c+=Math.sign(dot)*w
    }
    const len=Math.hypot(a,b,c)
    if(len)n.setXYZ(i,a/len,b/len,c/len)
  }
  return geometry
}

// Lens and housing share the same measured sections, including the turn
// around the wing. Stations are [half-width, base z, sill y, brow y].
// Positive Z faces forward. All hard surfaces stay behind their emitters.
const front=[
  [.367,2.173,.664,.763],[.416,2.173,.629,.785],[.645,2.173,.635,.805],
  [.729,2.173,.645,.813],[.795,2.132,.669,.811],[.849,2.097,.704,.805],
  [.871,2.011,.757,.802],[.877,1.939,.792,.8]
]
const rear=[
  [.323,2.168,.693,.795],[.38,2.168,.654,.819],[.63,2.168,.644,.831],
  [.729,2.168,.65,.831],[.795,2.129,.658,.824],[.851,2.093,.692,.821],
  [.873,2.017,.702,.811],[.876,1.941,.752,.786]
]
function lens(face,side,dir){
  const sections=dir===1?front:rear
  function p(t,h,lift=0){
    const i=Math.min(6,Math.floor(t)),f=t-i
    const [x,z,lo,hi]=sections[i].map((a,j)=>a+(sections[i+1][j]-a)*f)
    return [side*(x+lift*Math.max(0,(t-3)/4)),lo+(hi-lo)*h,dir*(z+lift)]
  }
  function strip(color,start,end,bottom,top,offset){
    for(let i=start;i<end;){
      const j=Math.min(end,Math.floor(i)+1)
      face(color,p(i,bottom,offset),p(j,bottom,offset),p(j,top,offset),p(i,top,offset))
      i=j
    }
  }
  return {p,strip}
}

export function housings(_,face){
  face(0x5e1824,[-.19,.831,-2.116],[.19,.831,-2.116],[.19,.859,-2.089],[-.19,.859,-2.089])
  for(const s of [-1,1]){
    for(const d of [1,-1]){
      const {p,strip}=lens(face,s,d)
      const casing=d>0?0x171c24:0x47181f
      strip(casing,0,7,0,1,.012)
      for(let i=0;i<7;i++)for(const h of [0,1])
        face(casing,p(i,h,.012),p(i+1,h,.012),p(i+1,h,-.024),p(i,h,-.024))
      for(const i of [0,7])face(casing,p(i,0,.012),p(i,1,.012),p(i,1,-.024),p(i,0,-.024))
      if(d===1){
        strip(0x78909c,.32,5.7,.13,.88,.014)
        strip(0x262f3b,.65,3.1,.19,.83,.016)
        strip(0xf2a741,3.3,5.4,.24,.64,.017)
        // Two bevelled projector sockets with a dark annulus.
        for(const x of [.464,.586]){
          const pt=(a,r,z)=>[s*(x+r*Math.cos(a)),.709+r*Math.sin(a),z]
          for(let i=0;i<10;i++){
            const a=i*Math.PI/5,b=(i+1)*Math.PI/5
            face(i<5?0xe0e9e8:0x95a3a8,pt(a,.05,2.191),pt(b,.05,2.191),
              pt(b,.038,2.199),pt(a,.038,2.199))
          }
        }
      }else{
        strip(0x851425,.3,6.73,.08,.92,.015)
        strip(0xb3b3a9,.87,1.5,.33,.58,.018)
        strip(0xcc5529,3.36,5.76,.33,.58,.018)
      }
    }
    const mirror=(x,y)=>[s*x,y,.854-(x-.9)*.13]
    face(0x86a4b4,mirror(.911,.979),mirror(1.041,.97),mirror(1.062,1.025),mirror(.917,1.038))
  }
}

export function runningLamps(_,face){
  for(const s of [-1,1]){
    const {strip}=lens(face,s,1)
    strip(0xe6f4ff,.38,6.25,.82,.91,.02)
    for(const x of [.464,.586]){
      const pt=a=>[s*(x+.036*Math.cos(a)),.709+.036*Math.sin(a),2.2]
      for(let i=0;i<10;i++)face(i<5?0xfff6db:0xffebbc,pt(i*Math.PI/5),pt((i+1)*Math.PI/5),[s*x,.709,2.204])
    }
    const tail=lens(face,s,-1).strip
    tail(0xf12b25,.54,6.45,.68,.84,.021)
    tail(0xb61920,.54,5.87,.14,.25,.021)
  }
}

export function stopLamps(_,face){
  for(const s of [-1,1]){
    const {strip}=lens(face,s,-1)
    strip(0xff2c18,1.57,3.25,.31,.62,.023)
    strip(0xff4931,.54,6.45,.68,.84,.025)
  }
  face(0xff3628,[-.17,.833,-2.116],[.17,.833,-2.116],[.17,.857,-2.093],[-.17,.857,-2.093])
}
