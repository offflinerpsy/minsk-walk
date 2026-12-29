"""Open the original five exhibits from the real library of the combined offline package."""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
package=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]);ids=['station','gates','red-church','town-hall','opera']
report={'build':hashlib.sha256(package.read_bytes()).hexdigest(),'method':'Native Chromium fallback, 1350×875, offline. Pick each original exhibit from the common shelf.','errors':[],'visits':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-webgl','--disable-dev-shm-usage','--disable-background-networking']);q=b.new_page(viewport={'width':1350,'height':875},reduced_motion='reduce');q.route('http**://**/*',lambda r:r.abort());q.on('pageerror',lambda x:report['errors'].append(str(x)));q.goto(package.as_uri()+'?visit=station',wait_until='domcontentloaded');q.wait_for_selector('#vTitle')
 for slug in ids:
  q.locator('#vAll').click()
  shelf=q.locator('.vLibrary [data-open]');assert shelf.count()==9
  choice=q.locator('.vLibrary [data-open="'+slug+'"]');name=choice.inner_text();choice.click();q.wait_for_selector('#vTitle');assert q.evaluate("new URL(location.href).searchParams.get('visit')")==slug
  view=q.locator('#vTitle').inner_text();q.locator('#vNext').click();after=q.locator('#vTitle').inner_text();assert view!=after
  q.locator('#vPair').click();im=q.locator('#vImage');dims=im.evaluate('async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]}');credit=q.locator('#vCredit a').first.get_attribute('href');assert min(dims)>0 and credit.startswith('https://')
  q.locator('#vReturn').click();assert q.locator('#vTitle').inner_text()==after
  report['visits'].append({'id':slug,'shelfLabel':name,'initial':view,'next':after,'source':credit,'decodedPixels':dims})
 b.close()
assert not report['errors'] and len(report['visits'])==5
out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('Passed: 5 of 5 original exhibits, 9 library items, 5 next views, 5 decoded comparisons and 5 exact returns')
