import type {CharacterId} from './characters.ts';
import type {Note} from './music.ts';

export type Speaker = CharacterId | 'moomoo' | 'guoguo' | 'huhu' | 'warden' | 'beast' | 'otter';

const names: Readonly<Record<string, Speaker>> = {
  奶蛙: 'frog', 阿鼠: 'mouse', 奶鼠: 'mouse', 奶蛋: 'egg', 阿斑: 'aban',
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
