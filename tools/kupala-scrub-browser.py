"""Run a deterministic DOM-only timing rig, not a fake screenshot or comparison."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    c=pw.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-gpu','--disable-webgl','--disable-background-networking'])
    page=c.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(Path(sys.argv[2]).as_uri(),wait_until='load')
    assert not errors,errors
    data=page.evaluate('window.receipt')
    assert len(data['log'])==4
    target=Path('docs/evidence/kupala-crossing/scrub-'+('baseline' if data['baseline'] else 'r2')+'.json')
    target.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(target,[(f['lane'],round(f['minimumClearanceM'],5),f['collisionFrames']) for f in data['log']],len(data['extra']))
    c.close()
