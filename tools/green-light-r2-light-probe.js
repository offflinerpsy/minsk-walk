// Production terrain() instrumented only to export its private constructor; no WebGL renderer or material substitute.
import * as T from 'three'
import {qaTerrain} from './src/landscape.js'
import {canvas,drawMap,paint} from './src/map.js'
import {walkStep,surface,city,houseAt,inRiver} from './src/geo.js'
import {promenade} from './src/leafLight.js'
const A=[-114.9,-168.7],B=[-114.77797731843249,-159.70082723439631],L=Math.hypot(B[0]-A[0],B[1]-A[1]),lamp=[-112.2,-160]
const {image,planted}=drawMap(true),wash={},night={value:0},scene=new T.Scene,update=qaTerrain(scene,image,planted,night,wash)
const cx=Math.round(A[0]/16)*16,cz=Math.round(A[1]/16)*16
const bare=canvas(1024),shade=canvas(1024);paint(bare,cx,cz,128,true,[]);paint(shade,cx,cz,128,true,planted)
update({x:A[0],z:A[1]},false)
const lights=wash.map.image.getContext('2d'),luma=p=>.2126*p[0]+.7152*p[1]+.0722*p[2]
const pixel=(c,x,z)=>[...c.getImageData(Math.floor((x-cx+128)*c.canvas.width/256),Math.floor((z-cz+128)*c.canvas.width/256),1,1).data]
const samples=[];let blocked=0,encroached=0,total=0,clear=1e9,minLamp=1e9
for(let rep=0;rep<10;rep++)for(const dir of [1,-1]){let prev
 for(let i=0;i<=180;i++){const k=(dir===1?i:180-i)/180,x=A[0]+(B[0]-A[0])*k,z=A[1]+(B[1]-A[1])*k
  if(prev&&walkStep(...prev,surface(...prev),x,z)===null)blocked++
  if(houseAt(x,z)||inRiver(x,z))encroached++;total++;prev=[x,z]
  if(rep||dir!==1)continue
  for(const [tx,tz,h] of planted){if(Math.abs(tx-x)+Math.abs(tz-z)>30)continue;clear=Math.min(clear,Math.hypot(tx-x,tz-z)-(.025*h+.08))}
  minLamp=Math.min(minLamp,Math.hypot(x-lamp[0],z-lamp[1]))
  if(i%12===0){const base=pixel(bare,x,z),even=pixel(shade,x,z),em=pixel(lights,x,z)[0];samples.push({m:k*L,x,z,lampMap:em,bare:base.slice(0,3),dayShadow:even.slice(0,3),dayShadowDelta:luma(base)-luma(even)})}
 }}
const route=city.roads.find(([,,b,p])=>!b&&p.some((_,i)=>i%2===0&&Math.hypot(p[i]-A[0],p[i+1]-A[1])<.1))
console.log('R2 '+JSON.stringify({A,B,L,osmWay:route?.[7]||null,roadTuple:route?.slice(0,3),lamp,estimatedFixture:promenade.some(p=>p[0]===lamp[0]&&p[1]===lamp[1]),lampRadius:8.5,publicWayEvidence:'data/city.json footway, projected local metres; no real lux / colour survey claimed',total,blocked,encroached,minTrunk:clear,minLamp,samples}))
