import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {Valley} from '../../../valley/src/world.ts'
import {layOut} from '../../../valley/src/field/survey.ts'
import {Adventure} from '../../../valley/src/simulation.ts'
import {initial,MemoryJournal} from '../../../valley/src/save.ts'
import {planWards} from '../../../valley/src/field/ward/plan.ts'
import {streetPlots,dimensions} from '../../../valley/src/street/addresses.ts'
const w=new Valley(JSON.parse(readFileSync('../../../game/assets/valley.json','utf8')))
const a=new Adventure(w,initial(),new MemoryJournal()),sites=layOut(w)
const ward=planWards(w,sites)
w.addObstacles(ward.solids)
const paths=existsSync('../../../valley/src/field/lanes/plan.ts')?(await import('../../../valley/src/field/lanes/plan.ts')).lanes(w,sites):[]
writeFileSync('regions.json',JSON.stringify({plots:ward.plots,prints:ward.prints,shops:streetPlots(w),dimensions,sites,paths}))
console.log(sites.length,'addresses',ward.prints.length,'roofs',paths.length,'paths')
