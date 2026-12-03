// MARROW game logic: state, items, puzzles, hints, achievements and saving.
// It knows nothing about three.js or the DOM; it talks to the outside through `api`.

export const ITEMS = {
  matches: { name: 'Matches', desc: 'A worn box of matches from the coat pocket. Three left.', icon: 'matches' },
  photoA: { name: 'Torn photograph', desc: 'The left half of a photograph: a man in a stag skull mask beside a music box.', icon: 'photo' },
  photoB: { name: 'Torn photograph', desc: 'The right half: a woman in a pale moth mask. Something is drawn on the back.', icon: 'photo' },
  photo: { name: 'Photograph', desc: '"Elias & V., summer 1931." On the back, five small drawings in a row: moth, moon, eye, star, moth.', icon: 'photo' },
  gear: { name: 'Brass gear', desc: 'A small brass gear with twelve teeth. It smells of clock oil.', icon: 'gear' },
  magnifier: { name: 'Magnifying glass', desc: 'An old reading glass with a brass rim.', icon: 'magnifier' },
  crank: { name: 'Little crank', desc: 'A tiny crank handle. It would fit a music box.', icon: 'crank' },
  key: { name: 'Brass key', desc: 'Heavy and cold, with a moth engraved on the bow.', icon: 'key' },
  seal: { name: 'Moth seal', desc: 'A golden moth with folded wings. It matches the hollow above the door.', icon: 'seal' },
};

export const ACHIEVEMENTS = {
  escaped: { name: 'Out of Time', desc: 'Escape the Clock Room.' },
  lemon: { name: 'Lemon and Flame', desc: 'Read the hidden letter.' },
  clockwork: { name: 'Clockwork', desc: 'Make the old clock run again.' },
  melody: { name: 'Our Song', desc: 'Play the melody on the music box.' },
  collector: { name: 'Moth Collector', desc: 'Find all three hidden moths.' },
  unaided: { name: 'Unaided', desc: 'Escape without using a hint.' },
  swift: { name: 'Swift Hands', desc: 'Escape in under 12 minutes.' },
  secret: { name: 'Behind the Mask', desc: 'See the secret ending.' },
};

export const BOOK_ANSWER = ['spring', 'summer', 'autumn', 'winter'];
export const CODE_ANSWER = '0317';
export const CLOCK_ANSWER = { h: 9, m: 45 };
export const SYMBOLS = ['moon', 'star', 'moth', 'key', 'eye'];
export const MELODY = [2, 0, 4, 1, 2]; // moth, moon, eye, star, moth

const SAVE = 'marrow.save.v1';
const ACH = 'marrow.ach.v1';

export function freshState() {
  return {
    v: 1,
    inv: [],
    sel: null,
    flags: {},
    books: ['autumn', 'winter', 'spring', 'summer'],
    clock: { h: 3, m: 17 },
    moths: { coat: false, portrait: false, window: false },
    hints: 0,
    played: 0, // seconds
    journal: [],
    ended: null,
  };
}

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play without saving */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export const hasSave = () => !!store.get(SAVE)?.v && !store.get(SAVE)?.ended;
export const loadAchievements = () => store.get(ACH) || {};

