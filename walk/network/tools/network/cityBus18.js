import * as T from 'three'

// Vehicle-local metres, forward +X, kerb +Z. Photographic proportions only.
// Fixed geometry is concatenated by material. Moving leaves and axles each
// have their own pivot, so the animation needs no per-frame vertex uploads.
const doors=[4.815,-.39,-4.33],axles=[3.29,-2.61],radius=.47825,floor=.335
const gold=0xffc41b,lemon=0xffd639,ochre=0xb67709,black=0x151a21,rubber=0x202329
const alloy=0xabb4b9,steel=0x59626a,rail=0xffbe29,white=0xe8e9df,blue=0x326583
const tau=Math.PI*2,sides=[-1,1]
const vec=p=>new T.Vector3(...p)

function layer(parent,name,material){
  const pos=[],rgb=[],color=new T.Color()
  function face(c,a,b,d,e){
    color.set(c)
    for(const v of e?[a,b,d,a,d,e]:[a,b,d]){
      pos.push(...v);rgb.push(color.r,color.g,color.b)
    }
  }
  function band(c,a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face(c,a[i],a[j],b[j],b[i])
    }
  }
  function cap(c,ring){
    for(let i=2;i<ring.length;i++)face(c,ring[0],ring[i-1],ring[i])
  }
  function box(c,x,y,z,w,h,d){
    const ring=Y=>[[x-w/2,Y,z-d/2],[x+w/2,Y,z-d/2],[x+w/2,Y,z+d/2],[x-w/2,Y,z+d/2]]
    const a=ring(y-h/2),b=ring(y+h/2)
    band(c,a,b);cap(c,a);cap(c,b)
  }
  function bar(c,start,end,r,n=6,r2=r,closed=true){
    const dir=vec(end).sub(vec(start)).normalize()
    const u=dir.clone().cross(Math.abs(dir.y)<.95?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize()
    const v=dir.clone().cross(u)
    const ring=(p,R)=>Array.from({length:n},(_,i)=>vec(p)
      .addScaledVector(u,R*Math.cos(i*tau/n)).addScaledVector(v,R*Math.sin(i*tau/n)).toArray())
    const a=ring(start,r),b=ring(end,r2)
    band(c,a,b)
    if(closed){cap(c,a);cap(c,b)}
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.computeVertexNormals();g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    mesh.receiveShadow=!material.transparent&&!material.isMeshBasicMaterial
    parent.add(mesh)
    return mesh
  }
  return {face,box,bar,band,cap,finish}
}

function wheels(group,x,material,front){
  const pivot=new T.Group()
  pivot.position.set(x,radius,0)
  pivot.name=front?'Front axle':'Rear axle'
  group.add(pivot)
  const g=layer(pivot,'Tyres and rims',material)
  for(const side of sides){
    const point=(r,z,a)=>[r*Math.sin(a),r*Math.cos(a),side*z]
    const ring=(r,z,n=32)=>Array.from({length:n},(_,i)=>point(r,z,i*tau/n))
    const depth=front?.08:-.04
    const profile=[
      [.29,.895],[.426,.896,black],[.46,.914,rubber],[radius,.948,0x28292a],
      [radius,1.135,0x191b1e],[.463,1.168,0x28292c],[.432,1.189,0x303238],
      [.38,1.199,0x1c1f23],[.366,1.197,0x303237],[.323,1.19,0x202125],
      [.312,1.194,0x828a8d],[.297,1.205,0xdde2e4],[.275,1.194,alloy],
      [.239,1.115+depth,0x858c91],[.153,1.115+depth,alloy],[.125,1.145+depth,steel]
    ]
    for(let i=1;i<profile.length;i++){
      const [r,z,c]=profile[i],[a,b]=profile[i-1]
      g.band(c,ring(a,b),ring(r,z))
    }
    g.cap(front?0x999d9f:steel,ring(.125,1.145+depth))
    for(let i=0;i<10;i++){
      const a=i*tau/10
      for(const [r,R,z,c] of [[.204,.032,1.118+depth,black],[.145,.013,1.135+depth,0xd6d7ce]]){
        const [u,v,w]=point(r,z,a)
        g.cap(c,Array.from({length:8},(_,j)=>[u+R*Math.cos(tau*j/8),v+R*Math.sin(tau*j/8),w]))
      }
    }
    if(!front){
      g.band(black,ring(.46,.60),ring(.46,.872))
      g.cap(rubber,ring(.46,.60))
    }
  }
  g.finish().castShadow=true
  return pivot
}

