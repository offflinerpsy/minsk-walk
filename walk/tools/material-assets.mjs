import catalog from '../data/materials.json' with {type:'json'}
export const materialFiles=catalog.flatMap(x=>[x.color.file,x.normal.file])
export const materialCredits=['Surface references — Poly Haven, CC0-1.0 • https://polyhaven.com/license',...catalog.map(r=>r.id+' — '+r.asset+' / '+Object.keys(r.authors).join(', ')+' / '+r.source)].join('\n')
import gates from '../data/visit-gates.json' with {type:'json'}
const relief=gates.photos.find(p=>p.id==='gates-emblem')
export const reliefCredit='Герб БССР · '+relief.credit+' · 2004 · '+relief.license+' · '+relief.source+' · '+relief.licenseUrl+' · Фрагмент с коррекцией перспективы и яркости. Текстура под исходной лицензией.'+'\nФлаг · Николай Гусев / Wikimedia Commons, public domain. Орнамент из https://commons.wikimedia.org/wiki/File:Flag_of_Belarus.svg • пропорции по https://president.gov.by/ru/gosudarstvo/simvolika/flag'