export function createGame(api) {
  let s = freshState();
  const ach = loadAchievements();
  const F = () => s.flags;

  const save = () => store.set(SAVE, s);
  const has = (id) => s.inv.includes(id);
  const give = (id, from) => {
    if (has(id)) return;
    s.inv.push(id);
    api.gave(id, from);
    api.sfx('pickup');
  };
  const take = (id) => {
    s.inv = s.inv.filter((x) => x !== id);
    if (s.sel === id) s.sel = null;
  };
  const note = (key, title, text) => {
    if (s.journal.some((j) => j.key === key)) return;
    s.journal.push({ key, title, text });
    api.journalUpdated();
  };
  const unlock = (id) => {
    if (ach[id]) return;
    ach[id] = Date.now();
    store.set(ACH, ach);
    api.achievement(id);
  };
  const say = (t) => api.say(t);
  const done = () => { api.sync(s); save(); };

  const actions = {
    // ---------- south wall
    coat() { api.zoom('coat'); },
    coatPocket() {
      if (!F().pocket) {
        F().pocket = true;
        give('matches');
        give('photoA');
        say('In the pocket: a box of matches and half of a torn photograph.');
      } else say('The pocket is empty now.');
    },
    coatLining() {
      if (!s.moths.coat) {
        s.moths.coat = true;
        api.moth('coat');
        say('Something stitched into the red lining... a tiny golden moth. (1 of 3)');
      } else say('Just the torn lining.');
    },
    door() {
      if (s.sel === 'key' && !F().unlocked) {
        F().unlocked = true;
        take('key');
        api.sfx('unlock');
        say('The key turns with a heavy click. The door still will not move. The moth-shaped hollow above it is empty.');
      } else if (s.sel === 'seal' && !F().sealed) {
        F().sealed = true;
        take('seal');
        api.sfx('unlock');
        say('The moth settles into the hollow, and its wings slowly open.');
      } else if (F().unlocked && F().sealed) {
        // fall through to the ending check below
      } else if (s.sel) {
        api.sfx('denied');
        say('That does not fit here.');
        return done();
      } else {
        say(!F().unlocked && !F().sealed ? 'Locked. A brass keyhole below, and a moth-shaped hollow above.' : !F().unlocked ? 'Sealed by the moth, but still locked. It needs a key.' : 'Unlocked, but the moth-shaped hollow above is still empty.');
      }
      if (F().unlocked && F().sealed && !s.ended) {
        const all = s.moths.coat && s.moths.portrait && s.moths.window;
        s.ended = all ? 'secret' : 'normal';
        unlock('escaped');
        if (!s.hints) unlock('unaided');
        if (s.played < 12 * 60) unlock('swift');
        if (all) unlock('secret');
        done();
        api.end(s.ended, { ...s });
        store.del(SAVE);
        return;
      }
      done();
    },

    // ---------- east wall
    candle() {
      if (F().candleLit) return say('The flame leans toward the window, as if something there is breathing.');
      if (s.sel === 'matches') {
        F().candleLit = true;
        api.sfx('match');
        say('The match flares. Warm light spreads across the desk.');
        return done();
      }
      say(s.sel ? 'That will not light it.' : 'A tall candle in a brass dish. Unlit.');
    },
    letter() {
      api.sfx('paper');
      if (F().candleLit) {
        F().letterRead = true;
        unlock('lemon');
        note('letter', 'The hidden letter', 'Elias, the books keep the order of our year. Begin where the frost ends. V.');
        api.panel('letter', { revealed: true });
      } else api.panel('letter', { revealed: false });
      done();
    },
    drawer() {
      if (F().drawerOpen) {
        if (!F().drawerEmpty) return actions.drawerMagnifier();
        return say('An empty drawer lined with green felt.');
      }
      api.panel('code');
    },
    drawerMagnifier() {
      if (!F().drawerOpen) return actions.drawer();
      if (!has('magnifier') && !F().magnifierTaken) { F().magnifierTaken = true; give('magnifier'); }
      if (!F().crankTaken) { F().crankTaken = true; give('crank'); }
      F().drawerEmpty = true;
      say('A magnifying glass and a tiny crank handle.');
      done();
    },
    drawerCrank() { actions.drawerMagnifier(); },
    calendar() {
      note('calendar', 'Calendar', 'October 1931. The 12th is circled in red: "the hour it all stopped..." The old clock stopped at 3:17.');
      api.panel('calendar');
    },

    // ---------- north wall
    clock() {
      if (!F().gearPlaced) {
        if (s.sel === 'gear') {
          F().gearPlaced = true;
          take('gear');
          unlock('clockwork');
          api.sfx('solve');
          say('The gear slips into place. The pendulum stirs, and the clock starts to tick.');
          return done();
        }
        return say(s.sel ? 'That does not belong in a clock.' : 'The clock stopped at 3:17. Behind the face, a gear is missing.');
      }
      if (F().clockSolved) {
        if (!F().keyTaken || !F().photoBTaken) return actions.clockKey();
        return say('Tick... tock... The clock keeps time again.');
      }
      api.panel('clock');
    },
    clockDoor() {
      if (!F().clockSolved) return actions.clock();
      actions.clockKey();
    },
    clockKey() {
      if (!F().clockSolved) return actions.clock();
      if (!F().keyTaken) { F().keyTaken = true; give('key'); }
      if (!F().photoBTaken) { F().photoBTaken = true; give('photoB'); }
      say('Inside the case: a brass key and the other half of the photograph.');
      done();
    },
    clockPhoto() { actions.clockKey(); },
    portrait() {
      if (s.sel === 'magnifier') {
        F().watchSeen = true;
        note('watch', 'The pocket watch', 'In the portrait, Elias holds a pocket watch. Under the glass it reads a quarter to ten: 9:45.');
        say('Through the glass: the painted pocket watch reads a quarter to ten. And something glints in the top corner of the frame.');
        return done();
      }
      say('"Elias Marrow, clockmaker, 1931." A stag skull hides his face. He holds a pocket watch, too small to read from here.');
    },
    portraitCorner() {
      if (!F().watchSeen) return actions.portrait();
      if (!s.moths.portrait) {
        s.moths.portrait = true;
        api.moth('portrait');
        say('Pinned in the gilding: a tiny golden moth. (2 of 3)');
        return done();
      }
      say('Only gilding now.');
    },

    // ---------- west wall
    window() {
      if (!F().fogCleared) return api.panel('window');
      say('The moon over the dead trees. Somewhere out there, a moth taps on the glass.');
    },
    windowMoth() {
      if (!F().fogCleared) return actions.window();
      if (!s.moths.window) {
        s.moths.window = true;
        api.moth('window');
        say('On the sill, under the drawing: a tiny golden moth. (3 of 3)');
        return done();
      }
    },
    musicbox() {
      if (F().musicSolved) {
        if (!F().sealTaken) return actions.musicSeal();
        return say('The music box hums the last note of the song.');
      }
      if (!F().crankPlaced) {
        if (s.sel === 'crank') {
          F().crankPlaced = true;
          take('crank');
          api.sfx('click');
          say('The crank fits. Five small keys rise from the lid, each with a symbol.');
          done();
          return api.panel('music');
        }
        return say(s.sel ? 'That does not fit.' : 'A music box with a moth on the lid. The crank is missing.');
      }
      api.panel('music');
    },
    musicSeal() {
      if (!F().musicSolved) return actions.musicbox();
      if (!F().sealTaken) {
        F().sealTaken = true;
        give('seal');
        say('Resting on red velvet: a golden moth seal.');
        done();
      }
    },
    book(season) {
      api.bookPick(season);
    },
    gear() {
      if (!F().booksSolved) return;
      if (!F().gearTaken) {
        F().gearTaken = true;
        give('gear');
        say('A small brass gear, hidden behind the books.');
        done();
      }
    },
  };

  return {
    get state() { return s; },
    get achievements() { return ach; },
    newGame() { s = freshState(); store.del(SAVE); api.sync(s); },
    load() { const d = store.get(SAVE); if (d?.v) s = { ...freshState(), ...d }; api.sync(s); },
    save,
    tick(dt) { if (!s.ended) s.played += dt; },
    select(id) { s.sel = s.sel === id ? null : id; api.sync(s); },
    interact(hit, arg) {
      const fn = actions[hit];
      if (!fn) return;
      if (s.sel && !s.inv.includes(s.sel)) s.sel = null; // only items you carry can be used
      fn(arg);
    },
    combine(a, b) {
      const pair = [a, b].sort().join('+');
      if (pair === 'photoA+photoB') {
        take('photoA');
        take('photoB');
        s.inv.push('photo');
        note('photo', 'The photograph', 'Elias and V., summer 1931. On the back: moth, moon, eye, star, moth.');
        api.sfx('solve');
        say('The two halves fit together: Elias and V., summer 1931. Something is drawn on the back.');
        done();
        return true;
      }
      return false;
    },
    swapBooks(i, j) {
      const b = s.books;
      [b[i], b[j]] = [b[j], b[i]];
      if (!F().booksSolved && b.join() === BOOK_ANSWER.join()) {
        F().booksSolved = true;
        api.sfx('solve');
        say('A soft click. A panel behind the books slides open.');
      }
      done();
    },
    tryCode(code) {
      if (code === CODE_ANSWER) {
        F().drawerOpen = true;
        api.sfx('unlock');
        say('The lock gives way. The drawer slides open.');
        done();
        return true;
      }
      api.sfx('denied');
      return false;
    },
    setClock(dh, dm) {
      const c = s.clock;
      if (dh) c.h = ((c.h - 1 + dh + 12) % 12) + 1;
      if (dm) c.m = (Math.round(c.m / 5) * 5 + dm * 5 + 60) % 60;
      api.sfx('tick');
      if (!F().clockSolved && c.h === CLOCK_ANSWER.h && c.m === CLOCK_ANSWER.m) {
        F().clockSolved = true;
        api.sfx('chime');
        say('Three deep chimes. The little door at the bottom of the case swings open.');
      }
      done();
    },
    playNote(i) {
      s._seq = [...(s._seq || []), i].slice(-MELODY.length);
      if (!F().musicSolved && s._seq.join() === MELODY.join()) {
        F().musicSolved = true;
        unlock('melody');
        say('The melody comes back to you. The lid lifts slowly.');
        done();
        return true;
      }
      return false;
    },
    clearFog() {
      if (F().fogCleared) return;
      F().fogCleared = true;
      note('window', 'The window', 'Someone once drew on the fogged glass: a moth, and the words "she waits beyond the door".');
      say('Under the fog, an old drawing: a moth, and the words "she waits beyond the door".');
      done();
    },
    mothFound() {
      if (s.moths.coat && s.moths.portrait && s.moths.window) unlock('collector');
    },
    hint() {
      s.hints++;
      const f = F();
      let h;
      if (!f.pocket) h = 'Coats often keep things in their pockets. Look at the south wall.';
      else if (!f.candleLit) h = 'The candle on the desk is unlit. You have matches.';
      else if (!f.letterRead) h = 'Now that there is light, read the letter on the desk again.';
      else if (!f.booksSolved) h = 'The letter talks about the order of the year. The coloured books on the west wall look like seasons.';
      else if (!f.gearTaken) h = 'Something was hidden behind the books. Take it.';
      else if (!f.gearPlaced) h = 'A gear is missing from the old clock on the north wall.';
      else if (!f.drawerOpen) h = 'The desk drawer has a four-digit lock. The calendar mentions the hour everything stopped.';
      else if (!f.drawerEmpty) h = 'Take what is inside the drawer.';
      else if (!f.watchSeen) h = 'The portrait holds a pocket watch that is too small to read. You have a magnifying glass.';
      else if (!f.clockSolved) h = 'Set the old clock to the time on the painted pocket watch.';
      else if (!f.keyTaken) h = 'The little door at the bottom of the clock is open now.';
      else if (!has('photo') && !f.musicSolved) h = 'You have two halves of a photograph. Select one and tap the other to join them.';
      else if (!f.crankPlaced) h = 'The music box on the window sill needs its crank.';
      else if (!f.musicSolved) h = 'The back of the photograph shows a sequence of symbols. Play them on the music box.';
      else if (!f.sealTaken) h = 'Take what the music box revealed.';
      else h = 'The door needs two things: the brass key and the moth seal.';
      say(h);
      save();
      return h;
    },
  };
}
