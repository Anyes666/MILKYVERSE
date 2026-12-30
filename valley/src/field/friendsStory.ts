import {characters,type CharacterId} from '../characters.ts';
import {companionHint,type Order,type Voyage} from '../voyage/book.ts';
import {letters,stations} from '../voyage/levels.ts';
import {meetings,openMeeting,type MeetingGame} from '../voyage/meeting.ts';

export function bondStory(v:Voyage,id:CharacterId,stage:number){
  const letter=letters[id],part=letter.stages[stage],f=v.training[id];
  if(!part||companionHint(v,id,stage))return;
  return {
    stage,review:stage<f.bond,rev:v.revision,title:part.title,scene:part.scene,
    chapter:stations.find(s=>s.lead===id)?.chapter??1,
    who:characters[id].name,text:part.text||letter.forks[Math.max(0,f.reply-1)].ending,
    choices:stage===1?letter.forks:undefined,
    order(answer?:1|2):Order|undefined{
      if(stage!==f.bond||stage===1&&!answer)return;
      return {do:'bond',stage,id,answer:stage===1?answer:undefined};
    }
  };
}

export function invitation(v:Voyage,n:number){
  if(!openMeeting(v,n))return;
  const story=meetings[n],pick=v.pages[n*4]?.reply||1;
  return {story,pick,rev:v.revision,lines:n?[story.start[pick-1],...story.join]:story.join,
    token:n?stations[n*4-1].forks[pick-1].token:''};
}

export function pairRecord(v:Voyage,game:MeetingGame):Order|undefined{
  const {chapter,earned,phase}=game;
  if(phase==='done'&&chapter&&openMeeting(v,chapter)&&earned>(v.meetings?.[chapter]??-1))
    return {do:'pair',chapter,matched:earned};
}
