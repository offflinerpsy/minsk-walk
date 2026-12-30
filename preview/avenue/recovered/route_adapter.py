"""Own stage adapters. No confirmed connector beyond the portico."""
from pathlib import Path
import json,math
from intake import require
def integrate(out):
 def patch(path,old,new):
  f=out/path;s=f.read_text();require(s.count(old)==1,'Adapter drift '+path+': '+old[:42]);f.write_text(s.replace(old,new,1))
 patch('src/prospect.js','export const prospect = [...stationModels, ...avenueModels, postOffice, ...squares]',"""import { tradeUnions } from './additions/trade-unions.js'
export const prospect = [...stationModels, ...avenueModels, postOffice, ...squares, tradeUnions]
if(new Set(prospect.map(x=>x.id)).size!==prospect.length)throw Error('Duplicate landmark ID')
const replacementIds=prospect.flatMap(x=>x.skip??[])
if(new Set(replacementIds).size!==replacementIds.length)throw Error('Conflicting footprint replacements')""")
 patch('src/geo.js',"import { createUnderpasses }","import { porticoCell, support } from './additions/trade-unions-walk.js'\nimport { createUnderpasses }")
 patch('src/geo.js','  const t = onSpan(x, z)\n',"  const chamber=porticoCell(x,z)\n  if(chamber==='walk')return support(x,z,ground)\n  const t = onSpan(x, z)\n")
 patch('src/geo.js','export const pass =','const publicPass =')
 patch('src/geo.js','export function landing','export const pass=(x,z)=>{const portico=porticoCell(x,z);return portico===null?publicPass(x,z):portico===\'walk\'}\nexport function landing')
 p=out/'data/places.json';ps=json.loads(p.read_text());new=json.loads((out/'data/trade-unions-place.json').read_text())
 require(new['id']=='trade-unions' and not any(x['id']==new['id'] for x in ps),'Duplicate place ID')
 p.write_text(json.dumps([*ps,new],ensure_ascii=False)+'\n')
 install_photo_comparison(out/'src/visits.js')
 patch('src/visitData.js','export const visits = [',"import tradeUnions from '../data/trade-unions-visit.json' with {type:'json'}\nexport const visits = [tradeUnions, ")
 patch('src/visitSpots.js','export const locations = {',"import {tradeUnionsSpots} from './additions/trade-unions.js'\nexport const locations = {\n  'trade-unions':tradeUnionsSpots,")
 route=make_route(out)
 (out/'data/p86-visible-section.json').write_text(json.dumps(route,ensure_ascii=False)+'\n')
 patch('src/trail.js','export const tracks = [avenue, plaza, oldTown, victoryRim]',"""import group from '../data/p86-visible-section.json' with {type:'json'}
export const avenuePreview=makeTrail(group)
export const tracks=[avenue,plaza,oldTown,victoryRim,avenuePreview]""")
 patch('src/main.js',"const covers = ['gum', 'red-church', 'trinity', 'victory']","const covers = ['gum','red-church','trinity','victory','october']")
 s="'Только по тротуару вдоль кольца; монумент осматриваем отдельной камерой',"
 patch('src/main.js',s,s+"\n    'Отдельный наземный участок: вокруг знака и за угол аркад. Сквозной путь к площади Победы и цирку не подтверждён.',")
 patch('src/walkPanel.js',"next.key === 'victory-rim'","['victory-rim','preview-avenue'].includes(next.key)")
 patch('src/world.js','move = addLife(scene, city, ground)',"move = addLife(scene,city,ground,{speedFactor:[.62,1,1.24].includes(Number(new URLSearchParams(location.search).get('fleet'))) ? Number(new URLSearchParams(location.search).get('fleet')) : 1})")
 patch('tools/build.mjs','  ...v.photos.map((p) => p.photo),','  ...v.photos.map((p) => p.photo),\n  ...v.views.map(p=>p.compareCrop).filter(Boolean),')
 # Exact bytes under canonical runtime name, preserving source identity.
 original=out/'data/trade-unions-visit.json'
 canonical=out/'data/visit-trade-unions.json'
 require(not canonical.exists(),'Duplicate trade-unions resource')
 original.rename(canonical)
 patch('src/visitData.js',"../data/trade-unions-visit.json","../data/visit-trade-unions.json")
 # The original base suite is also run separately against exact main.
 # Test model pins rigorously; October dock links are not positional pins.
 patch('tests/visitSpots.test.mjs','        const p = projectSpot(v, spot, lens)',"""        if(spot.guide){
          assert.equal(id, 'october')
          assert.equal(spot.guide, true)
          assert.ok(!spot.at,'A dock button cannot claim a 3D coordinate')
          continue
        }
        const p = projectSpot(v, spot, lens)""")
 patch('tests/avenue-walk.test.mjs','  assert.equal(new Set(tracks.map((t) => t.key)).size, 3)',"""  assert.deepEqual(tracks.map(t=>t.key),['avenue','plaza','old-town','victory-rim','preview-avenue'])
  assert.equal(new Set(tracks.map(t=>t.key)).size,5)""")
