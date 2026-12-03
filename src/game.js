// MARROW game logic: two rooms, items, puzzles, diary pages, hidden moths, hints, achievements, saving.
// It knows nothing about three.js or the DOM; it talks to the outside through `api`.

export const ITEMS = {
  matches: { name: 'Matches', desc: 'A worn box of matches from the coat pocket. Still a few left.', icon: 'matches' },
  photoA: { name: 'Torn photograph', desc: 'The left half of a photograph: a man in a stag skull mask beside a music box.', icon: 'photo' },
  photoB: { name: 'Torn photograph', desc: 'The right half: a woman in a pale moth mask. Something is drawn on the back.', icon: 'photo' },
  photo: { name: 'Photograph', desc: '"Elias & V., summer 1931." On the back, five small drawings in a row: moth, moon, eye, star, moth.', icon: 'photo' },
  gear: { name: 'Brass gear', desc: 'A small brass gear with twelve teeth. It smells of clock oil.', icon: 'gear' },
  magnifier: { name: 'Magnifying glass', desc: 'An old reading glass with a brass rim.', icon: 'magnifier' },
  crank: { name: 'Little crank', desc: 'A tiny crank handle. It would fit a music box.', icon: 'crank' },
  key: { name: 'Brass key', desc: 'Heavy and cold, with a moth engraved on the bow.', icon: 'key' },
  seal: { name: 'Moth seal', desc: 'A golden moth with folded wings. It matches the hollow above the door.', icon: 'seal' },
  crystal: { name: 'Prism crystal', desc: 'A clear crystal, warm from the fire. Light splits inside it into thin gold threads.', icon: 'crystal' },
  lens: { name: 'Telescope lens', desc: 'A polished glass lens in a brass ring, engraved "for the stars over the bay".', icon: 'lens' },
  needle: { name: 'Gramophone needle', desc: 'A steel needle in a tiny paper sleeve marked "V.".', icon: 'needle' },
  bookmark: { name: 'Silk bookmark', desc: 'A red silk ribbon. Embroidered on it: "The Unfinished Year".', icon: 'bookmark' },
};

export const PAGES = {
  page1: ['3 June 1931', 'E. finished the music box today. He says every song is a small clock. I laughed and told him clocks are only songs that forgot how to end.'],
  page2: ['19 June', 'I pinned the first evening moth of the summer. Hesperia vesper. E. says I named it after myself. I did not. It named itself, arriving with the dusk, the way I do.'],
  page3: ['2 August', 'The cough again. E. pretends not to hear it. He has started building something in the study and will not let me see. He winds every clock in the house twice a day now.'],
  page4: ['1 October', 'The doctor came. E. stopped speaking for a whole day, then asked me very calmly if a moment could be kept the way you keep a moth: pinned, perfect, never leaving.'],
  page5: ['9 October', 'He showed me the clock. It does not tell time, he says. It holds it. I told him time is not a moth. He kissed my forehead and did not answer.'],
  page6: ['11 October', 'I made him promise: if the clocks ever stop, he must not stay with them. He must open the door and walk on, even if he forgets why.'],
  page7: ['12 October', 'It is almost three. The house is so quiet I can hear every clock agreeing with every other clock. If you are reading this, Elias, you did it. You stopped them.'],
  page8: ['Undated, in a shaking hand', 'You keep coming back to these rooms. Each time you forget a little more. The way out is not a key. It is letting the next minute happen.'],
};

export const ACHIEVEMENTS = {
  lemon: { name: 'Lemon and Flame', desc: 'Read the hidden letter.' },
  clockwork: { name: 'Clockwork', desc: 'Make the old clock run again.' },
  melody: { name: 'Our Song', desc: 'Play the melody on the music box.' },
  archive: { name: 'Into the Archive', desc: 'Leave the Clock Room and reach the Moth Archive.' },
  lights: { name: 'Let There Be Light', desc: 'Light every lamp in the Moth Archive.' },
  starlight: { name: 'Starlight', desc: 'Read the moth constellation through the telescope.' },
  voice: { name: 'Her Voice', desc: 'Hear both sides of the record.' },
  escaped: { name: 'The Next Minute', desc: 'Finish the game.' },
  pages: { name: 'The Whole Story', desc: 'Find all eight diary pages.' },
  collector: { name: 'Moth Collector', desc: 'Find all six hidden golden moths.' },
  unaided: { name: 'Unaided', desc: 'Finish without opening a hint.' },
  swift: { name: 'Swift Hands', desc: 'Finish in under 30 minutes.' },
  secret: { name: 'Behind the Mask', desc: 'See the secret ending.' },
};

