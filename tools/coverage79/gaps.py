"""Candidate gaps between disconnected current walks. Not constructed or walkable links."""
import pathlib,json,math,sys
from shapely.geometry import LineString
from shapely.ops import nearest_points
P=pathlib.Path(sys.argv[1]);walks=json.loads((P/'walks.json').read_text()); transform=lambda xy:((xy[0]-27.557)*65700,(53.907-xy[1])*111300)
w=[LineString([transform(x) for x in t['coords']]) for t in walks]
parents=list(range(len(w)))
def root(i):
 while parents[i]!=i:i=parents[i]
 return i
for a in range(len(w)):
 for b in range(a):
  if w[a].distance(w[b])<=1:parents[root(a)]=root(b)
groups={k:[j for j in range(len(w)) if root(j)==k] for k in set(map(root,range(len(w))))}
gaps=[]; keys=list(groups)
for i,u in enumerate(keys):
 for v in keys[:i]:
  best=min((w[a].distance(w[b]),a,b) for a in groups[u] for b in groups[v])
  distance,a,b=best;p,q=nearest_points(w[a],w[b]);places=sorted({s for j in groups[u]+groups[v] for s in walks[j]['stops']})
  gaps.append(dict(a=[walks[j]['id'] for j in groups[u]],b=[walks[j]['id'] for j in groups[v]],straightLineLowerBoundM=round(distance,2),candidateMeters=[[round(p.x,2),round(p.y,2)],[round(q.x,2),round(q.y,2)]],places=places,count=len(places)))
pathlib.Path('docs/coverage79/gaps.json').write_text(json.dumps(sorted(gaps,key=lambda r:(-r['count'],r['straightLineLowerBoundM'])),indent=2)+'\n')
