import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {bakeLanterns,gridSize,lightPoints,type Lantern} from '../src/lamplight.ts';
import {Valley,type WorldData} from '../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley(data);

// 地表着色器的采样范围以规则坐标表示。Z 向北，对应场景中的 -Z。
const atlas={west:-272,south:-79,width:544};
function pixel(field:Uint8Array,size:number,i:number,j:number){
  const index=4*(i+j*size);
  return Array.from(field.subarray(index,index+4));
}

function worldPixel(field:Uint8Array,x:number,z:number){
  const gain=gridSize/atlas.width;
  const i=Math.floor((x-atlas.west)*gain),j=Math.floor((z-atlas.south)*gain);
  assert.ok(i>=0&&j>=0&&i<gridSize&&j<gridSize,`地图光源 ${x}, ${z} 超出采样区`);
  return pixel(field,gridSize,i,j);
}

// 低分辨率光场让光源精确对接像素中心，便于验证落在边界上的样本。
const size=68,cellWidth=atlas.width/size;
function source(i:number,j:number,options:Partial<Lantern>={}):Lantern{
  return {
    x:atlas.west+(i+.5)*cellWidth,z:atlas.south+(j+.5)*cellWidth,y:2,
    brightness:1,span:2*cellWidth,corona:0,...options,
  };
}

test('营火、磨坊、桥端和钟庭高处的灯在真实地图的光场中落到对应地点',()=>{
  const {props,village}=world.data;
  const camp=props.find(p=>p.k==='Fire');
  const mill=village.find(p=>p.tag==='mill'&&p.k==='MillHouse');
  const bridge=props.find(p=>p.k==='BridgeFrame');
  const highLamp=props.filter(p=>p.k==='Lantern').sort((a,b)=>b.y-a.y)[0];
  assert.ok(camp&&mill&&bridge&&highLamp);
  const lights=lightPoints(world.data);
  const field=bakeLanterns(lights);
  assert.equal(field.length,gridSize**2*4);

  const hearth=worldPixel(field,camp.x,camp.z);
  assert.ok(hearth[0]>175,'营火应当在营地形成亮区');
  const millWindow=worldPixel(field,mill.x,mill.z-1.95);
  assert.ok(millWindow[0]>100,'磨坊高窗和门边灯共同照亮门前');
  assert.ok(millWindow[3]/4-8>mill.y+2,'磨坊灯应保留离地高度');

  const onBridge=[-1,1].map(side=>worldPixel(field,bridge.x+side*6.63,bridge.z));
  const bridgeCenter=worldPixel(field,bridge.x,bridge.z);
  for(const end of onBridge){
    assert.ok(end[0]>40&&end[0]>bridgeCenter[0]+30,'桥头应有各自的光源');
    assert.ok(Math.abs(end[3]/4-8-(bridge.y+1.46))<=.25,'桥头灯高于桥面');
  }

  const high=worldPixel(field,highLamp.x+.5,highLamp.z);
  assert.ok(high[0]>60,'钟庭的纸灯应照亮地图北端');
  assert.ok(Math.abs(high[3]/4-8-(highLamp.y+1.69))<=.25,'钟庭水平方向与高度未串轴');
  assert.deepEqual(worldPixel(field,100,100),[0,0,0,0],'没有灯源的坡地应保持空光场');
});

