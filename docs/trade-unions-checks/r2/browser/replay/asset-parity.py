from pathlib import Path
import base64,json,hashlib,sys
root=Path(sys.argv[1]);target=Path(sys.argv[2]);sha=lambda b:hashlib.sha256(b).hexdigest();m='const ASSETS='
def pull(p):
 s=p.read_bytes().decode();a=s.index(m)+len(m);m1,last=json.JSONDecoder().raw_decode(s,a);return sha((s[:a]+'<ASSET-MAP>'+s[last:]).encode()),m1
web=root/'index.html';off=root/'dist/index.html';w,wm=pull(web);f,fm=pull(off);assert w==f and wm.keys()==fm.keys();rows=[]
for k,v in wm.items():
 b=(root/v).read_bytes();o=base64.b64decode(fm[k].split(',',1)[1]);assert b==o;rows.append([k,sha(b)])
r={'localWebPackageSHA256':sha(web.read_bytes()),'offlinePackageSHA256':sha(off.read_bytes()),'codeCSSMarkupAndFontsExcludingOnlyAssetTableSHA256':w,'everyOtherByteIdentical':True,'exactMatchingPublicImages':len(rows),'assetNameAndContentManifestSHA256':sha(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode())};target.write_text(json.dumps(r,indent=2)+'\n');print(r)
