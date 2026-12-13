import type {Interface} from './ui.ts';
import {by} from './input.ts';
import {flow,keepsakes,score,voices,tableSetting,stoneVoices} from './supper.ts';
import {actionClue,goalTitle} from './guidance.ts';
import {folioIcon,type FolioIcon} from './folioIcons.ts';
import {folioActivities,nearbyPlay,type Activity,type PlayLink} from './folioPlay.ts';
import {findTrail} from './trail.ts';
import {distance} from './world.ts';

const waymarks = [
  ['mouse','邮差的信','office'], ['crag','水车磨坊','gem'], ['grove','苔林双铃','music'], ['wind','风口悬台','leaf'],
  ['bell','山顶钟庭','encore'], ['bridge','苔林断桥','footprint'], ['market','暖汤埠','bowl'], ['startRun','飞信接力','postal'],
  ['lookout','高台收据','notes'], ['secrets','留声石环','echo'], ['camp','溪边营地','recall'], ['table','第五只碗','bowl']
] as const satisfies readonly (readonly [string,string,FolioIcon])[];
const pages = [
  ['map','路线','map'], ['play','野趣','play'], ['stamps','手记','notes'], ['recall','回访','recall']
] as const;
type Page = typeof pages[number][0];
type Notes = 'agreements'|'keepsakes';

function el<K extends keyof HTMLElementTagNameMap>(tag: K,css = '',copy = '') {
  const node = document.createElement(tag);
  if (css) node.className = css;
  if (copy) node.textContent = copy;
  return node;
}

function icon(parent: HTMLElement, key: FolioIcon) {
  parent.insertAdjacentHTML('beforeend',folioIcon(key));
}

function button(parent: HTMLElement, label: string, action: (event: MouseEvent) => void, css: string, glyph?: FolioIcon, sub?: string) {
  const b = el('button',css);
  b.type = 'button';
  if (glyph) icon(b,glyph);
  const words = el('span','folio-words');
  words.append(el('b','',label));
  if (sub) words.append(el('span','folio-sub',sub));
  b.append(words);
  b.onclick = action;
  parent.append(b);
  return b;
}

const meters = (value: number) => value < 3 ? '就在身边' : Math.round(value) + ' 米';