export const BOOK_ANSWER = ['spring', 'summer', 'autumn', 'winter'];
export const CODE_ANSWER = '0317';
export const CLOCK_ANSWER = { h: 9, m: 45 };
export const SYMBOLS = ['moon', 'star', 'moth', 'key', 'eye'];
export const MELODY = [2, 0, 4, 1, 2]; // moth, moon, eye, star, moth
export const CABINET_ANSWER = [4, 0, 1, 3]; // eye, moon, star, key (the constellation's I, II, III, IV)
export const TYPE_ANSWER = 'VESPER';
export const BOOK_TITLES = ['A Treatise on Clockwork', 'Moths of the Northern Coast', 'The Unfinished Year', 'Songs Without Endings', 'Lanterns and Their Keepers', 'The Patient Hour', 'Letters Never Sent', 'On Keeping Time'];
export const LIGHTS_START = [false, true, true, false];
export const RECORD_A = [
  'If this record is playing, you found the needle. Good. You always did find small things.',
  'Do you remember the night of the moths? A thousand of them around the lamp, and you said they were stars that had learned to fly.',
  'I am not afraid, Elias. I am only sorry the clocks will go on without me.',
  'Turn me over. I left you something on the other side.',
];
export const RECORD_B = [
  'Side B. For the one who forgets.',
  'When you sit at my typewriter, give me back my name. The evening one. The one the moths gave me.',
];

// hint book key, stored only as a PBKDF2 hash (never the password itself)
export const HINT_KEY = { salt: '0f24e8fe666930c67dccb7c0dc2f81cc', hash: 'd38d0b99c9ef995b3c14968eb01b260a65909a5c259d911aeb14ea77f3b53dce', iter: 150000 };

