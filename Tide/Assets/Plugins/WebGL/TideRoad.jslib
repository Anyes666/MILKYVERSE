mergeInto(LibraryManager.library, {
  TideOpenLegacy: function(slot,ptr) {
    if (slot < 1 || slot > 3 || !ptr) return 0;
    var key = 'milk.tide.link.' + slot;
    try {
      var payload = UTF8ToString(ptr);
      if (payload.length > 512 || JSON.parse(payload).slot !== slot) return 0;
      window.sessionStorage.setItem(key, JSON.stringify({payload:payload,phase:'enter',at:Date.now()}));
      window.location.replace(new URL('../adventure.html?journey=' + slot + '&legacy=1', window.location.href).href);
      return 1;
    } catch (_) {
      try { window.sessionStorage.removeItem(key); } catch (ignored) {}
      return 0;
    }
  },
  TideReturnedSite: function(slot) {
    if (slot < 1 || slot > 3) return 0;
    try {
      var key = 'milk.tide.link.' + slot;
      var record = JSON.parse(window.sessionStorage.getItem(key));
      if (!record || record.phase !== 'return' || record.payload.length > 512 ||
          JSON.parse(record.payload).slot !== slot || !(Math.abs(Date.now()-record.at) < 600000)) return 0;
      var payload = record.payload;
      if (record.party && Array.isArray(record.party.order) && record.party.order.length <= 4 &&
          JSON.stringify(record.party).length <= 180) {
        var site = JSON.parse(payload);
        site.party = {order:record.party.order,active:record.party.active};
        payload = JSON.stringify(site);
      }
      var bytes = lengthBytesUTF8(payload) + 1;
      var ptr = _malloc(bytes);
      if (!ptr) return 0;
      stringToUTF8(payload, ptr, bytes);
      window.sessionStorage.removeItem(key);
      return ptr;
    } catch (_) { return 0; }
  },
  TideWest: function(slot) {
    var n = slot === 2 || slot === 3 ? slot : 1;
    window.location.replace(new URL('../adventure.html?journey=' + n + '&fromPier=1', window.location.href).href);
  },
  TideConsumeRoad: function() {
    var url = new URL(window.location.href);
    var query = url.search.slice(1).split('&').filter(function(field) {
      return field && !new URLSearchParams(field).has('road');
    });
    try { window.history.replaceState(window.history.state, '', url.pathname + (query.length ? '?' + query.join('&') : '') + url.hash); }
    catch (_) { /* The game remains available in this page. */ }
  },
  TideRememberJourney: function(slot) {
    if (slot !== 1 && slot !== 2 && slot !== 3) return;
    // An explicit journey in the launch URL takes priority over preferences
    // on refresh. Preserve the rest of the query, including its encoding.
    try {
      var url = new URL(window.location.href);
      var fields = url.search.slice(1).split('&').filter(function(field) {
        return field && !new URLSearchParams(field).has('journey');
      });
      fields.push('journey=' + slot);
      var search = '?' + fields.join('&');
      var selected = url.searchParams.getAll('journey');
      if (selected.length !== 1 || selected[0] !== String(slot))
        window.history.replaceState(window.history.state, '', url.pathname + search + url.hash);
    } catch (_) { /* Preferences remain available when history is disabled. */ }
    try { window.localStorage.setItem('echo-valley.journey', String(slot)); }
    catch (_) { /* Local preferences can be disabled independently of the game. */ }
  }
});
