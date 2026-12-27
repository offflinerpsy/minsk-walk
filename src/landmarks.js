import * as T from 'three'

// Metres, ground at y=0, front elevation facing +Z. See architecture.md for survey sources.
// Geometry is shared. Clone before baking a mesh transform into its geometry.
const sides = [-1, 1], pi = Math.PI
const bone = 0xeae8df, chalk = 0xf7f8f6, ivory = 0xf1e3d4, shadow = 0xc5b8a4
const stone = 0x91877e, slate = 0x443f41, patina = 0x377f6a, tile = 0x984d3f
const iron = 0x282730, gold = 0xd8a14c, pane = 0x38474e, oak = 0x673d30
const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 12, 8)
const materials = new Map()

function part(parent, x=0, z=0, angle=0) {
  const g = new T.Group()
  g.position.set(x, 0, z)
  g.rotation.y = angle
  parent.add(g)
  return g
}
function mesh(g, geometry, color, x,y,z, w=1,h=1,d=1) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({
    color, roughness: color===gold ? .36 : color===pane ? .18 : .84,
    metalness: color===gold ? .38 : 0
  }))
  const m = new T.Mesh(geometry, materials.get(color))
  m.position.set(x,y,z)
  m.scale.set(w,h,d)
  g.add(m)
  return m
}
function box(g,c,x,y,z,w,h,d) {
  return mesh(g,cube,c,x,y,z,w,h,d)
}
function ball(g,c,x,y,z,r) {
  return mesh(g,sphere,c,x,y,z,r,r,r)
}
function drum(g,c,x,y,z,r,h,rt=r,n=16) {
  return mesh(g,new T.CylinderGeometry(rt,r,h,n),c,x,y,z)
}
function disc(g,c,x,y,z,r) {
  drum(g,c,x,y,z,r,.06,r,24).rotation.x=pi/2
}
function lathe(g,c,x,y,z,profile) {
  const curve=profile.map(([r,h]) => new T.Vector2(r,h))
  return mesh(g, new T.LatheGeometry(curve,20), c,x,y,z)
}
// Extrude a section in the XY plane. Indexed attributes also work in merged scenes.
function relief(g,c,x,y,z,points,depth) {
  const shape = new T.Shape(points.map(p => new T.Vector2(...p)))
  const geo = new T.ExtrudeGeometry(shape, {depth,bevelEnabled:false})
  geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
  return mesh(g,geo,c,x,y,z-depth/2)
}
function beam(g,c,x1,y1,x2,y2,z,h,d) {
  const b=box(g,c,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),h,d)
  b.rotation.z=Math.atan2(y2-y1,x2-x1)
  return b
}
function gable(g,c,x,y,z,w,h,d) {
  relief(g,c,x,y,z,[[-w/2,0],[0,h],[w/2,0]],d)
  for(const s of sides) beam(g,c,x+s*w/2,y,x,y+h,z,.14,d+.08)
}
function cornice(g,x,y,z,w,d,c=chalk,top=stone) {
  box(g,c,x,y-.23,z,w+.26,.3,d+.26)
  box(g,c,x,y-.05,z,w+.55,.16,d+.55)
  box(g,top,x,y+.055,z,w+.61,.06,d+.61)
}
// Base at y. Each concentric layer has a small projected reveal.
function arch(g,c,x,y,z,w,h,rise=w*.5,d=.08) {
  const outline=[[-w/2,0],[w/2,0]]
  for(let i=0;i<=12;i++) outline.push([Math.cos(i*pi/12)*w/2,h-rise+rise*Math.sin(i*pi/12)])
  relief(g,c,x,y,z,outline,d)
}
function light(g,x,y,z,w,h,round=.26,trim=chalk,glass=pane,grid=true) {
  if(round) {
    arch(g,shadow,x,y-.07,z+.05,w+.39,h+.32,w*round+.19,.13)
    arch(g,trim,x,y-.05,z+.11,w+.28,h+.22,w*round+.13,.1)
    arch(g,glass,x,y,z+.16,w,h,w*round,.055)
  } else {
    box(g,trim,x,y+h/2,z+.07,w+.24,h+.24,.19)
    box(g,glass,x,y+h/2,z+.18,w,h,.05)
  }
  box(g,trim,x,y-.075,z+.17,w+.5,.16,.4)
  if(!grid) return
  if(glass===oak) {
    // Framed double door with lower and upper raised panels.
    const jamb=w/2, panel=(h-round*w-.09)/2
    for(const s of sides) {
      for(const j of [0,1]) {
        box(g,0x412620,x+s*jamb/2,y+panel*(.5+j),z+.202,jamb-.15,panel-.15,.046)
        box(g,oak,x+s*jamb/2,y+panel*(.5+j),z+.232,jamb-.23,panel-.26,.061)
      }
      box(g,gold,x+s*.13,y+1.22,z+.282,.054,.33,.061)
    }
    box(g,0x3c2720,x,y+panel,z+.223,.041,2*panel,.06)
    if(round)box(g,0x422b29,x,y+2*panel,z+.223,w,.095,.09)
    return
  }
  const col=shadow
  const cols=w>2 ? 3 : 2, rows=Math.max(2,Math.round(h/.78))
  for(let i=1;i<cols;i++) box(g,col,x+w*(i/cols-.5),y+h*.48,z+.208,.052,h*.96,.064)
  for(let i=1;i<rows;i++) box(g,col,x,y+h*i/rows,z+.2,w,.046,.057)
}
function column(g,x,z,y,h,r,c=chalk) {
  const a=1.36*r
  drum(g,c,x,y+h/2,z,r,h-.74*r,r*.84)
  for(const s of sides) {
    const end=y+(s>0?h:0)
    box(g,c,x,end-s*.18*r,z,2*a,.36*r,2*a)
    drum(g,c,x,end-s*.48*r,z,r*1.22,.27*r)
    drum(g,c,x,end-s*.8*r,z,r*1.06,.16*r)
  }
}
function rail(g,w,z,y,h,c=bone) {
  box(g,c,0,y+h,z,w,.115,.17)
  box(g,c,0,y,z,w,.12,.17)
  const n=Math.ceil(w/.31)
  for(let i=0;i<=n;i++) {
    const t=i%6===0?.135:.069
    box(g,c,w*(i/n-.5),y+h/2,z,t,h,t)
  }
}
function cross(g,x,y,z,h,c=iron) {
  ball(g,gold,x,y,z,.13*h)
  box(g,c,x,y+h*.48,z,h*.06,h,h*.06)
  box(g,c,x,y+h*.68,z,h*.57,h*.063,h*.06)
  for(const s of sides) ball(g,c,x+s*h*.285,y+h*.68,z,h*.048)
}
function faceRing(g,x,z,fn) {
  for(let i=0;i<4;i++) fn(part(g,x,z,i*pi/2),i)
}

