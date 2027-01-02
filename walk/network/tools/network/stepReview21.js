// A local two-second excerpt of the procedural street simulation. Seeking
// never writes to the route, the real crossing clock, or the camera pose.
export function stepReview21(container){
  const panel=document.createElement('div')
  panel.className='stepReview'
  panel.hidden=true
  const play=document.createElement('button')
  play.type='button'
  play.id='stepPlay'
  play.title='Посмотреть движение прохожих с половинной скоростью'
  const range=document.createElement('input')
  range.type='range'
  range.id='stepRange'
  range.min='3100';range.max='5300';range.step='10'
  range.setAttribute('aria-label','Момент движения прохожих')
  const clock=document.createElement('output')
  clock.setAttribute('for',range.id)
  panel.append(play,range,clock)
  container.append(panel)
  let ms=4200,playing=false,previous
  function sync(){
    play.textContent=playing?'Пауза':ms===4200||ms>=5300?'Смотреть шаг':'Продолжить'
    play.setAttribute('aria-pressed',String(playing))
    range.value=String(ms)
    const stamp=(Number(range.value)/1000).toFixed(2).replace('.',',')+' с'
    clock.value=stamp
    range.setAttribute('aria-valuetext',stamp)
  }
  play.onclick=()=>{
    if(!playing&&(ms===4200||ms>=5300))ms=3100
    playing=!playing
    previous=undefined
    sync()
  }
  range.oninput=()=>{
    ms=Number(range.value)
    playing=false
    sync()
  }
  return {
    select(active){
      playing=false;ms=4200;previous=undefined
      panel.hidden=!active
      if(active)sync()
    },
    sample(now){
      if(panel.hidden)return null
      if(playing){
        ms=Math.min(5300,ms+Math.min(90,Math.max(0,now-(previous??now)))*.5)
        previous=now
        if(ms===5300)playing=false
        sync()
      }
      return ms*.001
    },
    dispose(){panel.remove()}
  }
}
