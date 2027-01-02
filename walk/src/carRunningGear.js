// +Z forward. Independent mirrored wheels avoid negative instance scales.
export const radius=.33, halfTrack=.818, axleOffsets=[-1.4,1.39]
const tau=2*Math.PI
export const wheel=side=>(loft,face,box)=>{
  const P=(x,r,a)=>[x*side,Math.sin(a)*r,Math.cos(a)*r]
  function band(c,x,r,X,R){
    for(let i=0;i<32;i++){
      const a=tau*i/32,b=tau*(i+1)/32
      face(c,P(x,r,a),P(x,r,b),P(X,R,b),P(X,R,a))
    }
  }
  // Tread, shoulders, moulding rib, bead, turned alloy lip and brake disc.
  const profile=[
    [-.103,.211],[-.106,.293,0x1c1c21],[-.087,.322,0x222326],[-.07,radius,0x262729],
    [.07,radius,0x202124],[.087,.322,0x292a2c],[.102,.304,0x323338],[.107,.27,0x24252b],
    [.105,.262,0x393a3c],[.106,.254,0x1f2024],[.102,.245,0x292a2c],[.099,.216,0x222328],
    [.109,.208,0xacb2b8],[.109,.198,0xe0e2e1],[.083,.186,0x575d62],[.077,.154,0x3b4043],
    [.078,.051,0x76777a],[.112,.057,0x40434a]
  ]
  for(let i=1;i<profile.length;i++){
    const [x,r,c]=profile[i],[X,R]=profile[i-1]
    band(c,x,r,X,R)
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8
    const u=P(.106,.053,a-.27),v=P(.106,.053,a+.27)
    const l=P(.103,.206,a+.19),r=P(.103,.206,a+.34)
    face(0xd2d5d4,u,v,r,l)
    face(0x5f6871,v,P(.082,.06,a+.27),P(.082,.2,a+.34),r)
    face(0x979c9e,u,P(.082,.06,a-.27),P(.082,.2,a+.19),l)
  }
  for(let i=0;i<16;i++){
    const a=tau*i/16,b=tau*(i+1)/16
    face(0xafb4b9,P(.112,.057,a),P(.112,.057,b),[side*.112,0,0])
    face(0x404448,P(.113,.025,a),P(.113,.025,b),[side*.113,0,0])
  }
  for(let i=0;i<5;i++){
    const [,y,z]=P(0,.042,tau*i/5)
    box(0x383d40,.114*side,y,z,.006,.013,.013)
  }
}

// Lamp buckets, reflectors, grille openings, trim and unlettered plates.
export function fittings(_,face,box) {
  const basalt=0x222831, chrome=0xb3b9bc
  for(const s of [-1,1]){
    const panel=(color,x,y,w,h,z)=>face(color,[x,y,s*z],[x+w,y,s*z],[x+w,y+h,s*z],[x,y+h,s*z])
    const mount=(d)=>[[-.415,.36],[-.464,.593],[.464,.593],[.415,.36]].map(([x,y])=>[x,y,s*d])
    const a=mount(2.145),b=mount(2.186)
    for(let i=0;i<4;i++)face(basalt,a[i],a[(i+1)%4],b[(i+1)%4],b[i])
    face(basalt,...b)
    panel(0xf1efde,-.221,.433,.455,.105,2.189)
    panel(0x344c77,-.221,.433,.027,.105,2.191)
    for(let i=-3;i<=3;i++)panel(0x515158,i*.046,.47,.019,.043,2.193)
    box(basalt,0,.294,s*2.147,1.42,.074,.09)
    face(basalt,[s*.49,.367,2.176],[s*.68,.359,2.176],[s*.731,.477,2.176],[s*.516,.471,2.176])
    face(0x91a1a7,[s*.554,.389,2.178],[s*.653,.389,2.178],[s*.68,.426,2.178],[s*.564,.426,2.178])
    face(0x313237,[s*.867,.216,-.98],[s*.867,.216,.97],[s*.91,.293,.97],[s*.91,.293,-.98])
    face(chrome,[s*.906,.279,-.98],[s*.906,.279,.97],[s*.91,.293,.97],[s*.91,.293,-.98])
    for(const z of [-.37,.951,-.97]){
      const p=(y,x,k)=>[s*x,y,z+k]
      for(const [yb,xb,yt,xt] of [[.33,.91,.79,.871],[.79,.871,.818,.879],[.818,.879,.89,.856]])
        face(0x49494c,p(yb,xb,0),p(yt,xt,0),p(yt,xt,.012),p(yb,xb,.012))
    }
    for(const z of [-.842,-.196]){
      const h=(x,y,d)=>[s*x,y,z+d]
      face(0x393c3f,h(.875,.755,-.092),h(.875,.755,.092),h(.881,.802,.105),h(.881,.802,-.105))
      for(const [x,y,X,Y,c] of [[.875,.759,.903,.778,0x676c71],[.903,.778,.879,.799,chrome]])
        face(c,h(x,y,-.082),h(x,y,.082),h(X,Y,.082),h(X,Y,-.082))
    }
  }
  // The horizontal slats are thin blades recessed into the intake.
  box(0x1c222b,0,.699,2.169,.72,.172,.038)
  for(const y of [.639,.685,.731,.771]){
    face(0x657380,[-.355,y,2.19],[.355,y,2.19],[.355,y+.009,2.195],[-.355,y+.009,2.195])
  }
  for(let i=-3;i<=3;i++){
    const x=i*.096
    face(0x414854,[x,.619,2.197],[x+.009,.619,2.197],[x+.009,.78,2.197],[x,.78,2.197])
  }
  face(chrome,[-.366,.78,2.199],[.366,.78,2.199],[.397,.795,2.196],[-.397,.795,2.196])
}
