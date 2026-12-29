"""Rebuild model plan from the verifiable public OSM query retained under docs/evidence.
Only the layout is derived from the map; height and visual models are separately labelled."""
import gzip, json, math
from pathlib import Path

R = Path(__file__).resolve().parents[1]
f = R/'docs/evidence/gorky-park-gates/osm.json.gz'
els = json.loads(gzip.decompress(f.read_bytes()))['elements']
nd = {e['id']: e for e in els if e['type']=='node'}
ways = {e['id']: e for e in els if e['type']=='way'}

def xy(k):
 n = nd[k]
 return (n['lon'] - 27.557) * 65700, (53.907 - n['lat']) * 111300

def rnd(a):
 return [round(x,5) for x in a]

def centre(k):
 pts = [xy(n) for n in ways[k]['nodes'][:-1]]
 return [sum(q)/len(q) for q in zip(*pts)]

zero = xy(1595007677)
axis = [0.61, math.sqrt(1-.61**2)]
def local(q):
 x,z = [n-o for n,o in zip(q,zero)]
 a,b = axis
 return rnd([x*a+z*b, x*b-z*a])

bridge = 167533238
fence = 80436490
ids = [167533236,261692439,689931649,609253445,146226449,1145107918]
def join(a,b,end=None):
 w=ways[b]['nodes']
 if a[-1] == w[-1]: w=w[::-1]
 assert a[-1] == w[0], (a,b,end)
 a.extend(w[1:] if end is None else w[1:w.index(end)+1])

route = list(ways[bridge]['nodes'])
for k in ids: join(route,k,6472768281 if k==261692439 else None)
# OSM path before the bridge is also part of the assigned common connection.
west_ids = list(reversed(ways[1092901902]['nodes'][1:]))
west = [xy(k) for k in west_ids]
# At source precision midpoint is (901.210185, 290.00328), also the common #18 endpoint.
def same_mid():
 a,b = map(xy, ways[bridge]['nodes'])
 return rnd([(a[0]+b[0])/2, (a[1]+b[1])/2])

path=[*map(rnd,west),rnd(xy(route[0])),same_mid(), *[rnd(xy(k)) for k in route[1:]]]
assert len(path) == 19
# Append 18 metres out to the public sidewalk; use its actual mapped centreline.
for q in (938592542,):
 assert q in ways[1145107918]['nodes']
# Use inner approach as the park exhibition point and the actual map node outside as final turn.
def write(path,obj):
 (R/path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
fnode=ways[fence]['nodes']
pav=[]
for k,parts in [(1144853023,range(1144853001,1144853007)),(1144927252,[1144927229,1144927233,1144927236,1144927239,1144927242,1144927245])]:
 pav.append({'id':k,'center':local(centre(k)),'columns':[{'id':p,'center':local(centre(p))} for p in parts]})
plan = {
 'centreNode':1595007677,'origin':rnd(zero),'axis':axis,
 'bridge':{'id':bridge,'approaches': [*map(rnd,west)],'ends':[rnd(xy(k)) for k in ways[bridge]['nodes']],'nodes':ways[bridge]['nodes'],'shared':same_mid(),'widthEstimate':3.4},
 'routeWays':[1092901902,bridge,*ids],'routeNodes':[*west_ids,route[0],None,*route[1:]],'path':path,
 'pavilionAccess':[rnd(xy(i)) for i in [938592556,938592480,938592542,4186466041,1595007673]],
 'fences':[[local(xy(n)) for n in fnode[:6]],[local(xy(n)) for n in fnode[7:]]],
 'columns':[{'id':i,'center':local(centre(i))} for i in range(1144926107,1144926119)],
 'pavilions':pav,
 'pylons':[{'id':1144926140,'u':[-15.55,-10.13],'v':[-2.03,5.24]},{'id':1144926137,'u':[9.96,16.01],'v':[-1.76,5.40]}],
 'stepsWay':1183491159,'coveredDepthMeters':5.41,'columnBaseWidth':1.81,
 'modelHeights':{'steps':.75, 'columnTop':8.51, 'cornice':11.26, 'balustrade':12.42, 'urns':13.73, 'pavilion':7.09},
 'replace':[11788611,1144853023,1144927252],
}
write('data/gorky-plan.json',plan)
