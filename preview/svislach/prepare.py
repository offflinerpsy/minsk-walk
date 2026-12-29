"""Minimal source verification for local #84 geometric proofs after environment loss."""
import hashlib,json, pathlib,sys,zipfile
from pathlib import Path
a,o=map(Path,sys.argv[1:])
if hashlib.file_digest(a.open('rb'),'sha256').hexdigest()!='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f':raise ValueError('expected offline input archive')
s=Path(__file__).parent
z=zipfile.ZipFile(a);index=json.loads(z.read('manifest.json'))
pins={'44':'f9a449c00eae41b2345a5884be20865805b73861','47':'6c568e6574c8ee559ed7d9925dbeae4f236feef4','48':'877c411d583de332b7b56bd5503cba46cd006381','26':'ae4003c9d5fea77b67b003b17966cf2fb5f50763','43':'861784abacbc14c4e946fd516486fbffba287308','27':'a892ca8a581f1906c525469ff4399ef94700d020','71':'67a9485a0c5ecea16d5a7e778ae2a79f51d7d40f'}
def read(n,p):
 f,h,i=index['inputs'][n]['files'][p];b=z.read(f)
 if h!=hashlib.sha256(b).hexdigest() or i!=hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest():raise ValueError(f)
 return b
for n,h in pins.items():
 if h!=index['inputs'][n]['head']:raise ValueError('wrong source '+n)
(o/'src').mkdir(parents=True)
(o/'data').mkdir()
for p in ['data/city.json','data/heights.json','data/places.json','data/old-town-walk.json','src/underpasses.js']:
 b=read('48',p)
 if not all(read(n,p)==b for n in (('44','47','48','26','43','27') if 'places' not in p else ('48',))):raise ValueError('disputed common path '+p)
 (o/p).write_bytes(b)
for p,n in [('src/islandFootprint.js','27'),('src/trinityFootprint.js','26'),('src/zybLayout.js','47')]:
 (o/p).write_bytes(read(n,p))
a=read('48','src/geo.js').decode()
b=read('27','src/geo.js').decode()
def chunk(r,a,b):return r[r.index(a):r.index(b,r.index(a))]
a=a.replace(chunk(a,'export function ground(','export function inside('),chunk(b,'function baseGround(','export function inside('))
a="""import { makeCanopyCollision } from './zybLayout.js'
import { stairBlocks } from './trinityFootprint.js'
import { chapelCentre, hillPatch, hillRise, hillWeight, meetsEntryStone, onHillPatch } from './islandFootprint.js'
"""+a
a=a.replace('export function groundTriangle(x,z) {','export function groundTriangle(x,z) {\n  if (onHillPatch(x,z)) return ground(x,z)')
a=a.replace('export const pass =','const awnings = makeCanopyCollision(city.buildings)\nexport const pass =')
a=a.replace('!hitsSpanRail(x,z) && !houseAt(x, z) && !wet(x, z)','!hitsSpanRail(x,z) && !houseAt(x, z) && !wet(x, z) && !stairBlocks(x,z) && !meetsEntryStone(x,z) && !awnings.hits(x,z)')
a=a.replace('return hitsSpanRail(x,z,X,Z) ? null','return (hitsSpanRail(x,z,X,Z) || awnings.hits(x,z,X,Z)) ? null')
(o/'src/geo.js').write_text(a)
(o/'package.json').write_text('{"type":"module"}')
(o/'route-proof.mjs').write_bytes((s/'route-proof.mjs').read_bytes())
