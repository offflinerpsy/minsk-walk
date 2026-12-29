import { pathToFileURL as URL } from 'node:url'
const repo=process.argv[2] ?? process.cwd();const imp=(f)=>import(URL(repo+'/'+f).href)
const T=await imp('node_modules/three/build/three.module.js'),{buildCorridor}=await imp('src/underpassModel.js'),{exits,gumCorridors,pathBetween}=await imp('src/gumUnderpass.js'),{halfWidth,treadBounds}=await imp('src/underpasses.js'),{surface,ground,samples,R,underpassFloor,walkStep}=await imp('src/geo.js'),{cutStairs}=await imp('src/underpassTerrain.js')
const g=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2),v=g.attributes.position
for(let i=0;i<v.count;i++)v.setY(i,ground(v.getX(i),v.getZ(i)))
cutStairs(g)
const tile=2,grid=new Map()
function geom(G,M,label,clip=false){
 const pos=G.attributes.position,I=G.index.array,p=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
 for(let i=0;i<I.length;i+=3){
  for(let j=0;j<3;j++) p[j].fromBufferAttribute(pos,I[i+j]).applyMatrix4(M)
  const [a,b,c]=p,minX=Math.min(a.x,b.x,c.x),maxX=Math.max(a.x,b.x,c.x),minZ=Math.min(a.z,b.z,c.z),maxZ=Math.max(a.z,b.z,c.z)
  if(clip&&(maxX<64||minX>205||maxZ<664||minZ>785))continue
  const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z,D=ux*vz-uz*vx
  if(Math.abs(D)<1e-9)continue
  const cell={x:a.x,z:a.z,y:a.y,uy:b.y-a.y,vy:c.y-a.y,ux,uz,vx,vz,D,label}
  for(let X=Math.floor(minX/tile);X<=Math.floor(maxX/tile);X++)for(let Z=Math.floor(minZ/tile);Z<=Math.floor(maxZ/tile);Z++){const k=X+':'+Z; if(!grid.has(k))grid.set(k,[]);grid.get(k).push(cell)}
 }
}
geom(g,new T.Matrix4(),'terrain',true)
let matrices=0
for(const c of gumCorridors){const m=buildCorridor(c,{value:0},[]);m.updateMatrixWorld();for(let i=0;i<m.count;i++){const x=new T.Matrix4();m.getMatrixAt(i,x);geom(m.geometry,new T.Matrix4().multiplyMatrices(m.matrixWorld,x),c.name+'#'+i);matrices++}}
function hits(x,z,Y){
 let down=-Infinity,up=Infinity,ob,roof
 for(const q of grid.get(Math.floor(x/tile)+':'+Math.floor(z/tile))??[]){const dx=x-q.x,dz=z-q.z,a=(dx*q.vz-dz*q.vx)/q.D,b=(q.ux*dz-q.uz*dx)/q.D;if(a< -1e-9||b< -1e-9||a+b>1+1e-9)continue;const y=q.y+a*q.uy+b*q.vy;if(y<=Y+.56&&y>down){down=y;ob=q.label}if(y>=Y+.56&&y<up){up=y;roof=q.label}}
 return {loss:down-Y,head:up-Y-1.77,ob,roof}
}
const scenarios=[]
for(const {c,s,id} of exits){
 const out={id,count:0,gapOver12mm:0,intrusionOver12mm:0,headBelow50cm:0,strongHeadInModel:0,maxGap:null,maxIntrusion:null,minHead:null,blockedAlongValidWidth:[],crossings:0,worstVerticalStep:0}
 const tt=new Set()
 for(let i=0;i<=s.count;i++){const [a,b]=treadBounds(s,i);for(let j=0;j<=20;j++)tt.add(a+(b-a)*(j+.5)/21);for(const e of [a,b,b-.053,b-.005])for(const d of [-.001,-.00048,-.00001,0,.00001,.00048,.001])if(e+d>=-.12&&e+d<=s.run+.05)tt.add(e+d)}
 for(const e of [0,s.run, s.run+.06,.05,.08,-.01])tt.add(e)
 const RR=new Set([0,-1.86,1.86,...Array.from({length:93},(_,j)=>-1.84+3.68*j/92)])
 for(const center of [1.1,1.66])for(const r of [-.1131,-.1129,-.1076,-.1074,-.0871,-.0869,-.086,0,.086,.0869,.0871,.1074,.1076,.1129,.1131])RR.add(s.sign*(center+r))
 for(const t of tt)for(const r of RR){const [x,z]=c.xy(s.edge+s.sign*t,r),floor=underpassFloor(x,z),h=hits(x,z,floor),detail={t,r,...h,x,z,floor};out.count++;if(h.loss<-.012)out.gapOver12mm++;if(h.loss>.012)out.intrusionOver12mm++; if(h.head<.5)out.headBelow50cm++;if(h.head<0)out.strongHeadInModel++;if(!out.maxGap||h.loss<out.maxGap.loss)out.maxGap=detail;if(!out.maxIntrusion||h.loss>out.maxIntrusion.loss)out.maxIntrusion=detail;if(!out.minHead||h.head<out.minHead.head)out.minHead=detail}
 // Exercise supported longitudinal movement at browser's 0.36 m cap, outside ramp sample lanes and in both directions.
 for(const r of RR)for(const reverse of [false,true])for(const d of [.10,.24,.36]){
  let lo=-1.1,hi=s.run+1.15,dist=Math.ceil((hi-lo)/d),at=reverse?hi:lo,end=reverse?lo:hi,p=c.xy(s.edge+s.sign*at,r),floor=reverse?underpassFloor(...p):surface(...p),problem=null;
  for(let j=1;j<=dist;j++){let t=at+(end-at)*j/dist,B=c.xy(s.edge+s.sign*t,r),h=walkStep(...p,floor,...B);if(h===null){problem={r,reverse,d,j,t,floor,design:underpassFloor(...B)};break};out.worstVerticalStep=Math.max(out.worstVerticalStep,Math.abs(floor-h));p=B;floor=h}
  out.crossings++;if(problem)out.blockedAlongValidWidth.push(problem)
 }
 scenarios.push(out)
}
console.log(JSON.stringify({matrices,method:'barycentric actual instanced triangles and exact terrain cut, edge-biased, min vertical clearance from toe-height outward; walkStep follows each width lane at browser capped stride',scenarios},null,2))