function shell(body,trim,glass,lights,stop){
  const side=(g,c,x1,x2,y1,y2,z)=>g.face(c,[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z])
  const end=(g,c,z1,z2,y1,y2,x)=>g.face(c,[x,y1,z1],[x,y1,z2],[x,y2,z2],[x,y2,z1])
  // Aisle and raised wheel housings. Keep the voids under both arch lips.
  for(const [a,b,w] of [[-5.86,-3.18,2.42],[-3.18,-2.04,1.12],[-2.04,2.72,2.42],[2.72,3.86,1.61],[3.86,5.86,2.42]])
    trim.box(0x3c4145,(a+b)/2,.277,0,b-a,.116,w)
  trim.box(0x24282e,0,.204,0,10.6,.045,1.07)
  for(const x of axles)for(const s of sides){
    const inside=x>0?.811:.552
    trim.box(0x343b41,x,.68,s*inside,1.13,.75,.057)
    trim.box(0x343b41,x,1.037,s*(1.205+inside)/2,1.13,.05,1.205-inside)
    for(const d of sides)trim.box(black,x+d*.542,.645,s*(1.205+inside)/2,.045,.785,1.205-inside)
  }
  // Upper fascia and coved roof. Offset the corners of every section
  // instead of running a full-width sheet through each window.
  const roof=(y,l,w,b)=>[[l-b,y,w],[l,y,w-b],[l,y,b-w],[l-b,y,-w],
    [b-l,y,-w],[-l,y,b-w],[-l,y,w-b],[b-l,y,w]]
  const sections=[roof(2.69,5.928,1.237,.143),roof(2.952,5.918,1.244,.147),
    roof(3.034,5.856,1.19,.161),roof(3.064,5.76,1.112,.16)]
  for(let i=1;i<4;i++)body.band(i===1?gold:lemon,sections[i-1],sections[i])
  body.cap(lemon,sections[3]);trim.cap(0xc7cbc5,sections[0])
  for(const x of [-3.3,.05,3.63]){
    body.box(ochre,x,3.082,0,1.07,.036,1.13)
    body.box(0xffdb53,x-.012,3.115,0,1.115,.046,1.16)
  }
  body.box(gold,-5.036,3.151,0,1.26,.173,1.91)
  body.box(lemon,-5.036,3.252,0,1.17,.056,1.83)
  for(const s of sides){
    trim.bar(0x3c4145,[-5.016,3.274,s*.433],[-5.016,3.267,s*.433],.382,24)
    for(let j=-3;j<=3;j++)trim.box(steel,-5.016+j*.088,3.278,s*.433,.024,.004,.67-Math.abs(j)*.064)
  }
  for(const s of sides){
    const Z=s*1.238
    const interrupts=axles.map(x=>[x-.57,x+.57])
    if(s>0)for(const d of doors)interrupts.push([d-.69,d+.69])
    let left=-5.79
    for(const [a,b] of [...interrupts,[5.79,5.79]].sort((a,b)=>a[0]-b[0])){
      const w=a-left,x=(a+left)/2
      body.box(gold,x,.666,Z,w,.872,.013)
      trim.box(black,x,.243,s*1.245,w,.039,.009)
      body.box(ochre,x,.324,s*1.248,w,.014,.004)
      if(w>.46){
        trim.box(0x734715,x,.676,s*1.248,.084,.026,.004)
        side(lights,0xff9634,x-.047,x+.047,.385,.427,s*1.25)
      }
      left=b
    }
    for(const x of axles){
      const curve=(r,i)=>[x-r*Math.cos(i*Math.PI/20),radius+r*Math.sin(i*Math.PI/20),s*1.246]
      for(let i=0;i<20;i++){
        const a=curve(.57,i),b=curve(.57,i+1)
        body.face(gold,a,b,[b[0],1.102,a[2]],[a[0],1.102,a[2]])
        trim.face(rubber,a,b,curve(.534,i+1),curve(.534,i))
        const u=curve(.534,i),v=curve(.534,i+1)
        trim.face(black,u,v,[v[0],v[1],s*1.175],[u[0],u[1],s*1.175])
      }
      for(const dir of sides)trim.box(black,x+dir*.551,.354,s*1.238,.038,.248,.019)
    }
    const windows=s>0?[-5.79,-5.02,-3.64,-1.08,.30,2.31,4.125,5.505,5.79]:
      [-5.79,-4.67,-2.55,-.39,1.71,3.94,5.79]
    for(let i=1;i<windows.length;i++){
      const a=windows[i-1],b=windows[i],w=b-a,x=(a+b)/2
      if(s>0&&doors.some(d=>Math.abs(d-x)<.001))continue
      if(s<0&&i===1){
        body.box(gold,x,1.901,Z,w,1.598,.014)
        for(let k=0;k<22;k++)side(trim,0x624618,a+.09,b-.08,1.32+k*.059,1.345+k*.059,s*1.25)
        continue
      }
      trim.box(black,x,1.151,Z,w,.098,.024)
      trim.box(black,x,2.62,Z,w,.149,.024)
      for(const dx of [a+.023,b-.023])trim.box(black,dx,1.873,Z,.046,1.348,.024)
      side(glass,0x7199a7,a+.046,b-.046,1.2,2.546,s*1.238)
      if(w>1.5){
        trim.box(black,x,2.279,Z,w-.092,.038,.021)
        trim.box(black,x-.25,2.415,Z,.036,.243,.021)
        if(!(s>0&&a===2.31))trim.box(steel,x-.15,2.323,s*1.246,.12,.022,.008)
      }
      if(w>1.6)side(trim,0x9f660f,a+.067,a+.079,.258,1.09,s*1.25)
    }
    // Amber side repeaters, roof-edge rain gutter and mirror stays.
    trim.box(0x493b29,0,2.71,s*1.245,11.54,.019,.01)
    trim.bar(black,[5.615,2.575,s*1.19],[5.911,2.272,s*1.193],.027)
    trim.box(black,5.909,2.114,s*1.195,.101,.374,.104)
    trim.box(0x87959e,5.855,2.114,s*1.195,.009,.327,.09)
    for(const x of [-5.61,5.65])side(lights,0xffb138,x-.053,x+.053,2.85,2.884,s*1.246)
  }
  // Three-piece bowed windscreen, lower valance and short corner returns.
  const front=(z,y)=>[5.99-.032*T.MathUtils.clamp((y-1.01)/.13,0,1)-.043*Math.max(0,y-1.04)-.047*Math.abs(z),y,z]
  const heights=[.233,.344,.480,1.013,1.138,2.56,2.692,2.955]
  for(const s of sides){
    for(let i=1;i<heights.length;i++){
      const a=heights[i-1],b=heights[i]
      const paint=[0,gold,lemon,gold,black,0x95b4c0,black,black][i]
      const g=i===5?glass:i===4||i>5?trim:body
      const full=i===5?1.055:1.093
      const p=front(s*full,a),q=front(s*full,b)
      g.face(paint,front(0,a),p,q,front(0,b))
      const corner=i<4?body:trim
      corner.face(i<4?gold:black,p,[5.79,a,1.24*s],[5.79,b,1.24*s],q)
    }
    const blade=(y,z)=>[front(z,y)[0]+.029,y,z]
    trim.bar(black,blade(1.099,s*.881),blade(1.247,s*.39),.018)
    trim.bar(black,blade(1.202,s*.13),blade(1.31,s*.978),.021)
    // Twin recessed round headlamps on the upper yellow panel.
    for(const z of [.733,.928]){
      const x=front(z,.843)[0]
      trim.bar(black,[x-.02,.843,z*s],[x+.019,.843,z*s],.087,16)
      trim.bar(alloy,[x+.02,.843,z*s],[x+.029,.843,z*s],.075,16)
      lights.bar(0xfff1cd,[x+.031,.843,z*s],[x+.039,.843,z*s],.058,16)
    }
    trim.bar(black,[5.913,.416,s*.952],[5.972,.416,s*.952],.073,14)
    lights.bar(0xffe5b1,[5.974,.416,s*.952],[5.981,.416,s*.952],.051,14)
    trim.box(black,5.949,.625,s*.872,.029,.05,.311)
    lights.box(0xff972a,5.967,.627,s*.955,.011,.038,.13)
    // Rear setback, engine hatch seals and round lamp stacks.
    body.face(gold,[-5.79,.23,1.24*s],[-5.98,.23,1.069*s],[-5.98,2.707,1.069*s],[-5.79,2.707,1.24*s])
    trim.box(black,-5.982,.65,s*.907,.024,.715,.014)
    for(let k=0;k<3;k++){
      const y=.456+k*.198
      trim.bar(black,[-5.973,y,s*.986],[-5.988,y,s*.986],.079,14)
      const lamp=k===2?stop:lights
      lamp.bar([0xd53220,0xf0c478,0xff2415][k],[-5.989,y,s*.986],[-6,y,s*.986],.062,14)
    }
  }
  trim.box(black,5.975,.444,0,.036,.169,.619)
  trim.box(0xefecdc,5.995,.444,0,.01,.124,.548)
  trim.box(steel,5.973,.64,0,.016,.019,1.472)
  body.box(gold,-5.954,.715,0,.052,.97,2.14)
  trim.box(black,-5.974,1.178,0,.023,.047,2.136)
  trim.box(black,-5.979,.374,0,.023,.168,.616)
  trim.box(white,-5.994,.374,0,.008,.119,.54)
  for(let k=0;k<6;k++)end(trim,0x694921,-.83,.819,.91+.037*k,.926+.037*k,-5.983)
  end(glass,0x52788a,-1.016,1.016,1.201,2.555,-5.963)
  for(const s of sides)trim.box(black,-5.96,1.879,s*1.041,.041,1.361,.056)
  body.box(gold,-5.953,2.665,0,.045,.222,2.14)
  stop.box(0xff3620,-5.978,2.67,0,.011,.039,.532)
}

