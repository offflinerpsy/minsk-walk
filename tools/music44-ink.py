"""Reproject measured building vertices with the real captured browser matrices.

Run after music44-r2-evidence.py. Arguments: captured feature point cloud,
caption DOM bounds, independent contact JSON. The input point cloud and DOM
rectangles are included alongside the result to repeat these measurements.
"""
from pathlib import Path
import json,sys
root=Path(__file__).resolve().parents[1]; evidence=root/'docs/evidence/music44/r2-browser'
load=lambda path: json.loads(Path(path).read_text())
def save(name,obj): (evidence/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
if len(sys.argv)==4:
    points=load(sys.argv[1]); ink=[r for r in load(sys.argv[2]) if r['slug']=='music']; support=load(sys.argv[3]); save('point-cloud.json',points);save('caption-dom.json',ink);save('contact-independent.json',support)
else:
    points=load(evidence/'point-cloud.json'); ink=load(evidence/'caption-dom.json'); support=load(evidence/'contact-independent.json')
observations=support['observations']; assert support['which']=='music' and len(observations['posts'])==16
assert all(-.0061<=p['bottomMinusSurfaceM']<=1e-6 for p in observations['posts'])
assert abs(observations['door']['bottomMinusSurfaceM'])<1e-6
mv=lambda m,p:[sum(m[j*4+i]*p[j] for j in range(4)) for i in range(4)]
results=[]; summaries=[]
for w in [390,1350]:
    for mode in ['static','webgl']:
        run=load(evidence/f'music-{mode}-{w}.json'); assert run['width']==w; pixels={}
        for view in run['runs']:
            k=str(view['angle'])
            if k not in points or view['phase']!='Время суток · День': continue
            shape=points[k]; dom=next(x for x in ink if x['view']==int(k) and x['w']==w)
            assert all(abs(a-b)<1 for a,b in zip(view['stage'],dom['#vStage'])) and all(abs(a-b)<1 for a,b in zip(view['caption'],dom['.vCaption']))
            x,y,W,H=view['stage']; stage=(x,y,W,H); top=view['caption'][1]; text=dom['.vCaption [aria-live]'][1]; arrows=dom['.vCaption .vArrows'][1]
            if mode=='webgl': M=view['viewMatrix']; P=view['projectionMatrix']
            else:
                M,P=shape['poster']; H2=min(H,W/1.6); W2=1.6*H2; y+=(H-H2)/2; x+=(W-W2)/2; W,H=W2,H2
            for name,ps in shape['points'].items():
                xs=[];ys=[]
                for v in ps:
                    q=mv(P,mv(M,v+[1])); assert q[3]>0;xs.append(x+(1+q[0]/q[3])*W/2);ys.append(y+(1-q[1]/q[3])*H/2)
                assert min(xs)>=stage[0] and max(xs)<stage[0]+stage[2] and min(ys)>=stage[1] and max(ys)<stage[1]+stage[3] and max(ys)<min(text,arrows),(k,name,xs,ys)
                r={'view':int(k),'feature':name,'display':str(w)+' '+mode,'x':[round(min(xs),1),round(max(xs),1)],'y':[round(min(ys),1),round(max(ys),1)],'gapToTextPx':round(text-max(ys),1),'gapToArrowsPx':round(arrows-max(ys),1),'gapToGradientTopPx':round(top-max(ys),1)}
                results.append(r);pixels[(int(k),name)]=r
        t=pixels[(5,'threshold')];st=[pixels[(i,'paving')] for i in [3,8]]
        summaries.append(f"| {w} · {mode} | {st[0]['gapToGradientTopPx']:.1f} | {st[1]['gapToGradientTopPx']:.1f} | {t['gapToGradientTopPx']:.1f} | {t['gapToTextPx']:.1f} | {t['gapToArrowsPx']:.1f} |")
assert len(results)==32;save('feature-clearances.json',results)
report='# Сколько места остаётся до подписи\n\nПоложительное число — деталь выше границы. Для каждой двери измерена наиболее низкая проверяемая точка. Отрицательное число в столбце градиента означает заход в верхнюю полупрозрачную часть подложки, а не перекрытие буквами. Единицы — CSS-пиксели.\n\n| Экран · движок | Вид 3: мощение до градиента | Вид 8: мощение до градиента | Вид 5: порог до градиента | Вид 5: порог до блока текста | Вид 5: порог до стрелок |\n|---|---:|---:|---:|---:|---:|\n'+'\n'.join(summaries)+'\n\n[Все 32 результата](feature-clearances.json) · [выбранные вершины](point-cloud.json) · [позиции текста и стрелок](caption-dom.json) · [отдельные лучевые замеры стоек и порога](contact-independent.json). Программное WebGL2: матрицы из браузерного кадра. Статический режим: матрицы открытки и фактическое вписывание в окно. Позиции контейнеров одинаковы с WebGL и без, что сверено по четырём журналам. Днём и ночью положение геометрии и надписи не меняется.\n'
(evidence/'CLEARANCES.md').write_text(report)
