// The OSM wings still supply every axis and grade. The crossing photos show
// the stone base and dark joinery, not individual tenants. These unlettered
// displays, products and guessed recess dimensions are illustrative.
const slab = -2, oak = -3, brass = -4, goods = -5, light = -6, iron = -7, glaze = -8
const sides = [-1, 1]
const packs = [0xc98553, 0x497570, 0xe2c499, 0x903f31, 0x415267, 0xaf8258, 0x8b9c86]
const metal = 0x342f2e, lip = 0xb38a54, ink = 0x433634

// Coordinates across the elevation increase to the walker's left.
// Reuse the avenue's one glass pass. Stone occludes the pane above the arch.
function pane(panes, P, r, y, top) {
  const a = P(-r, y, -.15), b = P(-r, top, -.15)
  const c = P(r, top, -.15), d = P(r, y, -.15)
  const normal = [(c[2]-b[2])/(2*r), 0, (b[0]-c[0])/(2*r)]
  for (const point of [a,b,c,a,c,d]) {
    panes.positions.push(...point)
    panes.normals.push(...normal)
  }
}

// Fit a solid recess behind each bay. Leave the opening and back wall in
// the city shell when trim and fittings are outside their respective LODs.
export function shopBay({ shell, trim, p, a, width, sill, lintel, arched, door, style, seed, stone, head: upper, belt }) {
  const fittings = shell.fittings, P = (x,y,z=0) => p(a+x,sill+y,z)
  const h = lintel-sill, half = width/2, round = arched
  const r = Math.min(1.25, width * (door ? .277 : .348))
  const floor = door ? 0 : .21
  const head = h - (door ? h*.14 : .22)
  const axis = head - (round ? Math.min(r, h*.268) : 0)
  const rail = round ? axis : head*.78
  const back = door ? -.34 : -1.24

  function face(batch,x0,x1,y0,y1,z,c,m) {
    batch.quad(P(x0,y0,z),P(x0,y1,z),P(x1,y1,z),P(x1,y0,z),c,m)
  }
  // Open backs stay flush with opaque surfaces. Separate end, top and bottom
  // faces give the sill, mullions and shelf fronts their changing silhouettes.
  function box(batch,x,y,z,w,H,D,c,m,ends=true) {
    const l=x-w/2, u=x+w/2, b=y+H, q=z-D
    face(batch,l,u,y,b,z,c,m)
    if (D<=0) return
    const levels = m === oak || m === goods ? [b] : [y,b]
    for (const Y of levels)
      batch.quad(P(l,Y,z),P(l,Y,q),P(u,Y,q),P(u,Y,z),c,m)
    if (ends) for (const X of [l,u])
      batch.quad(P(X,y,z),P(X,b,z),P(X,b,q),P(X,y,q),c,m)
  }
  // Negative U indicates the recessed rear of a display. Keep the existing
  // bay identity and random seed for each retail and arcade panel.
  const rear = door ? half : r
  shell.quad(P(-rear,0,back),P(-rear,h,back),P(rear,h,back),P(rear,0,back),
    door ? stone : packs[seed%packs.length],style,door ? 1 : -1,1)
  for (const s of sides) {
    const x=s*r
    face(shell,s<0?-half:r,s<0?-r:half,0,h,0,stone,slab)
    shell.quad(P(x,floor,.132),P(x,axis,.132),P(x,axis,back),P(x,floor,back),0x725f50,slab)
    trim.quad(P(x,floor,.132),P(x,axis,.132),P(x+s*.134,axis),P(x+s*.134,floor),0xad9580,slab)
    face(trim,x-.04,x+.04,floor,axis,-.086,metal,iron)
  }
  if (!door) face(shell,-r,r,0,floor,0,0x4b403b,slab)
  shell.quad(P(-r,floor,back),P(-r,floor),P(r,floor),P(r,floor,back),0x74665b,slab)
  box(trim,0,floor-.098,.22,r*2+.39,.098,.22,0x806d60,slab)
  if (round) {
    const arc = (i,offset,z) => {
      const t=Math.PI*i/10
      return P((r+offset)*Math.cos(t),axis+(head-axis+offset)*Math.sin(t),z)
    }
    for (let k=0;k<10;k++) {
      shell.quad(arc(k,0,0),P(r*Math.cos(k*Math.PI/10),h),
        P(r*Math.cos((k+1)*Math.PI/10),h),arc(k+1,0,0),stone,slab)
      shell.quad(arc(k,0,back),arc(k,0,.132),arc(k+1,0,.132),arc(k+1,0,back),0x6d5647,slab)
      trim.quad(arc(k,0,.132),arc(k,.134,0),arc(k+1,.134,0),arc(k+1,0,.132),
        k%2 ? 0xb49d84 : 0xa18a76,slab)
      fittings.quad(arc(k,0,-.084),arc(k,-.055,-.084),arc(k+1,-.055,-.084),arc(k+1,0,-.084),metal,iron)
      if (k && !(k%2))
        fittings.quad(P(-.025,axis,-.083),P(.025,axis,-.083),arc(k+.08,0,-.083),arc(k-.08,0,-.083),metal,iron)
    }
    box(trim,0,head-.063,.175,.228,.23,.18,0xd5bda2,slab)
  } else {
    face(shell,-r,r,axis,h,0,stone,slab)
    shell.quad(P(-r,head,.12),P(-r,head,back),P(r,head,back),P(r,head,.12),0x604f43,slab)
    box(trim,0,head,.147,2*r+.38,.126,.15,0xa18a76,slab)
  }
  // The first residential row uses the classical 108 × 148 atlas opening.
  // Solid reveals and drip edges give its otherwise flat sashes a shadow.
  const pitch = (belt-upper)/256, base = upper-sill+68*pitch, side=width*54/256
  box(trim,0,base-.083,.18,side*2+.26,.083,.18,0x9c8c7a,slab)
  for (const s of sides) {
    const x=s*side
    trim.quad(P(x,base),P(x,base+148*pitch),P(x+s*.065,base+148*pitch,.076),
      P(x+s*.065,base,.076),0x857562,slab)
  }
  face(fittings,-.026,.026,base,base+148*pitch,.048,metal,iron)
  face(fittings,-side,side,base+98*pitch,base+103*pitch,.05,metal,iron)
  if (door) {
    // Double oak leaves are on the original atlas. Fit pulls at hand height.
    for (const s of sides) {
      const leaf = s*width*.126
      box(fittings,leaf,.083,-.322,.195*width,h*.285,.018,0x613c29,oak)
      box(fittings,leaf,.132,-.306,.168*width,h*.285-.098,.016,0x4a3024,oak)
      box(fittings,leaf,.059,-.302,.211*width,.069,.038,0x906833,brass)
      box(fittings,s*.123,.86,-.215,.037,.5,.045,lip,brass)
      for (const y of [.87,1.31]) box(fittings,s*.123,y,-.23,.046,.037,.11,lip,brass)
      const x=s*(r+.23)
      box(fittings,x,1.55,.16,.18,.47,.165,metal,iron)
      box(fittings,x,1.604,.185,.11,.36,.037,0xffcf87,light)
    }
    if (round) box(fittings,0,axis-.05,-.073,r*2,.1,.11,metal,iron)
    box(fittings,0,axis-.11,-.14,r*1.76,.041,.07,0xffd599,light)
    return
  }
  pane(shell.panes,P,r,floor,head)
  box(trim,0,rail-.055,.013,r*2,.11,.15,metal,iron,false)
  box(fittings,0,rail+.022,.02,r*2,.019,.01,lip,brass,false)
  box(fittings,0,floor,-.031,r*2,.082,.12,metal,iron,false)
  for (const s of sides) {
    const x = s*r*(seed%2 ? .34 : .46)
    box(trim,x,floor,-.048,.063,rail-floor,.105,metal,iron)
    face(fittings,x-.014,x+.014,floor,rail,-.043,0x98744a,brass)
  }

  const item = (x,y,z,w,h,depth,color,finish,ends=true) => {
    if (!(depth>=0 && depth<=1.25 && Number.isFinite(finish))) throw Error("Invalid display fitting dimensions")
    box(fittings,x,y,z,w,h,depth,color,finish,ends)
  }
  const variant=seed%4
  // Low stepped display stands, packages and glazed ceramic vessels. Place the back row well behind the front.
  const rack=(x,y,z,w,H) => {
    item(x,y,z,w,H-.04,.25,variant===1 ? 0x4b675e : 0x916046,oak)
    item(x,y+H-.04,z+.01,w+.044,.04,.275,0xdec095,goods)
    face(fittings,x-w/2,x+w/2,y+.008,y+.052,z+.006,0x38281f,oak)
  }
  if (variant===0 || variant===2) {
    for (let j=0;j<2;j++) {
      const y=.77+j*.54, z=-.39-j*.46
      rack(0,floor,z,1.75*r,y-floor)
      for (let k=0;k<5;k++) {
        const x=(k-2)*.33*r, H=.204+.03*((seed+k+3*j)%5)
        const c=packs[(k+seed+2*j)%packs.length]
        item(x,y,z-.05,.225*r,H,.12,c,goods)
        item(x,y+H*.51,z-.04,.149*r,H*.28,.012,0xf7d398,goods)
        item(x,y+H*.64,z-.033,.097*r,.022,.009,ink,oak)
      }
    }
  } else {
    for (let j=0;j<3;j++) {
      const x=(j-1)*r*.604, z=j===1 ? -.73 : -.375
      const y=.57+.19*((seed+j)%3)
      rack(x,floor,z,.432*r,y-floor)
      const W=(.14+.015*((j+seed)%3))*r, high=.29+.13*((seed+j*2)%3)
      // The UV origin stays on the foot so painted bands follow the body.
      const at=(k,w,h)=>P(x+Math.cos(k*Math.PI/4)*w*W,y+h*high,z-.155+Math.sin(k*Math.PI/4)*w*W)
      const c=packs[(j*3+seed)%packs.length]
      for(let k=0;k<8;k++) {
        fittings.quad(at(k,.57,0),at(k,1,.59),at(k+1,1,.59),at(k+1,.57,0),c,glaze,1,1)
        fittings.quad(at(k,1,.59),at(k,.39,.85),at(k+1,.39,.85),at(k+1,1,.59),c,glaze)
        fittings.quad(at(k,.39,.85),at(k,.48,1),at(k+1,.48,1),at(k+1,.39,.85),0xdcb773,brass)
      }
    }
  }
  const drop=rail+.213
  for (const s of sides) {
    const x=s*r*.285
    item(x,drop,-.78,.021,head-drop,0,metal,iron)
    fittings.quad(P(x-.17,drop-.02,-.775),P(x-.064,drop+.13,-.775),
      P(x+.064,drop+.13,-.775),P(x+.17,drop-.02,-.775),variant<2 ? 0xc08d57 : 0x437269,goods)
    for(const d of sides)
      fittings.quad(P(x+d*.17,drop-.02,-.775),P(x+d*.064,drop+.13,-.775),
        P(x+d*.064,drop+.13,-.89),P(x+d*.17,drop-.02,-1),0x76503a,oak)
    item(x,drop-.052,-.776,.33,.034,.22,0xffe1a6,light,false)
  }
}
