"""Freeze two public OSM extracts. python tools/import-walk-graph.py station.osm oldtown.osm > data/walk-graph.json
Routing is offline. Compact rows: see docs/walk-graph.md. Do not infer intersections from coordinates.
"""
import sys,json,hashlib,xml.etree.ElementTree as ET
bounds=[(27.5445,53.8897,27.5544,53.8950),(27.550,53.902,27.562,53.911)]
ways=[];nodes={}; sources=[];walls=[];entrances=set();bridgeEnds={}
truth={'yes','designated','permissive','official','public'}; denial={'no','private','customers','destination','permit','use_sidepath'}
def tags(e):return {x.get('k'):x.get('v') for x in e.findall('tag')}
for bbox,file in zip(bounds,sys.argv[1:]):
 raw=open(file,'rb').read(); root=ET.fromstring(raw); geo={int(n.get('id')):n for n in root.findall('node')}
 sources.append({'box':bbox,'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'latestElement':max(e.get('timestamp','') for e in root)})
 for w in root.findall('way'):
  t=tags(w); h=t.get('highway',''); 
  if t.get('barrier') in ('wall','retaining_wall','fence','hedge','chain','block','bollard'):
   try:layer=int(t.get('layer','0'))
   except ValueError:layer=None
   ns=[int(n.get('ref')) for n in w.findall('nd')]
   for i,j in zip(ns,ns[1:]):
    if i not in geo or j not in geo:continue
    v=[[(float(geo[k].get('lon'))-27.557)*65700,(53.907-float(geo[k].get('lat')))*111300] for k in (i,j)]
    walls.append((int(w.get('id')),t.get('barrier'),layer,i,j,*v))
    for n in (i,j):
     a=tags(geo[n])
     if a.get('barrier') in ('entrance','gate') and a.get('foot',a.get('access','yes')) in truth:entrances.add(n)
  if h not in ['footway','steps','pedestrian','path','cycleway','construction'] or t.get('area')=='yes':continue
  if h=='cycleway' and t.get('foot') not in truth:continue
  ns=[int(n.get('ref')) for n in w.findall('nd')]; block=t.get('foot',t.get('access','yes')) not in truth or any(k in t for k in ('access:conditional','foot:conditional','construction','temporary:highway')) or t.get('opening_hours','24/7')!='24/7' or t.get('seasonal','no')!='no' or t.get('temporary','no')!='no' or h=='construction' or t.get('indoor')=='yes' or t.get('oneway:foot') in ['yes','1','-1']
  bridge=t.get('bridge','no')!='no'; lower=t.get('tunnel','no')!='no' or t.get('location')=='underground'
  try:level=int(t.get('layer','1' if bridge else '-1' if lower else '0'))
  except ValueError:continue
  typ='underground' if lower or level<0 else 'steps' if h=='steps' else 'bridge' if bridge else t.get('footway') if t.get('footway') in ['sidewalk','crossing'] else 'path' if h=='path' else 'pedestrian'
  if typ=='underground' or (level and not bridge):block=True
  if bridge and ns:bridgeEnds[int(w.get('id'))]=[ns[0],ns[-1]]
  accessible=t.get('wheelchair')=='yes' and t.get('incline') in ('0','0%') and typ not in ('steps','underground') and t.get('surface') in ('paved','paving_stones','asphalt','concrete') and not block
  seg=[]
  for ref in ns+[None]:
   n=geo.get(ref); xy=None if n is None else (float(n.get('lon')),float(n.get('lat')))
   if xy is None or not (bbox[0]<=xy[0]<=bbox[2] and bbox[1]<=xy[1]<=bbox[3]):
    if len(seg)>1:ways.append([int(w.get('id')),int(w.get('version')),typ,level,int(block),int(accessible),seg])
    seg=[];continue
   a=tags(n);barrier=a.get('barrier','no'); denied=(a.get('foot',a.get('access','yes')) not in truth or barrier not in ('no','entrance','kerb') or 'access:conditional' in a or 'foot:conditional' in a)
   nodes[ref]=[ref,round((xy[0]-27.557)*65700,2),round((53.907-xy[1])*111300,2),int(denied),a.get('kerb','')];seg.append(ref)
take={n for w in ways for n in w[-1]}
# Preserve every rejected intersection, including coordinates, for offline inspection.
# Uses topological gate identifiers. A line crossing a fence in projection is NOT an opening.
from collections import defaultdict
bycell=defaultdict(list)
def bins(a,b):
 for i in range(int(min(a[0],b[0])//25),int(max(a[0],b[0])//25)+1):
  for j in range(int(min(a[1],b[1])//25),int(max(a[1],b[1])//25)+1):yield i,j
def cross(a,b):return a[0]*b[1]-a[1]*b[0]
def minus(a,b):return [a[0]-b[0],a[1]-b[1]]
for i,wall in enumerate(walls):
 for c in bins(*wall[-2:]):bycell[c].append(i)
blocked=[]
for way,ver,kind,level,denied,flat,refs in ways:
 for left,right in zip(refs,refs[1:]):
  a,b=nodes[left][1:3],nodes[right][1:3];u=minus(b,a)
  for i in sorted({i for c in bins(a,b) for i in bycell[c]}):
   wid,typ,layer,ia,ib,p,q=walls[i]
   if layer!=level or entrances.intersection((left,right)).intersection((ia,ib)):continue
   v=minus(q,p);den=cross(u,v)
   if abs(den)<.001:continue
   w=minus(p,a);tt=cross(w,v)/den;ss=cross(w,u)/den
   if -.00001<=tt<=1.00001 and -.00001<=ss<=1.00001:
    blocked.append([way,left,right,wid,typ,round(a[0]+tt*u[0],2),round(a[1]+tt*u[1],2)])
json.dump({'source':sources,'nodes':[nodes[i] for i in sorted(take)],'ways':sorted(ways),'obstructed':sorted(blocked),'bridgeEnds':sorted([wid,*ends] for wid,ends in bridgeEnds.items())},sys.stdout,separators=(',',':'))
