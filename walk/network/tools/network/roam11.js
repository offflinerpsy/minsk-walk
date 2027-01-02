import {blocksPark} from './park12.js'
import {walkStep,underpassFloor,ground,edge,R,houseAt,wet} from '../../../src/geo.js'

// District rings use integer decimetres. Keep manual exploration independent
// of the route graph, so rejoining always restores the untouched distance.
export function insideRing(x,z,ring,scale=1){
 let ok=false
 for(let n=0,p=ring.length-1;n<ring.length;p=n++){
  const a=ring[n][0]*scale,b=ring[n][1]*scale,c=ring[p][0]*scale,d=ring[p][1]*scale
  if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))ok=!ok
 }
 return ok
}
export function footRoom(shell,map){
 let current,houses=[],water=[]
 const outside=(x,z)=>Math.max(Math.abs(x),Math.abs(z))
 return function move(x,z,y,X,Z){
  if(outside(X,Z)<edge-.3)return walkStep(x,z,y,X,Z)
  if(outside(X,Z)<R){
   if(houseAt(X,Z)||wet(X,Z))return null
   return underpassFloor(X,Z)
  }
  const i=Math.floor(X/300),j=Math.floor(Z/300),key=i+','+j
  if(current!==key){
   current=key;houses=[]
   for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    for(const entry of shell.tiles[a+','+b]||[]){
     const ring=[],coords=entry[4]
     for(let k=0;k<coords.length;k+=2)ring.push([coords[k],coords[k+1]])
     houses.push(ring)
    }
   }
   water=map.base.lake.filter(p=>p.some(([a,b])=>Math.abs(a-i*300)<1200&&Math.abs(b-j*300)<1200))
  }
  if(!map.outline.some(p=>insideRing(X,Z,p)))return null
  for(const [u,v] of [[0,0],[.27,0],[-.27,0],[0,.27],[0,-.27]]){
   if(houses.some(p=>insideRing(X+u,Z+v,p,.1)))return null
  }
  if(water.some(p=>insideRing(X,Z,p)))return null
  return ground(X,Z)
 }
}

export function roamControl(container,canvas,shell,map,enter,obstacle){
 const pressed=new Set(),move=footRoom(shell,map)
 const codes=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']
 let walker,thumb
 const pad=document.createElement('div'),handle=document.createElement('div')
 pad.id='walkPad';pad.hidden=true;pad.setAttribute('aria-label','Движение');pad.append(handle)
 container.append(pad)
 function start(x,z,yaw,pitch){
  walker={x,z,yaw,pitch,y:underpassFloor(x,z),walked:0}
  pad.hidden=false
  canvas.tabIndex=0;canvas.focus({preventScroll:true})
 }
 function stop(){
   walker=null;thumb=null;pressed.clear();pad.hidden=true;handle.style.transform=''
   delete canvas.dataset.px;delete canvas.dataset.pz
 }
 const clear=()=>{pressed.clear();thumb=null;handle.style.transform=''}
 function down(e){
   if(!codes.includes(e.code)||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('select,input,dialog,textarea'))return
   if(!walker&&!e.code.startsWith('Key'))return
   if(!walker)enter()
   if(walker){pressed.add(e.code);e.preventDefault()}
 }
 const up=e=>pressed.delete(e.code)
 for(const [key,fn] of [['keydown',down],['keyup',up],['blur',clear]])window.addEventListener(key,fn)
 function steer(e){
  const b=pad.getBoundingClientRect(),u=e.clientX-b.x-b.width/2,v=e.clientY-b.y-b.height/2
  const scale=Math.max(27,Math.hypot(u,v))
  thumb=[u/scale,-v/scale]
  handle.style.transform='translate('+27*thumb[0]+'px,'+(-27*thumb[1])+'px)'
 }
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steer(e)}
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steer(e)}
 pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=clear
 function step(dt,pan){
   if(!walker)return null
   const w=walker
   w.yaw+=dt*1.45*(pressed.has('ArrowLeft')-pressed.has('ArrowRight'))
   const angle=w.yaw+pan,s=Math.sin(angle),c=Math.cos(angle)
   const f=(thumb?.[1]||0)+!!(pressed.has('KeyW')||pressed.has('ArrowUp'))-!!(pressed.has('KeyS')||pressed.has('ArrowDown'))
   const r=(thumb?.[0]||0)+pressed.has('KeyD')-pressed.has('KeyA')
   if(f||r){
    const speed=(pressed.has('ShiftLeft')||pressed.has('ShiftRight'))?4.3:1.72
    const n=Math.ceil(dt*speed/.11)||1
    const d=dt*speed/Math.max(1,Math.hypot(f,r))/n
    const dx=(c*r-s*f)*d,dz=(-c*f-s*r)*d
    for(let i=0;i<n;i++){
     for(const [a,b] of [[dx,dz],[dx,0],[0,dz]]){
      if(Math.abs(a)+Math.abs(b)<1e-7)continue
      if(blocksPark(w.x,w.z,w.x+a,w.z+b)||obstacle?.(w.x+a,w.z+b))continue
      const y=move(w.x,w.z,w.y,w.x+a,w.z+b)
      if(y===null)continue
      w.y=y;w.x+=a;w.z+=b;w.walked+=Math.hypot(a,b);break
     }
    }
   }
   canvas.dataset.px=w.x.toFixed(3);canvas.dataset.pz=w.z.toFixed(3)
   return w
 }
 return {start,stop,step,get active(){return !!walker},dispose(){
  for(const [key,fn] of [['keydown',down],['keyup',up],['blur',clear]])window.removeEventListener(key,fn)
  pad.remove()
 }}
}
