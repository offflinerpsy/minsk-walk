"""Open the corrected static build. Verify both panels, keyboard lateral step and local image identity; no remote photos are pulled."""
import sys,json,os,hashlib,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(sys.argv[1]).resolve(); dest=Path(sys.argv[2]).resolve(); build=base/'dist/index.html'
ref='https://commons.wikimedia.org/wiki/File:20260915_Minsk_98.jpg'
h=lambda b:hashlib.sha256(b).hexdigest();rows=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-webgl'])
 for w,height in [(390,844),(1350,875)]:
  p=b.new_page(viewport={'width':w,'height':height},reduced_motion='reduce')
  p.goto(build.as_uri()+'?visit=october&angle=6#october',wait_until='domcontentloaded');p.locator('#vTitle').wait_for()
  for i,to in [(6,8),(8,6)]:
   for state,s in [('model','#vExternalPair'),('photo','#vCredit')]:
    if state=='photo':p.locator('#vPair').click()
    el=p.locator(s);a=el.locator('a[href="'+ref+'"]');assert a.count()==1 and a.is_visible()
    text=el.inner_text();assert '№98' in text and 'Sergey A.' in text and '1370…2640' in text and 'Точная фотосверка' not in text and 'Minsk_89' not in el.inner_html()
    row=dict(i=i,width=w,height=height,panel=state,label=a.inner_text(),external=a.get_attribute('href'),note=text)
    if state=='photo':
     encoded=p.locator('#vImage').get_attribute('src').split(',',1)[1];row['displayedPhotoSHA256']=h(base64.b64decode(encoded));assert row['displayedPhotoSHA256']==h((base/'public/photos/october.jpg').read_bytes())
    rows.append(row)
   p.locator('#vReturn').click();assert p.locator('[data-camera][aria-pressed=true]').get_attribute('data-camera')==str(i-1)
   marker=p.locator(f'#vSpots button[data-spot="{to}"]');marker.focus();p.keyboard.press('Enter')
   assert p.locator('[data-camera][aria-pressed=true]').get_attribute('data-camera')==str(to-1)
  p.close()
 b.close()
(dest/'entrance-ui.json').write_text(json.dumps(dict(buildSHA256=h(build.read_bytes()),panels=rows),ensure_ascii=False,indent=2)+'\n')
print(f'{len(rows)} panels; 4 keyboard moves; exact original URL and local photo SHA verified.')
