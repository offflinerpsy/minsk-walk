import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl','--disable-background-networking'])
 p=b.new_page()
 p.on('pageerror',lambda e:print('ERROR',e,file=sys.stderr))
 p.goto(Path(sys.argv[2]).as_uri(),wait_until='load',timeout=150000)
 print(p.locator('body').inner_text(timeout=60000))
 b.close()