// A low, moulded two-tone seat with a cut-out grip above the backrest.
function seat(g,x,y,z){
  g.box(steel,x-.09,(floor+y)/2,z,.086,y-floor,.108)
  g.box(0x2b434f,x,y-.041,z,.423,.077,.427)
  g.box(blue,x+.01,y,z,.403,.056,.406)
  const p=(dx,dy,dz)=>[x+dx,y+dy,z+dz]
  const ring=(dx,dy,w)=>[p(dx,dy,-w),p(dx+.061,dy,-w),p(dx+.061,dy,w),p(dx,dy,w)]
  const a=ring(-.228,0,.213),b=ring(-.282,.453,.212),c=ring(-.291,.578,.159)
  g.band(0x253c4a,a,b);g.band(0x415765,b,c);g.cap(0x253c4a,c)
  g.face(blue,p(-.161,.05,-.176),p(-.161,.05,.176),p(-.218,.513,.155),p(-.218,.513,-.155))
  for(const d of sides)g.bar(rail,p(-.261,.561,d*.124),p(-.265,.664,d*.1),.019,6,.019,false)
  g.bar(rail,p(-.265,.664,-.11),p(-.265,.664,.11),.019,7)
}

// Coordinates are relative to the cushion or the standing rider's hip.
// Bent legs clear the seat in front. The driver's hands meet the tilted rim.
function rider(g,x,y,z,coat,hair,skin,standing=false,driver=false){
  const p=(u,v,w)=>[x+u,y+v,z+w]
  const section=(u,h,l,w,n=8)=>Array.from({length:n},(_,i)=>p(u+l*Math.cos(i*tau/n),h,w*Math.sin(i*tau/n)))
  const torso=[section(-.021,.035,.105,.154),section(-.055,.354,.118,.183),
    section(-.062,.495,.113,.203),section(-.065,.579,.084,.083)]
  for(let i=1;i<torso.length;i++)g.band(coat,torso[i-1],torso[i])
  g.bar(skin,p(-.05,.564,0),p(-.032,.67,0),.059,7,.055,false)
  const head=[section(.009,.601,.065,.06),section(-.015,.68,.105,.089),
    section(-.023,.785,.105,.094),section(-.033,.836,.09,.086),section(-.034,.877,.049,.051)]
  for(let j=1;j<head.length;j++)for(let i=0;i<8;i++){
    const k=(i+1)%8
    g.face(j>=3||(i>=2&&i<=5)?hair:skin,head[j-1][i],head[j-1][k],head[j][k],head[j][i])
  }
  g.cap(hair,head.at(-1))
  g.face(skin,p(.085,.739,-.017),p(.11,.68,0),p(.085,.739,.017))
  for(const d of sides){
    g.box(hair,x+.078,y+.735,z+d*.034,.013,.012,.026)
    const hip=p(-.04,.081,d*.086),knee=standing?p(.021,-.435,d*.087):p(.308,.033,d*.092)
    const ankle=standing?p(.043*d,-.851,d*.105):p(.358,-.346,d*.124)
    g.bar(0x30363e,hip,knee,.092,6,.071,false)
    g.bar(0x252e3f,knee,ankle,.072,6,.048,false)
    g.box(rubber,ankle[0]+.052,ankle[1]-.016,ankle[2],.218,.095,.106)
    const shoulder=p(-.045,.459,d*.179)
    const elbow=standing&&d===1?p(.165,.602,.183):p(.099,.224,d*.212)
    const wrist=driver?p(.369,.339,d*.147):standing&&d===1?p(.019,.771,-.047):p(.235,.139,d*.068)
    g.bar(coat,shoulder,elbow,.076,7,.058)
    g.bar(coat,elbow,wrist,.058,7,.036)
    g.bar(skin,wrist,[wrist[0]+.058,wrist[1]+.016,wrist[2]],.038,7,.034)
  }
}

