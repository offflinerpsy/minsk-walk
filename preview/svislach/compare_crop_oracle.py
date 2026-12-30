"""Check the exact offline ASSETS bytes against the pinned accepted ZIP, never against the compositor's prediction."""
import argparse,base64,hashlib,io,json,zipfile
from pathlib import Path
from PIL import Image
PINS={'44':('music','f9a449c00eae41b2345a5884be20865805b73861'),
      '47':('zybitskaya','6c568e6574c8ee559ed7d9925dbeae4f236feef4'),
      '48':('bridge','877c411d583de332b7b56bd5503cba46cd006381')}
ARCHIVE='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f'
def sha(b): return hashlib.sha256(b).hexdigest()
def source(z):
 with z.open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==ARCHIVE
 out=[]
 with zipfile.ZipFile(z) as zin:
  m=json.loads(zin.read('manifest.json'))['inputs']
  for num,(id,pin) in PINS.items():
   f=m[num]['files'];assert m[num]['head']==pin
   def get(k):
    member,digest,oid=f[k];d=zin.read(member)
    assert sha(d)==digest and hashlib.sha1(f'blob {len(d)}\0'.encode()+d).hexdigest()==oid
    return d
   for n,v in enumerate(json.loads(get('data/visit-'+id+'.json'))['views'],1):
    if not v.get('compareCrop'):continue
    key=v['compareCrop'];b=get('public/'+key);orig=get('public/'+v['match'])
    with Image.open(io.BytesIO(b)) as im: im.load();size=list(im.size)
    assert sha(b)!=sha(orig) and v['compareAlt']
    out.append(dict(id=id,ordinal=n,title=v['title'],asset=key,bytes=len(b),dimensions=size,
                    sha256=sha(b),alt=v['compareAlt'],sourceHead=pin,original=v['match'],originalSha256=sha(orig)))
 assert [(v['id'],v['ordinal']) for v in out]==[('music',5),('music',6),('zybitskaya',6),('zybitskaya',7),('bridge',4)]
 return out
def evaluate(html,cases):
 raw=html.read_bytes();start=b'const ASSETS='
 assert raw.count(start)==1
 assets,_=json.JSONDecoder().raw_decode(raw.split(start,1)[1].decode())
 mode='absent'
 for c in cases:
  d=assets[c['original']];assert d.startswith('data:image/jpeg;base64,') and sha(base64.b64decode(d.split(',',1)[1],validate=True))==c['originalSha256']
  url=assets.get(c['asset']);c['embeddedSha256']=sha(base64.b64decode(url.split(',',1)[1],validate=True)) if url and url.startswith('data:image/jpeg;base64,') else None
  if c['embeddedSha256'] is not None: assert c['embeddedSha256']==c['sha256'];mode='exact'
 return {'htmlSha256':sha(raw),'htmlBytes':len(raw),'observed':mode,'exact':sum(c['sha256']==c['embeddedSha256'] for c in cases),'expected':len(cases),'cases':cases}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('zip',type=Path);p.add_argument('html',type=Path);p.add_argument('--expect-missing',action='store_true');a=p.parse_args()
 result=evaluate(a.html,source(a.zip));print(json.dumps(result,ensure_ascii=False,indent=2))
 assert result['exact']==(0 if a.expect_missing else 5)
