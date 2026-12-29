import {fileURLToPath, pathToFileURL as url} from 'node:url'
import {resolve} from 'node:path'
const P=resolve(process.argv[2] || fileURLToPath(new URL('../..',import.meta.url))),imp=(f)=>import(url(P+'/'+f).href)
const T=await imp('node_modules/three/build/three.module.js'),{addLife}=await imp('src/life.js'),{city,surface,blockedSurface,passages}=await imp('src/geo.js')
const x=133,z=715
const radius=48, ranges=[.42,.62,1,1.24,1.58]
function sat(a,b) {
 for(const [x,z] of [[a.u,a.v],[a.v,-a.u],[b.u,b.v],[b.v,-b.u]]){
 const pr=c=>Math.abs(c.u*x+c.v*z)*c.l+Math.abs(c.v*x-c.u*z)*c.w
 if(Math.abs((a.x-b.x)*x+(a.z-b.z)*z)>pr(a)+pr(b))return false
 }return true
}
const outs=[]
for(const speedFactor of ranges){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-70,70,70,-70,.1,170);cam.position.set(x,surface(x,z)+38,z);cam.lookAt(x,surface(x,z),z-.01);const run=addLife(scene,city,surface,{speedFactor});run(0,cam)
 const paints=['Car paint','Estate paint','MAZ-203 / Paintwork'].map(n=>scene.getObjectByName(n))
 const stat={speedFactor, frames:0,checks:0,physicalConflicts:[],sharedSignalFlags:[],stairIntrusions:[],axis0:[],axis1:[],maxGreenWait:[0,0],maximumSpeed:0}
 let last=[false,false], t=.011
 while(t<384){
  run(t,cam);stat.frames++;const m=run.junctionSnapshot(),side=[m.aspects[0]!=='red',m.aspects[1]!=='red']
  for(let j=0;j<2;j++)if(m.aspects[j]==='green'&&!last[j])stat['axis'+j].push(t)
  last=m.aspects.map(a=>a==='green')
  if((side[0]&&side[1])||m.occupied.every(Boolean)||side.some((p,i)=>p&&m.occupied[i ^ 1]))if(stat.sharedSignalFlags.length<25)stat.sharedSignalFlags.push({t,aspects:m.aspects,occ:m.occupied})
  for(const p of m.poses)stat.maximumSpeed=Math.max(stat.maximumSpeed,p.v)
  const cars=[]
  for(const obj of paints){
    const bus=obj.name.includes('MAZ'),p=obj.instanceMatrix.array;
    for(let i=0;i<obj.count;i++){
      const j=i*16,X=p[j+12],Z=p[j+14];if(Math.hypot(X-x,Z-z)>radius)continue
      const s=Math.hypot(p[j+8],p[j+10]),u=p[j+8]/s,v=p[j+10]/s,l=bus?6:2.21*s,w=bus?1.25:.93,a={x:X,z:Z,u,v,l,w,type:obj.name};
      for(const b of cars){stat.checks++; if(sat(a,b)&&stat.physicalConflicts.length<25)stat.physicalConflicts.push({t,a,b})}
      for(const f of [-l,0,l])for(const a of [-w,w])if(blockedSurface(X+f*u+a*v,Z+f*v-a*u)&&stat.stairIntrusions.length<25)stat.stairIntrusions.push({t,X,Z,type:obj.name,r:Math.hypot(X-x,Z-z)})
      cars.push(a)
    }
  }
  t+= .13 + (((Math.round(t*1000)*16807)%2011)/2011*.16)
 }
 for(let j=0;j<2;j++){const seq=stat['axis'+j];stat.maxGreenWait[j]=Math.max(...seq.slice(1).map((t,i)=>t-seq[i]))}
 outs.push(stat);console.error(speedFactor,stat.frames,stat.checks,stat.sharedSignalFlags.length,stat.physicalConflicts.length,stat.stairIntrusions.length)
}
console.log(JSON.stringify({method:'jittered monotone time samples over 384 s, actual scene vehicle-batch instances, SAT 48 m radius, check signal occupancies and terrain stair contacts',outs},null,2));
