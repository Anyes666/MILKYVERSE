import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {characters,clipName,founders,lanternOrder,starOrder,isLantern,isStar} from '../src/characters.ts';

const actors=[...founders,...lanternOrder,...starOrder] as const;
const slots=['light','follow','finish','charged','cast','ultimate'] as const;
const commands={light:'JabL',follow:'JabR',finish:'Bash',charged:'Charged',cast:'Slam',ultimate:'Burst'} as const;
const near=(a:number,b:number)=>Math.abs(a-b)<.000002;

type Sampler={input:number;output:number;interpolation:string};
type Channel={sampler:number;target:{node:number;path:string}};
type Clip={name:string;channels:Channel[];samplers:Sampler[];
  extras?:{echoValley?:{slot:string;poseSeconds:number;releaseSeconds:number}}};
type Document={animations:Clip[];nodes:{name:string}[];
  accessors:{bufferView:number;byteOffset?:number;type:'SCALAR'|'VEC3'|'VEC4';componentType:number;count:number}[];
  bufferViews:{byteOffset?:number;byteLength:number}[]};

function model(id:string){
  const filename='party-'+id+'.glb';
  const src=process.env.TIDE_STRIKE_STAGE?resolve(process.env.TIDE_STRIKE_STAGE,filename):
    new URL('../../game/assets/'+filename,import.meta.url);
  const raw=readFileSync(src);
  assert.equal(raw.readUInt32LE(8),raw.length);
  const length=raw.readUInt32LE(12);
  const g:Document=JSON.parse(raw.toString('utf8',20,20+length));
  function rows(i:number){
    const a=g.accessors[i],view=g.bufferViews[a.bufferView];
    assert.equal(a.componentType,5126);
    const dim={SCALAR:1,VEC3:3,VEC4:4}[a.type];
    const offset=a.byteOffset??0;
    assert.ok(offset+dim*a.count*4<=view.byteLength);
    return new Float32Array(raw.buffer,raw.byteOffset+28+length+(view.byteOffset??0)+offset,dim*a.count);
  }
  return {g,rows};
}

for(const id of actors){
  test(characters[id].name+'的六段出招具备独立曲线、施放标记与连续四元数',()=>{
    const {g,rows}=model(id),c=characters[id];
    const used=new Set<string>();
    for(const slot of slots){
      const charged=slot==='charged';
      const name=charged?'Charged':c[slot].clip;
      assert.equal(clipName(id,commands[slot]),name);
      const duration=charged?.65:c[slot].frames/24;
      const contact=charged?.34:c[slot].hit/24;
      const fire=!isStar(id)&&(slot==='cast'||slot==='ultimate')?1/60:contact;
      assert.ok(!used.has(name));used.add(name);
      const clips=g.animations.filter(a=>a.name===name);
      assert.equal(clips.length,1,id+' '+name);
      const clip=clips[0],m=clip.extras?.echoValley;
      assert.equal(m?.slot,slot);
      assert.ok(m&&near(m.poseSeconds,contact)&&near(m.releaseSeconds,fire));
      const dynamic=new Set<string>();
      const targets=new Set<string>();
      for(const ch of clip.channels){
        const bone=g.nodes[ch.target.node].name;
        const track=bone+'/'+ch.target.path;
        assert.ok(!targets.has(track),track);targets.add(track);
        const s=clip.samplers[ch.sampler];
        assert.equal(s.interpolation,'LINEAR');
        const times=rows(s.input),values=rows(s.output);
        assert.equal(times[0],0);
        assert.ok(near(times[times.length-1],duration),track);
        assert.ok(times.every((t,j)=>!j||t>times[j-1]),track);
        assert.ok(values.every(Number.isFinite),track);
        const dim=values.length/times.length;
        assert.ok(Number.isInteger(dim)&&dim>0);
        if(ch.target.path==='rotation'){
          assert.equal(dim,4);
          for(let i=0;i<values.length;i+=4){
            const q=values.subarray(i,i+4);
            assert.ok(near(Math.hypot(...q),1),track);
            if(i)assert.ok(q.reduce((v,x,k)=>v+x*values[i+k-4],0)>0,track);
          }
        }
        if(values.some((v,i)=>Math.abs(v-values[i%dim])>.0001)){
          dynamic.add(track);
          assert.ok(times.some(t=>near(t,contact)),track);
          assert.ok(times.some(t=>near(t,fire)),track);
        }
        if(isLantern(id)&&track==='Keepsake/scale')assert.ok(values.every(v=>v>.99));
      }
      for(const key of id==='egg'?['Body/rotation','Root/scale']:
        ['Hips/rotation','Chest/rotation','Thigh.L/rotation','Shin.L/rotation','Thigh.R/rotation','Shin.R/rotation']){
        assert.ok(dynamic.has(key),name+' '+key);
      }
      if(isLantern(id)){
        assert.ok(dynamic.has('Keepsake/translation')&&dynamic.has('Keepsake/rotation'));
        assert.ok(dynamic.has('UpperArm.L/rotation')&&dynamic.has('UpperArm.R/rotation'));
      }
    }
  });
}