function cityHall(g) {
  // The rear arcade and projecting stair are off the axis of the clock.
  box(g,bone,0,5.43,-.34,32,10.86,10.35)
  box(g,stone,0,.2,-.34,32.3,.4,10.57)
  cornice(g,0,10.92,-.34,32.1,10.35)
  // A four-pitched roof with clipped ridge ends.
  const roof = new T.BoxGeometry(39.62,3.47,11.14)
  const pts=roof.attributes.position
  for(let i=0;i<pts.count;i++) if(pts.getY(i)>0) {
    pts.setX(i,pts.getX(i)*.72)
    pts.setZ(i,pts.getZ(i)*.009)
  }
  roof.computeVertexNormals()
  mesh(g,roof,slate,0,12.76,-.34)
  box(g,slate,0,14.52,-.34,28.6,.14,.23)
  for(const s of sides) {
    const end=part(g,16*s,-.34,s*pi/2)
    for(const x of [-4.48,-1.65,1.65,4.48]) column(end,x,2.68,0,9.84,.454)
    for(const x of [-2.9,0,2.9]) {
      light(end,x,.62,0,1.36,2.08,0)
      light(end,x,5.36,0,1.34,2.66,0)
    }
    box(end,bone,0,10.32,1.8,10.36,1.04,3.46)
    cornice(end,0,10.92,1.9,10.43,3.26)
    box(end,chalk,0,4.49,1.45,9.17,.32,2.89)
    rail(end,8.87,2.72,4.64,.97)
    for(const x of [6.92,9.4,11.88,14.35]) {
      light(g,s*x,.88,4.84,1.22,1.88,0)
      light(g,s*x,5.81,4.84,1.22,2.47,0)
    }
    for(const x of [10.1,13.9]) {
      box(g,bone,x*s,13.45,2.4,.7,2.4,.74)
      box(g,slate,x*s,14.65,2.4,.91,.17,.93)
    }
  }
  for(const s of sides) {
    for(let i=0;i<13;i++)box(g,bone,s*(6.7+i*.68),10.38,4.9,.28,.29,.39)
    for(let i=0;i<12;i++)box(g,bone,s*15.69,.96+.76*i,4.91,.58,.68,.28)
  }
  const rear=part(g,0,-5.52,pi)
  for(let i=-5;i<=5;i++) light(rear,i*2.79,5.96,0,1.18,2.37,0)
  for(const x of [-12,-8,0,8,12]) light(rear,x,.24,0,1.62,3.2,.49,chalk,oak)
  for(const s of sides) {
    const arcade=part(rear,10*s,3.2,pi/2*s)
    box(arcade,bone,0,2.14,0,6.62,4.28,.36)
    cornice(arcade,0,4.35,0,6.61,.36)
    for(const x of [-1.56,1.56]) light(arcade,x,.28,.18,2.18,3.23,.5)
  }
  box(rear,bone,0,2.23,6.45,20.24,4.46,.47)
  box(rear,slate,0,4.56,3.29,20.68,.3,6.79)
  for(let i=-3;i<=3;i++) light(rear,i*2.79,.3,6.7,1.99,3.28,.5)
  cornice(rear,0,4.51,6.36,20.38,.45)

  // Ionic portico, arched recess, tympanum and balcony.
  box(g,bone,0,5.4,6.9,12.65,10.8,4.2)
  for(const s of sides) {
    const flank=part(g,s*6.33,6.88,s*pi/2)
    light(flank,0,.95,0,1.29,1.94,0)
    light(flank,0,5.67,0,1.29,2.56,0)
    for(const x of [2.65,5.54]) column(g,s*x,11.65,.15,9.73,.47)
    arch(g,shadow,s*4.08,.14,9.09,1.97,3.77,.97)
    arch(g,iron,s*4.08,.2,9.17,1.7,3.53,.85)
    box(g,shadow,s*4.08,1.51,9.27,1.48,2.58,.08)
    for(const y of [.93,2.11]) {
      disc(g,slate,s*4.08,y,9.36,.32)
      disc(g,0xaf8160,s*4.08,y,9.42,.24)
    }
    box(g,slate,s*1.49,2.68,9.12,.76,.67,.17)
    for(let j=0;j<4;j++)box(g,gold,s*1.49,2.52+.094*j,9.214,.44-j*.043,.023,.029)
    box(g,bone,s*2.66,7.76,9.13,.61,4.98,.31)
    box(g,chalk,s*2.66,9.95,9.16,.78,.35,.51)
    light(g,s*4.03,5.67,9,1.24,2.57,0)
  }
  box(g,stone,0,.1,10.56,12.91,.2,3.89)
  light(g,0,.24,9,1.58,2.94,0,chalk,oak)
  arch(g,bone,0,5.12,9.035,2.58,5.37,1.29,.09)
  arch(g,chalk,0,5.13,9.113,2.21,5.17,1.11,.08)
  light(g,0,5.16,9.16,1.52,2.92,0)
  box(g,bone,0,4.85,10.23,11.05,.36,2.54)
  rail(g,10.69,11.29,5.01,1.01)
  box(g,bone,0,10.36,10.57,12.78,1.18,3.4)
  cornice(g,0,10.98,10.6,12.83,3.29)
  gable(g,bone,0,11.04,10.48,13.05,3.46,3.71)
  arch(g,shadow,0,10.03,12.43,4.12,2.88,2.07)
  arch(g,0xd9d1c1,0,10.02,12.51,3.84,2.69,1.9)
  for(const s of sides) {
    beam(g,chalk,0,14.47,s*6.59,11.04,12.42,.32,.42)
    beam(g,slate,0,14.7,s*6.73,11.16,10.64,.15,4.09)
    for(let i=1;i<=11;i++) box(g,chalk,s*i*.55,14.05-i*.285,12.46,.22,.28,.23)
  }

  const tower=part(g,0,4.72)
  box(tower,bone,0,13.34,0,8.26,4.84,8.26)
  cornice(tower,0,15.76,0,9.4,9.4)
  box(tower,bone,0,19.1,0,6.43,6.75,6.43)
  cornice(tower,0,22.42,0,6.6,6.6)
  box(tower,bone,0,24.26,0,6.43,3.54,6.43)
  cornice(tower,0,26.01,0,6.04,6.04)
  faceRing(tower,0,0,(f,i)=>{
    rail(f,9.61,4.79,15.86,1.04,chalk)
    for(const s of sides) {
      box(f,chalk,s*2.98,19.1,3.28,.59,5.83,.43)
      box(f,chalk,s*2.98,21.83,3.32,.78,.49,.62)
    }
    light(f,0,16.53,3.23,1.23,2.12,.5)
    if(i%2) light(f,0,19.67,3.23,1.04,1.21,.5)
    else {
      disc(f,chalk,0,20.31,3.24,.87)
      disc(f,stone,0,20.31,3.31,.74)
      disc(f,0x435263,0,20.31,3.37,.57)
      for(const s of sides) {
        beam(f,shadow,0,20.15,s*.35,20.55,3.41,.11,.08)
        beam(f,shadow,0,20.25,s*.39,20.23,3.41,.11,.08)
      }
      disc(f,gold,0,20.54,3.48,.1)
      box(f,gold,0,20.16,3.48,.17,.52,.08)
    }
    disc(f,slate,0,24.26,3.25,1.04)
    disc(f,chalk,0,24.26,3.31,.94)
    for(let i=0;i<12;i++) {
      const a=i*pi/6
      box(f,iron,Math.sin(a)*.77,24.26+Math.cos(a)*.77,3.36,.074,.188,.066).rotation.z=-a
    }
    beam(f,iron,0,24.26,-.41,24.59,3.39,.09,.09)
    beam(f,iron,0,24.26,.58,24.66,3.39,.068,.09)
    disc(f,gold,0,24.26,3.45,.111)
  })
  for(const [y,r,b,h] of [[26.46,4.65,4.24,.78],[27.11,4.24,3.41,.56],[27.63,3.41,1.03,.54]]) {
    drum(tower,slate,0,y,0,r,h,b,4).rotation.y=pi/4
  }
  drum(tower,iron,0,29.82,0,.21,4.35,.06)
  box(tower,iron,0,31.42,0,2.14,.09,.09)
  relief(tower,iron,0,31.42,0,[[-1.4,0],[-.83,.3],[-.83,-.3]],.11)
  relief(tower,iron,0,31.42,0,[[.45,.2],[1.31,.36],[1.15,0],[1.31,-.36],[.45,-.2]],.11)
}

