"""Verify the actual three mapped footways against the route. Input: unmodified public OSM map XML covering it, not a routing-engine extrapolation."""
import json,math,sys,xml.etree.ElementTree as ET
from pathlib import Path
root=ET.parse(sys.argv[1]).getroot();data=json.loads((Path(__file__).resolve().parents[1]/'data/gorky-wheel-walk.json').read_text());path=data['path']
ids={326579615,326797584,326579597};nodes={x.get('id'):((float(x.get('lon'))-27.557)*65700,(53.907-float(x.get('lat')))*111300) for x in root.findall('node')}; ways={};metadata={}
for w in root.findall('way'):
 k=int(w.get('id'))
 if k not in ids: continue
 pts=[nodes[x.get('ref')] for x in w.findall('nd')]; ways[k]=list(zip(pts,pts[1:]));tags={x.get('k'):x.get('v') for x in w.findall('tag')}; assert tags.get('highway')=='footway';metadata[k]={'version':int(w.get('version')),'timestamp':w.get('timestamp'),'highway':tags['highway'],'surface':tags.get('surface'),'source':f"https://www.openstreetmap.org/way/{k}/history/{w.get('version')}"}
assert set(ways)==ids
def d(p,a,b):
 x,y=b[0]-a[0],b[1]-a[1];f=min(1,max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y or 1)));return math.hypot(p[0]-a[0]-f*x,p[1]-a[1]-f*y)
rows=[]
for a,b in zip(path,path[1:]):
 n=math.ceil(math.dist(a,b)/.2);probes=[tuple(x+(y-x)*j/n for x,y in zip(a,b)) for j in range(n+1)];err={k:max(min(d(p,u,v) for u,v in q) for p in probes) for k,q in ways.items()};k=min(err,key=err.get);rows.append({'fromXZ':a,'toXZ':b,'way':k,'samples':len(probes),'maxDeviationMetres':round(err[k],4)}); assert err[k]<.12,(a,b,k,err[k])
print(json.dumps({'source':'https://api.openstreetmap.org/api/0.6/map?bbox=27.5714,53.9028,27.5747,53.9070','credit':'© OpenStreetMap contributors, ODbL','ways':metadata,'segments':rows,'maxDeviationMetres':max(x['maxDeviationMetres'] for x in rows),'caution':'Geometric agreement in the projected project coordinates does not certify present-day gate opening or a road inspection. No surface tag is inferred where absent.'},ensure_ascii=False,indent=2))
