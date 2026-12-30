// A real browser input lets the OS compose Chinese text and handles paste,
// selection and deletion. Unity owns the query and all navigation decisions.
mergeInto(LibraryManager.library, {
  TideOpenMapText: function(ptr) {
    var old = Module['tideMapBox'];
    if (old) old.remove();
    var canvas = Module['canvas'] || document.querySelector('canvas');
    var parent = document.fullscreenElement || document.body;
    if (parent === canvas) return 0;
    var box = document.createElement('input');
    box.id = 'tide-map-text';
    box.type = 'text';
    box.maxLength = 24;
    box.spellcheck = false;
    box.autocomplete = 'off';
    box.setAttribute('aria-label','搜索地点、分区或站号');
    box.placeholder = '搜索地点、分区或站号';
    box.value = ptr ? UTF8ToString(ptr) : '';
    box.style.cssText = 'box-sizing:border-box;position:fixed;z-index:30;border:2px solid #ffdd98;' +
      'text-align:center;padding:0 12px;outline:none;border-radius:999px;color:#ffefd7;background:#153e46;' +
      'font-family:"Microsoft YaHei","PingFang SC",sans-serif;caret-color:#ffdd98';
    box.addEventListener('compositionstart',function() {box._tideIME = true;});
    box.addEventListener('compositionend',function() {box._tideIME = false;});
    box.addEventListener('blur',function() {box._tideDone = true;});
    var key = function(e) {
      e.stopPropagation();
      if (e.type === 'keydown' && !box._tideIME && !e.isComposing && e.keyCode !== 229 &&
          (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        box.blur();
      }
    };
    box.addEventListener('keydown',key);
    box.addEventListener('keypress',key);
    box.addEventListener('keyup',key);
    parent.appendChild(box);
    Module['tideMapBox'] = box;
    box.focus({preventScroll:true});
    return 1;
  },
  TideReadMapText: function(x,y,w,h) {
    var box = Module['tideMapBox'];
    if (!box) return 0;
    var canvas = Module['canvas'] || document.querySelector('canvas');
    var a = canvas.getBoundingClientRect();
    var style = box.style;
    var rect = [a.left+x*a.width, a.top+y*a.height, w*a.width, h*a.height];
    var stamp = rect.join(',');
    if (stamp !== box._tideStamp) {
      box._tideStamp = stamp;
      style.left = rect[0]+'px';
      style.top = rect[1]+'px';
      style.width = rect[2]+'px';
      style.height = rect[3]+'px';
      style.fontSize = Math.max(14,rect[3]*0.376)+'px';
    }
    if (box._tideIME && !box._tideDone) return 0;
    var data = (box._tideDone ? '1' : '0') + box.value;
    if (box._tideLast === data) return 0;
    box._tideLast = data;
    var size = lengthBytesUTF8(data)+1;
    var ptr = _malloc(size);
    if (ptr) stringToUTF8(data,ptr,size);
    return ptr;
  },
  TideCloseMapText: function() {
    var box = Module['tideMapBox'];
    if (!box) return;
    var focus = document.activeElement;
    box.remove();
    Module['tideMapBox'] = null;
    var canvas = Module['canvas'] || document.querySelector('canvas');
    if (canvas && (focus === box || focus === document.body)) canvas.focus({preventScroll:true});
  }
});
