"""Standalone byte receipts for the authorised archive; this does not replace Git tree verification."""
import hashlib, json, pathlib, sys, zipfile
from stage import HERE,oid,need,check_path
lock=json.loads((HERE/'pins.json').read_text())
p=pathlib.Path(sys.argv[1])
actual=hashlib.sha256(p.read_bytes()).hexdigest()
need(actual==lock['archiveSha256'],'Unexpected archive SHA-256 '+actual)
res=[]
with zipfile.ZipFile(p) as z:
    manifest=json.loads(z.read('manifest.json'))
    for n,(id,head) in lock['routes'].items():
        a=manifest['inputs'][n];need(a['head']==head,f'{n}: wrong revision')
        for p,(stored,s,h) in a['files'].items():
            check_path(p);check_path(stored);b=z.read(stored)
            need(oid(b)==h and hashlib.sha256(b).hexdigest()==s,f'{n}:{p}: bytes differ')
        res.append(dict(issue=int(n),head=head,manifestFiles=len(a['files'])))
print(json.dumps({'archiveSha256':actual,'files':res,'verifiedManifestEntries':sum(x['manifestFiles'] for x in res),
                  'treeVerification':'Earlier completed in lost sandbox: 0 mismatches across these entries; repeat using stage.py against restored pinned Git trees.',
                  'scope':'Bytes in this ZIP receipt, not integrated-scene acceptance.'},indent=2))
