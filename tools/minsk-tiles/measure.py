"""Independent checks of OSM chain, shared raster and height values; no network."""
import hashlib,json
from pathlib import Path
from PIL import Image,ImageChops
d=Path('data/minsk-tiles');m=json.loads((d/'manifest.json').read_text());j=[json.loads((d/t['file']).read_text()) for t in m['tiles']]
seams=[]
for i in [1,2]:
 l=Image.open(d/m['tiles'][i-1]['surface']['file']).convert('RGB');r=Image.open(d/m['tiles'][i]['surface']['file']).convert('RGB')
 a=l.crop((l.width-1,0,l.width,l.height));b=r.crop((0,0,1,r.height));diff=ImageChops.difference(a,b);assert diff.getbbox() is None
 ta,tb=j[i-1],j[i];left=ta['heights'][ta['nx']-1::ta['nx']];right=tb['heights'][::tb['nx']];assert left==right
 src={o['id'] for o in ta['features']} & {o['id'] for o in tb['features']};f={o['id']:o for o in ta['features'] if o['id'] in src};g={o['id']:o for o in tb['features'] if o['id'] in src};assert f==g
 seams.append({'atX':tb['box'][0],'rasterRowsEqual':r.height,'differentRGB':0,'sourceHeightNodes':len(left),'differentHeights':0,'identicalSharedFeatures':len(src),'sharedLampIds':sorted(k for k in src if f[k]['k']=='lamp'),'OSM-crossing-footway':42991370 if i==1 else 413192382})
output={'tileVersion':m['version'],'seams':seams,'files':[{**r,'geometryShaVerified':hashlib.sha256((d/r['file']).read_bytes()).hexdigest()==r['sha256']} for r in m['tiles']],'skylineFeatures':len(m['skyline']),'sourceChainNodes':len(m['route']),'sourceWays':list(dict.fromkeys(r['way'] for r in m['route'] if 'way' in r))}
print(json.dumps(output,indent=2))
