"""Read the Denissovskaya crossing subset only, without a PBF location cache."""
from pathlib import Path
from hashlib import sha256
import json,osmium as osm,sys
data=Path(__file__).resolve().parents[2]/'data'
pbf=Path(sys.argv[1])
inventory=json.loads((data/'crossing-stripes.json').read_bytes())
source=sha256(pbf.read_bytes()).hexdigest()
assert source==inventory['source']['sha256']
nodes=[848495854,688713343,13204662643,13204662642,1470959349,374173041]
ways=[237555760,71291435,1436666486,1436666485,280059043]
roads=[43016789,876653197,70820105]
objects={}
for w in osm.FileProcessor(str(pbf),osm.osm.WAY).with_filter(osm.filter.IdFilter(ways+roads)):
    t=w.tags
    ns=[n.ref for n in w.nodes]
    if w.id in ways:
        assert t['bicycle']=='designated' and t['segregated']=='yes'
        assert t['surface']==('asphalt' if w.id in [71291435,1436666485] else 'paving_stones')
        if w.id==1436666486:assert t['footway']=='traffic_island'
        if w.id in (71291435,1436666485):assert t['crossing:markings']=='yes'
        objects[w.id]=[n for n in ns if n in nodes]
    else:
        assert t['oneway']=='yes' and t['name:ru']=='Денисовская улица'
        objects[w.id]=dict(lanes=int(t['lanes']),nodes=[n for n in ns if n in nodes])
assert [objects[w] for w in ways]==[[nodes[0]],nodes[2::-1],nodes[3:1:-1],nodes[:2:-1],[nodes[-1]]]
assert [objects[w]['lanes'] for w in roads]==[4,3,4]
assert [objects[w]['nodes'] for w in roads]==[[nodes[1]],[nodes[1]],[nodes[4]]]
xy={}
for n in osm.FileProcessor(str(pbf),osm.osm.NODE).with_filter(osm.filter.IdFilter(nodes)):
    xy[n.id]=[round((n.location.lon-27.557)*65700,2),round((53.907-n.location.lat)*111300,2)]
    if n.id in (nodes[1],nodes[4]):
        t=n.tags
        assert t['crossing']=='traffic_signals' and t['button_operated']=='yes'
        assert t['kerb']=='lowered' and t['bicycle']=='designated'
result=dict(license='© OpenStreetMap contributors, ODbL 1.0',sha256=source,
            ways=ways,nodes=nodes,points=[xy[n] for n in nodes],
            roads=roads,lanes=[objects[w]['lanes'] for w in roads],
            controls='traffic_signals',button=True,kerb='lowered')
(data/'cycle22.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