function interior(g,people,lights){
  // The rear seats and drive enclosure rise above the rear wheel wells.
  g.box(0x505358,-4.79,.639,-.696,2.204,.608,.983)
  g.box(0x41464a,-5.53,1.748,-.943,.695,1.63,.513)
  const row=(x,y,z)=>seat(g,x,y,z)
  for(const x of [-1.61,-.78,.05,.88,1.71,2.44])row(x,.784,-.94)
  for(const x of [.88,1.71,2.44,-1.71])row(x,.784,.94)
  for(const x of [-2.93,-2.215,3.15])for(const s of sides)row(x,1.121,s*.938)
  for(const x of [-4.78,-4.02])for(const z of [-.92,-.472])row(x,1.026,z)
  row(-5.59,.823,.262)
  row(4.696,.834,-.739)
  for(const [x,y,z,c,h,s] of [
    [1.71,.784,.94,0x934342,0x523228,0xd9a47b],
    [.88,.784,-.94,0x5a8576,0x2c2421,0xc88c63],
    [-1.61,.784,-.94,0xc3803c,0xd3af7f,0xf0bc99],
    [-2.215,1.121,.938,0x51628c,0x2c2520,0xe1a781],
    [-4.78,1.026,-.472,0x69355c,0x71675a,0xe0a887]
  ])rider(people,x,y,z,c,h,s)
  rider(people,.97,1.249,-.438,0x5c728b,0x44281b,0xeab595,true)
  rider(people,4.696,.834,-.739,0x354864,0x292a2c,0xe0a887,false,true)
  // Driver's console, screen, wheel and transparent-free fare enclosure.
  g.box(0x2c363c,5.528,.746,-.601,.677,.795,1.072)
  g.box(black,5.337,1.143,-.74,.371,.186,.613)
  g.box(0x56727c,5.145,1.16,-.736,.023,.109,.302)
  g.bar(black,[5.325,.916,-.739],[5.11,1.183,-.739],.05)
  const rim=i=>[5.103-.102*Math.sin(i*tau/18),1.18+.144*Math.sin(i*tau/18),-.739+.153*Math.cos(i*tau/18)]
  for(let i=0;i<18;i++)g.bar(black,rim(i),rim(i+1),.015,5,.015,false)
  for(const i of [0,9,14])g.bar(black,[5.103,1.18,-.739],rim(i),.016)
  g.box(0x4d5961,4.823,.811,-.221,1.56,.952,.044)
  g.bar(rail,[4.076,1.258,-.221],[5.576,1.258,-.221],.022)
  for(const s of sides){
    const z=s*.485
    // Break the longitudinal handrail at the boarding bays.
    const spans=s<0?[[-5.15,4.012]]:[[-3.51,-1.19],[.416,3.99]]
    for(const [a,b] of spans)g.bar(rail,[a,2.194,z],[b,2.194,z],.024,8)
    for(const x of [-3.51,-1.19,.416,2.656,3.99])g.bar(rail,[x,floor,z],[x,2.681,z],.022,7)
    for(const x of [-3.314,-2.73,-1.975,-.55,.958,1.737,3.319]){
      if(s>0&&x===-.55)continue
      for(const dir of sides)g.bar(rubber,[x,2.19,z],[x+.069*dir,2.011,z],.011,5)
      g.bar(rail,[x-.072,2.011,z],[x+.072,2.011,z],.018)
    }
    for(const x of [-3.62,.025,3.531])lights.box(0xffefc9,x,2.664,s*.627,3.14,.036,.102)
  }
  for(const x of [-3.535,.394,3.995]){
    g.bar(rail,[x,.345,.933],[x,2.657,.933],.022,8)
    g.bar(rail,[x,1.103,.49],[x,1.103,1.102],.023,7)
    g.box(0x313b42,x,1.36,.954,.095,.233,.142)
    g.box(0x71919a,x+.051,1.399,.955,.013,.08,.123)
  }
}

