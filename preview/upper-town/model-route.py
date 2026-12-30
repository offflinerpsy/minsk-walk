"""Fallback route from exact main city.json; source roads are rounded and omit entrance/access tags."""
import heapq,json,math,sys
from pathlib import Path
ANCHORS=[
 ('town-hall',(-92.22,373.36),'trail/town-hall',[-61,378,13.9]),
 ('freedom',(-70.57,404.26),'visits/freedom-1',[-61,378,13.9]),
 (None,(-35.46,377.12),None,None),(None,(-52.22,344.62),None,None),(None,(-86.91,362.88),None,None),
 (None,(-92.22,373.36),None,None),('mary',(-132.14,415.14),'visits/mary-3',[-136.874,419.447,2.777]),
 (None,(-92.22,373.36),None,None),('gostiny-dvor',(-159.06,340.13),'visits/gostiny-dvor-4',[-110.75,312.75,7.6]),
 (None,(-129.28,285.13),None,None),(None,(-40.04,287.02),None,None),
 ('holy-spirit',(-110.19,199.15),'visits/holy-spirit-3',[-62,217,13]),('joseph',(-28.58,243.59),'visits/joseph-5',[-16.9,249.28,3.81]),
 (None,(-92.22,373.36),None,None),(None,(266.72,243.81),None,None),
 (None,(241.81,262.73),None,None),('vankovich',(206.69,234.88),'visits/vankovich-3',[205.068,225.65,3.65]),
 (None,(241.81,262.73),None,None),(None,(266.72,243.81),None,None),(None,(-92.22,373.36),None,None)
]
roads=json.loads(Path(sys.argv[1]).read_text())['roads']
E={};segment=[];ends=set()
for i,row in enumerate(roads):
 k,w,br,line,name,*_=row
 if k not in (0,1) or br: continue
 ps=list(zip(line[::2],line[1::2]))
 if ps:ends.update([ps[0],ps[-1]])
 for a,b in zip(ps,ps[1:]):
  if a==b or not all(-230<x<325 and 70<z<500 for x,z in (a,b)):continue
  if frozenset((a,b))==frozenset(((227.8,273.4),(241.8,262.7))):continue
  evidence=dict(modelRoadIndex=i,kind='model pedestrian-line',name=name,accessVerified=False)
  E.setdefault(a,{})[b]=E.setdefault(b,{})[a]=evidence
  segment.append((a,b,evidence))
for pt in sorted(ends & E.keys()):
 for a,b,evidence in segment:
  if pt in (a,b) or max(abs(a[j]-pt[j]) for j in (0,1))>100: continue
  dx,dz=b[0]-a[0],b[1]-a[1]
  q=((pt[0]-a[0])*dx+(pt[1]-a[1])*dz)/(dx*dx+dz*dz)
  if not .001<q<.999:continue
  pos=(a[0]+q*dx,a[1]+q*dz)
  gap=math.dist(pos,pt)
  if gap>.27:continue
  k={**evidence,'junction':'model simplification, endpoint to existing centreline','offsetM':round(gap,4)}
  E[pt].setdefault(a,k);E[a].setdefault(pt,k)
  E[pt].setdefault(b,k);E[b].setdefault(pt,k)
# Gate wall is a known pinned geometry and not a legal route. Filter every
# model road chord near it, including any rounded/blended replacement chord.
theta=math.atan2(50.99,65.5);cs=math.cos(theta);sn=math.sin(theta)
def gatewall(x,z):
 dx=x-241.8;dz=z-262.7
 return 1.54<=abs(dx*cs-dz*sn)<=10.75 and abs(dx*sn+dz*cs)<.31
for a in sorted(E):
 for b in list(E[a]):
  if all(math.dist(p,(241.8,262.7))>125 for p in (a,b)):continue
  n=max(1,math.ceil(math.dist(a,b)/.05))
  if any(gatewall(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n+1)):
   E[a].pop(b);E[b].pop(a,None)
def route(a,b):
 q=[(0,a)];D={a:0};prev={}
 while q:
  d,p=heapq.heappop(q)
  if d!=D[p]: continue
  if p==b:
   chain=[p]
   while chain[-1]!=a: chain.append(prev[chain[-1]])
   return chain[::-1]
  for x in sorted(E[p]):
   u=d+math.dist(x,p)
   if u<D.get(x,math.inf):D[x]=u;prev[x]=p;heapq.heappush(q,(u,x))
 raise ValueError(f'No exact shared model road vertices for {a} to {b}')
stops=[];joins=[];p=[];details=[]
for name,pt,frame,target in ANCHORS:
 node=min(E,key=lambda x:math.dist(x,pt));gap=math.dist(node,pt)
 if gap>6: raise ValueError(f'No close road vertex for {pt}; nearest {node}, gap {gap:.2f}')
 if p:
  line=route(p[-1],node)
  joins.append(dict(fromIndex=len(p)-1,toIndex=len(p)+len(line)-2,source='exact coincident paved model-road endpoint'))
  details.extend(E[a][b] for a,b in zip(line,line[1:]));p.extend(line[1:])
 else:p.append(node)
 if name:stops.append(dict(id=name,index=len(p)-1,frame=frame,target=target,hint='Откройте ракурсы и сравнение с фото.'))
stops.append(dict(id='square-return',placeId='town-hall',index=len(p)-1,frame='trail/town-hall',target=[-61,378,13.9],hint='Возврат к началу.'))
# Reattach our existing embedded Old Town start, only if rounded coordinates identify one vertex.
expect=(-92.22,373.36)
assert p[0]==p[-1]==tuple(round(v,1) for v in expect)
indices=[i for i,point in enumerate(p) if point==p[0]]
for i in indices:p[i]=expect
print(json.dumps(dict(key='preview-upper-town',name='Верхний город: площадь и ответвления',ends=['Назад по линии','Вперёд по линии'],path=p,stops=stops,seams=joins,modelEdges=details,source='main city.json pedestrian-class lines; simplified network, not a proof of present public access'),ensure_ascii=False))
