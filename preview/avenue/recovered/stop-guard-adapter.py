"""Expose the verified boundary as part of the existing panel, not a teleport."""
from pathlib import Path
from intake import require
D=Path(__file__).parent
def install(out):
 def patch(rel,before,after):
  node=out/rel;raw=node.read_text()
  require(raw.count(before)==1,'p86 stop guard patch mismatch '+rel+' '+before[:45])
  node.write_text(raw.replace(before,after,1))
 (out/'src'/'p86-stop-guard.mjs').write_bytes((D/'stop-guard.mjs').read_bytes())
 patch('src/walkPanel.js',"import { icon } from './icons.js'", """import { icon } from './icons.js'
import {guardedEnd,snapToStop} from './p86-stop-guard.mjs'""")
 patch('src/walkPanel.js',"  const panel = $('trailPanel')","""  const panel = $('trailPanel')
  const guard=$('trailGuard'),guardTitle=$('trailGuardTitle'),guardReason=$('trailGuardReason'),
    guardReturn=$('trailGuardReturn')
  let currentGuard=null""")
 patch('src/walkPanel.js','  bar.step = \'any\'',"""  guardReturn.onclick = () => {
    if(!active||!currentGuard)return
    // Keep the live camera at exactly the same XYZ until the normal animation
    // loop advances on the already admitted segment. Never seek across a gap.
    dir=currentGuard.inwardDir
    if(getWorld()){
      toggle()
      play.focus({preventScroll:true})
    }else{
      step(1)
      $('trailNext').focus({preventScroll:true})
    }
  }
  bar.step = 'any'""")
 patch('src/walkPanel.js',"    const progress = d / length","""    currentGuard = guardedEnd(track.key,d,length)
    guard.hidden = !currentGuard
    if (currentGuard){
      guard.dataset.side=currentGuard.side
      if(guardTitle.textContent!==currentGuard.title)guardTitle.textContent=currentGuard.title
      if(guardReason.textContent!==currentGuard.reason)guardReason.textContent=currentGuard.reason
    }else delete guard.dataset.side
    const progress = d / length""")
 patch('src/walkPanel.js',"changePlace(p, atStop && track.key !== 'victory-rim' ? null : d, dir)", "changePlace(p, atStop && !['victory-rim','preview-avenue'].includes(track.key) ? null : d, dir)")
 patch('src/walkPanel.js','&& distance <= length) seek(distance)','&& distance <= length) seek(distance, !!restoreView)')
 patch('src/walkPanel.js','function seek(distance) {','function seek(distance, preserveExactChainage = false) {')
 patch('src/walkPanel.js','atStop = Math.abs(near.at - d) < 3 || !getWorld() ? near : null',
       'atStop = snapToStop(d,near.at,!!getWorld(),preserveExactChainage) ? near : null')
 # A static visit has no live camera snapshot. Explicitly distinguish a
 # return to the avenue from an ordinary fresh start at a route endpoint.
 patch('src/main.js','resumeVisit = () => trail.start(origin, dir === -1, d, route, view)',
       "resumeVisit = () => trail.start(origin, dir === -1, d, route, view, ['preview-avenue','victory-rim'].includes(route.key))")
 patch('src/walkPanel.js','function start(id, back = false, distance = null, next = oldTown, restoreView = null) {',
       'function start(id, back = false, distance = null, next = oldTown, restoreView = null, resumeSection = false) {')
 patch('src/walkPanel.js','    if (d === forwardEnd()) dir *= -1\n    if (getWorld() && restoreView) {',
       '    if (!restoreView && !resumeSection && d === forwardEnd()) dir *= -1\n    if (getWorld() && restoreView) {')
 patch('src/index.html','<div class="trailActions"><button id="trailPrev"', '''<aside id="trailGuard" aria-label="Граница маршрута" hidden>
<div role="status"><strong id="trailGuardTitle"></strong><p id="trailGuardReason"></p></div>
<button type="button" id="trailGuardReturn">Вернуться по участку</button>
</aside>
<div class="trailActions"><button id="trailPrev"''')
 with (out/'src/trail.css').open('a') as f:
  f.write('''
#trailGuard[hidden]{display:none}
#trailGuard{display:flex;align-items:center;gap:12px;padding:10px 12px;margin:5px 0 8px;background:#f8eee0;border:1px solid #b1915e;border-radius:14px;color:#312314}
#trailGuard strong{display:block;font-size:13px;line-height:1.22}
#trailGuard p{font-size:12px;line-height:1.38;margin:4px 0 0}
#trailGuardReturn{background:#214c40;color:white;flex:0 0 auto;max-width:min(40vw,138px);padding:6px 9px;min-height:44px;border:1px solid #214c40;border-radius:11px;line-height:1.24;font-size:12px;font-weight:700}
#trailGuardReturn:hover{background:#12332a}
#trailGuardReturn:focus-visible{outline:2px solid #133b31;outline-offset:3px}
@media(max-width:480px){#trailGuard{gap:8px;padding:9px}#trailGuardReturn{max-width:110px}}
''')
