mergeInto(LibraryManager.library, {
  TideArchiveBegin: function(slot, request) {
    // Shared offline reader. The Android TextAsset is generated verbatim by
    // valley/tests/tide-archive.test.ts. No navigation or database upgrades.
    function inspect(slot, done) {
      var closed = false, timer = setTimeout(function() { finish('busy'); }, 5000);
      function finish(value) {
        if (!closed) { closed = true; clearTimeout(timer); done(value); }
      }
      function check(ok) { if (!ok) throw Error('archive'); }
      function number(n, max) {
        check(Number.isSafeInteger(n) && n >= 0 && n <= max);
        return n;
      }
      function record(o) { check(o && Object.getPrototypeOf(o) === Object.prototype); return o; }
      function distinct(values, allowed) {
        check(Array.isArray(values) && values.length <= allowed.length);
        for (var i=0;i<values.length;i++)
          check(allowed.indexOf(values[i]) >= 0 && values.indexOf(values[i]) === i);
        return values;
      }
      var name='milkwa.echo-valley.v1'+(slot===1?'':'.journey'+slot);
      function project(raw) {
        if (raw === undefined) return 'empty';
        check(record(raw).version === 1 && raw.mapRevision === 2);
        var ids = 'frog mouse egg aban ember brook gale moss volt frost dune luna sunny eve verna peach aster shiori mio milu serenna'.split(' ');
        var unlocked=distinct(record(raw.party).unlocked,ids);
        check(unlocked.indexOf('frog') >= 0);
        // Only an absent subsystem predating its release starts empty. A
        // present-but-damaged ledger must never become a fresh set of pulls.
        if (raw.stars===undefined) check(!unlocked.some(function(id) {return ids.indexOf(id)>=12;}));
        if (raw.lantern===undefined) check(!unlocked.some(function(id) {return ids.slice(4,12).indexOf(id)>=0;}));
        var stars=raw.stars===undefined?{choices:{},clears:{},draws:[],prizes:0,threads:[]}:record(raw.stars);
        var v=raw.voyage===undefined?{last:0,pages:{},training:{}}:record(raw.voyage);
        var choices=record(stars.choices), pages=record(v.pages), training=record(v.training);
        var out = { slot:slot, revision:number(raw.revision, Number.MAX_SAFE_INTEGER),
          last:number(v.last,48), legs:[], received:[], pending:[], levels:[], visits:[],
          rainChoices:[], rainClears:0, rainWinners:0, rainPrizes:number(stars.prizes,45000000),
          woven:distinct(stars.threads,ids.slice(12)).length, legacy:[], olderGuests:0,
          sunny:0, supper:0, intro:false, dinner:false, door:false };
        var supper = record(raw.supper), stones = distinct(raw.stones,['crag','grove','wind']);
        check(Array.isArray(raw.opened) && typeof raw.won === 'boolean' && typeof supper.intro === 'boolean' &&
              typeof supper.invited === 'boolean' && typeof supper.dinner === 'boolean');
        check((!raw.won || stones.length === 3) && (!supper.invited || raw.won) && (!supper.dinner || supper.invited));
        out.supper = (raw.opened.indexOf('chest0') >= 0 ? 1 : 0) |
          (stones.indexOf('crag') >= 0 ? 2 : 0) | (stones.indexOf('grove') >= 0 ? 4 : 0) |
          (stones.indexOf('wind') >= 0 ? 8 : 0) | (raw.won ? 16 : 0) | (supper.invited ? 32 : 0);
        out.intro = supper.intro || stones.length > 0;
        out.dinner = supper.dinner;
        var lamp=raw.lantern===undefined?{runs:0,earned:0,draws:[],letters:[]}:record(raw.lantern);
        out.lampRuns=number(lamp.runs,1000000000);
        out.lampTickets=number(lamp.earned,Math.min(1000000000,out.lampRuns*3));
        distinct(raw.opened,['chest0','chest1','chest2','chest3','chest4','chest5']);
        out.lampChests=raw.opened.length-(out.supper&1);
        out.lampInherited=out.lampLetters=0;
        out.lampDraws=distinct(lamp.draws,ids.slice(8,12)).map(function(id) {
          check(unlocked.indexOf(id)>=0);
          return ids.indexOf(id);
        });
        distinct(lamp.letters,ids.slice(4,12)).forEach(function(id) {
          check(unlocked.indexOf(id)>=0);
          out.lampLetters |= 1<<(ids.indexOf(id)-4);
        });
        for (var who=8;who<12;who++) {
          if (unlocked.indexOf(ids[who])>=0 && out.lampDraws.indexOf(who)<0)
            out.lampInherited |= 1<<(who-8);
        }
        // Minimum seconds for each original leg (levels.ts shortest). The
        // conformance test checks every entry, including the short opening.
        var spans = [55,53,30,58,62,38,55,45,
          78,57,71,59,69,77,84,53,
          80,128,84,81,62,92,115,126,
          107,85,116,72,96,74,108,110,
          89,120,74,104,60,88,111,122,
          104,54,108,111,89,72,100,130,
          85,116,92,70,104,84,103,114,
          96,124,78,103,88,85,72,122,
          104,88,62,92,89,76,123,134,
          96,116,96,74,101,60,107,118,
          74,101,104,84,68,96,115,126,
          64,62,116,115,96,97,108,110,
          116,93,123,78,80,64,92,122,
          78,104,64,88,89,96,119,130,
          85,66,96,96,124,127,60,114,
          119,104,84,80,81,112,66,122,
          80,88,112,66,89,76,123,134,
          96,89,120,123,104,54,64,118,
          124,84,54,88,88,89,115,126,
          58,112,115,89,76,100,108,110,
          116,93,80,78,84,107,88,122,
          104,54,81,92,115,72,120,130,
          68,96,66,120,100,101,103,114,
          119,100,108,104,81,62,72,122,
          77,108,68,96,66,96,123,134,
          66,116,100,123,101,80,64,118,
          80,78,104,84,85,115,96,126,
          84,68,116,66,93,123,108,110,
          72,96,124,101,54,88,111,122,
          78,104,88,68,115,92,93,130,
          68,89,96,120,100,78,103,114,
          100,74,84,104,84,85,115,122,
          104,81,88,66,96,119,80,134,
          115,116,93,100,84,84,58,118,
          104,127,77,84,112,72,66,126,
          81,62,116,72,96,104,127,110,
          115,96,104,84,104,81,62,122,
          128,84,81,111,66,92,76,130,
          62,116,96,93,80,104,103,114,
          96,97,78,104,88,68,115,122,
          60,108,111,89,92,100,74,134,
          66,96,120,97,104,60,107,118,
          100,84,84,81,62,116,115,126,
          107,85,72,116,100,74,104,110,
          89,119,100,108,104,58,68,122,
          108,80,64,112,66,115,93,130,
          68,66,89,100,100,127,104,114,
          120,97,104,60,88,62,115,122];
        function mark(m,index) {
          check(number(record(m).stars,3) >= 1 && number(m.frames,5184000) >= spans[index]*60);
          number(m.score,99999);
          check(distinct(m.team,ids).length === 4);
        }
        var phases = [[1],[2,3],[4,5,6],[7,8,9],[10],[11],[12]], count=0;
        for (var n=1;n<=48;n++) {
          var page = pages[n], len=0, reply=0, pending=0;
          if (page !== undefined) {
            count++;
            if ((n-1)%4) check(out.received[n-2]);
            else for (var q=1;q<phases.length;q++) if (phases[q].indexOf((n+3)/4)>=0)
              phases[q-1].forEach(function(c) { check(out.received[c*4-1]); });
            check(Array.isArray(record(page).result));
            len=number(page.result.length,8);
            for (var i=0;i<len;i++) mark(page.result[i],(n-1)*8+i);
            reply=number(page.reply,2);
            if (page.pendingReply !== undefined) { pending=number(page.pendingReply,2); check(pending && !reply); }
            check(len === 8 || (!reply && !pending));
          }
          out.legs.push(len); out.received.push(reply); out.pending.push(pending);
        }
        check(Object.keys(pages).length === count && (!out.last || pages[out.last]));
        var first=pages[1] && pages[1].result[0];
        out.favor=first && first.favor==='soup'?1:first && first.favor==='hand'?2:0;
        // As in MorningBook.refresh, an absent or unreadable keepsake does
        // not invalidate the independently committed adventure snapshot.
        try {
          var text=localStorage.getItem('echo-valley.morning.v1.'+name);
          var morning=text && text.length<=4096 && JSON.parse(text);
          if (morning && morning.well===true) out.visits.push('morning-well=1');
          if (morning && morning.key===true) out.visits.push('morning-key=1');
          if (morning && [1,2,3].indexOf(morning.train)>=0) out.visits.push('morning-train='+morning.train);
        } catch (_) {}
        if (v.pendingDoor !== undefined) {
          check(out.legs[47] === 7);
          mark(record(v.pendingDoor).mark,383);
          number(v.pendingDoor.from,21); number(v.pendingDoor.slot,3); out.door=true;
        }
        if (v.meetings !== undefined) {
          var limits=[0,5,5,6,5,6,7,6,7,6,7,7,8];
          for (var a=1;a<=12;a++) if (record(v.meetings)[a] !== undefined) {
            check(out.received[a*4-1]);
            number(v.meetings[a],limits[a]); out.visits.push('meet-'+a+'=1');
          }
        }
        ids.forEach(function(id,k) {
          var entry=raw.voyage===undefined?{bond:0,rank:0,reply:0}:record(training[id]);
          var stage=number(entry.bond,3), answer=number(entry.reply,2);
          out.levels.push(number(entry.rank,20));
          if (stage >= 2) check(answer);
          if (stage) out.visits.push('bond-'+id+'='+(stage===1?1:answer+(stage===2?1:3)));
          if (k>=4 && k<8 && unlocked.indexOf(id)>=0) out.visits.push('lamp'+(k-4)+'=1');
          if (k>=13 && unlocked.indexOf(id)>=0) out.olderGuests |= 1<<(k-13);
        });
        check(raw.voyage===undefined || Object.keys(training).length===ids.length);
        var episodes=ids.slice(12).concat(['dawn']);
        distinct(Object.keys(choices),episodes);
        distinct(Object.keys(record(stars.clears)),ids.slice(12));
        episodes.forEach(function(id,k) {
          var value=choices[id]===undefined?0:number(choices[id],2);
          if (!k) out.sunny=value;
          else { check(!value || out.sunny); out.rainChoices.push(value); }
          if (k<9) {
            var wins=stars.clears[id]===undefined?0:number(stars.clears[id],1000000);
            if (wins) { out.rainWinners |= 1<<k; out.rainClears += wins; }
          }
        });
        check(!!out.sunny === (unlocked.indexOf('sunny')>=0));
        if (choices.dawn) check(out.rainClears && choices.eve && choices.verna && choices.peach && choices.aster);
        check(Array.isArray(stars.draws) && stars.draws.length<=80);
        var hits=0, misses=0;
        for (var t=0;t<stars.draws.length;t++) {
          var drop=stars.draws[t], key=ids.indexOf(drop);
          check(out.sunny && hits!==255);
          if (key>=13) {
            var bit=1<<(key-13);
            check(!(hits&bit) && (out.olderGuests&bit));
            hits |= bit; misses=0; out.legacy.push(key);
          } else {
            check((drop==='silk'||drop==='gold') && ++misses<10);
            out.legacy.push(drop==='silk'?-1:-2);
          }
        }
        return JSON.stringify(out);
      }
      try {
        check(slot===1 || slot===2 || slot===3);
        var req=indexedDB.open(name);
        req.onblocked=req.onerror=function() { finish('busy'); };
        req.onupgradeneeded=function() { req.transaction.abort(); finish('empty'); };
        req.onsuccess=function() {
          var db=req.result;
          try {
            if (closed) return;
            check(db.version===1);
            var tx=db.transaction('adventure','readonly'), read=tx.objectStore('adventure').get('main');
            tx.onabort=read.onerror=function() { finish('busy'); };
            tx.oncomplete=function() {
              if (closed) return;
              try { finish(project(read.result)); } catch (_) { finish('invalid'); }
            };
          } catch (_) { finish('invalid'); } finally { db.close(); }
        };
      } catch (_) { finish('busy'); }
    }
    Module['tideArchiveRequest']=request;
    Module['tideArchiveResult']=null;
    inspect(slot,function(value) {
      if (Module['tideArchiveRequest']===request) Module['tideArchiveResult']=value;
    });
  },
  TideArchiveTake: function(request) {
    if (Module['tideArchiveRequest']!==request) return 0;
    var value=Module['tideArchiveResult'];
    if (!value) return 0;
    var size=lengthBytesUTF8(value)+1, ptr=_malloc(size);
    if (!ptr) return 0;
    stringToUTF8(value,ptr,size);
    Module['tideArchiveResult']=null;
    return ptr;
  }
});
