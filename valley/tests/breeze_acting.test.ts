import assert from 'node:assert/strict';
import test from 'node:test';
import {characters} from '../src/characters.ts';
import {rainScript} from '../src/starWords.ts';
import {story} from '../src/breeze/route.ts';
import {action,cues,score} from '../src/breeze/cue.ts';
import {shot} from '../src/breeze/shot.ts';

const script=rainScript();
for(const n of [1,2,3,4,5,6,7,8,9])test(story(n).site+' · 七个动作重音与监听位置',()=>{
  const g=story(n),lines=[...g.intro,...g.ends.flatMap(e=>e.reply)];
  assert.equal(lines.length,cues[n-1].length);
  for(const [i,line] of lines.entries()){
    const key=script.seen.get(characters[line.actor].name+'\n'+line.text);
    assert.ok(key,line.text);
    assert.ok(line.text.includes(cues[n-1][i][0]),line.text);
    const c=score(n,i,line,key);
    assert.ok(c.voiced,line.text);
    assert.ok(c.accent>0&&c.accent<c.length&&c.start>=0&&c.span>.625);
    const silent=score(n,i,line,'');
    assert.ok(!silent.voiced&&silent.accent>0&&silent.length>=silent.accent);
    for(const id of g.pair){
      const speaking=id===line.actor;
      let max=0,listen=0,prev=0;
      for(let j=0;j<=(c.length+1.2)*60;j++){
        const t=j/60;
        const a=action(c,id,speaking,t,false);
        assert.ok(a.weight>=0&&a.weight<=1&&a.u>=0&&a.u<=1);
        assert.ok(a.contact>=0&&a.contact<=1&&a.blush>=0&&a.blush<=1);
        assert.ok(a.lamp<=1&&a.smile<=1&&Math.abs(a.weight-prev)<.2);
        max=Math.max(max,a.weight);listen=Math.max(listen,a.emphasis);prev=a.weight;
      }
      assert.ok(listen>.98);
      assert.equal(prev,0);
      if(speaking&&c.move!=='Idle')assert.ok(max>=.77);else assert.equal(max,0);
      const safe=action(c,id,speaking,c.accent,true);
      assert.equal(safe.weight+safe.nod+safe.glance+safe.hide+safe.emphasis,0);
    }
    for(const [w,h] of [[320,568],[568,320],[866,308],[900,760],[1280,720],[2560,1080]]){
      const view=shot(n,line.actor,i<3?i:(i-3)%2,i>=3,w/h,h,c.accent,false);
      assert.equal(view.single,[1,3,5].includes(i));
      assert.equal(Math.sign(view.x),w/h<1.05&&!view.single?0:g.pair[0]===line.actor?-1:1);
      if(!view.single)assert.ok(view.size*w/h>=2.569);
      const frozen=shot(n,line.actor,1,false,w/h,h,c.accent,true);
      assert.equal(frozen.single,false);
      assert.deepEqual(frozen,shot(n,line.actor,2,false,w/h,h,c.accent+1,true));
    }
  }
});