// Pivots sit on the jambs, outside the pedestrian opening. All six
// leaves rotate into the bus, so boarding does not require kerb clearance.
function doorPair(group,x,index,frameMaterial,windowMaterial,leaves){
  const name='Door '+(index+1)
  const leafWidth=.689
  for(const s of sides){
    const pivot=new T.Group()
    pivot.name=name+(s===1?' front':' rear')
    pivot.position.set(x+s*.69,0,1.209)
    group.add(pivot);leaves.push({pivot,s})
    const f=layer(pivot,'Frame',frameMaterial),glass=layer(pivot,'Pane',windowMaterial)
    const X=-s*leafWidth/2
    for(const p of [.035,.654])f.box(black,-s*p,1.445,0,.07,2.196,.06)
    for(const [y,h] of [[.435,.171],[1.04,.076],[2.476,.134]])f.box(gold,X,y,0,.549,h,.053)
    f.box(black,X,.411,.029,.549,.084,.008)
    f.box(black,X,1.042,.028,.549,.046,.01)
    for(const [a,b] of [[.519,1.002],[1.078,2.409]])glass.face(0x70949d,
      [-s*.07,a,0],[-s*.619,a,0],[-s*.619,b,0],[-s*.07,b,0])
    f.bar(rail,[-s*.145,.841,-.023],[-s*.532,1.071,-.023],.017,6)
    f.box(0xb6b5ac,-s*.083,1.295,.031,.024,.07,.008)
    f.finish().castShadow=true;glass.finish()
  }
}

