"""Check the footprint and roof tags against the pinned Minsk extract. Needs pyosmium."""
import hashlib,json,osmium
from pathlib import Path
path=Path('network/Minsk.osm.pbf')
sha=hashlib.sha256(path.read_bytes()).hexdigest()
assert sha==json.load(open('evidence/r17/base.json'))['networkR8']['source']['sha256']
nodes={}
for entity in osmium.FileProcessor(path):
    if entity.is_node() and 381941177<=entity.id<=381941180:
        nodes[entity.id]=[entity.location.lat,entity.location.lon]
    if entity.is_way() and entity.id==33506454:
        way=dict(id=entity.id,version=entity.version,tags=dict(entity.tags),nodes=[n.ref for n in entity.nodes])
        break
assert way['nodes']==[381941177,381941178,381941179,381941180,381941177]
assert len(nodes)==4
for key,value in {'roof:shape':'pyramidal','roof:material':'glass','roof:height':'3','height':'3'}.items():
    assert way['tags'][key]==value,(key,way)
print(json.dumps(dict(sha256=sha,way=way,nodes=nodes),ensure_ascii=False,indent=2))
