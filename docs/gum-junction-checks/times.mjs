// Run from the repository root to cross-check the actual traffic clock and
// slow pedestrian selected for every camera in the evidence manifest.
import * as T from 'three'
import { surface,city } from '../../src/geo.js'
import { addLife } from '../../src/life.js'
import { gumWalker } from '../../src/junctionWalker.js'
import defaults from '../../data/gum-junction-evidence.json' with {type:'json'}
const scene=new T.Scene(), update=addLife(scene,city,surface)
const view=new T.OrthographicCamera(-46,46,46,-46,.1,140)
view.position.set(133,surface(133,715)+33,715);view.lookAt(133,surface(133,715),714.99)
const report=[]
for(const cam of defaults.slice().sort((a,b)=>a.clock-b.clock)){
  update(cam.clock,view)
  const j=update.junctionSnapshot(),p=gumWalker(cam.clock)
  const moving=j.poses.filter(v=>v.v>.15).length
  const counts=Object.fromEntries(['Car paint','Estate paint','Brake lights','MAZ-203 / Paintwork']
    .map(key=>[key,scene.getObjectByName(key).count]))
  report.push({...cam,aspects:j.aspects,occupied:j.occupied,moving,fieldOfViewTopCounts:counts,
    walker:p?{x:p.x,y:p.y,z:p.z,speed:p.speed,surface:p.kind}:null})
}
console.log(JSON.stringify(report,null,2))
