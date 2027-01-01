mergeInto(LibraryManager.library, {
  TideRememberJourney: function(slot) {
    if (slot !== 1 && slot !== 2 && slot !== 3) return;
    // A slot is the only launch state carried forward. Old page and test
    // bookmarks must never survive a refresh or a change of slot.
    try {
      var url = new URL(window.location.href);
      var search = '?journey=' + slot;
      if (url.search !== search || url.hash)
        window.history.replaceState(window.history.state, '', url.pathname + search);
    } catch (_) { /* Preferences remain available when history is disabled. */ }
    try { window.localStorage.setItem('echo-valley.journey', String(slot)); }
    catch (_) { /* Local preferences can be disabled independently of the game. */ }
  }
});