// A recessed belfry with paired piers and a moulded impost, on all four sides.
function belfry(g,y,top,w,opening,c,trim=chalk,open=false) {
  const h=top-y
  if(open) {
    const r=opening*.39
    box(g,c,0,y+.07*h,0,w,.14*h,w)
    box(g,iron,0,y+h*.705,0,.17,.23,w-.57)
    drum(g,iron,0,y+h*.52,0,.07,h*.36)
    lathe(g,0x48403c,0,y+.32*h,0,[[0,0],[r,0],[r,.09],[.73*r,.24],[.56*r,.79*r],[.54*r,1.25*r],[.41*r,1.42*r],[0,1.48*r]])
    ball(g,iron,0,y+.32*h-.04,0,.09)
  } else box(g,c,0,y+h/2,0,w,h,w)
  cornice(g,0,top,0,w,w,trim,slate)
  faceRing(g,0,0,f=>{
    for(const s of sides) {
      const x=s*(w/2-.35)
      box(f,trim,x,y+h/2,w/2,.59,h-.14,.34)
      box(f,trim,x,y+.27,w/2,.74,.42,.51)
      box(f,trim,x,top-.65,w/2,.81,.41,.57)
    }
    if(open) {
      const r=opening/2, mid=h*.798-r, low=h*.14
      const soffit=[[-w/2,low],[-w/2,h],[w/2,h],[w/2,low],[r,low]]
      const casing=[]
      for(let j=0;j<=12;j++){
        const a=pi*j/12
        const p=[Math.cos(a)*r,mid+Math.sin(a)*r]
        soffit.push(p)
        casing.push(p)
      }
      for(let j=12;j>=0;j--) {
        const a=pi*j/12
        casing.push([Math.cos(a)*(r+.16),mid+Math.sin(a)*(r+.16)])
      }
      soffit.push([-r,low])
      relief(f,c,0,y,w/2-.28,soffit,.56)
      relief(f,trim,0,y,w/2+.04,casing,.14)
      for(const s of sides) box(f,trim,s*(r+.08),y+(mid+low)/2,w/2+.04,.16,mid-low,.14)
      rail(f,opening+.16,w/2+.09,y+low,.67,iron)
    } else {
      light(f,0,y+h*.141,w/2,opening,h*.657,.5,trim,iron,false)
      for(let j=0;j<5;j++) box(f,0x484246,0,y+h*(.193+.081*j),w/2+.208,opening,.075,.079)
    }
  })
}
function nave(g,w,depth,z,aisle,h,rise,sideH,roof,c,bays) {
  box(g,c,0,h/2,z,w,h,depth)
  box(g,c,0,sideH/2,z,w+2*aisle,sideH,depth-.15)
  cornice(g,0,h,z,w,depth,bone,roof)
  cornice(g,0,sideH,z,w+2*aisle,depth-.18,bone,roof)
  gable(g,roof,0,h+.04,z,w+.55,rise,depth+.38)
  for(const s of sides) {
    const side=part(g,0,z,s*pi/2)
    const eave=w/2+aisle
    const slope=part(g,0,z,s===1?0:pi)
    relief(slope,roof,w/2,sideH+.08,0,[[0,0],[0,2.01],[aisle+.27,0]],depth-.04)
    box(side,stone,0,.28,eave,depth,.56,.34)
    for(let i=0;i<bays;i++) {
      const x=depth*((i+.5)/bays-.5)
      light(side,x,sideH-4.72,eave,1.52,3.6,.48)
      const wh=h-sideH-3.57
      light(side,x,h-wh-1,w/2,1.62,wh,.4)
      if(i>0) {
        box(side,bone,x-depth/bays*.5,sideH*.5,eave,.41,sideH-.56,.39)
        box(side,bone,x-depth/bays*.5,(sideH+h)/2,w/2,.34,h-sideH-.68,.31)
      }
    }
  }
}
function holySpirit(g) {
  nave(g,9,23.08,-1.86,4.38,13,2.96,8,patina,chalk,4)
  // Small ridge lantern and regular dormers on the nave.
  drum(g,chalk,0,16.54,-11.58,.7,1.71,.7,8)
  drum(g,slate,0,17.94,-11.58,.92,1.16,.1,8)
  cross(g,0,18.49,-11.58,.98)
  for(const s of sides) {
    const side=part(g,0,0,s*pi/2)
    for(const t of [-8,-2.9,2.2,7.3]) {
      arch(side,patina,s*t,13.39,3.17,.86,.91,.44,1.32)
      arch(side,iron,s*t,13.45,3.87,.56,.65,.28)
    }
    for(const t of [-7.6,-2,3.6]) {
      arch(side,patina,s*t,8.32,7.07,.73,.79,.37,1.2)
      arch(side,iron,s*t,8.4,7.72,.48,.52,.24)
    }
  }
  // Polygonal sanctuary.
  drum(g,chalk,0,6.45,-11.76,4.94,12.9,4.94,8).rotation.y=pi/8
  drum(g,bone,0,12.78,-11.76,5.11,.38,5.11,8).rotation.y=pi/8
  drum(g,patina,0,14.47,-11.76,5.24,3.02,0,8).rotation.y=pi/8
  for(const s of [-1,0,1]) {
    const back=part(g,0,-11.76,pi+s*pi/4)
    light(back,0,6.74,4.57,1.44,4.65,.45)
  }
  box(g,chalk,0,4.25,13,21.34,8.5,6.81)
  box(g,0x5e5a56,0,.33,13,21.49,.66,6.98)
  cornice(g,0,8.43,13,21.36,6.84,bone)
  box(g,chalk,0,10.84,13,20.85,4.9,6.24)
  cornice(g,0,13.28,13,20.98,6.28,chalk,slate)
  for(const s of sides) {
    const f=part(g,s*10.68,13,s*pi/2)
    arch(f,bone,0,.65,0,3.68,6.85,1.84)
    arch(f,chalk,0,.7,.061,3.25,6.42,1.64)
    light(f,0,.16,.12,1.47,2.57,.39,chalk,oak)
    gable(f,slate,0,3.05,.55,2.52,.56,1.25)
    light(f,0,9.39,-.25,1.49,2.52,.22)
    light(g,s*7.21,1.49,16.41,1.19,1.89,.23)
    light(g,s*7.21,4.82,16.41,1.36,2.11,.25)
    light(g,s*7.21,9.47,16.13,1.41,2.29,.28)
    for(const x of [3.94,10.01]) {
      box(g,chalk,s*x,4.35,16.44,.66,7.78,.36)
      box(g,bone,s*x,8,16.45,.92,.35,.48)
      box(g,chalk,s*x,10.76,16.18,.49,4.41,.31)
      box(g,bone,s*x,12.72,16.26,.76,.32,.54)
    }
    const tower=part(g,s*7.28,13)
    belfry(tower,13.26,19.27,5.12,1.36,chalk,bone)
    belfry(tower,19.29,23.5,4.02,1.51,chalk,bone,true)
    lathe(tower,slate,0,23.5,0,[[2.53,0],[2.18,.35],[1.92,.79],[1.52,1.86],[.72,2.28],[0,2.3]])
    faceRing(tower,0,0,dormer=>{
      arch(dormer,chalk,0,23.52,1.51,1.49,1.9,.77,.75)
      arch(dormer,iron,0,23.54,1.96,.88,1.36,.44)
    })
    drum(tower,chalk,0,26.38,0,.91,1.62,.79,8)
    faceRing(tower,0,0,lantern=>arch(lantern,iron,0,25.86,.83,.51,1.04,.28))
    lathe(tower,slate,0,27.09,0,[[1.11,0],[.89,.32],[.66,.69],[.57,1.25],[.34,1.66],[.26,2.04],[0,2.34]])
    cross(tower,0,29.36,0,1.47)
  }
  light(g,0,9.22,16.13,1.71,2.67,.39)
  light(g,0,4.81,16.41,1.82,2.32,.35)
  for(const s of sides) {
    box(g,slate,s*3.21,2.91,16.68,.1,.31,.55)
    box(g,gold,s*3.21,3.01,17,.34,.47,.33)
    drum(g,slate,s*3.21,3.39,17,.37,.32,.1,4).rotation.y=pi/4
    box(g,stone,s*3.21,2.2,16.51,.47,.66,.14)
  }
  for(let i=0;i<3;i++) box(g,stone,0,.075+i*.15,16.93-i*.17,4.31-i*.18,.15,1.53-i*.34)
  light(g,0,.48,16.41,2.11,3.06,.39,chalk,oak)
  for(const s of sides) column(g,s*1.48,16.78,.44,2.59,.17)
  arch(g,bone,0,3.01,16.8,3.88,1.12,1.06,.53)
  arch(g,chalk,0,3.04,17.09,3.51,.86,.86)
  disc(g,gold,0,3.42,17.17,.24)
  for(const x of [-7.21,0,7.21]) {
    box(g,slate,x,4.31,16.77,2.17,.09,.76).rotation.x=.41
  }
  arch(g,slate,0,2.94,17.08,2.71,.42,.39,1.41)
  // Central Baroque gable. The mosaic is suggested in coloured stone.
  relief(g,chalk,0,13.22,15.28,[
    [-4.69,0],[-4.69,.6],[-3.66,.88],[-3,2.1],[-2.74,4.37],[-2.88,5.01],
    [-1.48,5.34],[0,6.1],[1.48,5.34],[2.88,5.01],[2.74,4.37],[3,2.1],[3.66,.88],[4.69,.6],[4.69,0]
  ],1.13)
  for(const s of sides) {
    box(g,bone,s*2.21,15.74,15.89,.48,4.89,.39)
    beam(g,slate,0,19.42,2.91*s,18.26,15.39,.13,1.53)
    beam(g,slate,s*2.77,17.99,s*3.14,15.29,15.34,.14,1.34)
    beam(g,slate,s*3.14,15.29,s*4.61,13.49,15.34,.16,1.28)
  }
  arch(g,gold,0,13.53,15.9,2.82,4.64,.81)
  arch(g,0x577e88,0,13.64,15.963,2.53,4.39,.7)
  disc(g,gold,0,17.09,16.034,.61)
  disc(g,0x674839,0,17.02,16.11,.31)
  relief(g,0x783e36,0,13.8,16.1,[[-.93,0],[-.52,2.68],[0,3.07],[.48,2.68],[.93,0]],.11)
  relief(g,0x274361,0,13.86,16.22,[[-.44,0],[.03,2.75],[.42,2.56],[.38,0]],.09)
  cross(g,0,19.53,15.31,1.31)
}

