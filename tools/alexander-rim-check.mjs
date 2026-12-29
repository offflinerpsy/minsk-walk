import{pathToFileURL as url}from'node:url';import{readFileSync as R}from'node:fs';import{createHash}from'node:crypto'
const repo=process.argv[2] || process.cwd();const im=f=>import(url(repo+'/'+f).href)
const T=await im('node_modules/three/build/three.module.js'),{fountainCentre:C,capRadius:W,northScale:s,ovalRadius,rimProfile}=await im('src/alexanderGeometry.js'),G=await im('src/geo.js'),{createAlexanderSquare}=await im('src/additions/alexander-square.js')
const {group}=createAlexanderSquare(G.surface);group.updateMatrixWorld(true)
const rim=group.getObjectByName('Профилированный гранитный борт'),ray=new T.Raycaster(),O=new T.Vector3(),Y=new T.Vector3(0,-1,0)
const at=(r,a)=>[C[0]+r*Math.cos(a),C[1]+r*Math.sin(a)*s],rp=rim.geometry.attributes.position,
 num=720,run={radial:0,diagonal:0,tangential:0,raises:0,samples:0,headRadius_m:.15,blockedInside:0,minimumMarginM:Infinity,maximumMarginM:-Infinity,minBottomBurialM:Infinity,maxRimHeightM:-Infinity,fails:[]}
const fullRing=[]
for(let k=0;k<num;k++){
 const a=(k+.371)*2*Math.PI/num, rs=at(W+.48,a),base=G.surface(...rs)
 const B=at(W+.17,a),D=at(W+.215,a+.026)
 for(const [q,key] of [[B,'radial'],[D,'diagonal']]){
  run.samples++
  if(G.walkStep(...rs,base,...q)===null)run[key]++
  else if(run.fails.length<5)run.fails.push({key,k,rs,q})
 }
 const t=at(W+.5,a+.028)
 if(G.walkStep(...rs,base,...t)!==null)run.tangential++
 // First actual skin hit along a horizontal ray, height of broad profile near top.
 const start=O.set(rs[0],group.position.y+.424,rs[1]),dest=at(4.0,a)
 const direction=new T.Vector3(dest[0]-rs[0],0,dest[1]-rs[1]).normalize();ray.set(start,direction);ray.far=.9
 const stone=ray.intersectObject(rim,false)[0]
 if(!stone){if(run.fails.length<5)run.fails.push({key:'actual rim y=.424 missing',k});continue}
 const r=ovalRadius(stone.point.x,stone.point.z)
 let lo=r,hi=W+.6
 for(let j=0;j<31;j++){const mid=(lo+hi)/2;if(G.pass(...at(mid,a)))hi=mid;else lo=mid}
 run.minimumMarginM=Math.min(run.minimumMarginM,hi-r);run.maximumMarginM=Math.max(run.maximumMarginM,hi-r)
 if(!G.pass(...rs)||G.pass(...at(hi-.001,a)))run.blockedInside++
 const A=at(4.28,a),ground=G.surface(...A)
 ray.set(O.set(A[0],ground+1.1,A[1]),Y)
 const v=ray.intersectObject(rim,false)[0];if(v)run.maxRimHeightM=Math.max(run.maxRimHeightM,v.point.y-ground)
 const min=group.position.y+rimProfile.at(-1)[1]
 run.minBottomBurialM=Math.min(run.minBottomBurialM,ground-min)
 if(k%36===0)fullRing.push({k,localRimRadius:r,firstAllowedRadius:hi,safeMargin_m:hi-r})
}
console.log(JSON.stringify({meshes:rim.name, noWebgl:true,hash:createHash('sha256').update(R(repo+'/src/additions/alexander-square.js')).digest('hex'),run,fullRing},null,2))
