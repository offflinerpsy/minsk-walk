import{pathToFileURL as url}from'node:url'
const base=process.argv[2] || process.cwd();const imp=f=>import(url(base+'/'+f).href)
const T=await imp('node_modules/three/build/three.module.js'),S=await imp('src/gorkyGround.js'),G=await imp('src/geo.js'),{installGorky}=await imp('src/additions/gorky-park-gates.js')
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:()=>()=>{}, set:()=>true})})}
const group=installGorky(new T.Scene(),G.ground);group.updateMatrixWorld(true)
const p=group.getObjectByName('park footbridge 167533238'), r=new T.Raycaster();
for(const c of p.children)c.material.side=T.DoubleSide
const w=S.bridgeDeckHalf-.08,L=S.parkBridgeLength,K=.03,path=s=>S.parkBridgeAt(s),e=Math.ceil(L/K)
const q={bridgeSamples:0,railClosed:0,railLeaks:[],walkMain:0,walkMainFail:[],physicalRailsTopRow:0,physicalMissing:[],maxVisibleDeckDeviation_m:0}
for(let j=1;j<e;j++){
 const s=j*L/e;
 for(const side of [-1,1]){
  const A=S.parkBridgeAt(s,side*(w-.32)),y=G.surface(...A)
  for(const step of [-.08,0,.08]){
   const B=S.parkBridgeAt(Math.max(.001,Math.min(L-.001,s+step)),side*(w+.025)),length=Math.hypot(A[0]-B[0],A[1]-B[1])
   if(length>.36)throw Error(length);
   q.bridgeSamples++;if(G.walkStep(...A,y,...B)===null)q.railClosed++;else if(q.railLeaks.length<8)q.railLeaks.push({A,B,s,side,length})
  }
  const B=S.parkBridgeAt(s,side*(w+.09)),h=S.bridgeTop(s,G.ground)+1.075
  r.set(new T.Vector3(A[0],h,A[1]),new T.Vector3(B[0]-A[0],0,B[1]-A[1]).normalize());r.far=.42
  const hit=r.intersectObjects(p.children,false)[0];if(hit)q.physicalRailsTopRow++;else if(q.physicalMissing.length<10)q.physicalMissing.push({s,side,A})
 }
 for(const shift of [-.35,0,.35]){
  const x=S.parkBridgeAt(s,shift),y=G.surface(...x),zz=S.parkBridgeAt(s+L/e,shift),h=G.walkStep(...x,y,...zz)
  q.walkMain++;if(h==null&&q.walkMainFail.length<10)q.walkMainFail.push({s,shift,x,zz})
  r.set(new T.Vector3(x[0],y+.09,x[1]),new T.Vector3(0,-1,0));r.far=.3
  const hit=r.intersectObjects(p.children,false)[0];if(hit)q.maxVisibleDeckDeviation_m=Math.max(q.maxVisibleDeckDeviation_m,Math.abs(hit.point.y-y))
 }
}
const bounds=(target)=>{
 let left=0,right=0
 for(const [i,dir] of [-1,1].entries()) {
  let A=0,B=1.1
  for(let k=0;k<31;k++){const u=.5*(A+B)*dir
   const fits=target(u);if(fits)A=Math.abs(u);else B=Math.abs(u);
  }
  if(i===0)left=-A;else right=A
 }
 return{left,right,width:right-left}
}
function passage(u){let ok=true;for(let v=-4;v<9;v+=.025){const a=S.gateAt(u,v);if(!G.pass(...a)){ok=false;break}}return ok}
const result={stats:q,bridgeBounds:{length_m:L,nominalWidth_m:2*S.bridgeDeckHalf},centralGateCorridorBounds_m:bounds(passage)}
console.log(JSON.stringify(result,null,2))
