import * as T from 'three'

// A small utility helicopter. Metres, +Y up, -Z forward. Three independent
// coloured batches keep the two spinning assemblies off the airframe matrix.
export function aircraft() {
  const body = new T.Group()
  body.name = 'Survey helicopter'
  const gold=0xf7b331, amber=0xba6720, navy=0x112b47, blue=0x254c69
  const glass=0x296082, sky=0x508ca6, trim=0xffedb6, black=0x15202c, alloy=0x85939a
  const material = new T.MeshStandardMaterial({
    vertexColors:true, roughness:.46, metalness:.18, side:T.DoubleSide, flatShading:true,
  })
  const xyz=[], rgb=[], c=new T.Color()
  function panel(paint,...points) {
    c.setHex(paint)
    for(let i=2;i<points.length;i++)
      for(const p of [points[0],points[i-1],points[i]]) {
        xyz.push(...p)
        rgb.push(c.r,c.g,c.b)
      }
  }
  function batch(name,x=0,y=0,z=0) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.computeVertexNormals()
    xyz.length=rgb.length=0
    const m=new T.Mesh(geo,material)
    m.name=name
    m.position.set(x,y,z)
    body.add(m)
    return m
  }
  const sides=[-1,1]
  // Tapered pipes with end caps, also used for the tail boom.
  function pipe(color,a,b,r,t=r,n=7) {
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u=new T.Vector3(0,Math.abs(axis.y)>.95?0:1,Math.abs(axis.y)>.95?1:0)
    u.cross(axis).normalize()
    const v=axis.clone().cross(u)
    const ring=(p,w)=>Array.from({length:n},(_,i)=>{
      const k=2*Math.PI*i/n
      return new T.Vector3(...p).addScaledVector(u,w*Math.cos(k)).addScaledVector(v,w*Math.sin(k)).toArray()
    })
    const start=ring(a,r),end=ring(b,t)
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      panel(color,start[i],start[j],end[j],end[i])
    }
    panel(color,...start.reverse())
    panel(color,...end)
  }
  // Cross sections at nose, windscreen, cabin, engine bay and tail root.
  const stations=[
    [-2.55,.20,-.38,-.12],[-2.28,.66,-.65,.28],[-1.53,.91,-.85,.82],
    [-.47,.96,-.88,.93],[.66,.91,-.79,.87],[1.32,.68,-.53,.79],
    [1.93,.34,-.07,.62],
  ]
  const contour=[[0,0],[.69,.03],[.95,.21],[1,.36],[1,.44],[.98,.53],[.87,.89],[.57,.98],[0,1]]
  for(const s of sides){
    const rings=stations.map(([z,w,b,t])=>contour.map(([x,h])=>[s*x*w,b+(t-b)*h,z]))
    for(let i=0;i<rings.length-1;i++) {
      const a=rings[i], b=rings[i+1]
      for(let k=0;k<a.length-1;k++){
        let color=[navy,navy,blue,trim,gold,gold,gold,gold][k]
        if((i===1&&k>=5)||(k===5&&i>=2&&i<=3)) color=k===7?sky:glass
        if(i===0&&k>=4) color=gold
        const face=[a[k],a[k+1],b[k+1],b[k]]
        panel(color,...(s<0?face.reverse():face))
      }
      if(i>=1&&i<=3){
        // Metal pillars and the lower edge of each window.
        pipe(navy,a[5],b[5],.026)
        pipe(navy,a[5],a[6],.034)
        if(i>1) pipe(navy,a[6],b[6],.032)
        if(i===1) for(let k=6;k<8;k++) pipe(navy,b[k],b[k+1],.035)
        if(i===3) pipe(navy,b[5],b[6],.036)
      }
      if(i===2||i===3){
        for(let k=1;k<5;k++) pipe(black,b[k],b[k+1],.012)
        const handleX = s*(i===2 ? .951 : .921)
        pipe(trim,[handleX,-.01,stations[i+1][0]-.38],[handleX,-.01,stations[i+1][0]-.18],.025)
      }
    }
    for(const i of [0,6]){
      const a=rings[i], center=[0,(a[0][1]+a[8][1])/2,a[0][2]]
      for(let k=0;k<8;k++)panel(k<4?navy:gold,center,a[k],a[k+1])
    }
    // High skids with upturned toes and a transverse brace at each station.
    const foot=s*.98
    pipe(black,[foot,-1.22,-1.72],[foot,-1.22,1.38],.067)
    pipe(black,[foot,-1.22,-1.72],[foot,-1.10,-2.02],.067,.055)
    for(const z of [-1.02,.82]){
      pipe(alloy,[s*.57,-.52,z],[foot,-1.22,z+.06],.06)
      pipe(black,[foot,-1.22,z-.07],[foot,-1.22,z+.15],.079)
    }
    pipe(amber,[s*.39,.75,-.32],[s*.39,.71,1.28],.285,.20,10)
    pipe(alloy,[s*.39,.75,1.18],[s*.39,.8,1.51],.15,.117)
    pipe(black,[s*.39,.8,1.51],[s*.39,.805,1.53],.098)
    for(let i=0;i<5;i++){
      const z=.76+i*.08
      pipe(navy,[s*(.827-i*.027),.3,z],[s*(.792-i*.027),.555,z+.048],.023)
    }
    // Tailplane and swept vertical stabiliser.
    panel(navy,[0,.53,3.86],[s*1.02,.53,4.08],[s*.98,.53,4.35],[0,.53,4.31])
    panel(gold,[s*.07,.2,4.52],[s*.07,1.63,4.98],[s*.07,1.63,5.26],[s*.07,-.1,5.04])
    panel(navy,[s*.074,1.28,4.86],[s*.074,1.65,4.98],[s*.074,1.65,5.27],[s*.074,1.28,5.21])
  }
  pipe(navy,[0,.28,-2.28],[0,.82,-1.53],.032)
  pipe(gold,[0,.27,1.57],[0,.61,5.03],.37,.113,10)
  pipe(navy,[0,.77,2.02],[0,.77,4.96],.041,.032)
  pipe(navy,[0,.53,4.27],[0,.552,4.49],.175,.16,10)
  pipe(alloy,[0,.53,4.89],[.245,.53,4.89],.081)
  pipe(gold,[0,.82,-.73],[0,.91,.98],.355,.258,10)
  pipe(black,[0,.99,0],[0,1.47,0],.093)
  pipe(alloy,[0,1.16,0],[0,1.26,0],.19)
  pipe(0xf15338,[0,1.63,5.11],[0,1.72,5.11],.075,.04)
  batch('Airframe')
  pipe(blue,[0,-.075,0],[0,.083,0],.22,.125,10)
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const at=(r,w)=>[r*Math.cos(a)-w*Math.sin(a),r*.014,r*Math.sin(a)+w*Math.cos(a)]
    pipe(alloy,[0,0,0],at(.62,0),.055)
    for(const [l,r,color] of [[.47,4.06,black],[4.06,4.25,gold],[4.25,4.5,navy]])
      panel(color,at(l,-.12),at(l,.095),at(r,.095),at(r,-.12))
  }
  const main=batch('Main rotor',0,1.47,0)
  pipe(alloy,[-.06,0,0],[.07,0,0],.1,.065)
  for(const s of sides)
    for(const [l,r,color] of [[.045,.59,black],[.59,.73,trim]])
      panel(color,[0,s*l,-.065],[0,s*l,.065],[0,s*r,.065],[0,s*r,-.065])
  const tail=batch('Tail rotor',.245,.53,4.89)
  return {body,spin(t){
    main.rotation.y=-(t*2*Math.PI*5.24)%(2*Math.PI)
    tail.rotation.x=(t*2*Math.PI*23.6)%(2*Math.PI)
  }}
}
