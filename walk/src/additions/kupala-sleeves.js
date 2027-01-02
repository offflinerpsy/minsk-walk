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
  [-.47,2.244,.022,.191],[-.515,2.139,.041,.187],[-.553,2.045,.077,.172],
  [-.589,1.981,.112,.168],[-.61,1.935,.159,.169],[-.621,1.892,.208,.155],
  [-.632,1.86,.264,.151],[-.638,1.831,.315,.143],[-.644,1.789,.391,.122],
  [-.646,1.768,.435,.12,.91],[-.647,1.756,.458,.129,.86],
  [-.647,1.746,.475,.12,.79],[-.647,1.742,.481,.097,.8]],24,.048)
 cast(coat,[
  [.235,2.393,-.015,.095],[.337,2.36,.007,.139],[.417,2.303,.045,.17],
  [.473,2.23,.082,.183],[.525,2.104,.141,.173],[.55,2.04,.193,.166],
  [.55,2.014,.254,.151],[.52,2.009,.301,.142],[.467,2.034,.339,.144],
  [.392,2.094,.367,.132],[.31,2.16,.404,.108],[.27,2.189,.427,.112],
  [.235,2.22,.446,.102],[.226,2.226,.45,.078]],24,.056)
 // The band returns inside the lip. A short axial disc facing the viewer
 // would expose a dark circle between the sleeve and the gripping hand.
 cast(crease,[[-.648,1.775,.414,.09,.76],[-.647,1.758,.455,.093,.74],
  [-.646,1.755,.459,.082,.68]],18)
 cast(crease,[[.251,2.205,.435,.086],[.216,2.237,.453,.082],[.209,2.24,.458,.068]],16)
 // Photo 03: the palm bridges the wrist and the top of the handle.
 // The knuckles sit above it. The fingertips curl back beneath its rim.
 cast(rightSkin,[[-.646,1.791,.397,.074,.8],[-.647,1.751,.466,.097,.88],
  [-.648,1.721,.508,.097,.78],[-.65,1.684,.548,.109,.74],
  [-.649,1.646,.572,.122,.72],[-.647,1.604,.571,.103,.64],
  [-.643,1.575,.56,.071,.61]],20)
 for(let i=0;i<4;i++){
  const u=-.738+.057*i,h=1.644+.003*Math.sin(i*1.5)-.009*i,r=i===0?.026:.031
  cast(rightSkin,[[u,h,.594,r],[u,h-.009,.632,r*1.1],[u+.002,h-.038,.655,r],
   [u+.005,h-.091,.654,r*.98],[u+.011,h-.124,.635,r*.92],[u+.017,h-.139,.602,r*.83],
   [u+.02,h-.133,.581,r*.54]],12)
 }
 cast(rightSkin,[[-.58,1.686,.539,.041],[-.552,1.662,.567,.042],[-.536,1.638,.602,.036],
   [-.528,1.608,.625,.03],[-.539,1.58,.636,.018]])
 // Opposite wrist crosses the chest, thumb under the pinched cloth.
 cast(leftSkin,[[.247,2.217,.443,.068],[.196,2.245,.463,.08,.82],[.145,2.272,.476,.09,.73],
  [.099,2.296,.48,.076,.76],[.079,2.301,.479,.053,.78]],16)
 for(let i=0;i<4;i++){
  const h=2.355-.039*i,u=.073+.012*i
  cast(leftSkin,[[u+.07,h-.031,.495,.022],[u+.034,h-.012,.53,.024],
   [u,h,.535,.022],[u-.055,h+.022,.486,.021],[u-.092+.009*i,h+.035,.427,.018],[u-.11+.009*i,h+.04,.393,.012]])
 }
 cast(leftSkin,[[.205,2.222,.47,.032],[.165,2.209,.517,.034],[.129,2.23,.552,.028],
  [.107,2.254,.562,.024],[.101,2.265,.559,.015]])
}
