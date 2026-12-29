"""Verify that file:// deep links restore the requested fallback twilight card on first paint."""
from pathlib import Path
import json,hashlib,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
build=root/'dist/index.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=sys.argv[1],args=['--disable-webgl','--disable-gpu','--no-sandbox'])
 evidence={'buildSha256':hashlib.sha256(build.read_bytes()).hexdigest(),'cases':{}}
 for mode in ['visit','walk']:
  page=b.new_page(viewport={'width':390,'height':844});url=build.as_uri()+'?'+mode+'=gorky-alleys'+('&angle=4' if mode=='visit' else '')+'&time=dusk#gorky-alleys'
  page.goto(url,wait_until='domcontentloaded');page.locator('#loading').wait_for(state='hidden')
  active='#vImage' if mode=='visit' else '#still'
  page.locator(active).wait_for()
  row=page.locator(active).evaluate("""async e=>{await e.decode();const b=Uint8Array.from(atob(e.src.split(',')[1]),c=>c.charCodeAt(0));return{sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join(''),phase:document.getElementById('time').textContent}}""")
  f=root/('public/visits/gorky-alleys-'+('4' if mode=='visit' else '1')+'-dusk.webp')
  assert row['sha']==hashlib.sha256(f.read_bytes()).hexdigest() and row['phase']=='Закат',row
  evidence['cases'][mode]={'query':url.split('?')[1],**row};page.close()
 b.close()
 (root/'docs/evidence/gorky-alleys/static-dusk-deeplink.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')
 print(evidence)
