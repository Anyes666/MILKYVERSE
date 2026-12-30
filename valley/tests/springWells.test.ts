import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {springCrests} from '../src/springCrests.ts';
import {Valley,type WorldData} from '../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley(data),before=JSON.stringify(data);
const groups=springCrests(data);

test('三座泉门固定生成，不改地图或规则，三个批次总计不超过十万三角面',()=>{
  assert.deepEqual(groups.map(g=>g.name),['谷穗水轮','飞信泉眼','听雪铃亭']);
  assert.deepEqual(springCrests(data),groups);
  assert.equal(JSON.stringify(data),before);
  let total=0;
  for(const {form,garden,filigree} of groups){
    assert.ok(form.indices.length/3<=16000);
    for(const {positions:p,colors,indices} of [form,garden,filigree]){
      assert.ok(p.length>0&&p.length%3===0&&p.every(Number.isFinite));
      assert.ok(colors.length===p.length/3*4&&colors.every(Number.isFinite));
      assert.ok(indices.every(i=>i>=0&&i*3<p.length&&Number.isInteger(i)));
      assert.equal(indices.length%3,0);
      total+=indices.length/3;
      for(let i=0;i<indices.length;i+=3){
        const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
        const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2];
        const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2];
        assert.ok(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-9);
      }
    }
  }
  assert.ok(total<=100000,String(total));
});

test('每座泉门的三股水穿过原水帘上缘高度，主水帘正面、门洞与地面保持净空',()=>{
  for(const [index,{form,garden,filigree}] of groups.entries()){
    const f=data.falls[index],lip=f.base+f.rise,s=f.width/9;
    const jets=[-2.11,0,2.11].map(x=>({x:f.x+x*s,high:false,low:false}));
    for(const {positions:p,colors,indices} of [form,garden,filigree]){
      for(let i=0;i<p.length;i+=3){
        const x=p[i],y=p[i+1],z=-p[i+2];
        assert.ok(y>world.ground(x,z)+2.6,[f.x,x,y,z].join(','));
        if(colors[i/3*4+3]!==5)continue;
        for(const jet of jets){
          if(Math.abs(x-jet.x)>.28*s)continue;
          if(y>lip+.62*s)jet.high=true;
          if(y<lip-.73*s&&z>f.z+.45*s)jet.low=true;
        }
      }
      for(let i=0;i<indices.length;i+=3){
        const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
        const lo=Math.min(p[a],p[b],p[c]),hi=Math.max(p[a],p[b],p[c]);
        const minY=Math.min(p[a+1],p[b+1],p[c+1]);
        if(index===1&&lo<-20.1&&hi>-22.78)assert.ok(minY>6.4);
        if(minY<lip-2*s&&lo<f.x+3.32*s&&hi>f.x-3.32*s)
          assert.ok(Math.max(p[a+2],p[b+2],p[c+2])<-f.z);
      }
    }
    assert.ok(jets.every(j=>j.high&&j.low),JSON.stringify(jets));
  }
});
