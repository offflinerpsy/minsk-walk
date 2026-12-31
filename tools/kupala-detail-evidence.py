"""Mobile fallback captures after scrolling the detail note into view."""
from pathlib import Path
import hashlib, json, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
p=root/'docs/evidence/kupala-crossing'
spec=json.loads((root/'data/visit-kupala-crossing.json').read_text())['views']
with sync_playwright() as pw:
 c=pw.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-gpu','--disable-webgl','--disable-background-networking'])
 page=c.new_page(viewport={'width':390,'height':844},has_touch=True,device_scale_factor=1)
 page.route('https://**/*',lambda r:r.abort())
 file=root/'dist/index.html';url=file.as_uri()+'?visit=kupala-crossing&angle=4'
 page.goto(url,wait_until='domcontentloaded')
 page.locator('#vCounter').wait_for()
 proof={}
 for i in [2,3,4,5,6]:
  page.locator(f'[data-camera="{i-1}"]').click(force=True)
  pin=page.locator('[data-spot-action="compare"]')
  pin.focus();page.keyboard.press('Enter')
  note=page.locator('#vSpotDetail')
  assert note.locator('strong').inner_text()==spec[i-1]['spot']['label']
  assert spec[i-1]['detail'] in note.inner_text()
  page.evaluate("document.getElementById('vSpotDetail').scrollIntoView({block:'center',inline:'nearest'})")
  assert page.locator('#vImage').evaluate('async e=>{await e.decode();return e.naturalWidth>0}')
  filename=f'fallback-390x844-scroll-detail-{i}.jpg';shot=page.screenshot(path=str(p/'browser'/filename),type='jpeg',quality=75)
  proof[i]={'label':note.locator('strong').inner_text(),'detail':note.inner_text(),'image':page.locator('#vTitle').inner_text(),'original':page.locator('#vCredit a').first.get_attribute('href'),'visiblePhotoMarker':page.locator('#vPhotoLocator').is_visible(),'file':filename,'sha256':hashlib.sha256(shot).hexdigest()}
  # Verify a different gallery thumbnail never inherits this label or photo focus.
  active=page.locator('button[data-photo][aria-pressed=true]').get_attribute('data-photo')
  page.locator('button[data-photo]:not([aria-pressed=true])').first.click()
  assert note.count()==0 and page.locator('#vPhotoLocator').is_hidden()
  page.locator(f'button[data-photo="{active}"]').click()
  page.locator('#vReturn').click()
  assert page.locator(f'[data-camera="{i-1}"]').get_attribute('aria-pressed')=='true'
 c.close()
(p/'scroll-detail.json').write_text(json.dumps({'sourceBuildSHA256':hashlib.sha256(file.read_bytes()).hexdigest(),'views':proof},ensure_ascii=False,indent=2)+'\n')
print(len(proof),'actual mobile detail panels')
