"""Extract and route the pedestrian network on the same December 26 BBBike PBF used by main."""
import argparse, collections, heapq, json, math, sys
import osmium

PLAZA=457815992
NO_EDGE={frozenset({13417904941,4866748968})}
ARM=[
 ('town-hall',PLAZA,'trail/town-hall',[-61,378,13.9]),
 ('freedom',6467573708,'visits/freedom-1',[-61,378,13.9]),
 (None,6467573710,None,None),(None,6467573711,None,None),(None,6467573697,None,None),(None,PLAZA,None,None),
 ('mary',3400243007,'visits/mary-3',[-136.874,419.447,2.777]),(None,PLAZA,None,None),
 ('gostiny-dvor',5731170310,'visits/gostiny-dvor-4',[-110.75,312.75,7.6]),
 (None,6467573695,None,None),(None,9402043036,None,None),
 ('holy-spirit',375685812,'visits/holy-spirit-3',[-62,217,13]),
 ('joseph',6533874093,'visits/joseph-5',[-16.9,249.28,3.81]),
 (None,PLAZA,None,None),(None,4866748968,None,None),
 ('vankovich',9402868980,'visits/vankovich-3',[205.068,225.65,3.65]),
 (None,4866748968,None,None),(None,PLAZA,None,None)
]

class Network(osmium.SimpleHandler):
 def __init__(self):
  super().__init__();self.points={};self.edges=collections.defaultdict(dict)
 def way(self,w):
  t=w.tags
  if t.get('highway') not in {'footway','path','pedestrian','steps'} or any(t.get(k) in {'no','private','customers','permit'} for k in ('access','foot')) or t.get('tunnel') or t.get('indoor') or t.get('location')=='underground' or t.get('oneway:foot') in {'yes','-1'} or t.get('area')=='yes': return
  points=[]
  for n in w.nodes:
   if not n.location.valid():return
   points.append((n.ref,round((n.lon-27.557)*65700,2),round((53.907-n.lat)*111300,2)))
  for a,b in zip(points,points[1:]):
   if not all(-230<x<325 and 70<z<500 for _,x,z in (a,b)) or a[1:]==b[1:] or frozenset({a[0],b[0]}) in NO_EDGE:continue
   self.points[a[0]]=a[1:];self.points[b[0]]=b[1:]
   self.edges[a[0]][b[0]]=self.edges[b[0]][a[0]]={'way':w.id,'kind':t.get('highway'),'name':t.get('name'),'surface':t.get('surface'),'bridge':t.get('bridge'),'layer':t.get('layer')}
 def path(self,a,b):
  q=[(0,a)];dist={a:0};prev={}
  while q:
   d,n=heapq.heappop(q)
   if d!=dist[n]:continue
   if n==b:
    line=[b]
    while line[-1]!=a:line.append(prev[line[-1]])
    return line[::-1]
   for v in sorted(self.edges[n]):
    D=d+math.dist(self.points[n],self.points[v])
    if D<dist.get(v,math.inf):
     dist[v]=D;prev[v]=n;heapq.heappush(q,(D,v))
  raise ValueError(f'No joined footways between OSM nodes {a} and {b}; no extrapolation')
 def build(self):
  ids=[];stops=[];seams=[]
  for place,node,frame,target in ARM:
   if ids:
    line=self.path(ids[-1],node)
    seams.append({'fromIndex':len(ids)-1,'toIndex':len(ids)+len(line)-2,'fromOSM':line[0],'toOSM':line[-1]})
    ids.extend(line[1:])
   else:ids.append(node)
   if place: stops.append(dict(id=place,index=len(ids)-1,frame=frame,target=target,hint='Откройте ракурсы и сравните с фото.'))
  stops.append(dict(id='square-return',placeId='town-hall',index=len(ids)-1,frame='trail/town-hall',target=[-61,378,13.9],hint='Возврат к началу.'))
  return dict(key='preview-upper-town',name='Верхний город: площадь и ответвления',ends=['Обратно по маршруту','Вперёд по маршруту'],path=[self.points[n] for n in ids],stops=stops,osmNodes=ids,osmEdges=[self.edges[a][b] for a,b in zip(ids,ids[1:])],seams=seams)

a=argparse.ArgumentParser(description=__doc__)
a.add_argument('pbf')
g=Network();g.apply_file(a.parse_args().pbf,locations=True)
print(json.dumps(g.build(),ensure_ascii=False,separators=(',',':')))
