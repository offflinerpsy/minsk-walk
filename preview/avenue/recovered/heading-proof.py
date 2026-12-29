"""Read/illustrate exact seam and render analytical turn at fixed XYZ (not WebGL)."""
import argparse,json,math
from pathlib import Path
from intake import git,obj,require
p=argparse.ArgumentParser();p.add_argument('repo',type=Path);p.add_argument('proof',type=Path);a=p.parse_args()
raw=git(a.repo,'cat-file','blob','87a84d76de1828803ccf72d7cb968cc0f599a623:data/circus-walk.json')
require(obj('blob',raw)=='006fe78dde565dd4c71d78ddf759ae85962404ae','Circus proof differs')
c=json.loads(raw);p0,p1=c['path'][:2]
r=json.loads((a.proof/'connector-check.json').read_text())['victoryToCircus']['geometryToCandidateEndpoint']
xyz=r['xyz'];require([xyz[0],xyz[2]]==p0,'Wrong seam endpoint')
wrap=lambda a:math.atan2(math.sin(a),math.cos(a))
outgoing=math.atan2(p0[0]-p1[0],p0[1]-p1[1])
arcs=[]
for dir,u,v in [(1,r['yaw'],outgoing),(-1,wrap(outgoing+math.pi),wrap(r['yaw']+math.pi))]:
 D=wrap(v-u); dt=.04; N=60
 rows=[]
 for i in range(N+1):
  s=i/N; factor=s*s*(3-2*s);angle=wrap(u+factor*D);rows.append({'dt':i*dt,'xyz':xyz,'heading':angle})
 worst=max(abs(wrap(b['heading']-a['heading'])) for a,b in zip(rows,rows[1:]))
 require(worst<=1.85*dt,'Turn above camera velocity limit')
 require(all(x['xyz']==xyz for x in rows),'Camera position jump')
 arcs.append({'direction':dir,'startRad':u,'endRad':v,'shortTurnDeg':D*180/math.pi,'highestFrameTurnDeg':worst*180/math.pi,'durationSeconds':dt*N,'positionJumpM':0,'samples':rows})
(a.proof/'heading-proof.json').write_text(json.dumps({'scope':'Defined prototype animation; sampled at fixed exact seam, no browser frame or current access claim','xyz':xyz,'directions':arcs},ensure_ascii=False,indent=2)+'\n')
def end(a,r):return (260-math.sin(a)*r,160-math.cos(a)*r)
f=arcs[0];x,y=end(f['startRad'],94);X,Y=end(f['endRad'],94)
mid=[end(s['heading'],68) for s in f['samples']]
points=' '.join(f'{x:.2f},{y:.2f}' for x,y in mid)
(a.proof/'circus-turn-concept.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 340" role="img" aria-label="Плавный поворот к маршруту цирка, геометрическая схема">
<rect width="520" height="340" rx="21" fill="#101a2a"/><g fill="#eff5ff" font-family="system-ui">
<text x="26" y="39" font-size="24" font-weight="bold">Стык с маршрутом цирка</text><text x="26" y="66" font-size="14">Схема поворота, не кадр игры</text>
<text x="27" y="294" font-size="15">XYZ {xyz[0]:.3f}; {xyz[1]:.3f}; {xyz[2]:.3f} м</text><text x="27" y="318" font-size="15">80,17° · 2,40 секунды · смещение 0 м</text></g>
<circle cx="260" cy="160" r="98" fill="none" stroke="#44536a" stroke-dasharray="5 7"/><polyline points="{points}" fill="none" stroke="#c0cfeb" stroke-width="3"/>
<path d="M260,160 L{x},{y}" stroke="#4fd3ba" stroke-width="5"/><path d="M260,160 L{X},{Y}" stroke="#ffd266" stroke-width="5"/>
<circle cx="260" cy="160" r="8" fill="#f3f6ff"/><g font-family="system-ui" font-size="14"><text x="304" y="163" fill="#4fd3ba">из парка / проспекта</text><text x="39" y="153" fill="#ffd266">к входу цирка</text></g></svg>''')
