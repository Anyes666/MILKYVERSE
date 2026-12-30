import {characters,type CharacterId} from '../../characters.ts';
import {frame} from '../dialogueCast.ts';

// Aim down from the actor's eye level. Lowering the whole lens to frame
// the face can put the camera underground on a narrow portrait display.
export function windowLens(id:CharacterId,aspect:number,bottom:number){
  const [eyes,depth,top,,width]=frame[id],scale=characters[id].scale;
  const portrait=aspect<=1,column=portrait?.25:.2,row=portrait?.277:.369;
  const span=scale*Math.min(top*2.5,Math.max(top*(portrait?2:1.24),width/(aspect*(portrait?.5:.35))));
  const range=Math.min(3,span/(2*Math.tan(.37)));
  const fov=2*Math.atan(span/(2*range)),pitch=Math.atan((.5-row)*span/range);
  const right=(.5-column)*span*aspect*Math.cos(pitch),forward=range+depth*scale;
  const height=eyes*scale;
  const drop=Math.sin(pitch)+Math.cos(pitch)*span/range*(bottom-.5);
  const distance=Math.min(range*.84,(height-.21)/Math.max(drop,.1));
  return {height,range,fov,pitch,distance,span,turn:Math.atan2(right,forward),
    back:Math.hypot(right,forward),size:span*distance/range};
}
