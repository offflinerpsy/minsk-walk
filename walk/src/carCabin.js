// Coordinates shared by the glass, window seals and blades. t runs from the
// shoulder of the body to the edge of the roof, +Z is the direction of travel.
const sides = [-1, 1]
const rubber = 0x191e24
function windows(estate) {
  const height = estate ? 1.5 : 1.39
  const y = t => .9 + (height - .9) * t
  const w = t => .85 - .18 * t
  const rear = t => estate ? -1.98 + .24 * t : -1.75 + .63 * t
  const front = t => 1.2 - .71 * t
  return { height, y, w, rear, front }
}

// Adjacent bands tile the panes. Overlapping transparent faces would double
// the tint and produce sorting artefacts when several cars pass one another.
export const carGlass = estate => (_, face) => {
  const { y, w, rear, front } = windows(estate)
  for (const [a, b, wind, flank] of [
    [0, .74, 0x7596a4, 0x557583],
    [.74, .87, 0x8baab6, 0x668b9b],
    [.87, 1, 0x395768, 0x2c4959],
  ]) {
    const ring = t => [
      [-w(t), y(t), rear(t)], [w(t), y(t), rear(t)],
      [w(t), y(t), front(t)], [-w(t), y(t), front(t)],
    ]
    const lo = ring(a), hi = ring(b)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(i === 2 ? wind : flank, lo[i], hi[i], hi[j], lo[j])
    }
  }
}

// A tapered cushion or garment with a closed top. Lower faces are buried in
// the beltline or in the adjoining part. Rows are [y, half-width, back, front].
function pad(face, color, x, ...rows) {
  let low
  for (const [y, w, back, front] of rows) {
    const high = [
      [x-w,y,back], [x+w,y,back], [x+w,y,front], [x-w,y,front],
    ]
    if (low) for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(color, low[i], high[i], high[j], low[j])
    }
    low = high
  }
  face(color, ...low.reverse())
}

function driver(face, estate, alternate) {
  // Local +X is the left seat when looking towards +Z.
  const x = .39
  const [jacket,skin,hair] = estate
    ? alternate ? [0x25615b,0xd19a74,0x2f2520] : [0xbe7142,0xe6b392,0x85462a]
    : alternate ? [0x813c40,0xb98061,0x746859] : [0x445c71,0xd7a17c,0x392c29]
  const p = (dx, y, z) => [x + dx, y, z]
  if (estate) {
    pad(face, jacket, x, [.89,.155,-.074,.166], [1.036,.172,-.07,.136], [1.082,.076,-.026,.114])
    pad(face, 0xeee1be, x, [1.046,.078,-.039,.126], [1.112,.067,-.024,.113])
  } else {
    pad(face, jacket, x, [.89,.18,-.083,.156], [1.025,.198,-.094,.111], [1.07,.09,-.06,.08])
    pad(face, 0xac7558, x, [1.045,.052,-.023,.081], [1.134,.053,-.016,.093])
  }
  const head = (dx,y,z) => p(dx,y+(estate?.018:0)+(alternate?.021:0),z+(estate?.022:0)-(alternate?.019:0))
  // Hexagonal jaw, cheekbones and swept-back crown.
  let prev
  const profile = estate ? [
    [skin,1.088,.035,.018,.144], [skin,1.168,.079,-.053,.165],
    [skin,1.25,.083,-.069,.156], [hair,1.302,.095,-.074,.148], [hair,1.351,.055,-.048,.103],
  ] : [
    [skin,1.088,.044,.014,.144], [skin,1.168,.087,-.044,.165],
    [skin,1.25,.085,-.046,.156], [hair,1.292,.086,-.05,.157], [hair,1.33,.057,-.038,.108],
  ]
  for (const [color,y,w,b,f] of profile) {
    const temple = estate ? b + .118 : b + .08
    const ring = [
      head(-w*.6,y,b), head(w*.6,y,b), head(w,y,temple),
      head(w*.7,y,f), head(-w*.7,y,f), head(-w,y,temple),
    ]
    if (prev) for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      face(i === 0 || ((i === 1 || i === 5) && y >= 1.25) ? hair : color,
        prev[i],ring[i],ring[j],prev[j])
    }
    prev = ring
  }
  for (let i = 2; i < 6; i++) face(hair,prev[0],prev[i],prev[i-1])
  if (estate && !alternate) {
    // A gathered knot above the headrest, tapered at both sides.
    const knot = [[1.271,-.047],[1.331,-.058],[1.35,-.108],
      [1.313,-.149],[1.266,-.136],[1.244,-.088]].map(([y,z]) => head(0,y,z))
    for (const s of sides) for (let i=0;i<knot.length;i++)
      face(hair,head(s*.061,1.297,-.093),knot[i],knot[(i+1)%knot.length])
  }
  face(0x985d4d,head(-.023,1.129,.157),head(.023,1.129,.157),head(0,1.122,.159))
  // Both grips and the wheel follow the same inclined plane.
  const rim = (i,r,dz=0) => {
    const a=Math.PI*i/12
    return p(r*Math.cos(a),.956+r*Math.sin(a),.428+.39*r*Math.sin(a)+dz)
  }
  for (const s of sides) {
    face(hair,head(s*.019,1.204,.164),head(s*.053,1.206,.164),head(s*.05,1.195,.164),head(s*.022,1.195,.164))
    face(0xc38b68,head(0,1.203,.163),head(s*.014,1.162,.165),head(0,1.164,.186))
    // Sleeve runs down to the elbow and back up to the wheel.
    let elbow
    const shoulder = estate ? [.157,1.008,.04,.055] : [.179,.994,.014,.064]
    const grip=alternate ? 1.89-s*.5 : 2.28+s*.36
    const [,wy,wz]=rim(grip,.16)
    const wx=.16*Math.cos(grip*Math.PI/12)
    for (const [dx,y,z,r] of [shoulder,[.208,.947,.203,.052],[wx,wy-.018,wz-.033,.031]]) {
      const end = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => p(s*dx+u*r,y+v*r,z))
      if (elbow) for (let i=0;i<4;i++) {
        const j = (i+1)%4
        face(jacket,elbow[i],elbow[j],end[j],end[i])
      }
      elbow = end
    }
    const finger=(i,r,dz)=>rim(s>0?grip+i:12-grip-i,r,dz)
    const ring=i=>[finger(i,.135,-.029),finger(i,.185,-.038),finger(i,.19,.012),finger(i,.146,.026)]
    const low=ring(-.8),high=ring(.81)
    for(let j=0;j<4;j++)face(skin,low[j],low[(j+1)%4],high[(j+1)%4],high[j])
    face(skin,...high)
    face(skin,high[0],high[3],finger(1.25,.121,.009),finger(.18,.115,-.026))
  }
  // The lower arc of the wheel is hidden beneath the dashboard.
  for(let i=0;i<8;i++){
    const a=-1+i*1.75,b=a+1.75
    face(rubber,rim(a,.178,-.009),rim(b,.178,-.009),rim(b,.15,-.009),rim(a,.15,-.009))
    face(0x34373c,rim(a,.178,-.009),rim(b,.178,-.009),rim(b,.174,.016),rim(a,.174,.016))
  }
  face(rubber,p(-.159,.97,.433),p(.159,.97,.433),p(.036,.915,.412),p(-.036,.915,.412))
  pad(face, rubber, x, [.91,.052,.398,.625], [.978,.042,.406,.599])
}

