import test from 'node:test';
import assert from 'node:assert/strict';
import {partyOrder} from '../../src/characters.ts';
import {records,ValleyChatter} from '../../src/valleyChatter.ts';
import {registerHooks} from 'node:module';
import {makeLeg,routes} from '../../src/voyage/levels.ts';
import {promptFor,touchHint} from '../../src/voyage/controlsText.ts';
import {create as loom} from '../../src/voyage/loom/rules.ts';
import {rest} from '../../src/voyage/base.ts';
import {normalizeParty} from '../../src/party.ts';
import {afterStory} from '../../src/voyage/stroll.ts';
import {castFor} from '../../src/voyage/dialogueCast.ts';

test('全员问候、天气、出场、战技、爆发和胜利可重听',()=>{
  for(const actor of partyOrder){
    const album=records(actor);
    assert.deepEqual(album.map(c=>c.key),['hello','rest','rain','snow','dusk','swap','cast','burst','win']);
    assert.equal(new Set(album.map(c=>c.text)).size,9);
  }
});

test('菜单、战斗、拍照与剧情不推进闲聊，行走不会触发休息对白',()=>{
  const f=new ValleyChatter();
  for(let i=0;i<1800;i++){
    assert.equal(f.step('mio',.1,false,true,'rain',true),undefined);
    assert.equal(f.step('mio',.1,true,false,'clear',false),undefined);
  }
  const transcript:string[]=[];
  for(let i=0;i<1800;i++){
    const s=f.step('mio',.1,true,false,'clear',false);
    if(s)transcript.push(s);
  }
  assert.equal(transcript.length,0);
  for(let i=0;i<1800;i++){
    const s=f.step('mio',.1,true,true,'clear',false);
    if(s)transcript.push(s);
  }
  assert.deepEqual(transcript,[records('mio')[1].text]);
});

test('雪、入夜、休息依次发生，同一位旅伴和主题在本次旅途中不重复',()=>{
  const f=new ValleyChatter();
  const moments:Array<[number,string]>=[];
  for(let i=0;i<4000;i++){
    const s=f.step(i<1600?'serenna':'milu',.1,true,true,i<1600?'snow':'rain',i<1600);
    if(s)moments.push([i,s]);
  }
  const a=records('serenna'),b=records('milu');
  assert.deepEqual(moments.map(([,s])=>s),[a[3].text,a[4].text,a[1].text,b[2].text,b[1].text]);
  for(let i=1;i<moments.length;i++)assert(moments[i][0]-moments[i-1][0]>=339);
});

test('八种行程在同一山谷画面提供触屏控件，出发及暂停提示符合输入方式',async t=>{
  const hook=registerHooks({resolve(id,context,next){
    return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
  }});
  t.after(()=>hook.deregister());
  const {course,coursePause}=await import('../../src/voyage/roadHud.ts');
  const {games}=await import('../../src/voyage/modes.ts');
  const keyboard=/WASD|方向键|键盘|A、D|A \/ D|<kbd>[JEK]<\/kbd>/;
  for(const route of routes){
    const leg=makeLeg(1,route);
    const guide=games[route].create(leg).guide;
    const hud=course(leg,true,guide,true);
    assert.match(hud,/data-touch="true"/,route);
    assert.match(hud,/class="vd-overlay"/,route);
    assert.doesNotMatch(hud,/class="vd-world"|vd-load-back|回到路书/,route);
    const stick=hud.match(/<div[^>]+data-key="stick"[^>]*>/)?.[0];
    assert.ok(stick,route);
    assert.equal(stick.includes('hidden'),guide.stick===false,route);
    const slots=hud.match(/data-key="slot[0-3]"/g)??[];
    assert.equal(slots.length,guide.team===false?0:leg.party.length,route);
    for(const [key,label] of [['act',guide.act],['skill',guide.skill],['dash',guide.dash]]){
      assert.equal(hud.includes(`data-key="${key}" aria-label="${label}"`),!!label,route);
    }
    const opening=promptFor(guide,true);
    const pause=coursePause(leg,guide,true,'help');
    assert.doesNotMatch(opening,keyboard,route);
    assert.doesNotMatch(pause,keyboard,route);
    assert.ok(pause.includes(opening),route);
    assert.match(pause,/data-vdo="return">收起道具/,route);
    assert.match(pause,/data-vdo="resume">继续/,route);
    if(guide.stick!==false){
      assert.match(pause,/左摇杆/,route);
      assert.match(coursePause(leg,guide,false,'help'),/WASD/,route);
    }else assert.doesNotMatch(pause,/左摇杆/,route);
    if(guide.team!==false)assert.match(pause,/点头像/,route);
    else assert.doesNotMatch(pause,/点头像/,route);
    if(route==='rail'){
      assert.match(opening,/点圆岔.*点「缓行」/);
      assert.match(promptFor(guide,false),/A、D.*E 缓行/);
    }
  }
  const linked=makeLeg(31,'rail');
  const guide=games.rail.create(linked).guide;
  const h=coursePause(linked,guide,true,'help');
  assert.match(h,/「解联」/);
  assert.doesNotMatch(h,/E 缓行|K 问路|点「缓行」/);
  const retry=coursePause(linked,guide,true,'failed');
  assert.match(retry,/「解联」/);
  assert.match(retry,/data-vdo="again">再试一次/);
  assert.doesNotMatch(retry,/data-vdo="resume"/);
  const unavailable=coursePause(linked,guide,true,'error');
  assert.match(unavailable,/已经走完的路段会留在行记里/);
  assert.doesNotMatch(unavailable,/trail-goal|「解联」|data-vdo="resume"/);
  assert.equal(touchHint('点唤影（E）守岸或托椅'),'点唤影守岸或托椅');
});


test('触屏拾音的实时引导包含初次认纹和漏接补救',()=>{
  const a=loom(makeLeg(1,'loom'));
  assert.match(a.meter().hint,/按 A \/ D/);
  assert.match(touchHint(a.meter().hint),/点左右半屏/);
  for(let i=0;i<400;i++){
    a.step(rest());
    assert.doesNotMatch(touchHint(a.meter().hint),/[AD]/);
  }
  assert.match(touchHint(a.meter().hint),/点[左右]半屏补接/);
});

test('回信与赴约只邀请山谷里能同行的人，其他情况接到同行小事',()=>{
  const group=normalizeParty();
  assert.deepEqual(afterStory(group,'frog'),{action:'gift',id:'frog'});
  assert.deepEqual(afterStory(group,'mio'),{action:'gift',id:'mio'});
  group.unlocked.push('mio');
  assert.deepEqual(afterStory(group,'frog','mio'),{action:'stroll',id:'mio'});
  group.members.mio.hp=0;
  assert.deepEqual(afterStory(group,'mio'),{action:'gift',id:'mio'});
});

test('合声镜头同时摆上两名说话人，门里的回答留给小晚',()=>{
  const pair={chapter:12,index:2,who:'奶蛙和奶蛋',text:'小晚！',partner:'小晚',choosing:false};
  const cast=castFor(pair);
  assert.deepEqual(new Set(cast.parts),new Set(['frog','egg']));
  assert.equal(cast.speaker,'frog');assert.equal(cast.partnerVoice,'egg');
  const echo=castFor({...pair,who:'小晚',partner:'奶蛙和奶蛋',text:'来啦！'},cast);
  assert.equal(echo.speaker,'echo');assert.equal(echo.partnerVoice,undefined);
  const sentry=castFor({...pair,who:'两个人',text:'换哨！',partner:'薇尔娜'});
  assert.deepEqual(new Set(sentry.parts),new Set(['frog','verna']));
});

