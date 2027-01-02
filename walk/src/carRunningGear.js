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
    box(basalt,0,.476,s*2.185,.92,.238,.026)
    box(0xaaa690,0,.484,s*2.203,.484,.119,.014)
    box(0xf1efde,0,.487,s*2.212,.449,.089,.006)
    box(0x344c77,-.215,.487,s*2.218,.027,.085,.006)
    box(basalt,0,.294,s*2.147,1.42,.074,.09)
    box(basalt,s*.571,.713,2.171,.37,.163,.045)
    box(0xc0c9cb,s*.564,.719,2.198,.323,.126,.015)
    box(0x60494c,s*.56,.737,-2.171,.399,.167,.04)
    box(0x8e1019,s*.563,.735,-2.196,.362,.135,.017)
    box(0xffb349,s*.718,.71,2.212,.046,.082,.015)
    box(0xf6b261,s*.705,.759,-2.21,.06,.044,.006)
    box(basalt,s*.622,.417,2.155,.26,.117,.055)
    box(0x92a6aa,s*.63,.415,2.189,.13,.053,.015)
    box(0x313237,s*.872,.256,0,.072,.077,1.96)
    box(chrome,s*.91,.278,0,.012,.016,1.91)
    for(const z of [-.37,.951,-.97]){
      const p=(y,x,k)=>[s*x,y,z+k]
      for(const [yb,xb,yt,xt] of [[.33,.91,.79,.871],[.79,.871,.818,.879],[.818,.879,.89,.856]])
        face(0x49494c,p(yb,xb,0),p(yt,xt,0),p(yt,xt,.012),p(yb,xb,.012))
    }
    for(const z of [-.842,-.196]){
      box(0x454848,s*.878,.779,z,.022,.051,.206)
      box(chrome,s*.898,.788,z,.025,.033,.176)
    }
  }
  box(0x242833,0,.699,2.175,.76,.166,.037)
  for(const y of [.637,.696,.755])box(0x869396,0,y,2.201,.733,.012,.014)
  box(chrome,0,.801,2.166,.853,.024,.019)
  for(let i=-3;i<=3;i++)box(0x51565c,i*.096,.682,2.204,.011,.11,.006)
}