function statue(g,y,z) {
  arch(g,bone,0,y,z,1.76,3,.88,.14)
  arch(g,shadow,0,y+.14,z+.13,1.46,2.7,.72,.14)
  box(g,chalk,0,y+.16,z+.25,1.72,.21,.59)
  drum(g,bone,0,y+1.04,z+.37,.46,1.61,.22,8)
  ball(g,bone,0,y+2.01,z+.36,.23)
  for(const s of sides) beam(g,bone,s*.2,y+1.73,s*.44,y+.99,z+.36,.16,.2)
}
function saintMary(root) {
  // The nave is slightly off centre because of the asymmetric annexes.
  const g=part(root,-.55,0)
  nave(g,14.61,27.1,-1.76,4.26,19,5.76,9,tile,ivory,5)
  box(g,ivory,13.7,2,-1.02,4.39,4,25.29)
  box(g,tile,13.73,4.49,-1.02,4.6,.18,25.41).rotation.z=-.2
  for(const s of sides) {
    box(g,ivory,9.85*s,3.05,-16.32,9.25,6.1,6.82)
    box(g,tile,9.85*s,6.35,-16.32,9.59,.19,7.11).rotation.x=.19
    const chapel=part(g,s*8.74,-12.62)
    drum(chapel,ivory,0,5.73,0,2.77,11.46,2.77,8).rotation.y=pi/8
    drum(chapel,slate,0,12.7,0,3,2.53,.97,8).rotation.y=pi/8
    drum(chapel,bone,0,14.51,0,.84,1.24,.84,8)
    lathe(chapel,slate,0,15,0,[[1,0],[.72,.37],[.71,1.08],[.42,1.73],[0,2.31]])
    ball(chapel,gold,0,17.25,0,.13)
    const back=part(g,s*9.85,-19.74,pi)
    for(const x of [-3,0,3]) light(back,x,1.4,0,1.36,3.06,.42)
  }
  drum(g,ivory,0,8.5,-18.21,4.83,17,4.83,24)
  box(g,ivory,0,8.5,-16.72,9.66,17,3.21)
  drum(g,tile,0,19,-18.21,5.05,4,0,24)
  gable(g,tile,0,17,-16.69,10.08,4,3.07)
  for(const i of [-1,0,1]) {
    const apse=part(g,0,-18.21,pi+i*pi/4)
    light(apse,0,9.97,4.81,1.8,5.36,.49)
  }
  // Central pediment and clerestory.
  box(g,ivory,0,9.53,14.32,12.1,19.01,5.61)
  cornice(g,0,19,14.57,12.28,5.53,bone,slate)
  relief(g,ivory,0,19,16.41,[
    [-6,0],[-6,2.23],[-5,2.4],[-3.84,3.15],[-3.27,4.09],[-2.12,5.41],[-2.15,5.81],
    [-1.54,5.89],[0,6.54],[1.54,5.89],[2.15,5.81],[2.12,5.41],[3.27,4.09],[3.84,3.15],[5,2.4],[6,2.23],[6,0]
  ],1.49)
  for(const s of sides) {
    const p=[[0,25.58],[2.18,24.84],[3.36,23.1],[3.87,22.22],[5,21.51],[6,21.32]]
    for(let j=1;j<p.length;j++) {
      beam(g,slate,s*p[j-1][0],p[j-1][1],s*p[j][0],p[j][1],16.47,.15,1.82)
    }
    ball(g,stone,s*2,25.29,16.5,.27)
    box(g,bone,s*2,25,16.5,.48,.5,.43)
    column(g,s*2.32,17.25,11.66,6.71,.29,bone)
    column(g,s*3.21,17.25,11.66,6.71,.29,bone)
    box(g,bone,s*3.59,15.93,17.19,.71,5.79,.43)
    box(g,bone,s*4.55,15.93,17.19,.66,5.79,.43)
    box(g,bone,s*4.05,18.39,17.22,1.92,.47,.62)
    const tower=part(g,s*8.68,14.62)
    box(tower,ivory,0,9.5,0,5.76,19,5.83)
    cornice(tower,0,10.94,0,5.79,5.86,bone,slate)
    cornice(tower,0,19.03,0,5.86,5.9,bone,slate)
    for(const edge of sides) {
      const x=edge*2.46
      box(tower,bone,x,9.6,2.95,.59,18.47,.33)
      box(tower,chalk,x,18.32,3.07,.86,.47,.49)
      box(tower,bone,x,11.46,3.07,.86,.69,.49)
      box(tower,bone,x,10.17,3.07,.86,.58,.49)
    }
    box(tower,stone,0,.415,0,5.91,.83,6.05)
    light(tower,0,.16,3.05,1.94,2.77,.11,bone,oak)
    disc(tower,shadow,0,4.68,2.99,1.02)
    disc(tower,bone,0,4.68,3.06,.92)
    disc(tower,pane,0,4.68,3.12,.71)
    for(const a of [0,pi/2]) box(tower,shadow,0,4.68,3.2,1.42,.091,.096).rotation.z=a
    disc(tower,shadow,0,7.71,2.99,1.09)
    disc(tower,bone,0,7.71,3.06,.96)
    disc(tower,pane,0,7.71,3.12,.74)
    for(const a of [0,pi/2]) box(tower,shadow,0,7.71,3.2,1.51,.091,.096).rotation.z=a
    box(tower,bone,0,15.12,2.95,2.12,4.99,.21)
    box(tower,ivory,0,15.12,3.07,1.78,4.61,.06)
    box(tower,chalk,0,17.5,3.11,2.49,.18,.34)
    box(tower,chalk,0,12.58,3.13,2.46,.21,.41)
    statue(tower,12.79,3.19)
    box(tower,bone,0,16.77,3.19,1.66,1.24,.13)
    belfry(tower,19.06,24.95,4.83,1.78,ivory,bone,true)
    belfry(tower,24.97,29.95,3.81,1.28,ivory,chalk,true)
    box(tower,ivory,0,30.89,0,2.96,1.91,2.96)
    cornice(tower,0,31.99,0,3.1,3.1,bone,slate)
    faceRing(tower,0,0,f=>{
      disc(f,bone,0,30.83,1.5,.61)
      disc(f,iron,0,30.83,1.56,.42)
      box(f,bone,1.64,30.42,1.62,.43,.86,.48)
      ball(f,stone,1.64,30.97,1.62,.27)
      ball(f,stone,2.16,25.44,2.15,.23)
      box(f,bone,2.16,25.17,2.15,.45,.44,.45)
    })
    lathe(tower,slate,0,32,0,[[1.96,0],[1.71,.29],[1.64,.8],[1.45,1.39],[1.13,1.7],[.44,1.96],[.25,2.31],[.24,2.71],[0,2.85]])
    cross(tower,0,34.73,0,1.64,gold)
  }
  light(g,0,13.4,17.13,1.93,4.46,.43,bone)
  arch(g,bone,0,19.13,17.34,8.2,3.71,3.59,.43)
  arch(g,ivory,0,19.12,17.59,7.45,3.32,3.31)
  statue(g,19.17,17.67)
  arch(g,bone,0,23.44,16.41,4.17,2.64,1.89,1.93)
  arch(g,ivory,0,23.47,17.43,3.59,2.29,1.71)
  for(const s of sides) {
    box(g,bone,s*1.76,21.54,17.32,.43,5.16,.31)
    box(g,chalk,s*1.76,23.69,17.39,.62,.38,.47)
  }
  drum(g,bone,0,26.32,16.3,.49,.67,.43,8)
  lathe(g,slate,0,26.61,16.3,[[.46,0],[.65,.44],[.46,.71],[.03,.89]])
  cross(g,0,27.51,16.32,1.44)

  // Entrance stair, balcony, giant order and lantern window.
  box(g,ivory,0,5.44,19.29,7.98,10.86,4.51)
  for(const s of sides) {
    for(const x of [1.63,4.08]) {
      box(g,stone,s*x,1.275,22,.97,2.55,1.01)
      column(g,s*x,22.09,2.51,6.4,.387,bone)
      box(g,bone,s*x,9.66,22.11,1.09,1.51,1.27)
    }
    box(g,ivory,s*4.41,5.39,19.24,1.3,10.72,4.3)
    const flank=part(g,s*5.07,19.32,s*pi/2)
    light(flank,0,5.46,0,1.79,3.67,.49)
  }
  for(let j=0;j<6;j++) box(g,stone,0,.09+j*.18,22.34-j*.13,2.87,.18,1.59-j*.26)
  light(g,0,1.06,21.55,1.94,3.42,.5,bone,oak)
  gable(g,bone,0,4.82,21.99,3.47,.67,1.01)
  light(g,0,5.81,21.55,2.14,3.96,.36,bone)
  for(const s of sides) {
    light(g,s*2.89,5.85,21.55,1.41,3.52,0,bone)
    box(g,bone,s*2.89,3.83,21.55,1.49,2.85,.21)
    box(g,ivory,s*2.89,3.83,21.7,1.11,2.41,.1)
  }
  box(g,ivory,0,10.65,20.08,10.72,1.21,5.96)
  cornice(g,0,11.44,20.08,10.75,5.96,bone,slate)
  rail(g,10.63,22.9,11.54,1.1,stone)
  for(const x of [-5,-2.47,0,2.47,5]) {
    box(g,bone,x,12.08,22.88,.48,1.22,.56)
    box(g,chalk,x,12.71,22.88,.61,.12,.67)
  }
  box(g,0x77362c,0,12,21.35,3,.87,2.89)
  for(const s of sides) {
    rail(part(g,s*5.34,20.16,s*pi/2),5.44,0,11.54,1.1,stone)
    beam(g,0x77362c,s*1.41,12.45,s*4.51,11.62,21.34,.21,2.9)
  }
}

const buildings = {
  hall:[38.91,25.04,cityHall],
  spirit:[21.37,32.77,holySpirit],
  mary:[30.78,46.2,saintMary]
}

export function landmark(id,width,depth) {
  if(!Object.hasOwn(buildings,id)) throw new RangeError('Unknown landmark '+id)
  const [w,d,build]=buildings[id]
  const group=new T.Group()
  group.name=id
  build(group)
  group.scale.set((width??w)/w,1,(depth??d)/d)
  return group
}
