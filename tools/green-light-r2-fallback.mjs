// Capture the shipped static bridge view via the real walk/time controls, not the image file itself.
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const file=new URL('green-light-fallback-frames.mjs',import.meta.url),tmp=new URL('.r2-flat-'+process.pid+'.mjs',import.meta.url)
let s=readFileSync(file,'utf8').replace("[['avenue','?view=kerb#gum'],['trinity','?view=riverside#trinity']]","[['bridge','#bridge']]")
 .replace(" && !document.getElementById('sequence').hidden",'')
 .replace("   for(const phase of ['day','night'])","   await evalJS(\"document.getElementById('walk').click()\");await waitFor(\"document.getElementById('walk').getAttribute('aria-pressed')==='true'\");\n   for(const phase of ['day','night'])")
 .replace("document.getElementById('shotTitle').textContent","document.getElementById('name').textContent")
writeFileSync(tmp,s);try{await import(tmp)}finally{unlinkSync(fileURLToPath(tmp))}