// Hint book: three levels per section, like a guide that only goes as far as you ask.
export const HINTS = {
  1: [
    { id: 'coat', title: 'The coat', done: (s) => s.flags.pocket, steps: ['Look at the south wall.', 'Coats keep things in their pockets.', 'Zoom in on the coat and tap the pocket flap on the hip.'] },
    { id: 'letter', title: 'The blank letter', done: (s) => s.flags.letterRead, steps: ['The letter on the desk smells of lemon.', 'Lemon-juice ink appears with heat.', 'Use the matches on the candle, then tap the letter again.'] },
    { id: 'books', title: 'The coloured books', done: (s) => s.flags.booksSolved, steps: ['The letter says the books keep "the order of our year".', 'Green, gold, red and blue are spring, summer, autumn and winter. "Begin where the frost ends."', 'Swap the books into: green, gold, red, blue (left to right).'] },
    { id: 'gear', title: 'The stopped clock', done: (s) => s.flags.gearPlaced, steps: ['Something was hidden behind the books.', 'The old clock is missing a part behind its face.', 'Take the brass gear from behind the books, select it and tap the clock.'] },
    { id: 'drawer', title: 'The desk drawer', done: (s) => s.flags.drawerOpen, steps: ['The drawer has four number wheels.', 'The calendar mentions "the hour it all stopped". When did the clock stop?', 'The code is 0 3 1 7 (3:17).'] },
    { id: 'watch', title: 'The portrait', done: (s) => s.flags.watchSeen, steps: ['Elias holds something small in the portrait.', 'It is too small to read with the naked eye.', 'Select the magnifying glass from the drawer and tap the portrait.'] },
    { id: 'clockset', title: 'Setting the clock', done: (s) => s.flags.clockSolved, steps: ['The running clock can be set now.', 'Use the time from the painted pocket watch.', 'Set the clock to 9:45.'] },
    { id: 'photo', title: 'The torn photograph', done: (s) => s.inv.includes('photo') || s.flags.musicSolved, steps: ['You have two halves of something.', 'Select one half, then tap the other in your pockets.', 'Inspect the joined photograph and read the back.'] },
    { id: 'music', title: 'The music box', done: (s) => s.flags.musicSolved, steps: ['The music box on the window sill needs its crank (from the drawer).', 'The back of the photograph shows five symbols.', 'Play: moth, moon, eye, star, moth.'] },
    { id: 'door', title: 'The door', done: (s) => s.room === 2, steps: ['The door has a keyhole and a moth-shaped hollow.', 'The key is in the clock; the moth seal is in the music box.', 'Use the brass key on the door, then the moth seal.'] },
    { id: 'moths1', title: 'Hidden moths (optional)', done: (s) => s.moths.coat && s.moths.portrait && s.moths.window, steps: ['Three golden moths hide in this room.', 'Look closely at the coat, the portrait frame and the window.', 'Coat lining (red strip); portrait top corner after using the magnifier; window sill after wiping the fog.'] },
    { id: 'pages1', title: 'Diary pages (optional)', done: (s) => ['page1', 'page2', 'page3', 'page4'].every((p) => s.pages[p]), steps: ['Four torn pages hide in this room.', 'Check low places and the edges of things.', 'Under the desk, behind the portrait frame, on the clock base, and on the window sill.'] },
  ],
  2: [
    { id: 'lights', title: 'The light switches', done: (s) => s.flags.lightsSolved, steps: ['A brass panel on the east wall glows faintly.', 'Each switch also flips its neighbours.', 'From the starting position, flip switch 2 and then switch 3. All four lamps come on.'] },
    { id: 'fire', title: 'The cold fireplace', done: (s) => s.flags.fireLit, steps: ['The fireplace is laid with logs.', 'You still carry the matches.', 'Use the matches on the fireplace, then look in the ash.'] },
    { id: 'chandelier', title: 'The chandelier', done: (s) => s.flags.prismPlaced, steps: ['The chandelier has an empty slot underneath.', 'Something from the fire splits light.', 'Use the prism crystal on the chandelier.'] },
    { id: 'map', title: 'The map', done: (s) => s.flags.mapOpen, steps: ['Follow the thread of light.', 'The beam lands on one town on the map.', 'Open the map and tap Lantern Bay.'] },
    { id: 'telescope', title: 'The telescope', done: (s) => s.flags.starsSeen, steps: ['The telescope is missing its lens.', 'The map drawer held a lens.', 'Use the lens on the telescope and read the numbered stars.'] },
    { id: 'cabinet', title: 'The curio cabinet', done: (s) => s.flags.cabinetOpen, steps: ['The cabinet lock has four symbol wheels.', 'The constellation numbers its stars I to IV.', 'Set: eye, moon, star, key.'] },
    { id: 'gramophone', title: 'The gramophone', done: (s) => s.flags.sideB, steps: ['The gramophone has no needle.', 'The needle was in the cabinet.', 'Use the needle on the gramophone, listen, then tap it again to turn the record over.'] },
    { id: 'typewriter', title: 'The typewriter', done: (s) => s.flags.typed, steps: ['The paper asks for a name.', '"The evening one. The one the moths gave me." Read the specimen cards in the glass case.', 'Type VESPER.'] },
    { id: 'bookcase', title: 'The bookcase', done: (s) => !!s.ended, steps: ['One of these books is not like the others.', 'The bookmark names a book.', 'Open the bookcase and choose "The Unfinished Year".'] },
    { id: 'moths2', title: 'Hidden moths (optional)', done: (s) => s.moths.hearth && s.moths.horn && s.moths.star, steps: ['Three more golden moths hide here.', 'Check the hearth, the gramophone and the sky.', 'Hearth corner after the fire; under the horn after the record plays; a moth-shaped star in the telescope.'] },
    { id: 'pages2', title: 'Diary pages (optional)', done: (s) => ['page5', 'page6', 'page7', 'page8'].every((p) => s.pages[p]), steps: ['Four more pages finish the story.', 'Two are inside things you open; two are lying in plain sight.', 'In the map drawer, in the cabinet, tucked against the fireplace, and beside the typewriter.'] },
  ],
};

const SAVE = 'marrow.save.v2';
const ACH = 'marrow.ach.v1';
const HINT_UNLOCK = 'marrow.hints.v1';

