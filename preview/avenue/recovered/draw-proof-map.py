"""Analytical map surface from verified paths; no source photo use."""
import argparse,html,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('out',type=Path);a=p.parse_args();E=a.evidence
route=json.loads((E/'route-reference.json').read_text());c=json.loads((E/'circus-seam.json').read_text());probe=json.loads((E/'connector-check.json').read_text())
p1=route['path'];p2=c['sequences']['arcadeToVictory']['candidate']['line'];p3=c['sequences']['victoryToCircus']['candidate']['line'];maxx=1322.5
def xy(p):return 82+(p[0]-200)*.638,93+(p[1]+215)*.49
def poly(path):return ' '.join(f'{x:.2f},{y:.2f}' for x,y in map(xy,path))
head='''<svg xmlns="http://www.w3.org/2000/svg" width="880" height="710" viewBox="0 0 880 710" role="img" aria-label="Карта проверенного маршрута и неподтверждённых соединений">
<rect width="880" height="710" rx="22" fill="#0e1728"/>
<g font-family="system-ui" fill="#edf3ff">
<text x="31" y="41" font-size="26" font-weight="bold">Minsk Walk №86 · проспект и цирк</text>
<text x="31" y="66" font-size="14">Инженерная схема · не инструкция по движению на месте</text></g>'''
content=[head]
content.append(f'<polyline points="{poly(p1)}" fill="none" stroke="#40e3b6" stroke-linejoin="round" stroke-linecap="round" stroke-width="6"/>')
content.append(f'<polyline points="{poly(p2)}" fill="none" stroke="#facb79" stroke-linejoin="round" stroke-dasharray="9 8" stroke-width="4"/>')
content.append(f'<polyline points="{poly(p3)}" fill="none" stroke="#e0aaed" stroke-linejoin="round" stroke-dasharray="3 10" stroke-width="3" opacity=".9"/>')
for i,(point,caption,loft) in enumerate([
 (p1[0],'Тротуар после перекрёстка',(8,20)),
 (route['path'][route['stops'][1]['index']],'Октябрьская',(14,0)),
 (p1[-1],'Угол аркад',(8,25)),
 (c['sequences']['victoryToCircus']['candidate']['line'][0],'Площадь Победы',(-134,-12)),
 (c['sequences']['victoryToCircus']['to'],'Вход на маршрут цирка №71',(11,19)),
 ]):
 x,y=xy(point); lx,ly=loft
 content.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="6" fill="#ecf6ff"/><text x="{x+lx:.2f}" y="{y+ly:.2f}" fill="#edf3ff" font-family="system-ui" font-size="14" stroke="#0e1728" stroke-width="1.4" paint-order="stroke">{html.escape(caption)}</text>')
for j,r in enumerate(probe['arcadeToVictory']['intersections']):
 x,y=xy(r['xz']); dx,dy=([-4,20],[10,-14],[0,17],[8,17],[-18,-16],[16,-11])[j]
 content.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="5" fill="#fcc66e" stroke="#252d40" stroke-width="1.4"/><text x="{x+dx:.2f}" y="{y+dy:.2f}" fill="#fcd294" font-family="system-ui" font-size="13">{j+1}</text>')
content+=['<text x="31" y="540" fill="#44e6bc" font-family="system-ui" font-size="16">Проверенный локальный участок · 457,641 м</text>',
 '<text x="31" y="571" fill="#face81" font-family="system-ui" font-size="16">Кандидат по OSM · до Победы 1 330 м · не открыт</text>',
 '<text x="31" y="603" fill="#e2b4ed" font-family="system-ui" font-size="16">Пунктир обратно к цирку · 968 м · не открыт</text>',
 '<text x="31" y="643" fill="#eef4ff" font-family="system-ui" font-size="13">1 Янки Купалы · 2–3 проспект Независимости · 4 без названия · 5 Захарова · 6 Румянцева</text>',
 '<text x="31" y="669" fill="#a9b9cb" font-family="system-ui" font-size="13">Переходы сверены по OSM. Не измерены настил и работа светофоров; №16 не открыт. © OpenStreetMap contributors, ODbL.</text></svg>']
a.out.write_text('\n'.join(content)+'\n')
