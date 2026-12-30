import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {characters,partyOrder} from '../../src/characters.ts';
const docs=new URL('../../../docs/echo-3/夜渡/',import.meta.url);
const read=name=>readFileSync(new URL(name+'.md',docs),'utf8').trim().replaceAll('\r','');
const chapters=[], stations=[], letters={};
const part=(line,n)=>{
  const a=line.split('｜');
  assert.equal(a.length,n,line);
  assert(a.every(x=>x===x.trim()&&x.length),line);
  return a;
};
for(let k=1;k<=12;k++){
  const [title,...scenes]=read(String(k).padStart(2,'0')).split(/\n## /);
  assert.equal(scenes.length,4,title);
  const [number,chapterName]=title.trim().slice(2).split('　');
  assert(chapterName&&number,title);
  chapters.push({number,title:chapterName});
  for(const scene of scenes){
    const [head,frame,...rows]=scene.split('\n').filter(x=>x.trim().length);
    const [idx,name]=head.split('　');
    assert.equal(Number(idx),stations.length+1,head);
    assert(name&&frame.startsWith('〔')&&frame.endsWith('〕'),frame);
    const prologue=[],arrival=[],forks=[],last=[];
    let task='';
    for(const row of rows){
      if(row.startsWith('→ ')){
        assert(!task,row);task=row.slice(2);
      }else if(/^[甲乙]｜/.test(row)){
        const [key,option,who,text,token]=part(row,5);
        assert.equal(key,['甲','乙'][forks.length]);
        forks.push({option,who,text,token});
      }else if(row.startsWith('收｜')){
        const [,who,text]=part(row,3);
        last.push({who,text});
      }else{
        assert(!forks.length&&!last.length,row);
        const [who,text]=part(row,2);
        (task?arrival:prologue).push({who,text});
      }
    }
    assert(prologue.length&&task&&forks.length===2&&last.length,head);
    stations.push({id:Number(idx),chapter:k,title:name,scene:frame.slice(1,-1),prologue,task,arrival,forks,last});
  }
}
assert.equal(new Set(stations.map(s=>s.title)).size,48);
for(const block of read('同行小事').split(/\n## /).slice(1)){
  const [head,...rows]=block.trim().split('\n').filter(Boolean);
  const [id,title]=head.split('　');
  assert(characters[id]&&title&&!letters[id],head);
  assert.equal(rows.length,8,head);
  const get=(i,n)=>{
    const [key,...v]=part(rows[i],n+1);
    assert.equal(key,['初','近','甲','乙','深','承甲','承乙','赠'][i],rows[i]);
    return v;
  };
  const vignette=i=>{
    const [title,scene,text]=get(i,i===4?2:3);
    return {title,scene,text:text??''};
  };
  const forks=[2,3].map(i=>{
    const [option,answer]=get(i,2);
    return {option,answer,ending:get(i+3,1)[0]};
  });
  const [token,note]=get(7,2);
  letters[id]={title,stages:[vignette(0),vignette(1),vignette(4)],forks,token,note};
}
assert.deepEqual(Object.keys(letters),[...partyOrder]);
for(const row of read('靠岸').split('\n').slice(1).filter(Boolean)){
  const [n,who,text]=part(row,3),s=stations[Number(n)-1];
  assert(s&&s.id>=3&&n===String(s.id).padStart(2,'0'),row);
  assert([...s.prologue,...s.forks,...s.last].some(x=>x.who===who),row);
  s.arrival.push({who,text});
}
assert(stations.slice(2).every(s=>s.arrival.length>=2&&s.arrival.length<=3));
const responses=stations.map(()=>[]);
for(const row of read('回信').split('\n').slice(1).filter(Boolean)){
  const [n,k,who,text]=part(row,4),s=stations[Number(n)-1],pair=responses[Number(n)-1];
  assert(s&&pair&&n===String(s.id).padStart(2,'0')&&k===['甲','乙'][pair.length],row);
  assert([...s.prologue,...s.arrival,...s.forks,...s.last].some(x=>x.who===who),row);
  pair.push({who,text});
}
assert(responses.every(p=>p.length===2));
assert.equal(new Set(responses.flat().map(x=>x.text)).size,96);
const chats=stations.map(()=>({trail:[],wind:[]}));
for(const row of read('沿途闲话').split('\n').slice(1).filter(Boolean)){
  const [n,where,who,text]=part(row,4),s=stations[Number(n)-1];
  const route=where==='寻迹'?'trail':where==='追风'?'wind':'';
  assert(route&&s&&s.prologue.some(x=>x.who===who)&&who!=='旁白',row);
  chats[s.id-1][route].push({who,text});
}
assert(chats.every(s=>[s.trail,s.wind].every(p=>p.length===2&&p[0].who!==p[1].who)));
const weather={};
for(const row of read('天气与问候').split('\n').slice(1).filter(Boolean)){
  const [name,intro,rest,rain,snow,dusk]=part(row,6);
  const id=partyOrder.find(id=>characters[id].name===name);
  assert(id&&!weather[id],row);
  weather[id]={hello:intro==='沿用'?'':intro,rest,rain,snow,dusk};
}
assert.deepEqual(Object.keys(weather),[...partyOrder]);
// The optional valley duets are a continuation of the player's posted reply.
// There is one unmarked rehearsal, then one new pair of performances per chapter.
const meetings=[];
const actorByName=new Map(partyOrder.map(id=>[id==='mouse'?'阿鼠':characters[id].name,id]));
for(const segment of read('两个人的脚印').split(/\n## /).slice(1)){
  const [head,frame,cast,...rows]=segment.split('\n').filter(Boolean);
  const [number,title]=head.split('　'),chapter=Number(number);
  assert(title&&chapter===meetings.length&&number===String(chapter).padStart(2,'0'));
  assert(frame.startsWith('〔')&&frame.endsWith('〕'),frame);
  const [sign,a,b]=part(cast,3),pair=[actorByName.get(a),actorByName.get(b)];
  assert(sign==='邀'&&pair.every(Boolean)&&a!==b,cast);
  const start=[],join=[],finish=[];
  for(const row of rows){
    const [key,who,text]=part(row,3);
    assert(who===a||who===b||chapter===12&&key==='归'&&(who==='小晚'||who==='奶蛙和奶蛋'),row);
    if(key==='甲'||key==='乙'){
      assert(!join.length&&!finish.length&&key===['甲','乙'][start.length]);start.push({who,text});
    }else if(key==='应'){
      assert(!finish.length);join.push({who,text});
    }else{
      assert.equal(key,'归');finish.push({who,text});
    }
  }
  assert.equal(start.length,chapter?2:0);assert.equal(join.length,chapter?1:2);
  assert.equal(finish.length,chapter===12?4:2);
  meetings.push({chapter,pair,title,scene:frame.slice(1,-1),start,join,finish});
}
assert.equal(meetings.length,chapters.length+1);
assert.deepEqual(new Set(meetings.slice(1).flatMap(s=>s.pair)),new Set(partyOrder));
// The later vignette remembers the choice in the second bond scene.
const reunions={};
for(const segment of read('后来的小事').split(/\n## /).slice(1)){
  const [head,...rows]=segment.split('\n').filter(Boolean);
  const [number,who]=head.split('　'),id=actorByName.get(who);
  assert.equal(rows.length,4,head);
  assert(id&&!reunions[id]&&number===String(partyOrder.indexOf(id)+1).padStart(2,'0'),head);
  const [key,n,title]=part(rows[0],3),station=Number(n),s=stations[station-1];
  assert(s&&key==='站'&&n===String(station).padStart(2,'0'),rows[0]);
  assert(s.scene.includes(who)||s.task.includes(who)||[...s.prologue,...s.arrival,...s.forks,...s.last].some(x=>actorByName.get(x.who)===id),head);
  const [scene,...lines]=rows.slice(1).map((row,i)=>{
    const [tag,words]=part(row,2);
    assert.equal(tag,'景甲乙'[i],row);
    return words;
  });
  reunions[id]={station,who,title,scene,lines};
}
assert.deepEqual(Object.keys(reunions),[...partyOrder]);
assert.equal(new Set(Object.values(reunions).map(x=>x.station)).size,partyOrder.length);
assert.equal(new Set(Object.values(reunions).flatMap(x=>x.lines)).size,partyOrder.length*2);
const target=new URL('../night-script.json',import.meta.url);
const body=JSON.stringify({chapters,stations,letters,responses,chats,weather,meetings,reunions},null,1)+'\n';
if(!existsSync(target)||body!==readFileSync(target,'utf8'))writeFileSync(target,body);
