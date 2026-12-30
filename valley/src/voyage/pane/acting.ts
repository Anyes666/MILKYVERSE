import type {CharacterId} from '../../characters.ts';
import type {Business} from '../stageDirections.ts';
import type {Choice} from './trace.ts';

export type Seat={id:CharacterId;branch:'mark'|Choice};
type Performance=Pick<Business,'gesture'|'beat'|'smile'|'delay'|'subdued'>;
const hand=(gesture:string,smile:number,delay=0,beat?:Business['beat'],subdued=false):Performance=>
  ({gesture,smile,delay,beat,subdued});

// First sketch, upper stroke, lower stroke. Cue the hands on the appropriate
// clause ("tea", "whiskers", "yours", "a wound"), never on a menu timeout.
const acting:Record<CharacterId,[Performance,Performance,Performance]>={
  sunny:[hand('Greet',.61,.26),hand('Groove',.88,.23),hand('Offer',.75,1.64)],
  eve:[hand('Offer',.39,.64),hand('Taste',.33,1.25,'rest',true),hand('Offer',.48,.72)],
  verna:[hand('Knock',.085,.74),hand('Knock',.044,1.36),hand('Offer',.29,.55)],
  peach:[hand('Offer',.56,.37),hand('Greet',.65,.63,'blush'),hand('Taste',.69,1.66)],
  aster:[hand('Knock',.016,1.26),hand('Offer',.048,2.63,'look'),hand('Knock',.012,1.35)],
  shiori:[hand('Offer',.10,.21,'look'),hand('Greet',.47,1.18,'blush'),hand('Taste',.23,1.65,'look',true)],
  mio:[hand('Knock',.195,.21),hand('Greet',.74,.35,'curl'),hand('Taste',.52,1.37)],
  milu:[hand('Offer',.03,1.76,'shiver',true),hand('Greet',.44,.86,'blush'),hand('Offer',.08,.93,'rescue',true)],
  serenna:[hand('Offer',.05,.44,'look'),hand('Offer',.064,1.67),hand('Taste',.26,.53,'look',true)],
  frog:[hand('Offer',.62,.37),hand('Knock',.43,1.26),hand('Taste',.72,2.18)],
  egg:[hand('Curious',.14,.42),hand('Waddle',.42,.67),hand('Taste',.82,.41)],
  mouse:[hand('Offer',.41,.54),hand('GreetEar',.8,.72),hand('Taste',.61,1.5)],
  aban:[hand('LensAim',.13,.16),hand('LensSweep',.38,.51),hand('Wave',.69,.93)],
  ember:[hand('Offer',.195,.6),hand('Wave',.28,.15),hand('Greet',.71,.21)],
  brook:[hand('Wave',.53,.11),hand('Greet',.81,.23),hand('Knock',.23,.75)],
  gale:[hand('Wave',.59,.28),hand('ReedDance',.74,.74),hand('Offer',.38,1.14,'look')],
  moss:[hand('Knock',.29,.17),hand('Greet',.76,.26),hand('BellyDrum',.82,1.3)],
  volt:[hand('Knock',.33,.31),hand('BellyDrum',.61,.85),hand('ReedDance',.68,.63)],
  frost:[hand('Wave',.57,.36),hand('Greet',.64,1.55),hand('Offer',.47,.26)],
  dune:[hand('Offer',.41,.25),hand('Knock',.58,.29),hand('Greet',.47,1.66)],
  luna:[hand('Taste',.21,1.6),hand('Wave',.49,.66),hand('Offer',.29,.42,'rest',true)]
};
export function byWindow({id,branch}:Seat):Business{
  return {...acting[id][branch==='mark'?0:branch==='a'?1:2],lead:id,sketch:branch};
}
