import {characters,rainOrder,starOrder,type StarId} from '../characters.ts';
import {canRead,type Episode,type StarBook,type Branch} from '../starBook.ts';
import {chapterLines,tales,type RainLine} from '../starTales.ts';

export const rainMeadow='rain-meadow';
export const rainPoint=(id:Episode)=>'rain-'+tales[id].who;
export function rainStops(){
  return [
    ...starOrder.map(actor=>({id:rainPoint(actor),actor,title:characters[actor].name+' · '+tales[actor].title})),
    {id:rainMeadow,actor:'mouse' as const,title:'阿鼠的租碗摊 · 追雨场'}
  ];
}

// The last bowl belongs under the same eaves as the first. Letters stay
// optional and never gate that scene. Directions never award a chapter.
export function rainNext(b:StarBook){
  const first=rainOrder.find(id=>!b.choices[id]);
  if(first)return first;
  if(!b.choices.dawn)return canRead(b,'dawn')?'dawn':'meadow';
  return starOrder.find(id=>!b.choices[id]);
}
export function visitChapter(b:StarBook,actor:StarId){
  if(!canRead(b,actor))return;
  if(actor==='sunny'&&canRead(b,'dawn')&&!b.choices.dawn)return 'dawn';
  return actor;
}
export function reading(id:Episode,b:StarBook,line:number,branch?:Branch){
  const story=tales[id],first=chapterLines(id,b);
  const lines:RainLine[]=[...first,...story.forks[(branch||1)-1].reply,...story.last];
  const turn=first.length-1;
  return {lines,turn,choosing:!branch&&line===turn,last:!!branch&&line===lines.length-1};
}
