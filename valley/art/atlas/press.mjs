// Run with Node 24, Python + numpy + opencv-python. All intermediate
// grids live under node_modules. --ink restamps architecture and trails.
import {fileURLToPath} from 'node:url'
import {copyFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const here=fileURLToPath(new URL('./',import.meta.url)), work=fileURLToPath(new URL('../../node_modules/.atlas/',import.meta.url))
mkdirSync(work,{recursive:true})
const run=(file,...args)=>{
 const py=file.endsWith('.py')
 execFileSync(py?'python':process.execPath,[...(py?['-B']:[]),file,...args],{cwd:work,stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}})
}
for(const fn of ['botanical_plan.py','elevation_chart.py','coordinates.mjs','survey.mjs','water_sources.ts','wards.mjs','notes.py','quays.py'])copyFileSync(here+fn,work+fn)
run('wards.mjs')
run('notes.py')
if(!process.argv.includes('--ink')){
 run('coordinates.mjs')
 run('coordinates.mjs','local')
 run('survey.mjs')
 run('elevation_chart.py')
 run('elevation_chart.py','local')
}
if(!process.argv.includes('--survey')){
 run('botanical_plan.py')
 run('botanical_plan.py','local')
 for(const key of ['valley','region'])copyFileSync(work+key+'-fine.webp',here+key+'.webp')
}