export function fieldbook(ui: Interface, tab: Page = 'map') {
  const s = ui.sim, a = s.save.supper, f = s.festival, picnic = s.save.picnic;
  const body = by('panelBody');
  body.innerHTML = `<main class="atlas-layout">
    <div class="atlas-leaf">
      <div class="chart"><canvas id="bigMap" width="660" height="600" aria-label="山谷地形与地标。可点图上的地标，或选路线中的地点，开始追踪。"></canvas></div>
      <div class="folio-legend"></div>
    </div>
    <section class="ledger"><nav aria-label="手记分类"></nav><div id="entries"></div></section>
  </main>`;
  const side = body.querySelector<HTMLElement>('#entries')!, tabs = body.querySelector('nav')!;
  const chart = by<HTMLCanvasElement>('bigMap');
  const legend = body.querySelector<HTMLElement>('.folio-legend')!;
  const stopName = (id: string) => {
    if (id === 'beasts') return '山路守护兽';
    if (id === 'bridge' && s.save.groveBridge) return '苔林吊桥';
    if (id === 'homePost' && s.save.mail.sent) return '营地邮筒';
    return waymarks.find(stop => stop[0] === id)?.[1] ?? s.world.places.get(id)?.title ?? '目的地';
  };
  const pick = (id: string) => {
    if (f.race) f.stopRace();
    if (s.wildlife.guiding >= 0 && id !== 'nest'+s.wildlife.guiding) s.wildlife.release();
    s.target = id || null;
    ui.panel('');
    ui.note(id ? '追踪 · ' + stopName(id) : '按行程自动指路');
    if (!s.inBattle) {
      f.trace();
      f.signalTime = s.now;
    }
    ui.update(0,true);
  };
  chart.onclick = (event) => {
    const id = ui.atlas.nominate(chart,event.clientX,event.clientY);
    if (id) pick(id);
  };
  const activities = folioActivities(s);
  const near = nearbyPlay(s,activities);
  const objective = s.objective();
  const nextPlace = objective.id === 'lookout' ? {x: objective.x,z: objective.z-4.64} : objective;
  const trail = s.hero.mode === 'ground' && !s.inBattle && !s.activity && !s.cart.active
    ? findTrail(s.world,s.hero,nextPlace,{bridge:s.save.groveBridge,rift:s.save.rift}) : [];
  const navigatingActivity = f.race || s.wildlife.guiding >= 0;
  let selectedActivity: Activity | undefined;
  let notes: Notes = 'agreements';

  const show = (page: Page) => {
    tab = page;
    selectedActivity = undefined;
    notes = 'agreements';
    render();
  };
  const nav = pages.map(([key,label,glyph]) => {
    const b = button(tabs,label,() => show(key),'folio-tab',glyph);
    b.setAttribute('aria-controls','entries');
    return b;
  });

  function draw(destinations: string[]) {
    const showsActivity = ui.atlas.draw(chart,s,false,trail,destinations);
    legend.replaceChildren();
    for (const [cls,label] of [['here','你在这'],['next','下一步'], ...(trail.length > 1 ? [['trail','引路']] : []),
      ...(showsActivity ? [['activity','野趣']] : [])]) {
      const mark = el('span');
      mark.append(el('i','marker-'+cls),document.createTextNode(label));
      legend.append(mark);
    }
  }

  function readHere(type: string, value: string, glyph: FolioIcon, to: HTMLElement) {
    const cell = el('div','folio-tally');
    icon(cell,glyph);
    const line = el('span','folio-words');
    line.append(el('strong','',value),el('small','',type));
    cell.append(line);
    to.append(cell);
  }

  function routePage() {
    const card = el('div','folio-route-card');
    const artwork = el('div','folio-route-ink');
    icon(artwork,'compass');
    const step = el('div','folio-route-step');
    const journey = s.target ? '追踪 · '+stopName(s.target) : '行程指路';
    if (!s.target || objective.id !== 'ford' && objective.id !== 'crossing') step.append(el('span','folio-kicker',journey));
    step.append(el('h3','',goalTitle(s,objective)),
      el('p','folio-step-place',objective.title+' · '+meters(distance(s.hero,objective))),
      el('p','folio-step-clue',actionClue(s,objective,ui.input.touch)));
    card.append(artwork,step);
    side.append(card);
    const tools = el('div','folio-route-tools');
    const target = s.target;
    const command = s.wildlife.guiding >= 0 ? '先让小獭留在原地' : f.race ? '结束接力' :
      trail.length > 1 ? '跟着光点走' : target ? '继续追踪' : '返回山谷';
    button(tools,command,() => {
      if (!target && !navigatingActivity && trail.length < 2) ui.panel('');
      else pick(navigatingActivity ? '' : target ?? '');
    },'folio-route-action','arrow');
    if (target && !navigatingActivity) button(tools,'恢复自动指路',() => pick(''),'folio-auto','compass');
    else tools.append(el('span','folio-map-help','也可以点地图上的地标'));
    side.append(tools);
    const list = el('div','waymarks folio-rows');
    for (const [id,,glyph] of waymarks) {
      const done = s.save.stones.includes(id) || id === 'mouse' && s.party.state.unlocked.includes('mouse') ||
        id === 'market' && a.parcel === 'served' || id === 'lookout' && a.lookout || id === 'secrets' && a.memories.length === 8 ||
        id === 'bridge' && s.save.groveBridge || id === 'startRun' && a.best > 0 || id === 'bell' && s.save.won || id === 'table' && a.dinner;
      const b = button(list,stopName(id),() => pick(id),'folio-row',glyph);
      if (s.target === id) b.classList.add('active');
      if (done) {
        b.classList.add('visited');
        icon(b,'check');
      }
    }
    side.append(list);
  }

  function playLink(link: PlayLink) {
    if (link.pet === undefined) {
      pick(link.id);
      return;
    }
    if (s.wildlife.guiding >= 0 || s.inBattle) return;
    s.commit('pet',{type:'pet',id: picnic.pet === link.pet ? -1 : link.pet});
    ui.panel('');
  }

  function playMenu() {
    const grid = el('div','folio-stamps');
    for (const activity of activities) {
      const b = button(grid,activity.label,event => {
        selectedActivity = activity;
        render();
        if (!event.detail) side.querySelector<HTMLElement>('.folio-back')?.focus();
      },'folio-stamp',activity.icon,activity.stamp);
      b.dataset.activity = activity.icon;
      if (activity.started) b.classList.add('recorded');
      b.setAttribute('aria-label',activity.label);
      const record = b.querySelector('.folio-sub')!;
      record.id = 'folio-status-'+activity.icon;
      b.setAttribute('aria-describedby',record.id);
    }
    side.append(grid);
    if (navigatingActivity) {
      button(side,'继续'+(f.race ? '飞信接力' : '送小獭回家'),() => ui.panel(''),'folio-near','footprint',f.race ? objective.title : s.wildlife.status);
    } else if (near) {
      const label = near.meters <= 27 ? '附近' : '离你最近';
      const b = button(side,label+' · '+near.activity.label,() => playLink(near.link),'folio-near',near.activity.icon,
        near.link.title+' · '+meters(near.meters));
      icon(b,'arrow');
    }
  }

  function playDetail(activity: Activity) {
    const card = el('div','folio-activity-top');
    card.dataset.activity = activity.icon;
    const artwork = el('span','folio-activity-ink');
    icon(artwork,activity.icon);
    const words = el('div','folio-story');
    words.append(el('h3','',activity.title),el('p','folio-progress',activity.stamp));
    const back = button(card,'野趣册',event => {
      selectedActivity = undefined;
      render();
      if (!event.detail) side.querySelector<HTMLElement>('[data-activity="'+activity.icon+'"]')?.focus();
    },'folio-back','back');
    back.setAttribute('aria-label','返回野趣册');
    card.append(artwork,words);
    side.append(card);
    const links = el('div','folio-rows');
    for (const link of activity.links) {
      const b = button(links,link.title,() => playLink(link),'folio-row',link.pet === undefined ? 'dot' : 'otters',link.record);
      b.disabled = link.pet !== undefined && (s.inBattle || s.wildlife.guiding >= 0);
      if (link.id === s.target) b.classList.add('active');
      if (link.pet === undefined) icon(b,'arrow');
    }
    side.append(links,el('p','folio-page-note',activity.clue));
    if (activity.facts?.length) {
      const facts = el('dl','folio-facts');
      for (const {title,record} of activity.facts) {
        const row = el('div');
        row.append(el('dt','',title),el('dd','',record));
        facts.append(row);
      }
      side.append(facts);
    }
    if (activity.extra) side.append(el('p','folio-page-note',activity.extra));
    if (activity.icon === 'otters' && (s.inBattle || s.wildlife.guiding >= 0))
      side.append(el('p','folio-page-note','先送走失的小獭回家，或脱离战斗，再请小獭陪你走走。'));
  }

  function recallPage() {
    const warning = s.wildlife.guiding >= 0 ? '先把小獭送回窝。' : a.parcel === 'carrying' ? '手里端着汤，先送到桥头。' :
      f.race ? '正在送信，先跑完或结束接力。' : s.inBattle ? '等脱离战斗，再循着饭铃回去。' : s.hero.mode !== 'ground' ?
      '站稳以后就能回访。' : f.feast || s.busy || s.activity ? '先完成眼下的事，再起身吧。' : '';
    const top = el('div','folio-return-top');
    icon(top,'recall');
    const words = el('div','folio-story');
    const feedback = el('p','',warning || '回营地、去唤醒过的回响石附近，或回喝过汤的摊位。');
    feedback.setAttribute('role','status');
    words.append(el('h3','','循着饭铃回去'),feedback);
    top.append(words);
    side.append(top);
    const list = el('div','folio-rows folio-returns');
    for (const {id,title} of f.locations) {
      const glyph = waymarks.find(stop => stop[0] === id)?.[2] ?? 'bowl';
      const b = button(list,'回到'+title,() => {
        if (!f.safeTravel(id)) {
          feedback.textContent = '暂时不能回访这里。';
          return;
        }
        ui.panel('');
        ui.view.yaw = 0;
        ui.view.pitch = .28;
        ui.note('回到了'+title);
        ui.update(0,true);
      },'folio-row',glyph);
      b.disabled = !!warning;
      icon(b,'arrow');
    }
    side.append(list);
  }

  function notebook() {
    const progress = el('div','folio-tallies');
    readHere('回响石',s.save.stones.length+'/3','gem',progress);
    readHere('木匣',s.save.opened.length+'/6','chest',progress);
    readHere('汤摊',a.rest.length+'/8','bowl',progress);
    side.append(progress);
    const index = el('div','folio-bookmarks');
    const choices = [['agreements','沿路的约定'],['keepsakes','留声石环 '+a.memories.length+'/8']] as const;
    for (const [key,label] of choices) {
      const b = button(index,label,event => {
        notes = key;
        render();
        if (!event.detail) side.querySelector<HTMLElement>('.folio-bookmarks button[aria-pressed="true"]')?.focus();
      },'folio-bookmark',key === 'agreements' ? 'notes' : 'echo');
      b.setAttribute('aria-pressed',String(notes === key));
    }
    side.append(index);
    if (notes === 'agreements') {
      const rows = el('div','folio-rows');
      const clue = (id: string,line: string) => button(rows,stopName(id),() => pick(id),'folio-row','dot',line);
      clue('mouse',s.party.state.unlocked.includes('mouse') ? '阿鼠带着信上路了。他还记得那双大手。' :
        s.save.opened.includes('chest0') ? '信上没写名字，问问木匣旁的阿鼠。' : '过溪向北，找路边木匣，再和阿鼠谈谈。');
      clue('crag','引水碗 '+flow(a)+'/3 · '+(flow(a) < 3 ? '沿铜槽换边扳碗口。奶蛙可以用战技引水。' :
        s.save.rift ? '裂岩已开。' : '用战技震开裂岩。'));
      clue('grove','双铃 '+s.save.chimes.length+'/2 · '+(a.heard ? '回家歌 '+score.map(n => voices[n]).join(' ')+'　'+a.song+'/4' : '到谱架旁听一遍回家歌。'));
      clue('wind',s.save.stones.includes('wind') ? '滑翔时敲一次碗，风石能托起你。' :
        a.wind ? '两道环已亮，去孤台唤醒风石。' : '贴着岩壁跳起，再向上爬。跳起后再跳一次，借风滑过两环。');
      clue('bridge',s.save.groveBridge ? '吊桥已经修好。' : '每边岸上都能凑齐三束山藤。');
      clue('market',a.parcel === 'served' ? '桥工已经喝到汤了。' : a.parcel === 'carrying' ? '汤还热着，送到任一桥头。' : '暖汤埠缺个跑腿的。');
      clue('startRun',a.best ? '最快 '+a.best.toFixed(2)+' 秒，能再快点吗？' : '沿邮路跑过八个门。');
      clue('lookout',a.lookout ? '找到修碗收据，体力上限 +6。' : '爬上西岸小高台看看。');
      side.append(rows,el('p','folio-page-note',a.dinner?'饭铃节的第五声。蓝碗的主人也报了平安。':'回家一个，就敲一下碗报平安。今年，要等到第五声。'));
      for(const id of s.save.stones){
        const text=stoneVoices[id];if(!text)continue;
        const memory=el('div','folio-memory');
        memory.append(el('strong','',stopName(id)+' · 那晚的回声'),el('p','',text));
        side.append(memory);
      }
    } else {
      if (a.memories.length < 8) button(side,'寻找没听过的故事',() => pick('secrets'),'folio-row','dot');
      side.append(el('p','folio-page-note','每件旧物增加 2 点体力上限。饭桌旁还会有人记得它。'));
      for (const i of a.memories) {
        const [title,who,line] = keepsakes[i];
        const memory = el('div','folio-memory');
        memory.append(el('strong','',title+' · '+who),el('p','',line));
        side.append(memory);
      }
      side.append(el('p','folio-page-note','这一桌，摆了 '+tableSetting(a)+' 段路上的故事。'));
    }
  }

  function render() {
    for (const [i,[key]] of pages.entries()) {
      nav[i].classList.toggle('active',tab === key);
      nav[i].setAttribute('aria-pressed',String(tab === key));
    }
    side.dataset.page = tab;
    side.replaceChildren();
    if (tab === 'map') routePage();
    if (tab === 'recall') recallPage();
    if (tab === 'stamps') notebook();
    if (tab === 'play') {
      if (selectedActivity) playDetail(selectedActivity);
      else playMenu();
    }
    side.scrollTop = 0;
    const shown = selectedActivity?.links.filter(link => link.pet === undefined) ??
      (tab === 'play' && !navigatingActivity && near ? [near.link] : []);
    draw(shown.filter(link => s.world.places.has(link.id)).map(link => link.id));
  }
  render();
}


