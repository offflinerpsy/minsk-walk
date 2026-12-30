"""Stage a disposable offline geometry fixture, not a Git branch or release build."""
import argparse,hashlib,json,pathlib,zipfile
PINS={'8':'664a94bffb6516034c2fccc5a0b7bd0c48c00cfe','51':'54f53d3efc831ccd3f4ba89e38eb12b42c5f8427','52':'1324394170651d68a4ff3d0ac88ad339c23d6393','55':'47fcda9f443eec9e5318594aae4f01b4e1c14f9c','71':'67a9485a0c5ecea16d5a7e778ae2a79f51d7d40f'}
DIGEST='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f'
def need(ok,msg):
 if not ok:raise RuntimeError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def oid(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def replace(s,old,new):
 need(s.count(old)==1,'guarded insertion changed: '+old);return s.replace(old,new)
a=argparse.ArgumentParser();a.add_argument('zip',type=pathlib.Path);a.add_argument('output',type=pathlib.Path);o=a.parse_args()
need(sha(o.zip.read_bytes())==DIGEST,'wrong ZIP')
o.output.mkdir()
with zipfile.ZipFile(o.zip) as z:
 manifest=json.loads(z.read('manifest.json'));need(manifest['routes']['85']==[8,51,52,55] and manifest['repository']=='offflinerpsy/minsk-walk','wrong issue/owner')
 reports={}
 I=manifest['inputs']
 def get(n,p):
  f,h,g=I[str(n)]['files'][p];s=pathlib.PurePosixPath(f);need('..' not in s.parts and not s.is_absolute(),'unsafe ZIP path')
  raw=z.read(f);need(sha(raw)==h and oid(raw)==g,'bad hash '+p);return raw
 for k,h in PINS.items():
  need(I[k]['head']==h,'wrong pinned SHA '+k)
  for p in I[k]['files']:get(k,p)
  reports[k]=len(I[k]['files'])
 def save(p,b):
  d=o.output/p;d.parent.mkdir(parents=True,exist_ok=True);d.write_bytes(b)
 for n,paths in [
 (8,['data/avenue-walk.json','data/city.json','data/heights.json','data/places.json','data/visit-station.json','data/visit-gates.json','src/underpasses.js']),
 (51,['src/plazaFootprints.js','data/visit-independence.json']),
 (52,['src/postOfficeGround.js','data/visit-post-office.json']),
 (55,['src/gumSite.js','data/visit-gum.json'])
 ]:
  for p in paths:save(p,get(n,p))
 g=get(55,'src/geo.js').decode()
 g="import { inPlazaFixture } from './plazaFootprints.js'\nimport { postLocal, postFloor, postCollision } from './postOfficeGround.js'\n"+g
 g=replace(g,'gumWalkY(x,z,roadHeight) ?? ground(x, z)','gumWalkY(x,z,roadHeight) ?? postFloor(postLocal(x,z),ground) ?? ground(x, z)')
 i=g.index('export const pass =');j=g.index('\nexport function landing',i)
 g=g[:i]+'''export function pass(x,z) {
  if(Math.abs(x)>=edge || Math.abs(z)>=edge || wet(x,z) || inPlazaFixture(x,z) || gumWall(x,z)) return false
  const exterior=postCollision(postLocal(x,z)), house=houseAt(x,z)
  return exterior===false ? false : !house || (exterior===true && house[0]===25387549)
}'''+g[j:]
 save('src/geo.js',g.encode())
 # Extract ONLY the bounded deterministic numeric geometry/rule functions;
 # never run an archived test, entry point or browser build. No renderer here.
 src=get(8,'src/additions/station-stop.js').decode()
 phys=src[src.index('const roadA'):src.index('// Clip a prism')]
 rider=get(8,'src/additions/station-stop-rider.js').decode()
 supports=rider[rider.index('export const stepStart'):rider.index('function swing')]
 save('src/transit-data.mjs',('const {stepStart,stepEnd,thresholdBody,sidewalk} = (()=>{'+supports.replace('export const ','const ')+'\nreturn {stepStart,stepEnd,thresholdBody,sidewalk}\n})()\n'+phys).encode())
 save('receipt.json',json.dumps({'filesVerified':reports,'ZIP':DIGEST,'GitTreesCheckedInThisRun':False,'prevExecutorAllBindingsVerified':1561,'kind':'isolated numerical fixture, not a playable preview'},indent=2).encode())
