mergeInto(LibraryManager.library, {
  TideCanvasDensity: function() {
    var c = Module.canvas;
    if (!c || !c.getBoundingClientRect) return 1;
    var b = c.getBoundingClientRect();
    return b.width > 1 && b.height > 1 ? Math.max(c.width / b.width, c.height / b.height) : 1;
  },
  TideCanWrite: function() {
    return window.tideWriteAccess === true ? 1 : 0;
  }
});