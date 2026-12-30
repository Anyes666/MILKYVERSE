/** Surface survey. Orthographic samples in metres from the rendered meshes. */
import fs from 'node:fs';
import {waters} from '../../art/atlas/water_sources.ts'
import {cliffGroups} from '../../../valley/src/cliffGeometry.ts'
import {Valley,riverX,waterY} from '../../../valley/src/world.ts'
import {bounds} from '../../../valley/src/space.ts'
import {terrainGeometry} from '../../../valley/src/terrainTiles.ts'
import {ridgeScenery} from '../../../valley/src/ridgeSettlements.ts'
import {riverSurface} from '../../../valley/src/riverside.ts'
import {lakeLandscape} from '../../../valley/src/northLakeLand.ts'
import {meetingSites} from '../../../valley/src/voyage/meetingSites.ts'
const valley=new Valley(JSON.parse(fs.readFileSync('../../../game/assets/valley.json','utf8')))
import {frontier,insideRange} from '../../../valley/src/frontier/land.ts'
import {makeShore,shoreline} from '../../../valley/src/inletShore.ts'
const ranges=ridgeScenery(valley)
const {patches,verge}=ranges
const props=verge.filter(p=>p.k.startsWith('Shrub')).concat(frontier(valley,ranges).props)
const land=terrainGeometry(valley),stream=riverSurface(valley),{lake,bluff,falls}=lakeLandscape(patches)
const border=[];
for(let j=0;j<2500;j++){
 const a=j*2*Math.PI/2500
 let lo=300,hi=710
 for(let k=0;k<14;k++){
  const m=(lo+hi)/2
  if(insideRange(-3+m*Math.cos(a),195+m*Math.sin(a)))lo=m;else hi=m
 }
 border.push([-3+lo*Math.cos(a),195+lo*Math.sin(a)])
}
fs.writeFileSync('border.json',JSON.stringify(border))
const soft=process.argv.includes('local'),prefix=soft?'valley-':'region-',scale=soft?9:4
const left=soft?-260:-520,top=soft?474:744,w=scale*(soft?520:1040),h=scale*(soft?574:1060)
const height=()=>new Float32Array(w*h).fill(-999);
const dem=height(),wet=height(),ridgeLeaf=new Uint8Array(w*h),roof=height()
const counts={}
function raster(arr,layer,allowed,attribute=''){
 const pos=layer.positions||layer.p||layer.points,ix=layer.indices?.high||layer.ii||layer.indices,ink=layer.ink
 let n=0
 for(let q=0;q<ix.length;q+=3){
  let u=ix[q],v=ix[q+1],r=ix[q+2]
  if(allowed&&!allowed.includes(ink[u*4+3]))continue
  const i=3*u,j=3*v,k=3*r
  const x=(pos[i]-left)*scale,y=(pos[i+2]+top)*scale,s=(pos[j]-left)*scale,t=(pos[j+2]+top)*scale,e=(pos[k]-left)*scale,f=(pos[k+2]+top)*scale
  const det=(s-x)*(f-y)-(e-x)*(t-y)
  if(Math.abs(det)<1e-7)continue
  let xmin=Math.max(0,Math.ceil(Math.min(x,s,e)-.50001)),xmax=Math.min(w-1,Math.floor(Math.max(x,s,e)-.49999))
  let ymin=Math.max(0,Math.ceil(Math.min(y,t,f)-.50001)),ymax=Math.min(h-1,Math.floor(Math.max(y,t,f)-.49999))
  if(xmax<xmin||ymax<ymin)continue
  n++
  for(let a=ymin;a<=ymax;a++){
   const X=xmin+.5-x,Y=a+.5-y
   let m=(X*(f-y)-Y*(e-x))/det,o=(Y*(s-x)-X*(t-y))/det
   for(let b=xmin;b<=xmax;b++,m+=(f-y)/det,o-=(t-y)/det){
    if(m<-.0000005||o<-.0000005||m+o>1.0000005)continue
    const A=1-m-o,L=a*w+b,H=A*pos[i+1]+m*pos[j+1]+o*pos[k+1]
    if(arr[L]<H){
      arr[L]=H
      if(attribute)ridgeLeaf[L]=Math.round(255*(A*ink[u*4]+m*ink[v*4]+o*ink[r*4]))
    }
   }
  }
 }
 return n
}
counts.triangles=raster(dem,land);counts.hills=0;counts.villages=0
for(const unit of patches){
 counts.hills+=raster(dem,unit,[0],'woods')
 counts.villages+=raster(roof,unit,[1,3,4])
 raster(wet,unit,[2])
}
counts.bluffs=raster(dem,bluff,[0])
counts.river=raster(wet,stream);counts.lake=raster(wet,lake)
counts.rapids=raster(wet,falls)
let valid=0,maxdiff=0,avg=0,min=1e5,max=-1e5;
for(let j=0;j<h;j+=scale===9?19:11)for(let i=0;i<w;i+=scale===9?17:7){
 const x=left+(i+.5)/scale,z=top-(j+.5)/scale
 if(x<bounds.x0||x>bounds.x1||z<bounds.z0||z>bounds.z1)continue
 const a=valley.ground(x,z),delta=Math.abs(a-dem[j*w+i])
 maxdiff=Math.max(maxdiff,delta);avg+=delta;valid++;min=Math.min(a,min);max=Math.max(a,max)
}
const cascades=waters(valley)
for(let i=3;i<cascades.ink.length;i+=4)cascades.ink[i]=cascades.ink[i]===2?2:1
counts.rock=0;for(const g of cliffGroups(valley.data,valley.ground.bind(valley)))counts.rock+=raster(dem,g.stone)
counts.shore=raster(dem,makeShore(shoreline(patches)))
counts.sidewater=raster(wet,cascades,[1])
counts.rock+=raster(dem,cascades,[2])
const skyline=[]
for(const p of patches){
 for(let i=0;i<p.ink.length/4;i++){
   if(p.ink[4*i+3]!==5)continue
   let end=i
   while(p.ink[(end+1)*4+3]===5)end++
   for(let j=i;j+7<=end;j+=8){
    const q=j*3;
    if(p.positions[q]===p.positions[q+3])continue
    const w=(p.positions[q+18]-p.positions[q])/2
    skyline.push([p.positions[q]+w,-p.positions[q+2]-.44*w,Math.abs(w)])
   }
   i=end
 }
}
fs.writeFileSync('ridge-woods.json',JSON.stringify(skyline))
const summary={left,top,scale,w,h,bounds,counts,valid,maxdiff,mean:avg/valid,min,max}
console.log(summary)
if(maxdiff>0.00012)throw Error('height and plan differ')
for(const [k,v] of Object.entries({dem,wet,wood:ridgeLeaf,roof}))fs.writeFileSync(prefix+k+'.bin',v)
fs.writeFileSync(prefix+'coords.json',JSON.stringify({...summary,props,meetingSites}))
