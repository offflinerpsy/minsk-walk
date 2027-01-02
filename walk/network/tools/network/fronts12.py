"""Regenerate district facade classes from the same offline OSM snapshot.
Run in network/ after virtual-3d-import.py. No change to shells or routing.
"""
from pathlib import Path
import osmium as osm
import json,hashlib
from collections import defaultdict
p=Path('Minsk.osm.pbf')
shell=json.loads(Path('data/city-shell.json').read_text())
assert hashlib.sha256(p.read_bytes()).hexdigest()==shell['meta']['sha256']
ids={r[0] for rows in shell['tiles'].values() for r in rows}
categories={'office':['office','commercial'],'dormitory':['dormitory'],'hotel':['hotel'],'education':['school','college','university','kindergarten'],'retail':['retail','supermarket','kiosk']}
lookup={b:k for k,values in categories.items() for b in values}
rows=defaultdict(list)
for way in osm.FileProcessor(str(p),osm.osm.WAY):
 if way.id not in ids:continue
 typ=lookup.get(way.tags.get('building'))
 if typ:rows[typ].append(way.id)
result={'source':shell['meta']['source'],'sha256':shell['meta']['sha256'],'classes':{k:sorted(rows[k]) for k in categories}}
print({k:len(v) for k,v in result['classes'].items()})
Path('data/fronts12.json').write_text(json.dumps(result,separators=(',',':'),ensure_ascii=False)+'\n')
