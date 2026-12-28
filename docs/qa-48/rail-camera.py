"""CHROME=/path/to/chrome python docs/qa-48/rail-camera.py /tmp/rail-check.html OUT"""
import sys,os,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking'])
 p=b.new_page(viewport={'width':768,'height':500},reduced_motion='reduce');p.set_default_timeout(420000)
 p.on('pageerror',lambda e:print('JS ERROR',str(e),flush=True))
 p.goto(Path(sys.argv[1]).absolute().as_uri(),wait_until='domcontentloaded',timeout=420000)
 p.wait_for_function('window.loaded === true',timeout=420000)
 log={'method':'Runtime walkAt puts feet on centreline; 42 outward translate calls apply continued pressure at a rail. Forward view faces the crest. Standalone diagnostic canvas uses the unchanged source renderer and camera. Not a full-page screenshot.','engine':b.version,'viewport':[768,500],'frames':[]}
 for end in ['mainland','island']:
  for sign in [-1,1]:
   for ph,word in [(0,'day'),(2,'night')]:
    row=p.evaluate('([e,s,l])=>window.captureRail(e,s,l)',[end,sign,ph])
    f=f'{end}-{"minus" if sign<0 else "plus"}-{word}.jpg'
    blob=p.screenshot(type='jpeg',quality=88,timeout=180000)
    (out/f).write_bytes(blob);row.update(file=f,bytes=len(blob),sha256=hashlib.sha256(blob).hexdigest())
    log['frames'].append(row);print(f,row['last'],len(blob),flush=True)
 (out/'trace.json').write_text(json.dumps(log,indent=2)+'\n')
 b.close()
