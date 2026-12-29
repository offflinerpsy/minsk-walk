#!/usr/bin/env python3
"""Check actual offline bytes against local web output of this build."""
import sys
from pathlib import Path
import json,base64,hashlib
sha=lambda b:hashlib.sha256(b).hexdigest()
p=Path(sys.argv[1])/'online-offline-parity.json';p.parent.mkdir(parents=True,exist_ok=True)
def part(path):
 b=Path(path).read_bytes(); i=b.index(b'const ASSETS=')+13; j=b.index(b';',b.index(b'};',i)); return b,b[:i]+b[j:],json.loads(b[i:j])
a,x,k=part('index.html');b,y,t=part('dist/index.html')
assert x==y and list(k)==list(t)
m=[]
for n,url in k.items():
 pic=Path(url).read_bytes();assert base64.b64decode(t[n].split(',',1)[1])==pic;m.append((n,sha(pic)))
p.write_text(json.dumps(dict(everyOtherByteIdentical=True,offlinePackageSHA256=sha(b),localWebPackageSHA256=sha(a),exactMatchingPublicImages=len(k),assetManifestSHA256=sha(json.dumps(m).encode()),codeCSSMarkupAndFontsExcludingOnlyAssetTableSHA256=sha(x)),indent=2)+'\n')