test('有旋转及缩放的汤摊，灯晕随两盏纸灯移动，摊内光没有灯晕',()=>{
  const stall=world.data.village.find(p=>p.k==='SoupStall'&&typeof p.s==='number'
    &&p.s!==1&&Math.abs(Math.sin(p.a))>.3);
  assert.ok(stall&&typeof stall.s==='number');
  const scale=stall.s;
  const lights=lightPoints({...world.data,props:[],village:[stall]});
  assert.equal(lights.length,3);
  const local=lights.map(light=>{
    const dx=(light.x-stall.x)/scale,dz=(light.z-stall.z)/scale;
    const cos=Math.cos(stall.a),sin=Math.sin(stall.a);
    return {
      ...light,x:dx*cos-dz*sin,z:dx*sin+dz*cos,y:(light.y-stall.y)/scale,
    };
  });
  const paperLamps=local.filter(l=>l.corona>0).sort((a,b)=>a.x-b.x);
  assert.equal(paperLamps.length,2);
  const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.02,`实测 ${a}，预期 ${b}`);
  for(const [i,light] of paperLamps.entries()){
    close(light.x,(i===0?-1:1)*.83);
    close(light.z,.46);
    close(light.y,2.214);
    close(light.span,5*scale);
    close(light.corona,.65*scale);
  }
  const counter=local.find(l=>l.corona===0);
  assert.ok(counter);
  close(counter.x,0);
  close(counter.z,-.82);
  assert.ok(counter.y<paperLamps[0].y&&counter.brightness>0);
});

test('光场光强向外衰减，编码从当前像素指向灯的 XZ 方向',()=>{
  const i=27,j=34,light=source(i,j);
  const field=bakeLanterns([light],size);
  const at=(x:number,z:number)=>pixel(field,size,x,z);
  const [center,centerX,centerZ,height]=at(i,j);
  assert.ok(center>0);
  assert.deepEqual([centerX,centerZ],[128,128]);
  assert.equal(height/4-8,light.y);

  const [west,east,south,north]=[at(i-1,j),at(i+1,j),at(i,j-1),at(i,j+1)];
  for(const [energy,,,h] of [west,east,south,north]){
    assert.ok(energy>0&&energy<center);
    assert.equal(energy,west[0]);
    assert.equal(h,height);
  }
  assert.ok(west[1]>128&&east[1]<128);
  assert.equal(west[1]+east[1],255);
  assert.equal(west[2],128);
  assert.equal(east[2],128);
  assert.ok(south[2]<128&&north[2]>128);
  assert.equal(south[2]+north[2],255);
  assert.equal(south[1],128);
  assert.equal(north[1],128);
  for(const [x,z] of [[i-2,j],[i+2,j],[i,j-2],[i,j+2]]){
    assert.deepEqual(at(x,z),[0,0,0,0]);
  }
});

test('多盏灯重合时能量累加，亮度饱和后仍按原始光能加权编码高度',()=>{
  const i=40,j=31;
  const low=source(i,j,{y:0,brightness:.75}),high=source(i,j,{y:12,brightness:2.25});
  const field=bakeLanterns([low,high],size);
  const [intensity,x,z,height]=pixel(field,size,i,j);
  assert.equal(intensity,255);
  assert.deepEqual([x,z],[128,128]);
  assert.equal(height/4-8,9,'强度三倍的灯在加权高度中占四分之三');

  const outer=pixel(field,size,i-1,j);
  const lowOnly=pixel(bakeLanterns([low],size),size,i-1,j);
  const highOnly=pixel(bakeLanterns([high],size),size,i-1,j);
  assert.ok(outer[0]<255&&outer[0]>Math.max(lowOnly[0],highOnly[0]));
  assert.ok(Math.abs(outer[0]-lowOnly[0]-highOnly[0])<=1,'各灯红通道相加只允许取整误差');
  assert.equal(outer[3]/4-8,9);
});

test('地图角落仅接收光源半径内的像素，越界光场不会环绕，源高度饱和到字节边界',()=>{
  const span=1.25*cellWidth;
  const field=bakeLanterns([
    source(-1,0,{span,y:-20}),
    source(size,size-1,{span,y:100}),
    source(0,-3,{span}),
  ],size);
  const southwest=pixel(field,size,0,0);
  const northeast=pixel(field,size,size-1,size-1);
  assert.ok(southwest[0]>0&&northeast[0]>0);
  assert.ok(southwest[1]<128&&northeast[1]>128);
  assert.equal(southwest[3],0);
  assert.equal(northeast[3],255);
  assert.ok(field.subarray(4,-4).every(channel=>channel===0),'其余像素不属于任何光源');
});
