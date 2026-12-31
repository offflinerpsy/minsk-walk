"""Replay the fixed checkpoint validation and the same Chromium close, not a new render."""
from pathlib import Path
import ast, json, sys, math
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
evidence=root/'docs/evidence/kupala-crossing'
q=json.loads((evidence/'browser/webgl-1350x875.json').read_text())
test=ast.parse((root/'tools/check-kupala-crossing.py').read_text())
run=next(n for n in test.body if isinstance(n,ast.FunctionDef) and n.name=='run')
loop=next(n for n in ast.walk(run) if isinstance(n,ast.For) and isinstance(n.target,ast.Tuple) and [a.id for a in n.target.elts if isinstance(a,ast.Name)]==['forward','backward'])
assert q['success'] and len(q['walkForward'])==len(q['walkReverse'])==9
assert q['failure']=="AttributeError(\"'dict' object has no attribute 'close'\")"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=sys.argv[1],args=['--disable-gpu','--disable-webgl','--disable-background-networking','--no-sandbox'])
    ver=b.version
    b.new_page().set_content('<h1>QA teardown only; no GPU</h1>')
    env={'D':q,'hypot':math.hypot,'b':b}
    exec(compile(ast.Module(body=[loop],type_ignores=[]),'fixed wide checkpoints','exec'),env)
    assert env['b'] is b and b.is_connected()
    b.close()
    assert not b.is_connected()
(evidence/'teardown-check.json').write_text(json.dumps({
 'sourceBuildSHA256':q['buildSha256'],'originalWideRunExitCode':1,
 'originalApplicationChecksCompleted':True,'originalAfterChecksException':q['failure'],
 'fixedBrowserClosed':True,'fixtureType':'replayed exact fixed checkpoint loop with a real Chromium process; no WebGL re-render',
 'engine':ver,'forwardAndReversePairs':9
},indent=2)+'\n')
print('Nine replayed comparison pairs; corrected close exited successfully.')