export function finishPanel(ui:Interface,meal:boolean){
  const s=ui.sim,a=s.save.supper,body=by('panelBody');
  const seconds=Math.floor(s.playedSeconds);
  by('panelTitle').textContent=meal?'第五只碗':'警钟停下的那一刻';
  body.innerHTML='<main class="win outro"><span></span><h3></h3><p></p><strong></strong><p></p><button class="primary"></button></main>';
  body.querySelector('span')!.textContent=meal?'奶家物语 · 饭铃节':'石鼓守卫';
  body.querySelector('h3')!.textContent=meal?'五只碗，都洗好啦。':'“还有一只空碗吗？”';
  const paragraphs=body.querySelectorAll('p');
  paragraphs[0].textContent=meal?
    a.memories.length===8?'石鼓把八样旧物排在桌上。原来大家都记得那晚的事。他把最大的碗端起来，轻轻碰了碰四只小碗。':'第二天清早，饭桌长了一截。桌边多了一张好大的凳子。往后再响饭铃，山里总会多答一声。':
    '最后一道鼓印散去，石鼓终于听清了四个孩子的声音。那晚，他用大碗把你们送上岸。碗磕碎了，他一直没敢下山。';
  body.querySelector('strong')!.textContent=meal?'木匣 '+s.save.opened.length+' / 6　留声石环 '+a.memories.length+' / 8　汤摊 '+a.rest.length+' / 8':'走到古钟下，敲一声饭铃，请他一起回家。';
  paragraphs[1].textContent='行旅 '+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒'+(meal?'　路上的故事 '+tableSetting(a)+' / 11':'');
  const done=body.querySelector('button')!;
  done.textContent=meal?'继续逛逛山谷':'去敲饭铃';
  done.onclick=()=>{ui.panel('');if(!meal)s.target='bell';};
}
