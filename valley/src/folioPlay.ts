import type {FolioIcon} from './folioIcons.ts';
import type {Adventure} from './simulation.ts';
import {tracks} from './echoPlay.ts';
import {fishKinds} from './fishing.ts';
import {journalName} from './journeySlot.ts';
import {diners,flights,otters} from './picnic.ts';
import {readBell,songKey} from './song.ts';
import {score} from './supper.ts';
import {distance, type Point} from './world.ts';

export type PlayLink = {
  id: string;
  title: string;
  record?: string;
  tried?: boolean;
  recommend?: boolean;
  point?: Point;
  pet?: number;
};

export type Activity = {
  icon: FolioIcon;
  label: string;
  title: string;
  stamp: string;
  started: boolean;
  clue: string;
  links: PlayLink[];
  facts?: {title: string; record: string}[];
  extra?: string;
};

function savedBell() {
  try {
    return readBell(localStorage.getItem(songKey(journalName(new URLSearchParams(location.search)))));
  } catch {
    return null;
  }
}

export function folioActivities(s: Adventure): Activity[] {
  const {picnic: p, mail, supper: a} = s.save;
  const {world, cart} = s;
  const piano = world.places.has('song');
  const bell = piano ? savedBell() : null;
  const fishCount = p.catches.filter(Boolean).length;
  const dishes = p.soups.filter(Boolean).length;
  const voyages = p.voyages.filter(Boolean).length;
  const postalStages = mail.best.filter(Boolean).length;
  const steps = p.tracks.filter(Boolean).length;
  const jumps = p.jumps.filter(Boolean).length;
  const stoves = s.places.filter(place => place.kind === 'stove')
    .sort((place, next) => distance(s.hero,place) - distance(s.hero,next));
  const boatTimes = ['村口 → 北桥','北桥 → 村口'];
  const visitor = cart.visitor && !cart.friends.includes(cart.visitor);
  const nearestBeast = s.foes.filter(e => e.kind === 'beast' && s.targetable(e))
    .sort((e, next) => distance(s.hero,e) - distance(s.hero,next))[0];

  const cooking: Activity = {
    icon: 'bowl', label: '掌勺', title: '野炊灶', stamp: dishes ? dishes + '/3 道' : a.parcel === 'served' ? '汤已送到' : '煮碗汤',
    started: !!dishes || a.parcel !== 'none',
    clue: p.meal < 0 ? '灶上有野菌。看准火候，煮一碗热汤。' : '带着「' + diners[p.meal].title + '」旅行，换汤会换掉加成。',
    links: [
      ...stoves.slice(0,1).map(place => ({id: place.id, title: '去最近的灶台', tried: dishes > 0})),
      {id: a.parcel === 'carrying' ? 'bridge' : 'market', title: '暖汤埠 · ' + (
        a.parcel === 'served' ? '已送达' : a.parcel === 'carrying' ? '去桥头送汤' : '替果果送汤'), tried: a.parcel === 'served'}
    ],
    facts: diners.map((dish,i) => ({
      title: dish.title + (p.soups[i] ? ' ' + '★'.repeat(p.soups[i]) : ''),
      record: dish.price + ' · ' + dish.effect
    }))
  };

  const activities: Activity[] = [
    {
      icon: 'fishing', label: '钓鱼', title: '听漂钓鱼', stamp: fishCount ? fishCount + '/3 种' : '等鱼上钩',
      started: fishCount > 0, clue: '看漂沉进水里再提竿。鱼用力时松手，收线别太急。',
      links: s.fishing.places.map(({id,title,species}) => ({
        id, title, record: p.catches[species] ? '最重 ' + p.largest[species] + ' 克' : '这里还没见过鱼',
        tried: p.catches[species] > 0
      })),
      facts: fishKinds.map((fish,i) => ({title: fish.name, record: p.catches[i] ? '最重 ' + p.largest[i] + ' 克' : '未见'})),
      extra: '鱼篓里还有 ' + p.fish + ' 尾鱼，能带去野炊。'
    },
    cooking,
    {
      icon: 'regatta', label: '碗舟', title: '碗舟竞渡', stamp: voyages ? (p.lamps[0] + p.lamps[1]) + '/28 灯' : '上船捞灯',
      started: voyages > 0,
      clue: '左右划船，敲碗捞花灯，跳过漩涡。每个方向首次捞满八盏奖励两颗蜜果。',
      links: boatTimes.map((title,i) => ({
        id: 'dock'+i, title,
        record: p.voyages[i] ? '最多 ' + p.lamps[i] + '/14 灯 · ' + p.perfect[i] + ' 盏合拍' + (p.rowing[i] ? ' · 最快 ' + p.rowing[i].toFixed(1) + ' 秒' : '') : '和果果划一趟',
        tried: p.voyages[i] > 0
      }))
    },
    {
      icon: 'fireflies', label: '晚萤', title: '晚萤捉迷藏',
      stamp: p.flies.length ? p.flies.length + '/3 只' : p.dusk ? '萤火亮啦' : '黄昏见',
      started: p.flies.length > 0,
      clue: p.flies.length === 3
        ? '黄昏去营地灶台旁看溪水，花灯在钓竿旁。开饭时，晚萤也会飞来。'
        : '黄昏在村里敲碗，靠近后停步。它亮起时再敲一下，能更快成为朋友。',
      links: [{
        id: 'camp', title: p.dusk ? p.flies.length === 3 ? '回营地看花灯' : '回营地找晚萤' :
          p.flies.length === 3 ? '等到黄昏再来看灯' : '营火旁休息到黄昏',
        tried: p.flies.length === 3, recommend: p.dusk && p.flies.length < 3
      }]
    },
    ...(world.places.has('office') ? [{
      icon: 'office', label: '邮局', title: '水帘邮局', stamp: mail.read ? '回信已读' : mail.sent ? '有封回信' :
        postalStages ? postalStages + '/3 关' : '去盖邮戳',
      started: postalStages > 0,
      clue: '木匣以北的瀑布旁，有条亮着两盏灯的石洞。推信包盖邮戳，看看谁在山顶等信。',
      links: [
        ...(mail.sent && !mail.read ? [{id: 'homePost', title: '回营地拆信'}] : []),
        ...(s.office.folded ? [{id: 'launchMail', title: '把纸船放进小溪'}] : []),
        {id: 'office', title: mail.word === -1 ? '循着灯去盖邮戳' : '再去试试最少步数', tried: postalStages > 0},
        ...(mail.read ? [{id: 'homePost', title: '再读一次回信', tried: true}] : [])
      ],
      facts: mail.best.map((moves,i) => ({title: '第 ' + (i + 1) + ' 关', record: moves ? '最少 ' + moves + ' 步' : '未盖戳'}))
    } satisfies Activity] : []),
    ...(piano ? [{
      icon: 'song', label: '饭铃', title: '六色碗琴',
      stamp: bell?.selected ? '已设饭铃' : bell ? bell.notes.length+' 音' : '随手弹唱',
      started: !!bell,
      clue: '到琴台旁弹一段。按数字键 1–6，或滑过彩碗。停一停，听伙伴接唱。',
      links: [{id: 'song', title: '去六色碗琴', tried: !!bell,
        record: bell ? bell.notes.length+' 音 · '+(bell.selected ? '开饭时敲自己的曲子' : '晚饭沿用原曲') : undefined}],
      extra: '最多录 8 秒、24 音。喜欢就设为饭铃，下次开饭一起敲。'
    } satisfies Activity] : []),
    {
      icon: 'postal', label: '飞信', title: '飞信接力', stamp: a.best ? a.best.toFixed(2) + ' 秒' : '追上阿鼠',
      started: a.best > 0, clue: '跟着阿鼠跑过八扇金门。路上接住青色飞信，能恢复体力。',
      links: [{id: 'startRun', title: '飞信接力 · ' + (a.best ? a.best.toFixed(2) + ' 秒' : '试试身手'), tried: a.best > 0}]
    },
    {
      icon: 'otters', label: '小獭', title: '汤团獭', stamp: p.rescued.length ? p.rescued.length + '/3 只' : '找小脚印',
      started: p.rescued.length > 0,
      clue: '靠近敲碗，等小獭跟上再走。送它进窝以后，还能请它陪你去闻旧物。',
      links: otters.map((name,i) => p.rescued.includes(i)
        ? {id: 'nest'+i, title: name+(p.pet === i ? ' · 回窝歇会儿' : ' · 陪我走走'), pet: i, tried: true}
        : s.wildlife.guiding === i ? {id: 'nest'+i, title: '送'+name+'回窝', record: s.wildlife.status}
          : {id: 'kit'+i, title: '去找'+name})
    },
    {
      icon: 'cart', label: '栗壳车', title: '栗壳车', stamp: cart.unlocked ? cart.friends.length + '/' + cart.garden.length + ' 位' : '分颗蜜果',
      started: cart.unlocked,
      clue: cart.unlocked ? '点小地图旁的车轮，或按 X 叫车。敲碗加速，路过果树会自动采摘。每位新朋友都能让车铃更快恢复。' :
        '金圈时敲碗接住扑击，再分一颗蜜果，它就肯带你坐车。击退过的守护兽也会到营地后坡歇脚。',
      links: [
        ...(visitor ? [{id: 'stable', title: '去营地后坡喂守护兽'}] :
          nearestBeast && cart.friends.length < cart.garden.length ? [{id: 'beasts', title: '找最近的守护兽', point: nearestBeast}] : []),
        ...cart.garden.flatMap(tree => {
          const stage = cart.tree(tree);
          return stage ? [{id: tree.id, title: tree.title, record: ['','等水泡','刚摘过','已结果'][stage], tried: stage !== 3}] : [];
        })
      ],
      extra: cart.unlocked ? '每位朋友都会在老地方种一颗果核。让奶蛙浇水，或去营火休息，能结两颗蜜果。' : undefined
    },
    {
      icon: 'music', label: '合奏', title: '林间合奏', stamp: p.duets ? p.duets + ' 分' : '听回家歌',
      started: p.duets > 0,
      clue: '到苔林谱架边，敲碗重听回家歌。接完四拍，就可以和阿斑合奏。',
      links: [{id: 'score', title: a.song < score.length ? '先听回家歌' : p.duets ? '最佳 '+p.duets+' 分 · 再合奏' : '回谱架找阿斑合奏', tried: p.duets > 0}]
    },
    {
      icon: 'echo', label: '双影舞', title: '双影舞 · 留声台', stamp: steps ? steps + '/3 场' : '跟回声跳',
      started: steps > 0, clue: '在青灯下敲碗，跟自己留下的脚步合拍。每处初次合拍，体力上限增加 4。',
      links: tracks.map((title,i) => ({
        id: 'echo'+i, title, record: p.tracks[i] ? '最快 ' + p.tracks[i].toFixed(1) + ' 秒' : '试试和自己跳舞', tried: p.tracks[i] > 0
      }))
    },
    {
      icon: 'springs', label: '琴菇', title: '琴菇飞越', stamp: jumps ? p.jumps.reduce((n,stars) => n+stars,0) + '/9 枚铃' : '向天空跳',
      started: jumps > 0, clue: '沿琴菇飞跃，在最高处敲碗。每条飞路能听到三枚风铃。',
      links: flights.map((title,i) => ({
        id: 'mush'+3*i, title, record: p.jumps[i] + ' / 3 枚风铃', tried: p.jumps[i] > 0
      }))
    }
  ];
  if (a.dinner) activities.push({
    icon: 'encore', label: '切磋', title: '石鼓切磋', stamp: p.encore ? p.encore.toFixed(1) + ' 秒' : '再接一招',
    started: p.encore > 0, clue: '饭后回到钟下。石鼓想和你再比一场，看看谁能接住鼓点。',
    links: [{id: 'bell', title: '回到钟下', record: p.encore ? '最快 ' + p.encore.toFixed(1) + ' 秒' : undefined, tried: p.encore > 0}]
  });
  return activities;
}

/** Recommend a playable step that is still fresh and nearby. Also allow a
 * nearby repeat after the player has seen everything in their current area. */
export function nearbyPlay(s: Adventure, activities: Activity[]) {
  const hero = s.hero;
  const links = activities.flatMap(activity => activity.links.flatMap(link => {
    if (link.pet !== undefined || link.recommend === false) return [];
    const point = link.point ?? s.world.places.get(link.id);
    return point ? [{activity, link, meters: distance(hero,point)}] : [];
  })).sort((a,b) => a.meters-b.meters);
  return links.find(result => !result.link.tried && result.meters <= 27) ?? links[0];
}
