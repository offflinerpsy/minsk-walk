// The dials use civil time. Route speed, light presets and the local PC zone
// never affect the shared reading. Cache only one minute, even after rewind.
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Europe/Minsk', hourCycle:'h23', hour:'2-digit', minute:'2-digit'
})
let key, reading
export function minskTime(epochMs=Date.now()){
  const minuteUTC=Math.floor(epochMs/60000)
  if(key!==minuteUTC){
    const [hour,minute]=clock.format(epochMs).split(':').map(Number)
    reading=Object.freeze({hour,minute})
    key=minuteUTC
  }
  return reading
}
