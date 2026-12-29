"""Bounded readback of public project html and actual photo/poster per baseline visit; no publication."""
from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib,json
root='https://offflinerpsy.github.io/minsk-walk/'
sha=lambda b:hashlib.sha256(b).hexdigest()
targets=['index.html']
for name in ['station','gates','red-church','town-hall','opera']:
 v=json.loads(Path('data/visit-'+name+'.json').read_text())
 targets+=['public/visits/'+name+'-1.webp','public/visits/'+name+'-1-night.webp','public/'+v['photos'][0]['photo']]
def check(p):
 u=root+('' if p=='index.html' else p)
 with urlopen(u,timeout=45) as f:b=f.read();st=f.status
 match=b==Path(p).read_bytes();assert match and st==200
 return {'resource':p,'http':st,'bytes':len(b),'SHA256':sha(b),'matchesMainFile':match}
with ThreadPoolExecutor(4) as e:r=list(e.map(check,targets))
Path('docs/coverage79/public-readback.json').write_text(json.dumps({'date':'2026-12-29','base':root,'checks':r},indent=2)+'\n')