export function freshState() {
  return {
    v: 2,
    room: 1,
    inv: [],
    sel: null,
    flags: { sconces: true },
    books: ['autumn', 'winter', 'spring', 'summer'],
    clock: { h: 3, m: 17 },
    lights: [...LIGHTS_START],
    moths: { coat: false, portrait: false, window: false, hearth: false, horn: false, star: false },
    pages: { page1: false, page2: false, page3: false, page4: false, page5: false, page6: false, page7: false, page8: false },
    hintLevels: {},
    hints: 0,
    played: 0,
    journal: [],
    ended: null,
  };
}

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play without saving */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export const hasSave = () => { const d = store.get(SAVE); return !!d?.v && !d.ended; };
export const loadAchievements = () => store.get(ACH) || {};
export const hintsUnlocked = () => store.get(HINT_UNLOCK) === true;
export const unlockHints = () => store.set(HINT_UNLOCK, true);

export function createGame(api) {
  let s = freshState();
  const ach = loadAchievements();
  const F = () => s.flags;

  const save = () => store.set(SAVE, s);
  const has = (id) => s.inv.includes(id);
  const give = (id) => {
    if (has(id)) return;
    s.inv.push(id);
    api.gave(id);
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
    if (ach[id] || !ACHIEVEMENTS[id]) return;
    ach[id] = Date.now();
    store.set(ACH, ach);
    api.achievement(id);
  };
  const say = (t) => api.say(t);
  const done = () => { api.sync(s); save(); };
  const allMoths = () => Object.values(s.moths).every(Boolean);
  const findMoth = (k, n, text) => {
    if (s.moths[k]) return false;
    s.moths[k] = true;
    say(`${text} (${Object.values(s.moths).filter(Boolean).length} of 6)`);
    api.moth(k);
    if (allMoths()) unlock('collector');
    done();
    return true;
  };
  const findPage = (id) => {
    if (s.pages[id]) return say('Only the empty place where the page was.');
    s.pages[id] = true;
    const [date, text] = PAGES[id];
    api.sfx('paper');
    say(`A torn page from a diary: "${date}..." (${Object.values(s.pages).filter(Boolean).length} of 8)`);
    api.page(id, date, text);
    if (Object.values(s.pages).every(Boolean)) unlock('pages');
    done();
  };
  const wrong = (msg = 'That does not fit here.') => { api.sfx('denied'); say(msg); };

  const actions = {
    // ====================== ROOM 1: THE CLOCK ROOM
    coat() { api.zoom('coat'); },
    coatPocket() {
      if (!F().pocket) {
        F().pocket = true;
        give('matches');
        give('photoA');
        say('In the pocket: a box of matches and half of a torn photograph.');
        done();
      } else say('The pocket is empty now.');
    },
    coatLining() {
      if (!findMoth('coat', 1, 'Stitched into the red lining: a tiny golden moth.')) say('Just the torn lining.');
    },
    lightSwitch() {
      F().sconces = !F().sconces;
      api.sfx('click');
      say(F().sconces ? 'The wall lamps hum and glow warm.' : 'The lamps die. Only the moon and the candle remain.');
      done();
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
      } else if (s.sel && !(F().unlocked && F().sealed)) {
        wrong();
        return done();
      } else if (!(F().unlocked && F().sealed)) {
        say(!F().unlocked && !F().sealed ? 'Locked. A brass keyhole below, and a moth-shaped hollow above.' : !F().unlocked ? 'Sealed by the moth, but still locked. It needs a key.' : 'Unlocked, but the moth-shaped hollow above is still empty.');
      }
      if (F().unlocked && F().sealed && s.room === 1) {
        s.room = 2;
        unlock('archive');
        note('archive', 'The Moth Archive', 'Beyond the Clock Room: Vesper\'s archive of moths, maps and stars. The door locked behind me.');
        done();
        api.toRoom(2);
        return;
      }
      done();
    },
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
      if (!F().magnifierTaken) { F().magnifierTaken = true; give('magnifier'); }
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
    clockDoor() { if (!F().clockSolved) return actions.clock(); actions.clockKey(); },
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
      if (!findMoth('portrait', 2, 'Pinned in the gilding: a tiny golden moth.')) say('Only gilding now.');
    },
    window() {
      if (!F().fogCleared) return api.panel('window');
      say('The moon over the dead trees. Somewhere out there, a moth taps on the glass.');
    },
    windowMoth() {
      if (!F().fogCleared) return actions.window();
      findMoth('window', 3, 'On the sill, under the drawing: a tiny golden moth.');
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
      if (!F().sealTaken) { F().sealTaken = true; give('seal'); say('Resting on red velvet: a golden moth seal.'); done(); }
    },
    gear() {
      if (!F().booksSolved) return;
      if (!F().gearTaken) { F().gearTaken = true; give('gear'); say('A small brass gear, hidden behind the books.'); done(); }
    },
    page1() { findPage('page1'); },
    page2() { findPage('page2'); },
    page3() { findPage('page3'); },
    page4() { findPage('page4'); },

    // ====================== ROOM 2: THE MOTH ARCHIVE
    archiveDoor() { say('Locked from the other side. There is no going back, only on.'); },
    switches() { api.panel('switches'); },
    fireplace() {
      if (!F().fireLit) {
        if (s.sel === 'matches') {
          F().fireLit = true;
          api.sfx('match');
          say('The kindling catches. Fire climbs the logs, and the cold room breathes out. In the ash, something glitters.');
          return done();
        }
        return say(s.sel ? 'That will not light a fire.' : 'A cold fireplace, laid with logs and kindling. Above it, a chart of the night sky.');
      }
      if (!F().crystalTaken) return actions.crystal();
      say('The fire crackles. For the first time, the archive feels lived in.');
    },
    crystal() {
      if (!F().fireLit) return actions.fireplace();
      if (!F().crystalTaken) { F().crystalTaken = true; give('crystal'); say('A prism crystal, warm from the ash.'); done(); }
    },
    hearthMoth() {
      if (!F().fireLit) return actions.fireplace();
      findMoth('hearth', 4, 'In the corner of the hearth, gilded by firelight: a golden moth.');
    },
    chandelier() {
      if (F().prismPlaced) return say('The prism throws a thin thread of gold across the room, toward the map.');
      if (s.sel === 'crystal') {
        F().prismPlaced = true;
        take('crystal');
        api.sfx('solve');
        say(F().lightsSolved ? 'The prism clicks into place. Light splits into a single gold thread and lands on the map.' : 'The prism clicks into place, but it needs light to work.');
        return done();
      }
      say(s.sel ? 'That does not fit the chandelier.' : 'A brass chandelier. Underneath, an empty little cradle, as if something clear once hung there.');
    },
    map() {
      api.panel('map', { beam: !!(F().prismPlaced && F().lightsSolved) });
    },
    telescope() {
      if (!F().lensPlaced) {
        if (s.sel === 'lens') {
          F().lensPlaced = true;
          take('lens');
          api.sfx('click');
          say('The lens screws into place.');
          done();
          return api.panel('stars');
        }
        return say(s.sel ? 'That does not fit the telescope.' : 'A brass telescope aimed at the round window. The front lens is missing.');
      }
      api.panel('stars');
    },
    cabinet() {
      if (F().cabinetOpen) {
        if (!F().needleTaken) return actions.cabinetItems();
        return say('Empty, apart from the smell of camphor.');
      }
      api.panel('cabinet');
    },
    cabinetItems() {
      if (!F().needleTaken) { F().needleTaken = true; give('needle'); say('Inside: a gramophone needle in a paper sleeve, and a folded page.'); }
      if (!s.pages.page6) findPage('page6');
      done();
    },
    display() { api.panel('display'); note('display', 'The specimen case', 'One card reads: "Hesperia vesper. The evening moth. Named for V., who arrives with the dusk."'); },
    gramophone() {
      if (!F().needlePlaced) {
        if (s.sel === 'needle') {
          F().needlePlaced = true;
          take('needle');
          api.sfx('click');
          done();
          return actions.gramophone();
        }
        return say(s.sel ? 'That does not fit.' : 'A gramophone with a record already on it. The tone arm has no needle.');
      }
      if (!F().sideA) {
        F().sideA = true;
        api.record('A', RECORD_A);
        note('recordA', 'The record, side A', 'Vesper\'s voice: the night of the moths, and "I am only sorry the clocks will go on without me."');
        return done();
      }
      if (!F().sideB) {
        F().sideB = true;
        unlock('voice');
        api.record('B', RECORD_B);
        note('recordB', 'The record, side B', '"When you sit at my typewriter, give me back my name. The evening one."');
        return done();
      }
      say('The record turns in silence now.');
    },
    hornMoth() {
      if (!F().sideA) return actions.gramophone();
      findMoth('horn', 5, 'It fell from the horn while the record played: a golden moth.');
    },
    typewriter() { api.panel('typewriter'); },
    bookcase() { api.panel('bookcase'); },
    page7() { findPage('page7'); },
    page8() { findPage('page8'); },
  };

  return {
    get state() { return s; },
    get achievements() { return ach; },
    newGame() { s = freshState(); store.del(SAVE); api.sync(s); },
    load() { const d = store.get(SAVE); if (d?.v === 2) s = { ...freshState(), ...d }; api.sync(s); },
    save,
    tick(dt) { if (!s.ended) s.played += dt; },
    select(id) { s.sel = s.sel === id ? null : id; api.sync(s); },
    interact(hit) {
      const fn = actions[hit];
      if (!fn) return;
      if (s.sel && !s.inv.includes(s.sel)) s.sel = null; // only items you carry can be used
      fn();
    },
    combine(a, b) {
      if ([a, b].sort().join('+') === 'photoA+photoB') {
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
      if (code === CODE_ANSWER) { F().drawerOpen = true; api.sfx('unlock'); say('The lock gives way. The drawer slides open.'); done(); return true; }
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
    // room 2 puzzles
    toggleSwitch(i) {
      if (F().lightsSolved) return true;
      [i - 1, i, i + 1].forEach((k) => { if (k >= 0 && k < 4) s.lights[k] = !s.lights[k]; });
      api.sfx('click');
      if (s.lights.every(Boolean)) {
        F().lightsSolved = true;
        unlock('lights');
        api.sfx('solve');
        say('All four lamps blaze at once. The Moth Archive opens around you: cases of pinned wings, maps, stars.');
      }
      done();
      return !!F().lightsSolved;
    },
    tapTown(i) {
      if (F().mapOpen) return true;
      if (!(F().prismPlaced && F().lightsSolved) || i !== 2) { wrong('Nothing happens.'); return false; }
      F().mapOpen = true;
      api.sfx('unlock');
      give('lens');
      say('Pressing Lantern Bay releases a hidden drawer: a telescope lens, and a folded page.');
      findPage('page5');
      done();
      return true;
    },
    seeStars() {
      if (F().starsSeen) return;
      F().starsSeen = true;
      unlock('starlight');
      note('stars', 'The moth constellation', 'Through the telescope: a moth of stars. Four bright ones are numbered: I eye, II moon, III star, IV key.');
      done();
    },
    starMoth() { return findMoth('star', 6, 'One star is not a star at all: a golden moth, caught in the lens light.'); },
    tryCabinet(arr) {
      if (arr.join() === CABINET_ANSWER.join()) {
        F().cabinetOpen = true;
        api.sfx('unlock');
        say('The symbol wheels align. The cabinet doors swing open.');
        done();
        return true;
      }
      api.sfx('denied');
      return false;
    },
    typeWord(word) {
      if (F().typed) return true;
      if (word.toUpperCase() === TYPE_ANSWER) {
        F().typed = true;
        api.sfx('solve');
        give('bookmark');
        note('typewriter', 'The typewriter', 'I typed her name. The page answered: "The way out is the book I never finished."');
        say('The keys strike by themselves: "The way out is the book I never finished." A silk bookmark slides from the carriage.');
        done();
        return true;
      }
      api.sfx('denied');
      say('The keys jam. That is not her name.');
      return false;
    },
    chooseBook(i) {
      if (s.ended) return true;
      if (i !== 2) { wrong('The book will not move.'); return false; }
      if (!has('bookmark')) { say('This book has no ending marked. Something should mark the place where she stopped.'); api.sfx('denied'); return false; }
      take('bookmark');
      s.ended = allMoths() ? 'secret' : 'normal';
      unlock('escaped');
      if (!s.hints) unlock('unaided');
      if (s.played < 30 * 60) unlock('swift');
      if (s.ended === 'secret') unlock('secret');
      done();
      api.end(s.ended, { ...s });
      store.del(SAVE);
      return true;
    },
    revealHint(room, id, level) {
      const cur = s.hintLevels[id] || 0;
      if (level <= cur) return;
      s.hintLevels[id] = level;
      s.hints++;
      save();
    },
  };
}