// Amber destination boards. A row is a five-bit mask, read left to right.
// Each dot is geometry and therefore available on the server without fonts.
const font={
  '0':[14,17,19,21,25,17,14],'1':[4,12,4,4,4,4,14],'2':[14,17,1,2,4,8,31],
  '3':[30,1,1,14,1,1,30],'4':[2,6,10,18,31,2,2],'5':[31,16,30,1,1,17,14],
  '6':[6,8,16,30,17,17,14],'7':[31,1,2,4,8,8,8],'8':[14,17,17,14,17,17,14],
  '9':[14,17,17,15,1,2,12],A:[14,17,17,31,17,17,17],Б:[31,16,16,30,17,17,30],
  B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],Э:[14,17,1,15,1,17,14],
  M:[17,27,21,21,17,17,17],I:[14,4,4,4,4,4,14],H:[17,17,17,31,17,17,17],
  K:[17,18,20,24,20,18,17],T:[31,4,4,4,4,4,4],X:[17,17,10,4,10,17,17],
  '-':[0,0,0,31,0,0,0], '?':[14,17,1,2,4,0,4]
}
function display(sign,trim,line){
  const symbols={А:'A',В:'B',С:'C',Т:'T',М:'M',І:'I',Н:'H',К:'K',Х:'X'}
  function text(word,origin,pitch,right){
    const [x,y,z]=origin
    const point=(u,v)=>[x+right[0]*u,y+v,z+right[1]*u]
    for(let i=0;i<word.length;i++){
      const rows=font[symbols[word[i]]??word[i]]??font['?']
      for(let j=0;j<7;j++)for(let k=0;k<5;k++){
        if(!(rows[j]&(16>>k)))continue
        const u=(6*i+k+.5-(6*word.length-1)/2)*pitch,v=(3-j)*pitch,r=pitch*.416
        sign.face(0xffb13c,point(u-r,v-r),point(u+r,v-r),point(u+r,v+r),point(u-r,v+r))
      }
    }
  }
  trim.box(black,5.91,2.739,0,.079,.392,2.052)
  text(line,[5.957,2.739,.571],Math.min(.044,.748/(line.length*6)),[0,-1])
  text('МІНСК',[5.957,2.74,-.423],.036,[0,-1])
  trim.box(black,3.084,2.418,1.226,1.303,.272,.037)
  text(line,[3.084,2.418,1.25],Math.min(.038,1.18/(line.length*6)),[1,0])
  trim.box(black,-5.973,2.803,0,.037,.337,.82)
  text(line,[-5.997,2.805,0],Math.min(.038,.735/(line.length*6)),[0,1])
}

