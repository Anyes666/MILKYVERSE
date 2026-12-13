export type Mood = 'camp' | 'crag' | 'grove' | 'wind' | 'bell' | 'glide' | 'battle' | 'cart' | 'sail' | 'hush';
export type Timbre = 'sine' | 'triangle' | 'noise';

export interface Note {
  hz: number;
  seconds: number;
  peak: number;
  timbre: Timbre;
  delay?: number;
  attack?: number;
  endHz?: number;
}

export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const beatSeconds: Record<Mood, number> = {
  camp: .53, crag: .56, grove: .58, wind: .59, bell: .63, glide: .56, battle: .46,
  cart: .48, sail: .57, hush: .69
};
export const phraseLength = 32;

type Melody = Readonly<Partial<Record<number, number>>>;
// Four opening notes recur in calls, a lower answer and a longer cadence.
const calls: readonly Melody[] = [
  {0: 62, 1: 66, 2: 69, 4: 71, 6: 69, 7: 64},
  {0: 62, 2: 66, 3: 69, 5: 71, 7: 74},
  {0: 66, 2: 69, 3: 71, 5: 69, 6: 66, 8: 62},
  {0: 57, 3: 62, 6: 66, 9: 69},
  {0: 74, 1: 78, 2: 81, 4: 83, 7: 78},
  {0: 62, 3: 66, 6: 69, 7: 71, 10: 69},
  {0: 69, 2: 71, 3: 74, 6: 71, 9: 66},
  {0: 59, 3: 62, 5: 66, 7: 69, 9: 71}
];
const answers: readonly Melody[] = [
  {12: 66, 14: 62, 16: 74, 17: 71, 19: 69, 20: 66, 22: 64, 24: 62},
  {12: 57, 14: 59, 16: 62, 19: 66, 21: 64, 24: 62},
  {12: 71, 15: 69, 16: 66, 18: 64, 21: 69, 24: 62},
  {14: 67, 16: 66, 20: 62, 21: 57, 24: 62},
  {12: 74, 13: 76, 15: 78, 18: 74, 20: 71, 23: 69, 24: 66},
  {12: 62, 14: 66, 17: 69, 20: 67, 23: 64, 24: 62},
  {12: 59, 13: 62, 16: 66, 18: 69, 19: 66, 23: 62},
  {14: 74, 17: 71, 19: 69, 21: 66, 24: 62}
];
const bassLines: readonly Melody[] = [
  {0: 50, 4: 55, 12: 47, 16: 55, 20: 57, 24: 50},
  {0: 50, 5: 47, 12: 55, 16: 52, 20: 57, 24: 50},
  {0: 47, 6: 54, 12: 55, 17: 52, 20: 57, 24: 50}
];
const arrangement = [
  [0, 0, 0], [1, 3, 1], [2, 5, 2], [3, 1, 0], [0, 7, 1], [4, 4, 0], [5, 0, 2], [2, 6, 1],
  [6, 2, 2], [3, 3, 1], [7, 4, 2], [1, 5, 0], [5, 7, 2], [0, 6, 0], [4, 1, 1], [2, 0, 0],
  [3, 7, 2], [6, 5, 1], [7, 2, 2], [0, 4, 1], [5, 6, 0], [4, 2, 2], [1, 7, 1], [6, 3, 0],
  [0, 1, 2], [7, 6, 1], [4, 3, 0], [6, 0, 2], [1, 2, 1], [5, 4, 0], [2, 7, 2], [3, 5, 0]
] as const;

export const arrangementLength = arrangement.length;

export function phraseRest(mood: Mood, phrase: number, dusk: boolean) {
  const breaths = [6.4, 10.1, 8.7, 14.6, 5.2, 17.1, 9.7, 13.8];
  if (mood === 'battle') return 2 + (phrase % 3) * .58;
  const quiet = mood === 'hush' ? 6 : 0;
  return breaths[phrase % breaths.length] + quiet + (dusk ? 2.7 : 0);
}

export function musicNotes(mood: Mood, beat: number, phrase = 0, dusk = false): Note[] {
  const step = beat % phraseLength;
  const [calling, answering, footing] = arrangement[phrase % arrangement.length];
  const pitch = calls[calling][step] ?? answers[answering][step];
  const bass = bassLines[footing][step];
  const notes: Note[] = [];
  const windy = mood === 'wind' || mood === 'glide' || mood === 'sail';
  const airy = windy || mood === 'grove' || mood === 'bell' || mood === 'hush' || dusk;
  const declaim = mood === 'battle' && step % 2 || mood === 'crag' && step % 4 === 1 ||
    mood === 'hush' && step % 3 === 1 || dusk && step > 5 && step % 5 === 2;

  if (pitch !== undefined && !declaim) {
    const direction = dusk ? pitch >= 74 ? -12 : 0 : mood === 'grove' ? 12 : mood === 'crag' ? -12 : 0;
    const answerDown = step >= 12 && (mood === 'hush' || mood === 'sail') ? -12 : 0;
    const hz = frequency(pitch + direction + answerDown);
    const seconds = (step >= 23 ? 2.5 : airy ? 1.55 : .84) * beatSeconds[mood];
    notes.push({
      hz, seconds, peak: mood === 'hush' || dusk ? .042 : mood === 'bell' ? .046 : .064,
      timbre: airy ? 'sine' : 'triangle', attack: dusk || windy ? .15 : airy ? .052 : .018,
      delay: (dusk ? .045 : mood === 'cart' && step % 2 ? .060 : 0)
    });
    if (step % 4 === 0 && (mood === 'camp' || airy && !dusk)) {
      notes.push({hz: hz * 2, seconds: seconds * .48, peak: .016, timbre: 'sine', delay: .031, attack: .026});
    }
  }
  if (bass !== undefined && (mood !== 'hush' || step % 8 === 0)) {
    notes.push({hz: frequency(bass), seconds: airy ? 1.18 : .53, peak: dusk ? .030 : .047,
      timbre: 'sine', attack: airy ? .095 : .017});
  }
  if (mood === 'battle' && ((step < 8 || step >= 16 && step < 24) && (step % 4 === 0 || step % 4 === 3))) {
    notes.push({hz: step % 4 === 0 ? 125 : 246, endHz: 83, seconds: .16, peak: .054, timbre: 'triangle'});
  }
  if (!dusk && mood === 'cart' && (step < 8 || step >= 16 && step < 23) && step % 4 === 2) {
    notes.push({hz: 189, endHz: 122, seconds: .13, peak: .029, timbre: 'triangle', attack: .018, delay: .1});
  }
  return notes;
}

export const listeningNotes: readonly Note[][] = [
  [
    {hz: 515, endHz: frequency(74), seconds: .32, peak: .142, timbre: 'sine'},
    {hz: frequency(86), endHz: 1060, seconds: .16, peak: .04, timbre: 'sine', delay: .055}
  ],
  [
    {hz: frequency(79), seconds: .26, peak: .127, timbre: 'triangle'},
    {hz: 740, seconds: .085, peak: .032, timbre: 'noise'},
    {hz: frequency(79), seconds: .18, peak: .049, timbre: 'triangle', delay: .21}
  ],
  [
    {hz: frequency(83), seconds: .48, peak: .135, timbre: 'sine', attack: .105},
    {hz: 530, seconds: .36, peak: .042, timbre: 'noise', attack: .07},
    {hz: frequency(95), seconds: .31, peak: .022, timbre: 'sine', delay: .075, attack: .065}
  ]
];
