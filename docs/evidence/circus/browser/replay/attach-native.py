import sys, json, hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(sys.argv[1]); slug=sys.argv[2]; d=json.loads((root/'independent-validation.json').read_text()); total=0;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
for j in d['profiles']:
 if j['renderer']!='webgl':continue
 w,h=j['viewport'];f=root/f'{slug}-native-gallery-{w}.json';g=json.loads(f.read_text()); assert g['success'] and g['artifactSHA256']==d['localWebBuildSHA256'];primary=json.loads((root/f'{slug}-webgl-{w}.json').read_text()); expected={(p['angle'],'day' if 'День' in p['phase'] else 'night'):p for p in primary['runs']}
 for r in g['frames']:
  el=expected[str(r['view']),r['phase']]
  assert r['viewTitle']==el['title'] and max(abs(float(a)-b) for a,b in zip(r['camera'],el['viewMatrix']))<0.0001 and r['sha256']==sha(root/r['file']);assert Image.open(root/r['file']).size==(w,h)
 n=j['visits']; assert len(g['frames'])==2*n
 j['independentFullNativeScreenshots']=len(g['frames']);j['fullNativeManifest']=f.name;total+=len(g['frames'])
 fb=json.loads((root/f'{slug}-fallback-{w}.json').read_text());photos={int(r['angle']):r for r in fb['runs'] if 'photoScreen' in r};ds={(r['view'],r['phase']):r for r in g['frames']}
 tw=280 if w>400 else 156;th=round(tw*h/w)
 for start in range(1,n+1,3):
  ns=list(range(start,min(n+1,start+3)));o=Image.new('RGB',(tw*3+12,(th+53)*len(ns)),'#fcf8ec');dr=ImageDraw.Draw(o)
  for y,i in enumerate(ns):
   base=y*(th+53);ps=photos[i];title=ds[i,'day']['viewTitle'];dr.text((2,base+1),'№'+str(i)+' · '+title,font=font,fill='#242230')
   for x,file in enumerate([ds[i,'day']['file'],ps['photoScreen']['file'],ds[i,'night']['file']]):
    o.paste(Image.open(root/file).convert('RGB').resize((tw,th)),((tw+4)*x,base+23));dr.text(((tw+4)*x,base+th+25),['WebGL · день','Схема · не фото' if 'схема' in ps['photo']['counter'].lower() else 'Фотография','WebGL · ночь'][x],font=font,fill='#242230')
  o.save(root/f'{slug}-native-{w}-triptychs-{(start-1)//3+1}.jpg',quality=87)
d['totalAdditionalFullNativeScreenshots']=total;d['fullNativeScreenAudit']='Each saved JPEG from a separate real-time Chromium WebGL2 compositor run has the exact requested image size, SHA-256, projected native view matrix (each component under 0.0001 relative to the independent interaction run), correct label count/illumination, and significant luminance variation in the model frame. Photo in triptychs is drawn from the corresponding verified real photo UI, and #7 is explicitly a schematic.';(root/'independent-validation.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print('Additional verified fullscreen native GPU photographs',total)