export function createCityBus({line='100'}={}){
  const group=new T.Group()
  const route=String(line).trim().toUpperCase().slice(0,6)||'?'
  group.name='Minsk low-floor bus '+route
  group.userData={line:route,doors:[...doors],axles:[...axles],tyreRadius:radius,floor}
  const common={vertexColors:true,side:T.DoubleSide}
  const paint=new T.MeshPhongMaterial({...common,specular:0x56514b,shininess:38})
  const matte=new T.MeshLambertMaterial(common)
  const cabin=new T.MeshLambertMaterial(common)
  const glass=new T.MeshPhongMaterial({...common,specular:0xb2c8d8,shininess:78,
    transparent:true,opacity:.37,depthWrite:false,forceSinglePass:true})
  const led=()=>new T.MeshBasicMaterial({...common,toneMapped:false})
  const bulbs=led(),brakes=led(),board=led(),ceiling=led()
  const body=layer(group,'Yellow shell',paint),trim=layer(group,'Chassis and cabin',matte)
  const panes=layer(group,'Glazing',glass),lamps=layer(group,'Running lamps',bulbs)
  const stop=layer(group,'Brake lamps',brakes),sign=layer(group,'Line '+route,board)
  const occupants=layer(group,'Driver and riders',cabin),strips=layer(group,'Ceiling lights',ceiling)
  shell(body,trim,panes,lamps,stop)
  interior(trim,occupants,strips)
  display(sign,trim,route)
  const leaves=[]
  doors.forEach((x,i)=>{
    trim.box(black,x,2.617,1.21,1.38,.15,.077)
    trim.box(alloy,x,.295,1.23,1.38,.068,.04)
    body.box(lemon,x,.332,1.23,1.38,.006,.04)
    doorPair(group,x,i,paint,glass,leaves)
  })
  body.finish().castShadow=true
  trim.finish().castShadow=true
  for(const g of [occupants,panes,lamps,stop,sign,strips])g.finish()
  const rolling=axles.map(x=>wheels(group,x,matte,x>0))
  function update({distance=0,doors:open=0,braking=false,night=false}={}){
    const fraction=T.MathUtils.clamp(open,0,1)
    for(const {pivot,s} of leaves)pivot.rotation.y=-s*fraction*Math.PI/2
    for(const axle of rolling)axle.rotation.z=-(distance/radius)%tau
    brakes.color.setScalar(braking?1:.13)
    bulbs.color.setScalar(night?1:.67)
    ceiling.color.setScalar(night?1:.58)
    cabin.emissive.setHex(night?0x33291c:0)
    matte.emissive.setHex(night?0x0d0c09:0)
    glass.opacity=night?.278:.37
  }
  function dispose(){
    group.traverse(o=>{if(o.isMesh)o.geometry.dispose()})
    for(const material of [paint,matte,cabin,glass,bulbs,brakes,board,ceiling])material.dispose()
    group.removeFromParent()
  }
  update()
  return {group,update,dispose}
}
