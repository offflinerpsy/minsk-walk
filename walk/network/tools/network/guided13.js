import {hallWalk13 as walk} from './hallWalk13.js'
const svgNS='http://www.w3.org/2000/svg'
const svg=(name,attrs)=>{
 const el=document.createElementNS(svgNS,name)
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
 return el
}
// The guided circuit and the underlying A/B itinerary use independent distances.
export function guided13(container,hud,button,choices,leave){
 const panel=document.createElement('div'),caption=document.createElement('strong')
 panel.className='hallGuide';panel.hidden=true
 const line=svg('svg',{viewBox:'-98 338 76 75',role:'img','aria-label':'Семь остановок вокруг ратуши. Север наверху.'})
 const points=walk.path.map(p=>p.join(',')).join(' ')
 line.append(svg('polyline',{points,fill:'none',stroke:'#6fa9a4','stroke-width':2,'stroke-linejoin':'round'}))
 const done=svg('polyline',{fill:'none',stroke:'#f6b45d','stroke-width':2.3,'stroke-linejoin':'round'})
 line.append(done)
 for(const {pose:[cx,cy]} of walk.stops)line.append(svg('circle',{cx,cy,r:2,fill:'white'}))
 const pin=svg('circle',{r:3.2,stroke:'white','stroke-width':1.1,fill:'#ed8437'})
 line.append(pin)
 const seek=document.createElement('input'),metres=document.createElement('span')
 seek.type='range';seek.min=0;seek.max=walk.total;seek.step='any'
 seek.id='hallDistance';seek.setAttribute('aria-label','Пройдено вокруг ратуши')
 const bar=document.createElement('div');bar.className='hallButtons'
 let distance=0,running=false,speed=1,focus
 const pause=button('Пауза',()=>{if(distance>=walk.total)move(0);play(!running)})
 const rate=button('1×',()=>{speed=speed===4?1:speed*2;rate.textContent=speed+'×'})
 const exit=button('К видам',()=>leave(focus.id))
 pause.id='hallPlay';rate.id='hallPace';exit.id='hallBack'
 rate.title='Скорость прогулки'
 bar.append(pause,rate,exit)
 panel.append(line,caption,metres,seek,bar);container.append(panel)
 function play(value){
  running=value
  pause.textContent=value?'Пауза':distance===walk.total?'Сначала':'Идти'
  pause.setAttribute('aria-pressed',value)
 }
 function move(d){
  distance=Math.min(walk.total,Math.max(0,d))
  const f=walk.sample(distance)
  const [x,z]=f.position
  focus=f.stop
  choices.value=focus.id
  caption.textContent=focus.title
  metres.textContent=Math.round(distance)+' / '+Math.round(walk.total)+' м'
  seek.value=distance;seek.setAttribute('aria-valuetext',metres.textContent)
  pin.setAttribute('cx',x);pin.setAttribute('cy',z)
  done.setAttribute('points',walk.path.slice(0,f.index).concat([f.position]).map(p=>p.join(',')).join(' '))
  panel.dataset.metres=distance.toFixed(3)
  if(distance===walk.total)play(false)
  return f
 }
 seek.oninput=()=>{move(+seek.value);play(false)}
 return {
  start(i){panel.hidden=false;move(i===walk.stops.length-1?0:walk.distances[i]);play(true)},
  pause(){play(false)},
  clear(){panel.hidden=true;play(false)},
  step(dt){if(!panel.hidden)return running?move(distance+1.4*speed*dt):walk.sample(distance)},
  dispose(){panel.remove()}
 }
}
