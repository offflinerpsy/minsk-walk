"""Build one walking target, without mutating the graph. From network run
python -B tools/network/access19.py [path/to/Minsk.osm.pbf] with pyosmium + numpy.
"""
from pathlib import Path
from hashlib import sha256
import json
import math
import sys
import numpy as np
import osmium
from walks_osm import pedestrian, permitted

data = Path(__file__).resolve().parents[2] / 'data'
pbf = Path(sys.argv[1]) if len(sys.argv)>1 else data.parent/'Minsk.osm.pbf'
read = lambda name: json.loads((data/name).read_bytes())
transit = read('transit.json')
digest = sha256(pbf.read_bytes()).hexdigest()
assert digest == transit['source']['sha256']
relation = 3779572
first = (2870368653,767183616)
second = (2870356459,5184610382)
component = {*first,5184610374,5184610375,5184610376}
approach = [2491638275,5184610383,second[1]]
wanted = component | set(second) | set(approach) | {11165052455,11165052456,445474794,5184610384}
tags,coords,raw = {},{},{}
for n in osmium.FileProcessor(str(pbf),osmium.osm.NODE).with_filter(osmium.filter.IdFilter(wanted)):
    raw[n.id] = [(n.location.lon-27.557)*65700,(53.907-n.location.lat)*111300]
    coords[n.id] = [round(x*100) for x in raw[n.id]]
    tags[n.id] = dict(n.tags)
assert set(coords)==wanted and all(permitted(t) for t in tags.values())

# Adjacent PTv2 pairs in one direction. These are not the opposite platforms.
for r in osmium.FileProcessor(str(pbf),osmium.osm.RELATION).with_filter(osmium.filter.IdFilter([relation])):
    assert r.tags['route']=='bus' and r.tags['type']=='route' and r.tags['ref']=='95'
    sequence=[(m.ref,m.type,m.role) for m in r.members]
    i=sequence.index((first[0],'n','stop'))
    assert sequence[i:i+4]==[(node,'n',role) for pair in (first,second) for node,role in zip(pair,('stop','platform'))]
    roads=[m.ref for m in r.members if m.type=='w' and not m.role]
    assert roads.index(534648652)<roads.index(1426819670)
    road_index=roads.index(1426819670)
    previous,following=roads[road_index-1],roads[road_index+1]
    break
else:
    raise ValueError('Missing 95 relation')
for stop,platform in (first,second):
    assert tags[stop]['public_transport']=='stop_position' and tags[stop]['bus']=='yes'
    assert tags[platform]['public_transport']=='platform'
    assert tags[stop]['ref:minsktrans']==tags[platform]['ref:minsktrans']
assert tags[second[1]]['shelter']=='yes'

# Inspect every way sharing a node with the five-node island. No spatial
# clipping here: a link leaving a bounding box must still be detected.
island,other,ways={}, {}, {}
for w in osmium.FileProcessor(str(pbf),osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('highway')):
    ns=[n.ref for n in w.nodes]
    if w.id not in (previous,following) and not wanted.intersection(ns):
        continue
    if component.intersection(ns):
        if pedestrian(w.tags):
            island[w.id]=ns
        else:
            other[w.id]=w.tags['highway']
    ways[w.id]=(dict(w.tags),ns)
assert island=={534646883:[first[1],first[0]],534646884:[5184610374,first[1],5184610375],
                534646885:[5184610376,5184610374]}
assert other=={37938691:'service',534648652:'tertiary'}
assert tags[445474794]['barrier']=='lift_gate' and tags[445474794]['foot']=='yes'
assert ways[37938691][1][-2:]==[5184610376,445474794]
assert ways[1204674046][1][:2]==[11165052455,11165052456]
assert ways[1426819670][1][-1] in ways[previous][1] and ways[1426819670][1][0] in ways[following][1]
for w,a,b in [(534646890,*approach[:2]),(534646891,*approach[1:])]:
    t,ns=ways[w]
    assert pedestrian(t) and abs(ns.index(a)-ns.index(b))==1

def graph(name):
    records=np.fromfile(data/name,dtype='<i4').reshape((-1,2))
    n,m=records[0]
    assert len(records)==n+m+1
    points=records[1:n+1]
    return {tuple(p):i for i,p in enumerate(points.tolist())}, records[n+1:]

def pair_id(pairs,a,b):
    hit,=np.flatnonzero((pairs==sorted((a,b))).all(axis=1))
    return int(hit)

# Reject changes to either network. The island was absent before any 3D clipping.
for filename in ('foot-graph.bin','outdoor.bin'):
    ids,pairs=graph(filename)
    assert all(tuple(coords[k]) not in ids for k in component)
    nodes=[ids[tuple(coords[k])] for k in approach]
    edges=[pair_id(pairs,a,b) for a,b in zip(nodes,nodes[1:])]
    west=pair_id(pairs,ids[tuple(coords[11165052455])],ids[tuple(coords[11165052456])])

# Derive a station frame from a real road edge in the rendered map.
# PT 95 runs against the order of the way, with the platform on the right.
origin=np.array(coords[second[1]])*.01
road=read('map-display.json')['base']['road']
segments=[(a,b) for line in road for a,b in zip(line,line[1:]) if a==[7298.6,-1192.8] and b==[7248.7,-1134.1]]
(a,b),=segments
direction=np.subtract(a,b)/math.dist(a,b)
right=np.array([-direction[1],direction[0]])
cross=(origin-a)@right
assert 4.8<cross<5
axis=origin-cross*right
x,z=axis+2.05*right
sx,sz=axis+5.16*right
# The target is inside the platform edge, on the southwest side of the shelter.
line=np.array(coords[approach[1]])*.01-origin
anchor=np.round(origin+line*(3.6/np.linalg.norm(line)),2).tolist()
site=dict(id='rail95',ref='95',name=tags[second[1]]['name:ru'],to='Степянка',
          relation=relation,stop=second[0],platform='n'+str(second[1]),way=1426819670,
          px=float(origin[0]),pz=float(origin[1]),sx=round(sx,6),sz=round(sz,6),
          x=round(x,6),z=round(z,6),u=round(direction[0],9),v=round(direction[1],9),
          at=0,curb=1.55,width=7.2,shelter=True)
proof=dict(id='parnikovaya',stop=first[0],platform=first[1],isolated=island,
           excluded=other,westEnd=11165052455,westEdge=west,
           gap=round(math.dist(raw[11165052455],raw[5184610376]),2))
out=dict(sha256=digest,credit='© OpenStreetMap contributors · ODbL 1.0',
         site=site,target=anchor,osmNodes=approach,ways=[534646890,534646891],
         nodes=nodes,edges=edges,disconnected=proof)
(data/'access19.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(site,anchor,edges)
