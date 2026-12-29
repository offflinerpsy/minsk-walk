"""Minsk Walk #18 source check. Stdlib Python; no sockets or updates.
Usage: python route-sightlines.py /path/to/minsk-walk /path/to/circus-osm-bbox.json
All paths are sampled OSM geometry, not accessibility or current field observations.
"""
import sys,json,math,heapq
from pathlib import Path
from collections import defaultdict
root=Path(sys.argv[1]);osm=json.loads(Path(sys.argv[2]).read_bytes())
city=json.loads((root/'data/city.json').read_bytes());levels=json.loads((root/'data/heights.json').read_bytes())
nd={w['id']:((w['lon']-27.557)*65700,(53.907-w['lat'])*111300)for w in osm['elements'] if w['type']=='node'}
ways={w['id']:w for w in osm['elements'] if w['type']=='way'}
def ground(x,z):
 n=round(math.sqrt(len(levels)));a=(x/city['r']+1)*(n-1)*.5;b=(z/city['r']+1)*(n-1)*.5;i=int(a);k=int(b);a-=i;b-=k
 return .1*(levels[i+n*k]*(1-a)*(1-b)+levels[i+1+n*k]*a*(1-b)+levels[i+n*(k+1)]*(1-a)*b+levels[i+1+n*(k+1)]*a*b)
def inside(x,z,p):
 c=False
 for ax,az,bx,bz in zip(p[::2],p[1::2],p[2::2]+p[:1],p[3::2]+p[1:2]):
  if (az>z)!=(bz>z) and x<(bx-ax)*(z-az)/(bz-az)+ax:c=not c
 return c
def los(x,z):
 target=(710.51,326.26);y0=ground(x,z)+1.70;y1=ground(*target)+25;D=math.dist((x,z),target)
 bs=[b for b in city['buildings']if max(b[1][0][::2])>=min(x,target[0])and min(b[1][0][::2])<=max(x,target[0])and max(b[1][0][1::2])>=min(z,target[1])and min(b[1][0][1::2])<=max(z,target[1])]
 blocks={}
 for i in range(1,round(D*10)):
  d=i/10;t=d/D;X=x*(1-t)+target[0]*t;Z=z*(1-t)+target[1]*t;Y=y0*(1-t)+y1*t
  for b in bs:
   if inside(X,Z,b[1][0])and not any(inside(X,Z,p)for p in b[1][1:]):
    above=ground(X,Z)+b[2]-Y
    if above>=0:
     a=blocks.setdefault(b[0],{'from':d,'to':d,'maxOcclusionM':0,'address':b[6]});a.update(to=d,maxOcclusionM=round(max(above,a['maxOcclusionM']),2))
 return dict(origin=[x,z],latlon=[round(53.907-z/111300,7),round(27.557+x/65700,7)],distance=round(D,2),bearing=round(math.degrees(math.atan2(target[0]-x,z-target[1]))%360,2),blockers=blocks)
graph=defaultdict(list)
for w in ways.values():
 t=w.get('tags',{});typ=t.get('highway')
 if typ not in ['footway','pedestrian','steps','path','cycleway','living_street'] or t.get('access') in ('private','no') or t.get('foot') in ('private','no') or t.get('area')=='yes' or typ=='cycleway' and t.get('foot')not in ('yes','designated','permissive'):continue
 for a,b in zip(w['nodes'],w['nodes'][1:]):
  if a in nd and b in nd:
   d=math.dist(nd[a],nd[b]);graph[a].append((d,b,w['id']));graph[b].append((d,a,w['id']))
def route(a,b):
 Q=[(0,a)];dist={a:0};parent={}
 while Q:
  cost,n=heapq.heappop(Q)
  if n==b:break
  if cost>dist[n]:continue
  for l,m,w in graph[n]:
   if cost+l<dist.get(m,math.inf):dist[m]=cost+l;heapq.heappush(Q,(cost+l,m));parent[m]=(n,w)
 nodes=[];seq=[];n=b
 while n!=a:
  nodes.append(n);n,w=parent[n]
  if not seq or seq[-1]!=w:seq.append(w)
 nodes.append(n);nodes.reverse()
 return dict(metres=round(dist[b],2),ways=seq[::-1],nodeIds=nodes,points=[[round(x,2),round(z,2)]for x,z in map(nd.get,nodes)])
loopids=[1595007575,1595007517,13094863729,13094863723,11935693174,8731091794,1595007575]
report={'projection':'x=(lon-27.557)*65700; z=(53.907-lat)*111300','target':'OSM 654161109 lantern cap at height +25 relative to terrain; building envelope and DEM only, not exact mesh or vegetation. Heights are public source/model estimates. No inference of actual dome view from absence of modeled obstruction.','rayStepM':.1,'halfwayOnAvenueBridge144310145':los(930.45,52.8),'halfwayOnParkFootbridge167533238':los(901.2,290.0),'alongMappedEmbankmentPath':{str(n):los(*map(lambda v:round(v,2),nd[n]))for n in [i for i in ways[1098919711]['nodes'] if i in nd]+[i for i in ways[1284122512]['nodes']if i in nd]},'selectedPedestrianLoop':[route(a,b)for a,b in zip(loopids,loopids[1:])],'frontToRiverBridge':route(1595007575,1789209922),'entranceWayWithSteps':942882340,'secondaryEmbankmentStepsWheelchairNo':1284122522,'excludedPrivateCrossover':[232197520,365393556,365400012]}
print(json.dumps(report,ensure_ascii=False,indent=2))
