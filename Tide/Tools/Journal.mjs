/** Node 24. This is a data-only export. No browser, rendering code or player saves are bundled. */
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {letters,stations,responses,chapters} from '../../valley/src/voyage/levels.ts';
import {routeName,variant} from '../../valley/src/voyage/ending.ts';
import {mission,requirement,readVoyage} from '../../valley/src/voyage/book.ts';
import {meetings} from '../../valley/src/voyage/meeting.ts';
import {storyPath} from '../../valley/src/voyage/trail/story.ts';
import {gathering} from '../../valley/src/voyage/toll/score.ts';
import {shore,wake} from '../../valley/src/voyage/shore.ts';
import {inLight} from '../../valley/src/voyage/loom/leaf.ts';
import {plays} from '../../valley/src/breeze/route.ts';
import {addresses,lantern,visit,describe} from '../../valley/src/street/book.ts';
import {words as morning,places} from '../../valley/src/morning/book.ts';
import {characters,partyOrder,starOrder} from '../../valley/src/characters.ts';
import {tales} from '../../valley/src/starTales.ts';
import {chapters as lamps,letters as notes,greetings} from '../../valley/src/lantern.ts';
import {stoneVoices} from '../../valley/src/supper.ts';
import {recruitQuests} from '../../valley/src/story.ts';
import panes from '../../valley/art/starfall/pane-script.json' with {type:'json'};
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const sites=read('../Assets/Resources/OldValley/Journey.json').sites;
const items=read('../../game/assets/valley.json').items;
const episodes=[];
const speaker=id=>characters[id].name;
const line=a=>Array.isArray(a)?{who:a[0],text:a[1]}:{who:a.who??speaker(a.actor),text:a.text};
const text=rows=>rows.map(line);
const option=(label,rows,token='')=>({label,lines:text(rows),token});
const add=(id,title,scene,intro,choices=[],more={})=>episodes.push({id,title,scene,intro:text(intro),choices,...more});
const v=readVoyage();
for(const s of stations){
 const n=s.id,trail=storyPath(n);
 const legs=s.sequence.map((route,i)=>{
   const leg=mission(v,n,i),q=shore.find(x=>x.station===n&&x.after===i+1&&!x.favor)??wake.find(x=>x.station===n&&x.after===i+1);
   const aside=route==='loom'?inLight(n)[1]:q;
   return {label:routeName(n,route),mode:variant(leg),clue:leg.clue,seed:leg.seed%100000,
     ...(aside?{after:line(aside),from:q?.from,other:q?.other}:{}),
     ...(route==='trail'?{places:trail.stops.map(t=>t.names.join('、')),discovery:trail.discovery}:{})};
 });
 const arrival=n===48?[...s.arrival,morning.wish,morning.two,morning.tomorrow]:s.arrival;
 const choices=s.forks.map((f,i)=>option(n===48?['我早点回来，等你开门','我带上笔，陪你坐头班车'][i]:f.option,[f,...s.last],f.token));
 add('story-'+n,s.title,s.scene,s.prologue,choices,{legs,arrival:text(arrival),letters:text(responses[n-1]),requires:requirement(n),task:s.task,chapter:chapters[s.chapter-1].title});
}
for(const [i,s] of meetings.entries())add('meet-'+i,s.title,s.scene,s.join,[option('一起走',s.finish)],{requires:i?[4*i]:[],starts:text(s.start),mode:'trace'});
for(const [i,s] of addresses.entries())add('shop-'+i,s.title,s.name,[describe(s,0)],[1,2].map(a=>option(a===1?s.left:s.right,[describe(s,a),visit(s,a)])),{requires:[s.station]});
add('shop-9','街尾星灯车','九盏门灯都亮了。',lantern,[],{requires:addresses.map(a=>a.station)});
for(const [i,s] of plays.entries())add('breeze-'+(i+1),s.title,s.scene,s.intro,s.ends.map(e=>option(e.goal,[s.skill,...e.reply],e.gift)),{mode:'wind',arrival:text([s.basket,s.last])});
for(const id of [...starOrder,'dawn']){
 const s=tales[id];add('rain-'+id,s.title,s.lead,s.lines,s.forks.map(f=>option(f.pick,[...f.reply,...s.last],f.keepsake)));
}
add('rain-meadow','追雨场','追上雨点，接住雨笺。',[],[],{mode:'wind'});
for(const [i,s] of lamps.entries())add('lamp'+i,s.title,'星灯会',s.lines);
add('lamp4','巡灯夜航','接住灯火，护送三轮。',[],[],{mode:'watch'});
add('lamp5','奶花灯摊','灯下的家信',[],Object.entries(notes).map(([id,rows])=>option(speaker(id),rows.map(t=>[speaker(id),t]))));
for(const id of partyOrder){
 const p=panes[id],b=letters[id],who=speaker(id);
 add('mist-'+id,p.title,p.mark,[[who,p.prompt]],[p.a,p.b].map(o=>option(o.label,[[who,o.text]],o.draw)));
 add('bond-'+id,b.title,b.note,b.stages.map(s=>[who,s.text||s.title]),b.forks.map(o=>option(o.option,[[who,o.answer],[who,o.ending]],b.token)),{scenes:b.stages.map(s=>s.scene)});
}
const dawn=keys=>keys.split(' ').map(k=>morning[k]);
add('morning-well','门只认得旧话','井底的门',dawn('moor old less echo hush ladle hot cool guess palm left road ask'),[],{mode:'loom'});
add('morning-key','门里给你开','一把家门钥匙',dawn('early awake caught both welcome back again run'),[],{requires:[48],mode:'toll'});
add('morning-train','头班车的背面','头班车',dawn('shift blank what'),['goose','quilt','smoke'].map((k,i)=>option(places[i+1],dawn(k+' rush slowly next'),places[i+1])),{requires:[48]});
const extra=['chest0','crag','grove','wind','bell'].map((id,number)=>{
 const {title:name,x,y,z}=items.find(t=>t.id===id);
 for(const s of sites)assert(Math.hypot(s.x-x,s.z-z)>4);
 return {id,name,kind:'supper',number,x,y,z,region:['溪边营地','水车磨坊','奶花苔林','风口','回响钟庭'][number]};
});
const recruit=k=>recruitQuests[k].line.split('｜');
add('chest0','没有收件人的信','溪石木匣',[recruit('mouse')]);
add('crag','水车转起来了','裂岩回响石',[recruit('egg')],[],{mode:'water',arrival:text([['回响石',stoneVoices.crag]])});
add('grove','回家歌','苔林回响石',[recruit('aban')],[],{mode:'song',arrival:text([['回响石',stoneVoices.grove]])});
add('wind','风中的警钟','风口回响石',[['回响石',stoneVoices.wind]],[],{mode:'wind'});
add('bell','警钟停下的那一刻','回响钟庭',[],[],{mode:'toll',arrival:text([['石鼓','还有一只空碗吗？'],['奶蛙','走到古钟下，敲一声饭铃，请他一起回家。']])});
const festival=readFileSync(new URL('../../valley/src/festival.ts',import.meta.url),'utf8');
const dinner=text([...festival.split('const dinnerSpeech=[')[1].split('] as const')[0].matchAll(/\['([^']+)','([^']+)'\]/g)].map(m=>m.slice(1)));
assert.equal(dinner.length,6);
for(const s of [...sites,...extra])assert.equal(episodes.filter(e=>e.id===s.id).length,1,s.id);
const reunion=text([...festival.split('const reunionSpeech=[')[1].split('] as const')[0].matchAll(/\['([^']+)','([^']+)'\]/g)].map(m=>m.slice(1)));
assert.equal(reunion.length,6);
const data={episodes,extra,favors:[1,2].flatMap(k=>['soup','hand'].map(f=>line(shore.find(x=>x.station===1&&x.after===k&&x.favor===f)))),gathering:text(gathering),dinner,reunion,order:morning.order,
 greetings:partyOrder.slice(4,12).map(id=>greetings[id])};
const json=JSON.stringify(data,(key,val)=>{if(key==='who'||key==='text'||key==='label')assert(typeof val==='string'&&val);return val});
const path=new URL('../Assets/Resources/Journal.json',import.meta.url);
if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8').trim(),json);
else writeFileSync(path,json+'\n');
console.log(episodes.length,'episodes,',episodes.flatMap(e=>e.legs??[]).length,'crossings,',Buffer.byteLength(json),'bytes');


