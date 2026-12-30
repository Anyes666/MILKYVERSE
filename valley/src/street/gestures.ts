import type {Part} from '../voyage/dialogueCast.ts';
import type {Business} from '../voyage/stageDirections.ts';
import type {Address,Speech} from './book.ts';

export const duo=(t?:Speech)=>t?.who==='小晚'?'echo':t?.who==='奶蛙'?'frog':undefined;
export const yaw=(id:Part)=>id==='mio'?.236:id==='aster'?.212:id==='milu'?.168:.257;

export function gestures(row:Address,said?:Speech):Business{
  const lead=row.id,i=said?row.lines.indexOf(said.text):-1;
  if(lead==='shiori'&&(i===1||i===2||i===4))return {lead,gesture:'Greet',beat:'blush',delay:.18,smile:.62};
  if(lead==='milu'&&i===0)return {lead,gesture:'Greet',beat:'shiver',delay:.2,smile:.16};
  if(lead==='aster')return {lead,gesture:i===4?'Taste':'Offer',beat:'look',subdued:true,smile:.08};
  if(lead==='serenna')return {lead,gesture:i===1?'Greet':'Rest',beat:'look',subdued:true,smile:.09};
  if(lead==='mio'&&i>=2)return {lead,gesture:'Greet',beat:'tuck',delay:.2,smile:.5};
  if(lead==='verna')return {lead,gesture:'Offer',beat:'look',smile:i===3?.38:.09};
  return {lead,gesture:i===0?'Offer':i<0?'Idle':'Greet',beat:'look',smile:lead==='sunny'?.62:.35};
}