def install_photo_comparison(path):
 """Restore visit-level evidence without changing the photograph gallery or route state."""
 source=path.read_text()
 def patch(old,new):
  nonlocal source
  require(source.count(old)==1,'#86 photo integration target mismatch: '+old[:45])
  source=source.replace(old,new,1)
 # Carry the independently accepted #10 field references through the merged #57/#30 gallery.
 # Do not reassign the base photograph: current.source/credit/license and the #30 locator remain intact.
 photo_adapter=(Path(__file__).parent/'trade-unions-photo.js').read_text()
 patch('export function visitPanel(',photo_adapter+'\nexport function visitPanel(')
 patch('      const detail = pairedDetail()',"""      tradeUnionsPhoto(v.views[angle], v.id, current, $('vCredit'))
      const detail = pairedDetail()""")
 patch('image.alt = crop ? v.views[angle].compareAlt : (current.alt ?? current.title)',
       'image.alt = crop ? tradeUnionsCropAlt(v.id, v.views[angle], current) : (current.alt ?? current.title)')
 # View 1 only: the live eye belongs on the mapped opposite footway
 # [419.2,496.5]--[294.9,603.0], not on the MAZ lane. Preserve the
 # original postcard lens and its pin placement in the no-WebGL fallback.
 patch('      w.present(current.pose,',"""      const livePose = v.id === 'trade-unions' && angle === 0
        ? [374.0207, 535.2096, ...current.pose.slice(2)]
        : current.pose
      w.present(livePose,""")
 path.write_text(source)
def make_route(r):
 b=json.loads((r/'data/avenue-walk.json').read_text())[0];W=b['after']
 w=json.loads((r/'data/visit-october.json').read_text())['views']
 t=json.loads((r/'data/trade-unions-visit.json').read_text())['views']
 T=[p['pose'][:2] for p in t]
 g=(381.8089995929647,435.54092437523065); rr=(390.40916700586274,428.6825630206411)
 O=[(320,525),w[3]['pose'][:2],(324,530),(323.6,534.2),w[2]['pose'][:2],(320,539),(317.4,534.5),(318.54,530.7)]
 u=12.18; a=math.atan2(-31.6,25.2)
 xy=lambda v,u=u:[386.5+math.cos(a)*u+math.sin(a)*v,431.8-math.sin(a)*u+math.cos(a)*v]
 additions=[*O,T[1],T[5],T[2],T[4],g,rr,T[3],rr,g,T[4],T[6],xy(-4.45),xy(5.5),xy(5.5,23),[421.8,451.4]];j=len(W);k=len(O)
 stops=[('october',0,'Тротуар со стороны ГУМа',[245,506,2],'october-2'),('october',j-1,'Октябрьская площадь',[263,456,9],'october-2'),
 ('october',j+1,'У основания знака',[321.282855,532.4508525,.72],'october-4'),
 ('trade-unions',j+k,'Фасад с площади',[386.5,431.8,7],'trade-unions-2'),
 ('trade-unions',j+k+6,'Внутри портика',[392.3638,427.1238,3.94],'trade-unions-4'),
 ('trade-unions',j+len(additions)-1,'За углом',[414.7561,435.1546,14.2215],'trade-unions-8')]
 return {'key':'preview-avenue','name':'Октябрьская: вокруг знака и за колонны','ends':['К поверхности после перекрёстка','За аркады'],'path':[*W,*additions],
 'stops':[{'id':p,'index':i,'label':l,'target':t,'frame':'visits/'+f} for p,i,l,t,f in stops]}
