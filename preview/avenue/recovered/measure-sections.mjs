// Own diagnostic; full world is not needed for geometric support checks.
import {readFileSync} from 'node:fs'
import {surface,pass,walkStep} from './src/geo.js'
const read=f=>JSON.parse(readFileSync(f))
const f=read('./data/p86-visible-section.json'),v=read('./data/victory-walk.json')
const fix=x=>+x.toFixed(6)
const pos=(a,y)=>[fix(a[0]),fix(y+1.77),fix(a[1])]
const report=[]
for(const route of [f,v])for(const dir of [1,-1]){
 const line=dir===1?route.path:[...route.path].reverse()
 let metres=0,from,to,maxStepRise=0,blocked=0,rejected=0,wrongSupport=0,samples=0,last=null,details=[]
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],len=Math.hypot(a[0]-b[0],a[1]-b[1]),pieces=Math.ceil(len/.07),yaw=fix(Math.atan2(a[0]-b[0],a[1]-b[1]))
  metres+=len
  for(let j=0;j<=pieces;j++){
   if(j===0&&i>1)continue
   let x=a[0]+(b[0]-a[0])*j/pieces,z=a[1]+(b[1]-a[1])*j/pieces,y=surface(x,z)
   if(!pass(x,z)){blocked++;if(details.length<10)details.push({i,j,xyz:pos([x,z],y)})}
   if(last){const y1=walkStep(last.x,last.z,last.y,x,z);if(y1===null)rejected++;else if(Math.abs(y-y1)>.02)wrongSupport++
    maxStepRise=Math.max(maxStepRise,Math.abs(y-last.y))}
   last={x,z,y};samples++;to={xyz:pos([x,z],y),yaw};from??=to
  }
 }
 report.push({id:route.key,dir,metres:fix(metres),samples,blocked,rejected,wrongSupport,maxStepRise:fix(maxStepRise),from,to,details})
}
console.log(JSON.stringify(report,null,2))
if(report.some(r=>r.blocked||r.rejected||r.wrongSupport||r.maxStepRise>.30))process.exitCode=2
