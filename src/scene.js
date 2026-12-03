// The Clock Room: built from simple shapes with physically based materials, warm candle light,
// cold moonlight through the window and soft shadows. Interactive parts carry userData.hit
// (the action) and userData.zoom (the close-up view they belong to).
import * as THREE from 'three';
import * as T from './textures.js';

export const ROOM = { w: 6, h: 3.2, d: 6 };
export const SEASON_COLORS = { spring: '#3f6b3a', summer: '#b8902e', autumn: '#8e2f1f', winter: '#2f4d7a' };

const std = (o) => new THREE.MeshStandardMaterial(o);
function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
function tag(obj, hit, zoom) {
  obj.traverse((o) => {
    o.userData.hit = hit;
    o.userData.zoom = zoom;
  });
  return obj;
}

export function buildRoom(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05060a');
  scene.fog = new THREE.Fog('#07080c', 6, 14);
  const parts = {};

  // ---- materials
  const M = {
    floor: std({ map: T.woodTexture({ base: '#4b2f1c', dark: '#24150b', planks: 8, repeat: [3, 3] }), roughness: 0.62, metalness: 0.02 }),
    wall: std({ map: T.wallpaperTexture(), roughness: 0.9 }),
    wainscot: std({ map: T.woodTexture({ base: '#3b2416', dark: '#1d1009', planks: 10, repeat: [4, 1], seed: 8 }), roughness: 0.55 }),
    trim: std({ color: '#2a170c', roughness: 0.5 }),
    darkWood: std({ map: T.woodTexture({ base: '#4a2a17', dark: '#1e0f07', planks: 3, seed: 12 }), roughness: 0.45 }),
    ceiling: std({ color: '#141210', roughness: 1 }),
    brass: std({ color: '#b48a3c', roughness: 0.32, metalness: 0.9 }),
    iron: std({ color: '#2b2b2e', roughness: 0.4, metalness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#9fb3c8', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.25, thickness: 0.02 }),
    wax: std({ color: '#e8dcc0', roughness: 0.6 }),
    paper: std({ map: T.paperTexture([]), roughness: 0.95 }),
    cloth: std({ map: T.fabricTexture('#4a3e33'), roughness: 0.95 }),
  };

  // ---- shell
  const { w, h, d } = ROOM;
  const floor = mesh(new THREE.PlaneGeometry(w, d), M.floor, { cast: false });
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const ceil = mesh(new THREE.PlaneGeometry(w, d), M.ceiling, { cast: false });
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  scene.add(ceil);
  for (let i = -1; i <= 1; i++) {
    const beam = mesh(new THREE.BoxGeometry(w, 0.18, 0.22), M.trim, { cast: false });
    beam.position.set(0, h - 0.09, i * 2);
    scene.add(beam);
  }
  const wallDefs = [
    [0, -d / 2, 0],
    [w / 2, 0, -Math.PI / 2],
    [0, d / 2, Math.PI],
    [-w / 2, 0, Math.PI / 2],
  ];
  wallDefs.forEach(([x, z, ry]) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const paper = mesh(new THREE.PlaneGeometry(w, h), M.wall, { cast: false });
    paper.position.y = h / 2;
    const wain = mesh(new THREE.BoxGeometry(w, 0.95, 0.04), M.wainscot, { cast: false });
    wain.position.set(0, 0.475, 0.02);
    const rail = mesh(new THREE.BoxGeometry(w, 0.06, 0.07), M.trim);
    rail.position.set(0, 0.97, 0.035);
    const skirting = mesh(new THREE.BoxGeometry(w, 0.14, 0.06), M.trim);
    skirting.position.set(0, 0.07, 0.03);
    const crown = mesh(new THREE.BoxGeometry(w, 0.1, 0.1), M.trim, { cast: false });
    crown.position.set(0, h - 0.05, 0.05);
    g.add(paper, wain, rail, skirting, crown);
    scene.add(g);
  });
  const rug = mesh(new THREE.PlaneGeometry(2.6, 1.8), std({ map: T.rugTexture(), roughness: 1 }), { cast: false });
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.005, 0.2);
  scene.add(rug);

  // ---- lights
  scene.add(new THREE.HemisphereLight('#7c8aa8', '#2a1a0e', 0.55));
  // moonlight only comes in through the window: a soft spotlight from outside, aimed into the room
  const moon = new THREE.SpotLight('#a9bdf0', 28, 14, 0.42, 0.6, 1);
  moon.position.set(-5.2, 3.0, -0.6);
  moon.target.position.set(1.2, 0.2, -0.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.bias = -0.0008;
  scene.add(moon, moon.target);
  // a faint cold fill so the far corners are never pure black
  const fill = new THREE.PointLight('#8796b8', 2.2, 7, 2);
  fill.position.set(-0.4, 2.3, 2.1);
  scene.add(fill);
  // a dim oil lamp glow near the ceiling so the room is readable before the candle is lit
  const lamp = new THREE.PointLight('#ffb36b', 7, 9, 2);
  lamp.position.set(0, 2.7, 0.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.bias = -0.002;
  scene.add(lamp);
  parts.lamp = lamp;

  // ================= NORTH: grandfather clock + portrait
  const clock = new THREE.Group();
  clock.position.set(-1.0, 0, -2.72);
  const body = mesh(new THREE.BoxGeometry(0.66, 2.0, 0.42), M.darkWood);
  body.position.y = 1.0;
  const hood = mesh(new THREE.BoxGeometry(0.78, 0.62, 0.48), M.darkWood);
  hood.position.y = 2.25;
  const crest = mesh(new THREE.BoxGeometry(0.86, 0.08, 0.52), M.trim);
  crest.position.y = 2.6;
  const finial = mesh(new THREE.SphereGeometry(0.045, 16, 12), M.brass);
  finial.position.y = 2.68;
  crest.add(finial);
  finial.position.set(0, 0.08, 0);
  const base = mesh(new THREE.BoxGeometry(0.8, 0.16, 0.52), M.trim);
  base.position.y = 0.08;
  const face = mesh(new THREE.CircleGeometry(0.24, 48), std({ map: T.clockFaceTexture(), roughness: 0.4 }), { cast: false });
  face.position.set(0, 2.25, 0.245);
  const bezel = mesh(new THREE.TorusGeometry(0.245, 0.018, 12, 48), M.brass);
  bezel.position.copy(face.position);
  const handH = new THREE.Group(), handM = new THREE.Group();
  handH.position.set(0, 2.25, 0.255);
  handM.position.set(0, 2.25, 0.26);
  const hh = mesh(new THREE.BoxGeometry(0.022, 0.13, 0.006), M.iron);
  hh.position.y = 0.055;
  const mh = mesh(new THREE.BoxGeometry(0.014, 0.2, 0.006), M.iron);
  mh.position.y = 0.09;
  handH.add(hh);
  handM.add(mh);
  // pendulum window and pendulum
  const glassWin = mesh(new THREE.PlaneGeometry(0.4, 1.0), M.glass, { cast: false });
  glassWin.position.set(0, 1.1, 0.232);
  const backDark = std({ color: '#0d0907', roughness: 1 });
  const pendBack = mesh(new THREE.PlaneGeometry(0.4, 1.0), backDark, { cast: false });
  pendBack.position.set(0, 1.1, 0.2112);
  const recess = mesh(new THREE.PlaneGeometry(0.4, 0.34), backDark, { cast: false });
  recess.position.set(0, 0.35, 0.2112);
  const pendulum = new THREE.Group();
  pendulum.position.set(0, 1.55, 0.222);
  const rod = mesh(new THREE.BoxGeometry(0.012, 0.7, 0.012), M.brass);
  rod.position.y = -0.35;
  const bob = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 32), M.brass);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.72;
  pendulum.add(rod, bob);
  // the small door at the bottom of the case (opens when the right time is set)
  const pDoor = new THREE.Group();
  pDoor.position.set(-0.2, 0.35, 0.24);
  const pDoorPanel = mesh(new THREE.BoxGeometry(0.4, 0.34, 0.02), M.darkWood);
  pDoorPanel.position.x = 0.2;
  const pKnob = mesh(new THREE.SphereGeometry(0.015, 12, 12), M.brass);
  pKnob.position.set(0.36, 0, 0.02);
  pDoor.add(pDoorPanel, pKnob);
  // what waits inside: a brass key and the other half of a photograph
  const key = makeKey(M.brass);
  key.position.set(-0.06, 0.33, 0.222);
  key.rotation.z = Math.PI / 2;
  const photoB = mesh(new THREE.PlaneGeometry(0.1, 0.13), std({ color: '#d9cfb8', roughness: 1 }), { cast: false });
  photoB.position.set(0.08, 0.33, 0.222);
  photoB.rotation.z = -0.2;
  clock.add(body, hood, crest, base, face, bezel, handH, handM, pendBack, recess, glassWin, pendulum, pDoor, key, photoB);
  tag(clock, 'clock', 'clock');
  tag(pDoor, 'clockDoor', 'clock');
  tag(key, 'clockKey', 'clock');
  tag(photoB, 'clockPhoto', 'clock');
  scene.add(clock);
  Object.assign(parts, { clock, handH, handM, pendulum, pDoor, clockKey: key, clockPhoto: photoB });

  const portrait = new THREE.Group();
  portrait.position.set(1.0, 1.78, -2.97);
  const frame = mesh(new THREE.BoxGeometry(0.98, 1.22, 0.07), M.brass);
  const canvasMesh = mesh(new THREE.PlaneGeometry(0.82, 1.06), std({ map: T.portraitTexture(), roughness: 0.55 }), { cast: false });
  canvasMesh.position.z = 0.04;
  const plaque = mesh(new THREE.BoxGeometry(0.26, 0.06, 0.01), M.brass);
  plaque.position.set(0, -0.68, 0.03);
  const corner = mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), M.brass);
  corner.position.set(0.43, 0.55, 0.01);
  const mothPin = makeMoth('#d8b25a', 0.05);
  mothPin.position.set(0.43, 0.55, 0.06);
  portrait.add(frame, canvasMesh, plaque, corner, mothPin);
  tag(portrait, 'portrait', 'portrait');
  tag(corner, 'portraitCorner', 'portrait');
  tag(mothPin, 'portraitCorner', 'portrait');
  scene.add(portrait);
  Object.assign(parts, { portrait, mothPortrait: mothPin });

  // ================= EAST: desk, candle, letter, drawer, calendar
  const desk = new THREE.Group();
  desk.position.set(2.55, 0, 0);
  const top = mesh(new THREE.BoxGeometry(0.75, 0.06, 1.7), M.darkWood);
  top.position.y = 0.8;
  [[-0.32, -0.78], [0.32, -0.78], [-0.32, 0.78], [0.32, 0.78]].forEach(([x, z]) => {
    const leg = mesh(new THREE.BoxGeometry(0.06, 0.77, 0.06), M.darkWood);
    leg.position.set(x, 0.385, z);
    desk.add(leg);
  });
  const apron = mesh(new THREE.BoxGeometry(0.7, 0.16, 1.62), M.darkWood);
  apron.position.set(0, 0.69, 0);
  const drawer = new THREE.Group();
  drawer.position.set(-0.36, 0.69, 0);
  const dFront = mesh(new THREE.BoxGeometry(0.03, 0.13, 0.6), M.darkWood);
  const dPull = mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 20, Math.PI), M.brass);
  dPull.rotation.y = -Math.PI / 2;
  dPull.rotation.z = Math.PI;
  dPull.position.set(-0.02, 0.01, 0);
  const lock = mesh(new THREE.BoxGeometry(0.01, 0.05, 0.11), M.brass);
  lock.position.set(-0.02, 0, 0.2);
  const dBox = mesh(new THREE.BoxGeometry(0.5, 0.1, 0.56), M.darkWood);
  dBox.position.x = 0.26;
  // contents: a magnifying glass and a crank handle
  const magnifier = makeMagnifier(M);
  magnifier.position.set(0.2, 0.06, -0.12);
  const crank = makeCrank(M.brass);
  crank.position.set(0.3, 0.06, 0.14);
  drawer.add(dFront, dPull, lock, dBox, magnifier, crank);
  tag(drawer, 'drawer', 'desk');
  tag(magnifier, 'drawerMagnifier', 'desk');
  tag(crank, 'drawerCrank', 'desk');
  // candle in a brass holder
  const candle = new THREE.Group();
  candle.position.set(-0.05, 0.83, -0.5);
  const dish = mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.02, 24), M.brass);
  const stick = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 16), M.wax);
  stick.position.y = 0.14;
  const wick = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.02, 6), std({ color: '#111' }));
  wick.position.y = 0.28;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), new THREE.MeshBasicMaterial({ color: '#ffcf7a' }));
  flame.scale.set(1, 2.1, 1);
  flame.position.y = 0.31;
  flame.visible = false;
  const candleLight = new THREE.PointLight('#ffae55', 0, 5, 2);
  candleLight.position.set(0, 0.36, 0);
  candleLight.castShadow = true;
  candleLight.shadow.mapSize.set(512, 512);
  candleLight.shadow.bias = -0.002;
  candle.add(dish, stick, wick, flame, candleLight);
  tag(candle, 'candle', 'desk');
  // letter
  const letter = mesh(new THREE.PlaneGeometry(0.24, 0.32), M.paper, { cast: false });
  letter.rotation.x = -Math.PI / 2;
  letter.rotation.z = 0.25;
  letter.position.set(0, 0.832, 0.15);
  tag(letter, 'letter', 'desk');
  // an ink bottle and books for atmosphere
  const ink = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.07, 16), std({ color: '#0b1020', roughness: 0.1, metalness: 0.2 }));
  ink.position.set(0.15, 0.865, 0.55);
  desk.add(top, apron, drawer, candle, letter, ink);
  scene.add(desk);
  Object.assign(parts, { drawer, candleFlame: flame, candleLight, magnifier, crank, letter });

  const calendar = mesh(new THREE.PlaneGeometry(0.42, 0.52), std({ map: T.calendarTexture(), roughness: 0.95 }), { cast: false });
  calendar.position.set(2.985, 1.8, -0.95);
  calendar.rotation.y = -Math.PI / 2;
  tag(calendar, 'calendar', 'calendar');
  scene.add(calendar);

  // ================= SOUTH: door with keyhole and moth seal, coat on a hook
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.1, 0, 2.96);
  const doorPanel = mesh(new THREE.BoxGeometry(1.0, 2.15, 0.06), M.darkWood);
  doorPanel.position.set(0.5, 1.075, 0);
  [[0.5, 1.55], [0.5, 0.6]].forEach(([x, y]) => {
    const inset = mesh(new THREE.BoxGeometry(0.72, 0.7, 0.02), M.trim);
    inset.position.set(x, y, -0.035);
    doorPivot.add(inset);
  });
  const handle = mesh(new THREE.SphereGeometry(0.035, 16, 16), M.brass);
  handle.position.set(0.88, 1.05, -0.06);
  const keyhole = mesh(new THREE.BoxGeometry(0.06, 0.1, 0.01), M.brass);
  keyhole.position.set(0.88, 0.93, -0.035);
  const sealHollow = mesh(new THREE.CircleGeometry(0.09, 24), std({ color: '#120b06', roughness: 1 }), { cast: false });
  sealHollow.position.set(0.5, 1.95, -0.036);
  sealHollow.rotation.y = Math.PI;
  const doorSeal = makeMoth('#c9a24e', 0.16);
  doorSeal.position.set(0.5, 1.95, -0.05);
  doorSeal.rotation.y = Math.PI;
  doorSeal.visible = false;
  doorPivot.add(doorPanel, handle, keyhole, sealHollow, doorSeal);
  const doorFrame = new THREE.Group();
  [[0.08, 1.1, 0.06, 2.25, 0.05], [1.12, 1.1, 0.06, 2.25, 0.05], [0.6, 2.2, 1.12, 0.08, 0.05]].forEach(([x, y, fw, fh]) => {
    const f = mesh(new THREE.BoxGeometry(fw, fh, 0.1), M.trim);
    f.position.set(x, y, 2.95);
    doorFrame.add(f);
  });
  // darkness beyond the door
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.15), new THREE.MeshBasicMaterial({ color: '#000' }));
  beyond.position.set(0.6, 1.075, 2.957);
  beyond.rotation.y = Math.PI;
  tag(doorPivot, 'door', 'door');
  scene.add(doorPivot, doorFrame, beyond);
  Object.assign(parts, { doorPivot, doorSeal });

  const coat = new THREE.Group();
  coat.position.set(-1.45, 0, 2.86);
  const board = mesh(new THREE.BoxGeometry(0.8, 0.12, 0.04), M.trim);
  board.position.set(0, 1.95, 0.08);
  const hook = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), M.brass);
  hook.rotation.x = Math.PI / 2;
  hook.position.set(0, 1.93, 0.02);
  // a long overcoat hanging from the hook: lathe profile flattened against the wall, with sleeves and a collar
  const profile = [[0.0, 1.93], [0.06, 1.92], [0.16, 1.88], [0.23, 1.8], [0.25, 1.66], [0.23, 1.45], [0.24, 1.2], [0.28, 0.95], [0.33, 0.74], [0.3, 0.72]].map(([x, y]) => new THREE.Vector2(x, y));
  const coatBody = mesh(new THREE.LatheGeometry(profile, 28), M.cloth);
  coatBody.scale.set(1, 1, 0.55);
  coatBody.position.set(0, 0, -0.16);
  coatBody.material.side = THREE.DoubleSide;
  const shoulders = new THREE.Group();
  [-1, 1].forEach((side) => {
    const sleeve = mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.72, 14), M.cloth);
    sleeve.position.set(side * 0.24, 1.42, -0.17);
    sleeve.rotation.z = side * 0.12;
    const cuff = mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 14), std({ color: '#2a221c', roughness: 0.9 }));
    cuff.position.set(side * 0.28, 1.07, -0.17);
    shoulders.add(sleeve, cuff);
  });
  const collar = mesh(new THREE.TorusGeometry(0.11, 0.035, 10, 24, Math.PI * 1.3), M.cloth);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = -Math.PI * 0.15 + Math.PI;
  collar.position.set(0, 1.86, -0.2);
  shoulders.add(collar);
  [1.62, 1.42, 1.22].forEach((y) => {
    const btn = mesh(new THREE.SphereGeometry(0.014, 10, 10), M.brass);
    btn.position.set(0.03, y, -0.31);
    shoulders.add(btn);
  });
  // pocket flap on the hip, and the red lining peeking out along the front opening
  const pocket = new THREE.Group();
  const flap = mesh(new THREE.BoxGeometry(0.17, 0.065, 0.025), std({ map: T.fabricTexture('#3b3129'), roughness: 1 }));
  const welt = mesh(new THREE.BoxGeometry(0.17, 0.008, 0.03), std({ color: '#1a1410', roughness: 1 }));
  welt.position.y = 0.034;
  pocket.add(flap, welt);
  pocket.position.set(0.12, 1.08, -0.322);
  pocket.rotation.z = -0.06;
  const lining = mesh(new THREE.BoxGeometry(0.035, 0.42, 0.01), std({ color: '#7a1f1c', roughness: 0.6, metalness: 0.05 }));
  lining.position.set(-0.035, 1.4, -0.302);
  lining.rotation.z = 0.04;
  coat.add(board, hook, coatBody, shoulders, pocket, lining);
  tag(coat, 'coat', 'coat');
  tag(pocket, 'coatPocket', 'coat');
  tag(lining, 'coatLining', 'coat');
  scene.add(coat);

  // ================= WEST: window with fogged glass, music box on the sill, bookshelf
  const win = new THREE.Group();
  win.position.set(-2.985, 1.65, -0.6);
  win.rotation.y = Math.PI / 2;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), new THREE.MeshBasicMaterial({ map: T.skyTexture() }));
  sky.position.z = 0.004;
  const fog = mesh(new THREE.PlaneGeometry(1.1, 1.2), std({ color: '#c8d2dc', transparent: true, opacity: 0.32, roughness: 0.2 }), { cast: false });
  fog.position.z = 0.01;
  const winFrame = new THREE.Group();
  [[0, 0.62, 1.22, 0.06], [0, -0.62, 1.22, 0.06], [0.58, 0, 0.06, 1.3], [-0.58, 0, 0.06, 1.3], [0, 0, 0.04, 1.2], [0, 0, 1.1, 0.04]].forEach(([x, y, fw, fh]) => {
    const f = mesh(new THREE.BoxGeometry(fw, fh, 0.08), M.trim);
    f.position.set(x, y, 0.03);
    winFrame.add(f);
  });
  const sill = mesh(new THREE.BoxGeometry(1.4, 0.05, 0.32), M.darkWood);
  sill.position.set(0, -0.68, 0.14);
  const mothWin = makeMoth('#d8b25a', 0.05);
  mothWin.position.set(0.42, -0.64, 0.2);
  mothWin.rotation.x = -Math.PI / 2;
  mothWin.visible = false;
  win.add(sky, fog, winFrame, sill, mothWin);
  tag(win, 'window', 'window');
  tag(mothWin, 'windowMoth', 'window');
  scene.add(win);
  Object.assign(parts, { windowFog: fog, mothWindow: mothWin });

  // music box on the sill
  const mbox = new THREE.Group();
  mbox.position.set(-2.82, 1.02, -0.62);
  mbox.rotation.y = Math.PI / 2;
  const mBase = mesh(new THREE.BoxGeometry(0.26, 0.11, 0.18), M.darkWood);
  mBase.position.y = 0.055;
  const lid = new THREE.Group();
  lid.position.set(0, 0.11, -0.09);
  const lidPanel = mesh(new THREE.BoxGeometry(0.26, 0.03, 0.18), M.darkWood);
  lidPanel.position.set(0, 0.015, 0.09);
  const inlay = makeMoth('#b48a3c', 0.07);
  inlay.position.set(0, 0.032, 0.09);
  inlay.rotation.x = -Math.PI / 2;
  lid.add(lidPanel, inlay);
  const sealInside = makeMoth('#e0b85a', 0.08);
  sealInside.position.set(0, 0.113, 0);
  sealInside.rotation.x = -Math.PI / 2;
  const mCrank = makeCrank(M.brass);
  mCrank.position.set(0.14, 0.06, 0);
  mCrank.rotation.y = Math.PI / 2;
  mCrank.visible = false;
  mbox.add(mBase, lid, sealInside, mCrank);
  tag(mbox, 'musicbox', 'musicbox');
  tag(sealInside, 'musicSeal', 'musicbox');
  scene.add(mbox);
  Object.assign(parts, { musicLid: lid, musicSeal: sealInside, musicCrank: mCrank });

  // bookshelf
  const shelf = new THREE.Group();
  shelf.position.set(-2.8, 0, 1.35);
  shelf.rotation.y = Math.PI / 2;
  const sides = [[-0.6, 1.05], [0.6, 1.05]];
  sides.forEach(([x, y]) => {
    const s = mesh(new THREE.BoxGeometry(0.05, 2.1, 0.36), M.darkWood);
    s.position.set(x, y, 0);
    shelf.add(s);
  });
  [0.1, 0.62, 1.14, 1.66, 2.08].forEach((y) => {
    const b = mesh(new THREE.BoxGeometry(1.2, 0.04, 0.36), M.darkWood);
    b.position.set(0, y, 0);
    shelf.add(b);
  });
  const back = mesh(new THREE.BoxGeometry(1.2, 2.1, 0.02), M.trim);
  back.position.set(0, 1.05, -0.17);
  shelf.add(back);
  // filler books
  const fillColors = ['#3b2a20', '#2a2f26', '#4a2522', '#26303a', '#3e3424', '#2b2226'];
  [0.12, 0.64, 1.68].forEach((y, row) => {
    let x = -0.55;
    let i = row * 3;
    while (x < 0.5) {
      const bw = 0.04 + ((i * 37) % 5) * 0.008;
      const bh = 0.32 + ((i * 53) % 7) * 0.02;
      const b = mesh(new THREE.BoxGeometry(bw, bh, 0.24), std({ map: T.spineTexture(fillColors[i % fillColors.length]), roughness: 0.7 }));
      b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0.02);
      shelf.add(b);
      x += bw + 0.006;
      i++;
    }
  });
  // the four season books (the puzzle) on the middle shelf
  const seasonBooks = {};
  const titles = { spring: 'VER', summer: 'AESTAS', autumn: 'AUTUMNUS', winter: 'HIEMS' };
  Object.entries(SEASON_COLORS).forEach(([k, col]) => {
    const b = mesh(new THREE.BoxGeometry(0.09, 0.42, 0.26), std({ map: T.spineTexture(col, titles[k]), roughness: 0.6 }));
    b.userData.season = k;
    tag(b, 'book', 'books');
    b.userData.season = k;
    shelf.add(b);
    seasonBooks[k] = b;
  });
  // hidden compartment behind the books with a gear
  const comp = new THREE.Group();
  comp.position.set(0.32, 1.32, -0.05);
  const compDoor = mesh(new THREE.BoxGeometry(0.3, 0.3, 0.02), M.trim);
  compDoor.position.z = 0.06;
  const gear = makeGear(M.brass);
  gear.position.set(0, 0, -0.02);
  comp.add(compDoor, gear);
  tag(gear, 'gear', 'books');
  shelf.add(comp);
  scene.add(shelf);
  Object.assign(parts, { seasonBooks, compDoor, gear });

  return { scene, parts };
}