export const carCabin = (estate, alternate=false) => (loft, face, box) => {
  const { height, y, w, rear, front } = windows(estate)
  face(0x242832, [-.837,.914,rear(.03)], [-.837,.914,1.165], [.837,.914,1.165], [.837,.914,rear(.03)])
  face(0x363b40, [-.671,height-.006,rear(1)], [.671,height-.006,rear(1)],
    [.671,height-.006,.49], [-.671,height-.006,.49])
  loft(0x30373d, [.912,.777,.555,1.146], [.973,.738,.594,.973])
  pad(face, 0x23292f, .39,[.967,.191,.558,.831],[1.035,.133,.592,.765])
  box(rubber, 0,height-.083,.465,.229,.062,.042)
  face(rubber,[-.013,height-.061,.465],[.013,height-.061,.465],[.013,height-.006,.465],[-.013,height-.006,.465])
  loft(0x383a3f,[.91,.691,-1.237,-.998],[1.028,.623,-1.237,-1.074])
  for (const s of sides) {
    const x = s*.39
    pad(face, 0x41454c,x,[.909,.247,-.203,-.035],[1.027,.219,-.222,-.082],[1.058,.171,-.208,-.091])
    face(0x545964,[x-.141,.919,-.036],[x+.141,.919,-.036],[x+.112,1.028,-.078],[x-.112,1.028,-.078])
    for (const [z,top] of [[-.155,1.238],[-1.137,1.169]]) {
      pad(face, 0x292e35,x,[top-.164,.102,z-.052,z+.062],
        [top-.041,.124,z-.07,z+.054],[top,.093,z-.056,z+.036])
      for (const dx of [-.062,.062]) face(0x858b91,
        [x+dx-.009,1.02,z],[x+dx+.009,1.02,z],[x+dx+.009,top-.15,z],[x+dx-.009,top-.15,z])
    }
    const side = (t,z,offset=.009) => [s*(w(t)+offset),y(t),z]
    for (const [a,b,color] of [[0,.029,0xa3acaf],[.029,.055,rubber],[.96,1,rubber]]) {
      face(color,side(a,rear(a)+.04),side(a,front(a)-.05),side(b,front(b)-.05),side(b,rear(b)+.04))
    }
    for (const [a,b,r] of [[-.37,-.409,.062],estate ? [-1.344,-1.25,.041] : [-1.254,-.859,.018]]) {
      face(rubber,side(.05,a-r),side(.05,a+r),side(.96,b+r),side(.96,b-r))
      face(0x3b434b,side(.05,a+r-.014,.012),side(.05,a+r,.012),side(.96,b+r,.012),side(.96,b+r-.014,.012))
    }
    if (estate) {
      // Raised rails with sloping feet integrated into the roof.
      const rail = (u,h,z) => [s*.52+u,h,z]
      const path = [[-1.58,1.54],[-1.41,1.632],[.126,1.632],[.298,1.54]]
      for (let i=1;i<path.length;i++) {
        const [a,ha] = path[i-1], [b,hb] = path[i]
        for (const u of [-.025,.025]) face(rubber,rail(u,ha,a),rail(u,hb,b),rail(u,hb-.038,b),rail(u,ha-.038,a))
        face(0x687178,rail(-.025,ha,a),rail(-.025,hb,b),rail(.025,hb,b),rail(.025,ha,a))
      }
    }
    const blade = (x,t,d) => [x,y(t),front(t)+d]
    const cx = .325*s
    face(rubber,blade(cx-.293,.109,.016),blade(cx+.293,.072,.016),
      blade(cx+.293,.092,.016),blade(cx-.293,.129,.016))
    face(rubber,blade(cx+.25,.012,.023),blade(cx+.282,.012,.023),
      blade(cx+.012,.1,.023),blade(cx-.021,.1,.023))
  }
  driver(face, estate, alternate)
}
