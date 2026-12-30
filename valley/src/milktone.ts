import type {CharacterId} from './characters.ts';
import type {Note} from './music.ts';

export type Speaker = CharacterId | 'moomoo' | 'guoguo' | 'huhu' | 'warden' | 'beast' | 'otter';

const names: Readonly<Record<string, Speaker>> = {
  奶蛙: 'frog', 阿鼠: 'mouse', 奶鼠: 'mouse', 奶蛋: 'egg', 阿斑: 'aban',
  绯灯:'ember', 泠汐:'brook', 逐羽:'gale', 栗芽:'moss', 鸣弦:'volt', 雪绒:'frost', 砂砾:'dune', 月眠:'luna',
  晴铃:'sunny', 伊芙琳:'eve', 薇尔娜:'verna', 桃绒:'peach', 星柚:'aster', 小满:'otter',
  雾岛栞:'shiori', 月见里澪:'mio', 米露:'milu', 瑟琳娜:'serenna', 小晚:'frog',
  哞哞: 'moomoo', 果果: 'guoguo', 呼呼: 'huhu', 石鼓: 'warden',
  小瀑: 'beast', 栗子: 'beast', 松果: 'beast', 扁桃: 'beast', 团团: 'beast',
  石榴: 'beast', 麦粒: 'beast', 白露: 'beast', 蘑菇: 'beast', 山楂: 'beast', 云豆: 'beast',
  小糯: 'otter', 芝麻: 'otter', 卷卷: 'otter'
};

const contours: Record<Speaker, readonly (readonly [number, number, number, number, number])[]> = {
  // start pitch, end pitch, duration, delay and weight of one voiced syllable
  frog: [[187, 245, .16, 0, .075], [181, 143, .17, .125, .061]],
  mouse: [[394, 490, .082, 0, .064], [439, 565, .087, .099, .066], [503, 389, .105, .202, .047]],
  egg: [[269, 275, .15, 0, .063], [250, 230, .19, .15, .057]],
  aban: [[320, 378, .11, 0, .061], [425, 475, .13, .115, .061], [365, 316, .16, .251, .045]],
  ember: [[347, 399, .1, 0, .055], [420, 313, .14, .12, .051]],
  brook: [[241, 293, .1, 0, .055], [314, 207, .15, .12, .051]],
  gale: [[463, 515, .1, 0, .055], [536, 429, .16, .12, .051]],
  moss: [[385, 437, .1, 0, .055], [458, 351, .17, .12, .051]],
  volt: [[424, 476, .1, 0, .055], [497, 390, .18, .12, .051]],
  frost: [[502, 554, .1, 0, .055], [575, 468, .19, .12, .051]],
  dune: [[155, 207, .1, 0, .055], [228, 121, .20, .12, .051]],
  luna: [[291, 343, .1, 0, .055], [364, 257, .21, .12, .051]],
  sunny: [[415, 562, .075, 0, .05], [492, 633, .093, .083, .052], [603, 514, .115, .185, .043]],
  eve: [[300, 362, .18, 0, .048], [356, 309, .22, .138, .046]],
  verna: [[223, 246, .12, 0, .055], [200, 155, .195, .167, .051]],
  peach: [[406, 448, .109, 0, .045], [370, 415, .129, .157, .041], [423, 351, .147, .254, .039]],
  shiori: [[320, 387, .074, 0, .048], [298, 229, .12, .105, .06]],
  mio: [[217, 244, .09, 0, .043], [251, 201, .15, .145, .053]],
  milu: [[414, 426, .07, 0, .04], [392, 455, .131, .141, .044]],
  serenna: [[222, 184, .165, 0, .049], [183, 169, .14, .22, .045]],
  aster: [[234, 191, .073, 0, .056], [212, 160, .102, .143, .048]],
  moomoo: [[149, 164, .20, 0, .073], [156, 128, .23, .173, .054]],
  guoguo: [[247, 303, .115, 0, .063], [319, 258, .13, .111, .064], [229, 247, .12, .224, .038]],
  huhu: [[486, 531, .13, 0, .061], [572, 447, .21, .145, .053]],
  warden: [[117, 143, .21, 0, .081], [137, 106, .27, .189, .078]],
  beast: [[112, 146, .22, 0, .076], [137, 115, .23, .135, .062]],
  otter: [[495, 661, .113, 0, .052], [626, 473, .154, .135, .044]]
};

export function dialogueSpeaker(label: string, joining = false): Speaker | undefined {
  const who = label.split(/[｜：]/, 1)[0].trim();
  if (Object.hasOwn(names, who)) return names[who];
  if (joining) {
    for (const [name, speaker] of Object.entries(names)) {
      if (['frog', 'mouse', 'egg', 'aban'].includes(speaker) && who.includes(name)) return speaker;
    }
  }
}

/** Short breath and pitch gestures for the cast, with no synthesized words. */
export function replyNotes(speaker: Speaker, variant: number, warm = false): Note[] {
  const pitch = [1, .956, 1.047, .985][variant % 4];
  const speed = variant % 2 ? .93 : 1;
  const notes: Note[] = [];
  for (const [i, [hz, endHz, seconds, delay, peak]] of contours[speaker].entries()) {
    const attack = speaker === 'mouse' ? .014 : .030;
    const length = seconds * speed;
    const shift = pitch * (warm && i === 0 ? .90 : 1);
    notes.push({hz: hz * shift, endHz: endHz * shift, seconds: length, peak: peak * (warm ? 1.06 : .83),
      timbre: 'sine', delay: delay * speed, attack});
    if (i === 0 || speaker === 'mouse') {
      const ratio = speaker === 'huhu' || speaker === 'aban' ? 1.99 : speaker === 'beast' ? 2.74 : 2.02;
      notes.push({hz: hz * ratio * shift, endHz: endHz * ratio * shift, seconds: length * .64,
        peak: peak * .24, timbre: speaker === 'beast' ? 'triangle' : 'sine', delay: delay * speed + .009, attack});
    }
  }
  if (speaker === 'huhu' || speaker === 'egg') {
    notes.push({hz: 390, seconds: .12, peak: .016, timbre: 'noise', attack: .042, delay: .032});
  }
  return notes;
}
