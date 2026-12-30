'use strict';

(() => {
  const preference = 'echo-valley.journey';
  const audioPreference = 'echo-valley.audio';
  const database = 'milkwa.echo-valley.v1';
  const query = new URLSearchParams(location.search);
  let explicit = validSlot(query.get('journey'));
  let selected = explicit || validSlot(stored(preference)) || '1';
  let reading = false;

  const dialog = document.getElementById('journeys');
  const open = document.getElementById('open-journeys');
  const begin = document.getElementById('begin');
  const label = document.getElementById('begin-label');
  const current = document.getElementById('journey-current');
  const sound = document.getElementById('title-sound');
  const list = document.getElementById('journey-list');
  const template = document.getElementById('journey-card');

  // This page is built as a standalone script. Keep the IDs aligned with characters.ts.
  const recruits = [
    'mouse', 'egg', 'aban', 'ember', 'brook', 'gale', 'moss', 'volt', 'frost', 'dune', 'luna',
    'sunny', 'eve', 'verna', 'peach', 'aster', 'shiori', 'mio', 'milu', 'serenna'
  ];
  const slots = ['一', '二', '三'].map((number, index) => {
    const id = String(index + 1);
    const title = '旅程' + number;
    const item = template.content.firstElementChild.cloneNode(true);
    const card = item.firstElementChild;
    card.dataset.journey = id;
    card.querySelector('.journey-name').textContent = title;
    card.addEventListener('click', () => choose(id));
    list.appendChild(item);
    return {
      id, title, card,
      database: index ? database + '.journey' + id : database,
      result: { kind: 'pending' }
    };
  });

  begin.addEventListener('click', () => remember(preference, selected));
  open.hidden = typeof dialog.showModal !== 'function';
  open.addEventListener('click', () => {
    dialog.showModal();
    refresh();
  });
  sound.hidden = false;
  sound.addEventListener('click', () => {
    const next = sound.getAttribute('aria-pressed') === 'true' ? 'off' : 'on';
    if (remember(audioPreference, next)) renderSound();
    else sound.disabled = true;
  });
  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) syncSelection();
    if (event.key === audioPreference || event.key === null) renderSound();
    if (event.key === null || /^echo-valley.(place|gust|outings).v1./.test(event.key)) render();
  });
  window.addEventListener('focus', sync);
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

  render();
  renderSound();
  refresh();

  function validSlot(value) {
    return value === '1' || value === '2' || value === '3' ? value : null;
  }

  function stored(key) {
    try { return localStorage.getItem(key); }
    catch { return undefined; }
  }

  function remember(key, value) {
    try { localStorage.setItem(key, value); return true; }
    catch { return false; }
  }

  function syncSelection() {
    selected = explicit || validSlot(stored(preference)) || selected;
    render();
  }

  function sync() {
    syncSelection();
    renderSound();
    refresh();
  }

  function choose(id) {
    selected = id;
    const remembered = remember(preference, id);
    if (explicit || !remembered) {
      // Explicit links keep their precedence after reload, including when storage is unavailable.
      explicit = id;
      history.replaceState(history.state, '', location.pathname + travelQuery(id, true) + location.hash);
    }
    dialog.close();
    render();
    begin.focus();
  }

  function travelQuery(id, keepFirst) {
    const entryParameters = ['event', 'trial', 'view', 'slot'];
    let hasJourney = false;
    const fields = location.search.slice(1).split('&').filter(field => {
      if (!field) return false;
      const parameter = new URLSearchParams(field);
      if (entryParameters.some(key => parameter.has(key))) return false;
      if (!parameter.has('journey')) return true;
      if (hasJourney || parameter.get('journey') !== id) return false;
      hasJourney = true;
      return true;
    });
    if (!hasJourney && (id !== '1' || keepFirst)) fields.push('journey=' + id);
    return fields.length ? '?' + fields.join('&') : '';
  }

  async function refresh() {
    if (reading) return;
    reading = true;
    await Promise.all(slots.map(async slot => {
      slot.result = await inspect(slot.database);
      renderSlot(slot);
    }));
    reading = false;
  }

  function inspect(name) {
    return new Promise(resolve => {
      const unavailable = { kind: 'unavailable' };
      let finished = false;
      const timeout = setTimeout(() => finish(unavailable), 2000);
      function finish(result) {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        resolve(result);
      }

      let request;
      try { request = indexedDB.open(name); }
      catch { finish(unavailable); return; }
      request.onblocked = request.onerror = () => finish(unavailable);
      request.onupgradeneeded = () => {
        request.transaction.abort();
        finish({ kind: 'empty' });
      };
      request.onsuccess = () => {
        const db = request.result;
        try {
          if (!finished) {
            const transaction = db.transaction('adventure', 'readonly');
            const read = transaction.objectStore('adventure').get('main');
            transaction.onabort = read.onerror = () => finish(unavailable);
            read.onsuccess = () => finish(summarize(read.result));
          }
        } catch { finish(unavailable); }
        finally { db.close(); }
      };
    });
  }

  function summarize(record) {
    if (record === undefined) return { kind: 'empty' };
    if (!record || typeof record !== 'object' || Array.isArray(record) || record.version !== 1) {
      return { kind: 'unavailable' };
    }
    const stones = Array.isArray(record.stones) ? record.stones : [];
    const stoneCount = ['crag', 'grove', 'wind'].filter(id => stones.includes(id)).length;
    const won = record.won === true;
    const dinner = won && record.supper?.invited === true && record.supper.dinner === true;
    let companions;
    if (record.party) {
      const unlocked = Array.isArray(record.party.unlocked) ? record.party.unlocked : [];
      companions = 1 + recruits.filter(id => unlocked.includes(id)).length;
    } else {
      const mouse = won || (Array.isArray(record.opened) && record.opened.includes('chest0')) || stones.length > 0;
      const egg = won || stones.includes('crag');
      const aban = won || (egg && stones.includes('grove'));
      companions = 1 + Number(mouse) + Number(egg) + Number(aban);
    }
    const pages=record.voyage?.pages||{};
    const finished=dinner&&!!pages[48]?.reply;
    const marks=Object.values(pages).flatMap(p=>Array.isArray(p?.result)?p.result:[]);
    if(record.voyage?.pendingDoor?.mark)marks.push(record.voyage.pendingDoor.mark);
    const steps=marks.reduce((n,p)=>n+(Number.isSafeInteger(p?.frames)&&p.frames>0?p.frames:0),0);
    const answers=Object.values(pages).filter(p=>p?.reply).length;
    return {
      kind: 'saved', seconds: Number.isFinite(record.seconds)?record.seconds+steps/60:record.seconds, stoneCount, companions, complete: finished,
      status: finished ? '全程已完成' : won&&!dinner ? '钟庭获胜，待团聚' : answers||marks.length ? '已回信 '+answers+' / 48' : '旅途中'
    };
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '未记录';
    const minutes = Math.floor(seconds / 60);
    if (minutes >= 60) return Math.floor(minutes / 60) + ' 小时 ' + minutes % 60 + ' 分';
    if (minutes > 0) return minutes + ' 分 ' + Math.floor(seconds % 60) + ' 秒';
    if (seconds > 0 && seconds < 1) return '不足 1 秒';
    return Math.floor(seconds) + ' 秒';
  }

  function legacyProgress(name) {
    // Older side stories could leave progress before their first adventure journal write.
    function album(kind) {
      try { return JSON.parse(stored('echo-valley.' + kind + '.v1.' + name)); }
      catch { return null; }
    }
    const bookmark = album('place');
    if (['voyage', 'rain', 'breeze'].includes(bookmark?.place)
        && Number.isInteger(bookmark.show) && bookmark.show >= 1 && bookmark.show <= 9) return true;
    const gifts = album('gust');
    for (let i = 0; i < 18; i++) {
      const mark = gifts?.[i];
      if (mark && Number.isInteger(mark.stars) && mark.stars >= 1 && mark.stars <= 3
          && Number.isInteger(mark.score) && mark.score >= 0 && mark.score < 10000) return true;
    }
    const outings = album('outings');
    return recruits.slice(-9).some(id => outings?.[id] === 1 || outings?.[id] === 2);
  }

  function render() {
    for (const slot of slots) renderSlot(slot);
  }

  function renderSlot(slot) {
    const result = slot.result;
    const hasJournal = result.kind === 'saved';
    const kind = result.kind === 'empty' && legacyProgress(slot.database) ? 'saved' : result.kind;
    const card = slot.card;
    card.dataset.state = kind;
    card.dataset.complete = String(Boolean(result.complete));
    card.setAttribute('aria-current', String(slot.id === selected));
    card.querySelector('.journey-status').textContent = hasJournal ? result.status
      : { saved: '已有游玩记录', empty: '尚未出发', pending: '正在读取', unavailable: '暂时无法读取' }[kind];
    card.querySelector('.journey-progress').hidden = !hasJournal;
    if (hasJournal) {
      card.querySelector('.journey-time').textContent = formatTime(result.seconds);
      card.querySelector('.journey-stones').textContent = result.stoneCount + ' / 3';
      card.querySelector('.journey-party').textContent = result.companions + ' / ' + (recruits.length + 1);
    }
    if (slot.id === selected) {
      begin.href = 'adventure.html' + travelQuery(slot.id, false) + location.hash;
      label.textContent = kind === 'saved' ? '继续旅程' : '进入山谷';
      if (current.textContent !== slot.title) current.textContent = slot.title;
    }
  }

  function renderSound() {
    const value = stored(audioPreference);
    sound.disabled = value === undefined;
    sound.setAttribute('aria-pressed', String(value !== 'off'));
  }
})();
