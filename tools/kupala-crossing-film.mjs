// Top-down metric replay of the *same* actor function used by Three.js. No simulated video is presented as a street photograph.
import {spawnSync} from 'node:child_process'
import {actors,signals,length,local} from '../src/additions/kupala-crossing-logic.js'
const timeline=Array.from({length:321},(_,i)=>{const t=i/2,{walkers,cars}=actors(t);return {t,sig:signals(t),walkers:walkers.map(w=>local(...w.p)),cars:cars.filter(c=>c.visible).map(c=>[c.s,c.n])}})
const r=spawnSync('python',['tools/kupala-crossing-film.py'],{input:JSON.stringify({length,timeline}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);console.log(r.stdout)
