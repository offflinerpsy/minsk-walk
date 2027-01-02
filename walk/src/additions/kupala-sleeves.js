import * as T from 'three'

// Sweep a fluted sleeve through the elbow and wrist. Each station gives
// lateral offset, height, depth, radius. Transport axes to avoid twists.
export function sweep(rows,n,flute=0){
 const path=rows.map(r=>new T.Vector3(...r.slice(0,3))),p=[],idx=[]
 let u=new T.Vector3(1,0,0)
 for(let j=0;j<rows.length;j++){
  const t=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(j-1,0)]).normalize()
  if(Math.abs(t.dot(u))>.98)u.set(0,0,1)
  u.addScaledVector(t,-u.dot(t)).normalize()
  const v=t.clone().cross(u),[,h,,r,ratio=1]=rows[j]
  for(let k=0;k<n;k++){
   const a=2*Math.PI*k/n,d=r*(1+flute*(Math.sin(5*a+h*3)+.45*Math.sin(8*a-h*6)))
   p.push(...path[j].clone().addScaledVector(u,d*Math.cos(a)).addScaledVector(v,d*ratio*Math.sin(a)).toArray())
   const b=j*n+k,c=j*n+(k+1)%n
   if(j)idx.push(b-n,c-n,b,b,c-n,c)
  }
 }
 const end=(rows.length-1)*n
 for(let i=1;i<n-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
export function sleeves({part,x,Y,z,coat,crease,rightSkin,leftSkin}){
 const cast=(c,rows,n=10,ripple=0)=>part(sweep(rows,n,ripple),c,x,Y,z)
 cast(coat,[
  [-.235,2.397,-.018,.086],[-.33,2.36,-.005,.142],[-.407,2.318,.008,.177],
  [-.47,2.244,.022,.191],[-.515,2.139,.041,.187],[-.552,2.01,.055,.174],
  [-.582,1.928,.074,.167],[-.591,1.884,.093,.181],[-.594,1.832,.126,.165],
  [-.595,1.777,.19,.148],[-.594,1.74,.255,.15],[-.585,1.673,.351,.121],
  [-.58,1.638,.405,.114],[-.578,1.622,.426,.12],[-.576,1.595,.46,.113],
  [-.575,1.591,.464,.088]],24,.061)
 cast(coat,[
  [.235,2.393,-.015,.095],[.337,2.36,.007,.139],[.417,2.303,.045,.17],
  [.473,2.23,.082,.183],[.525,2.104,.141,.173],[.55,2.04,.193,.166],
  [.55,2.014,.254,.151],[.52,2.009,.301,.142],[.467,2.034,.339,.144],
  [.392,2.094,.367,.132],[.31,2.16,.404,.108],[.27,2.189,.427,.112],
  [.235,2.22,.446,.102],[.226,2.226,.45,.078]],24,.056)
 cast(crease,[[-.578,1.613,.433,.092],[-.575,1.584,.47,.096],[-.57,1.571,.48,.082]],16)
 cast(crease,[[.251,2.205,.435,.086],[.216,2.237,.453,.082],[.209,2.24,.458,.068]],16)
 // Palm behind the cane. Fingers fold over the front of the shaft.
 cast(rightSkin,[[-.575,1.606,.45,.071],[-.578,1.56,.492,.082,.8],
  [-.577,1.516,.514,.106,.7],[-.578,1.466,.52,.104,.64],[-.576,1.427,.526,.076,.7]],16)
 for(let i=0;i<4;i++){
  const u=-.653+.048*i,h=1.525+.016*Math.sin(i*1.7)-.006*i,r=i===0?.021:.025
  cast(rightSkin,[[u,h,.54,r],[u,h-.013,.585,r*1.1],[u+.004,h-.036,.606,r],
   [u+.007,h-.08,.609,r*.94],[u+.01,h-.102,.592,r*.86],[u+.014,h-.112,.564,r*.72],
   [u+.014,h-.108,.556,r*.45]])
 }
 cast(rightSkin,[[-.515,1.563,.499,.038],[-.489,1.541,.536,.038],[-.479,1.515,.568,.033],
   [-.486,1.486,.592,.029],[-.502,1.47,.599,.017]])
 // Opposite wrist crosses the chest, thumb under the pinched cloth.
 cast(leftSkin,[[.247,2.217,.443,.068],[.196,2.245,.463,.08,.82],[.145,2.272,.476,.09,.73],
  [.099,2.296,.48,.076,.76],[.079,2.301,.479,.053,.78]],16)
 for(let i=0;i<4;i++){
  const h=2.354-.039*i,u=.084+.012*i
  cast(leftSkin,[[u+.07,h-.031,.495,.022],[u+.034,h-.012,.53,.024],
   [u,h,.535,.022],[u-.027,h+.005,.512,.019],[u-.036,h+.002,.489,.017],[u-.03,h-.004,.477,.011]])
 }
 cast(leftSkin,[[.205,2.222,.47,.032],[.165,2.209,.517,.034],[.129,2.23,.552,.028],
  [.107,2.254,.562,.024],[.101,2.265,.559,.015]])
}
