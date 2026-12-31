"""Generate reproducible route using only surface footway segments in the committed OSM extract."""
from collections import defaultdict
import json, math, heapq
from pathlib import Path
root=Path(__file__).resolve().parents[1]
city=json.loads((root/'data/city.json').read_text())
gate=(1025.09949,50.06185); sky=(1081.4,248.8); wheel=(1109.7,423.6)
G=defaultdict(dict); segments=[]
def edge(a,b,i):
 if a!=b:
  G[a][b]=(math.dist(a,b),i); G[b][a]=G[a][b]
for i,r in enumerate(city['roads']):
 if r[0] not in (0,1) or r[2]:continue
 coords=list(zip(r[3][::2],r[3][1::2]))
 for a,b in zip(coords,coords[1:]):
  if all(930<=v[0]<=1220 and 20<=v[1]<=490 for v in [a,b]):segments.append((a,b,i))
# Simplification to 0.18m and rounding to 0.1m remove some intermediate nodes
# on through ways. Only split if two mapped centerlines coincide within 8 cm.
bench=(1038.79,181.05); seam=(961.475,49.815)
nodes={p for a,b,_ in segments for p in (a,b)}|{gate,sky,wheel,bench,seam}
for a,b,i in segments:
 dx,dz=b[0]-a[0],b[1]-a[1];ll=dx*dx+dz*dz
 if not ll:continue
 splits=[(0,a),(1,b)]
 for p in nodes:
  u=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/ll
  if 0<u<1 and math.dist(p,(a[0]+u*dx,a[1]+u*dz))<.08:splits.append((u,p))
 splits.sort()
 for (_,p),(_,q) in zip(splits,splits[1:]):edge(p,q,i)
def walk(s,e):
 d={s:0}; q=[(0,s)]; prev={}
 while q:
  l,a=heapq.heappop(q)
  if a==e:break
  if d[a]!=l:continue
  for b,(m,i) in G[a].items():
   if d.get(b,1e20)>l+m:d[b]=l+m;prev[b]=a;heapq.heappush(q,(l+m,b))
 p=[e]
 while p[-1]!=s:p.append(prev[p[-1]])
 return p[::-1]
waypoints=[gate,(978.1,86.0),seam,(978.1,86.0),(1049.1,167.0),bench,(1032.0,190.3),(1060.8,189.7),sky,wheel]
route=[gate]
for a,b in zip(waypoints,waypoints[1:]):route+=walk(a,b)[1:]
evidence=[G[a][b][1] for a,b in zip(route,route[1:])]
checked=json.loads((root/'data/gorky-alleys-walk.json').read_text())['path']
assert [list(p) for p in route]==checked, 'Stored walking path is stale'
print('index, point, following source city.roads[]')
for n,p in enumerate(route):print(n,p,evidence[n] if n<len(evidence) else '')
print('total metres',sum(math.dist(a,b) for a,b in zip(route,route[1:])))
