"""Capture full static visit frame matrix from the exact isolated build."""
import argparse,hashlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('html',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
proof={'buildSHA256':hashlib.sha256(a.html.read_bytes()).hexdigest(),'captures':[],'failures':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell',args=['--no-sandbox','--disable-webgl','--disable-gpu','--disable-dev-shm-usage'])
  for width,height in [(390,844),(1350,875)]:
   ctx=b.new_context(viewport={'width':width,'height':height},is_mobile=width==390,has_touch=width==390,device_scale_factor=1,reduced_motion='reduce')
   pg=ctx.new_page(); pg.route('http**',lambda r:r.abort());pg.set_default_timeout(15_000)
   pg.on('pageerror',lambda x:proof['failures'].append(str(x)))
   for name in ['october','trade-unions','victory']:
    for phase in ['day','night']:
     pg.goto(a.html.resolve().as_uri()+f'?visit={name}'+('&time=night' if phase=='night' else ''),wait_until='domcontentloaded')
     pg.locator('#loading').wait_for(state='hidden')
     loc=pg.locator('button[data-camera]')
     loc.first.wait_for(state='attached'); total=loc.count()
     for i in range(total):
      bt=loc.nth(i)
      bt.click()
      pg.wait_for_function("document.querySelector('#vImage')?.complete&&document.querySelector('#vImage')?.naturalWidth>0")
      file=a.out/(f'{width}-{name}-{i+1:02d}-{phase}.jpg')
      pg.screenshot(path=str(file),type='jpeg',quality=85)
      data=pg.locator('#vImage').evaluate("f=>({image:f.src.length,alt:f.alt,w:f.naturalWidth,h:f.naturalHeight})")
      if data['w']<64 or data['h']<64:raise ValueError('Wrong static asset '+str(file))
      pic=None
      if phase=='day':
       title=pg.locator('#vTitle').inner_text()
       pg.locator('#vPair').click()
       pg.wait_for_function("document.querySelector('#vImage')?.complete&&document.querySelector('#vImage')?.naturalWidth>0")
       photo=a.out/(f'{width}-{name}-{i+1:02d}-photo.jpg')
       pg.screenshot(path=str(photo),type='jpeg',quality=84)
       pg.locator('#vReturn').click()
       assert pg.locator('#vTitle').inner_text()==title
       pic=photo.name
      proof['captures'].append({'file':file.name,'width':width,'height':height,'id':name,'view':i+1,'phase':phase,'static':True,'photoAndExactViewReturn':pic,'poster':data})
   ctx.close()
  b.close()
except BaseException as e:proof['failures'].append(str(e))
finally:(a.out/'matrix.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False)+'\n')
if proof['failures']:raise SystemExit(2)
