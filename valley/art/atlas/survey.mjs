/** 从原建筑顶点做正交屋面投影。用于地图排版，不打开渲染引擎。 */
import fs from 'node:fs'
import {Valley} from '../../../valley/src/world.ts'
import {walkway,paving} from '../../../valley/src/workshopWalk.ts'
const DIR='../../../game/assets/',data=JSON.parse(fs.readFileSync(DIR+'valley.json','utf8')),world=new Valley(data)
const raw=new Map()
for(const file of ['supper-kit','supper-picnic','supper-post','supper-song','supper-orchard','supper-echo','valley-ford','valley-pantry','valley-camp','valley-monuments','valley-snowlook','valley-homes','valley-highworks','valley-siller','valley-milktree','valley-canopy','valley-relics']){
 const bytes=fs.readFileSync(DIR+file+'.glb'),end=bytes.readUInt32LE(12)+20
 const meta=JSON.parse(bytes.subarray(20,end).toString('utf8'))
 function access(k){
  const a=meta.accessors[k],view=meta.bufferViews[a.bufferView]
  const fmt={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType]
  const size=a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type])
  if(view.byteStride)throw Error('stride '+k)
  return new fmt(bytes.buffer,bytes.byteOffset+end+8+(view.byteOffset||0)+(a.byteOffset||0),size)
 }
 for(const item of meta.nodes){
  if(item.mesh===undefined)continue
  let meshes=meta.meshes[item.mesh].primitives.filter(q=>q.attributes.COLOR_0!==undefined&&q.attributes.POSITION!==undefined&&q.indices!==undefined)
  if(!meshes.length)continue
  raw.set(item.name,{file,meshes:meshes.map(q=>[access(q.attributes.POSITION),access(q.indices),access(q.attributes.COLOR_0)])})
 }
}
const instances=[]
for(const p of [...data.village,...data.props]){
 if(/^(Tree|Spire|Rock|CragPillar|Meadow|Flowers|Shrub|Hold|Lantern|Pennant|Sign|CourtLight)/.test(p.k))continue
 if(!raw.has(p.k)){console.log('omitted',p.k);continue}
 instances.push(p)
 if(['WindMast','MillHouse'].includes(p.k)){
  const [i,j,k,name]=p.k==='WindMast'?[0,7.15,1.35,'WindRotor']:[1.45,1.6,2.05,'MillWheel']
  if(raw.has(name))instances.push({k:name,s:p.s,a:p.a,x:p.x+p.s*(i*Math.cos(p.a)-k*Math.sin(p.a)),z:p.z-p.s*(i*Math.sin(p.a)+k*Math.cos(p.a)),y:p.y+j*p.s})
 }
}
for(const local of [true,false]){
 const pre=local?'valley-':'region-'
 const m=JSON.parse(fs.readFileSync(pre+'coords.json','utf8')), {left:L,top:T,scale:P,w,h}=m
 const swatches=[],keys={}
 const over=local?3:5
 for(const p of instances){
  const {meshes,file}=raw.get(p.k)
  const pp=P*over
  let r=0
  for(const [xyz] of meshes)for(let i=0;i<xyz.length;i+=3)r=Math.max(r,Math.hypot(xyz[i],xyz[i+2])*p.s)
  const a=Math.floor((p.x-L-r)*P-2),b=Math.floor((T-p.z-r)*P-2)
  const ww=Math.ceil((r*2+.9)*P+7)*over,hh=ww
  const rgba=new Uint8Array(ww*ww*4),depth=new Float32Array(ww*ww).fill(-1e6)
  let cos=Math.cos(p.a),sin=Math.sin(p.a)
  for(const [xyz,idx,col] of meshes){
    const pos=new Float32Array(xyz.length),stride=col.length/(xyz.length/3)
    for(let i=0;i<xyz.length;i+=3){
      pos[i]=((p.x-L+(cos*xyz[i]-sin*xyz[i+2])*p.s)*P-a)*over
      pos[i+1]=((T-p.z+(sin*xyz[i]+cos*xyz[i+2])*p.s)*P-b)*over
      pos[i+2]=(xyz[i+1]*p.s+p.y)*pp
    }
    for(let k=0;k<idx.length;k+=3){
      let i=idx[k],j=idx[k+1],u=idx[k+2]
      let x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2],s=pos[3*j],t=pos[3*j+1],v=pos[3*j+2],e=pos[3*u],f=pos[3*u+1],g=pos[3*u+2]
      const det=(s-x)*(f-y)-(e-x)*(t-y)
      if(Math.abs(det)<1e-8)continue
      const xmin=Math.ceil(Math.min(x,s,e)-.50001),xmax=Math.floor(Math.max(x,s,e)-.49999)
      const ymin=Math.ceil(Math.min(y,t,f)-.50001),ymax=Math.floor(Math.max(y,t,f)-.49999)
      const nx=((v-z)*(f-y)-(g-z)*(t-y))/det,ny=((s-x)*(g-z)-(e-x)*(v-z))/det
      const li=.93-.33*(nx*.6+ny*.82)/Math.sqrt(nx*nx+ny*ny+1)
      for(let Y=ymin;Y<=ymax;Y++)for(let X=xmin;X<=xmax;X++){
       let m=((X+.5-x)*(f-y)-(Y+.5-y)*(e-x))/det,n=((Y+.5-y)*(s-x)-(X+.5-x)*(t-y))/det
       let a=1-m-n
       if(m<-.00001||n<-.00001||a<-.00001)continue
       const d=Y*ww+X,hgt=z*a+m*v+n*g
       if(depth[d]>hgt)continue
       depth[d]=hgt
       for(let c=0;c<3;c++){
         let v=col[i*stride+c]*a+col[j*stride+c]*m+col[u*stride+c]*n
         rgba[d*4+c]=Math.min(255,Math.round(248*li*Math.pow(Math.abs(v),.486)+6))
       }
       rgba[d*4+3]=255
      }
    }
  }
  if(!keys[p.k])keys[p.k]={file,count:0}
  keys[p.k].count++
  swatches.push({k:p.k,x:p.x,z:p.z,start:[a,b],size:ww,over,rgba})
 }
 let fd=fs.openSync(pre+'buildings.raw','w')
 for(const q of swatches){fs.writeSync(fd,q.rgba);delete q.rgba}
 fs.closeSync(fd)
 fs.writeFileSync(pre+'buildings.json',JSON.stringify({keys,swatches}))
 console.log(pre,swatches.length,Object.keys(keys).length)
}
const yards=[]
for(const p of data.village)if(paving[p.k])yards.push({point:p.k,g:walkway(world,p)})
console.log(Object.keys(yards[0].g))
fs.writeFileSync('forecourt.json',JSON.stringify(yards))


const canopies=[]
for(let kind=0;kind<6;kind++){
 const {meshes}=raw.get('Tree'+kind)
 const rays=Array(72).fill(0)
 for(const [xyz] of meshes){
  for(let k=0;k<xyz.length;k+=3){
   if(xyz[k+1]<1.15)continue
   const x=xyz[k],z=xyz[k+2],r=Math.hypot(x,z)
   const i=Math.round(Math.atan2(z,x)*36/Math.PI+72)%72
   rays[i]=Math.max(rays[i],r)
  }
 }
 canopies.push(rays.map((v,i,a)=>Math.max(v,.94*a[(i+1)%72],.94*a[(i+71)%72])))
}
fs.writeFileSync('canopies.json',JSON.stringify(canopies))

