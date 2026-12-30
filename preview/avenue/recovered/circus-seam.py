"""Read exact boundary coordinates and test connectivity on captured OSM pedestrian edges.
An OSM component score is not a generated route or current public access assertion.
"""
import argparse,collections,hashlib,heapq,json,math
from pathlib import Path
from intake import git,obj,require
p=argparse.ArgumentParser();p.add_argument('repo',type=Path);p.add_argument('stage',type=Path);a=p.parse_args()
circus='87a84d76de1828803ccf72d7cb968cc0f599a623'
group='67a9485a0c5ecea16d5a7e778ae2a79f51d7d40f'
def source(commit,path,sha,blob):
 raw=git(a.repo,'cat-file','blob',commit+':'+path)
 require(obj('blob',raw)==blob and hashlib.sha256(raw).hexdigest()==sha if sha else obj('blob',raw)==blob,'Pinned version mismatch '+path)
 return json.loads(raw)
c=source(circus,'data/circus-walk.json','4de574c2ed0626deb5c2559ca7f8214144fdb6622edb6b2bc59fa1c5c061febf','006fe78dde565dd4c71d78ddf759ae85962404ae')
s=source(group,'preview/center/evidence/r3/seams.json',None,'ab1cedbb717df54d04980e56739b310e7dd4253a')
j=next(r for r in s['pairs'] if r['route']=='circus-gates')
assert j['end']==c['path'][-1]
C=tuple(c['path'][0])
r=json.loads((a.stage/'data/p86-visible-section.json').read_text())
v=json.loads((a.stage/'data/victory-walk.json').read_text())
A=tuple(r['path'][-1]);V=tuple(v['path'][0])
roads=json.loads((a.stage/'data/city.json').read_text())['roads']
G=collections.defaultdict(set)
way={}
for k,(tag,width,bridge,path,name,*rest) in enumerate(roads):
 if tag not in (0,1):continue # footway, path, steps, cycleway / pedestrian by repo importer
 points=list(zip(path[::2],path[1::2]))
 for left,right in zip(points,points[1:]):
  if left==right:continue
  G[left].add(right);G[right].add(left)
  way[left,right]=way[right,left]=(k,rest[2] if len(rest)>2 else None, bool(bridge))
components={};i=0
for start in G:
 if start in components:continue
 i+=1;q=[start];components[start]=i
 for vtx in q:
  for nxt in G[vtx]:
   if nxt not in components:components[nxt]=i;q.append(nxt)
sizes=collections.Counter(components.values())
def best(A,B):
 start=min(components,key=lambda q:math.dist(A,q)); finish=min(components,key=lambda q:math.dist(B,q))
 D={start:0};prev={};todo=[(0,start)]
 while todo:
  cost,u=heapq.heappop(todo)
  if u==finish:
   q=[u]
   while q[-1]!=start:q.append(prev[q[-1]])
   q.reverse()
   return {'line':q,'lengthOfMappedEdges':round(cost,3),'startGap':round(math.dist(A,q[0]),3),'endGap':round(math.dist(B,q[-1]),3),'exactConnectorApproved':False,
    'roadEdges':[{'roadIndex':way[u,v][0],'osmId':way[u,v][1],'bridge':way[u,v][2]} for u,v in zip(q,q[1:])]}
  if D[u]!=cost:continue
  for v in G[u]:
   travel=cost+math.dist(u,v)
   if travel<D.get(v,1e20):
    D[v]=travel;prev[v]=u;heapq.heappush(todo,(travel,v))
 return None
def probe(a,b):
 def edges(p):
  nearest=sorted(components,key=lambda q:math.dist(p,q))[:3]
  return [{'xz':q,'metres':round(math.dist(p,q),3),'component':components[q],'componentSize':sizes[components[q]]} for q in nearest]
 A,B=edges(a),edges(b)
 return {'from':a,'to':b,'distanceAsCrowFliesNotRoute':round(math.dist(a,b),3),'nearestGraphNodesA':A,'nearestGraphNodesB':B,'commonComponent':sorted({p['component'] for p in A}&{p['component'] for p in B}),'edgeEnabled':False,'candidate':best(a,b)}
print(json.dumps({'scope':'Exact pinned anchors. Strict graph only: no crossing or projection connector inferred from proximity; public access not inferred.',
 'pins':{'circus':circus,'center':group},'sequences':{'arcadeToVictory':probe(A,V),'arcadeToCircus':probe(A,C),'victoryToCircus':probe(V,C)},
 'acceptedCircusToParkJoin':{'circusEndXZ':j['end'],'gatesStartXZ':j['start'],'deltaXYZ_m':j['sourceDeltaXYZ_m'],'note':'This is the accepted far end of the circus route, not the entry from avenue.'}},indent=2))