// ---------- small props
function makeKey(mat) {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(0.025, 0.007, 8, 20), mat);
  const shaft = mesh(new THREE.BoxGeometry(0.1, 0.01, 0.01), mat);
  shaft.position.x = 0.07;
  const bit = mesh(new THREE.BoxGeometry(0.02, 0.03, 0.01), mat);
  bit.position.set(0.11, -0.015, 0);
  g.add(ring, shaft, bit);
  return g;
}
function makeGear(mat) {
  const g = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), mat);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  for (let i = 0; i < 12; i++) {
    const t = mesh(new THREE.BoxGeometry(0.025, 0.03, 0.02), mat);
    const a = (i / 12) * Math.PI * 2;
    t.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0);
    t.rotation.z = a;
    g.add(t);
  }
  return g;
}
function makeCrank(mat) {
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 8), mat);
  shaft.rotation.z = Math.PI / 2;
  const arm = mesh(new THREE.BoxGeometry(0.01, 0.06, 0.01), mat);
  arm.position.set(0.04, 0.03, 0);
  const knob = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 10), std({ color: '#2a1a10' }));
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.04, 0.06, 0.015);
  g.add(shaft, arm, knob);
  return g;
}
function makeMagnifier(M) {
  const g = new THREE.Group();
  const rim = mesh(new THREE.TorusGeometry(0.045, 0.006, 10, 28), M.brass);
  rim.rotation.x = Math.PI / 2;
  const lens = mesh(new THREE.CircleGeometry(0.044, 28), M.glass, { cast: false });
  lens.rotation.x = -Math.PI / 2;
  const grip = mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.1, 10), std({ color: '#3a2214' }));
  grip.rotation.z = Math.PI / 2;
  grip.position.x = 0.095;
  g.add(rim, lens, grip);
  return g;
}
export function makeMoth(color, size) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide });
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.35, 0.5, 0.95, 0.6, 1, 0.15);
  wing.bezierCurveTo(1.0, -0.15, 0.6, -0.2, 0.55, -0.35);
  wing.bezierCurveTo(0.5, -0.75, 0.15, -0.6, 0, -0.2);
  const geo = new THREE.ShapeGeometry(wing);
  const l = new THREE.Mesh(geo, mat);
  const r = new THREE.Mesh(geo, mat);
  r.scale.x = -1;
  const bodyM = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), mat);
  bodyM.position.y = -0.15;
  g.add(l, r, bodyM);
  g.scale.setScalar(size);
  g.userData.wings = [l, r];
  return g;
}
