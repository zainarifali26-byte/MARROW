// Part Two: The Moth Archive. Vesper's study of pinned moths, maps and stars. It starts dim:
// the brass switch panel brings four lamps to life. Same conventions as scene.js.
import * as THREE from 'three';
import * as T from './textures.js';
import { mesh, tag, std, withNormal, blobTexture, moonbeam, dustMotes, makeMoth } from './scene.js';

export const ORIGIN2 = new THREE.Vector3(40, 0, 0);
export const BEAM_TARGET = new THREE.Vector3(1.4 + (0.74 - 0.5) * 1.3, 1.7 + (0.5 - 0.62) * 0.9, -2.93);

export function buildArchive(scene) {
  const root = new THREE.Group();
  root.position.copy(ORIGIN2);
  scene.add(root);
  const parts = {};
  const W = 6, H = 3.4, D = 6;
  const M = {
    floor: withNormal(new THREE.MeshPhysicalMaterial({ map: T.woodTexture({ base: '#3d2414', dark: '#160b05', planks: 14, repeat: [4, 4], seed: 23 }), roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }), 2),
    wall: withNormal(std({ map: T.archiveWallpaperTexture(), roughness: 0.85 }), 1.4),
    wainscot: withNormal(std({ map: T.woodTexture({ base: '#2e1a10', dark: '#120804', planks: 12, repeat: [4, 1], seed: 24 }), roughness: 0.45 }), 2),
    trim: std({ color: '#1f120a', roughness: 0.45 }),
    wood: withNormal(new THREE.MeshPhysicalMaterial({ map: T.woodTexture({ base: '#4b2a16', dark: '#1a0c05', planks: 3, seed: 25 }), roughness: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.25 }), 1.8),
    brass: std({ color: '#b8903e', roughness: 0.3, metalness: 0.92 }),
    iron: std({ color: '#26262a', roughness: 0.42, metalness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#c9d6e2', roughness: 0.04, transmission: 0.7, transparent: true, opacity: 0.22, thickness: 0.02 }),
    brick: withNormal(std({ map: T.brickTexture(), roughness: 0.92 }), 3),
    velvet: std({ color: '#2a0e10', roughness: 1 }),
    black: std({ color: '#0c0b0c', roughness: 0.5, metalness: 0.3 }),
  };

  // ---- shell
  const floor = mesh(new THREE.PlaneGeometry(W, D), M.floor, { cast: false });
  floor.rotation.x = -Math.PI / 2;
  const ceil = mesh(new THREE.PlaneGeometry(W, D), std({ color: '#120d0b', roughness: 1 }), { cast: false });
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  root.add(floor, ceil);
  [[0, -D / 2, 0], [W / 2, 0, -Math.PI / 2], [0, D / 2, Math.PI], [-W / 2, 0, Math.PI / 2]].forEach(([x, z, ry]) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const paper = mesh(new THREE.PlaneGeometry(W, H), M.wall, { cast: false });
    paper.position.y = H / 2;
    const wain = mesh(new THREE.BoxGeometry(W, 1.0, 0.04), M.wainscot, { cast: false });
    wain.position.set(0, 0.5, 0.02);
    const rail = mesh(new THREE.BoxGeometry(W, 0.06, 0.07), M.trim, { cast: false });
    rail.position.set(0, 1.02, 0.035);
    const crown = mesh(new THREE.BoxGeometry(W, 0.12, 0.12), M.trim, { cast: false });
    crown.position.set(0, H - 0.06, 0.06);
    g.add(paper, wain, rail, crown);
    root.add(g);
  });
  const rug = mesh(new THREE.CircleGeometry(1.4, 48), std({ map: T.rugTexture(), roughness: 1 }), { cast: false });
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.005, 0.1);
  root.add(rug);

  // ---- lights (dim until the switches are solved)
  const hemi = new THREE.HemisphereLight('#7d6f8f', '#1c100a', 0.32);
  root.add(hemi);
  parts.hemi = hemi;
  // a soft warm fill so the south corners are never lost in the dark
  const fill2 = new THREE.PointLight('#ffb27a', 2.6, 6, 2);
  fill2.position.set(-0.6, 2.2, 1.7);
  root.add(fill2);
  const moon = new THREE.SpotLight('#a9bdf0', 18, 12, 0.36, 0.6, 1);
  moon.position.set(-5, 2.6, -0.9);
  moon.target.position.set(1, 0.2, -0.6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.bias = -0.0008;
  root.add(moon, moon.target);
  moon.target.updateMatrixWorld();
  const glowMat = (color) => new THREE.MeshStandardMaterial({ color: '#2a241c', emissive: color, emissiveIntensity: 0, roughness: 0.5 });
  parts.lamps = [];
  const addLamp = (light, glows) => { light.userData.base = light.intensity; light.intensity = 0; parts.lamps.push({ light, glows }); };

  // chandelier (lamp 0)
  const chand = new THREE.Group();
  chand.position.set(0.2, 2.25, -1.3);
  const ring = mesh(new THREE.TorusGeometry(0.42, 0.02, 10, 48), M.brass);
  ring.rotation.x = Math.PI / 2;
  const chain = mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.15, 6), M.brass);
  chain.position.y = 0.58;
  const hub = mesh(new THREE.SphereGeometry(0.07, 16, 12), M.brass);
  const chGlows = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cup = mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.05, 12), M.brass);
    cup.position.set(Math.cos(a) * 0.42, 0.03, Math.sin(a) * 0.42);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), glowMat('#ffd9a0'));
    bulb.position.set(Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42);
    chand.add(cup, bulb);
    chGlows.push(bulb);
  }
  const prismSlot = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), M.brass);
  prismSlot.position.y = -0.09;
  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0, transmission: 0.9, transparent: true, opacity: 0.8, emissive: '#9fd0ff', emissiveIntensity: 0.6 }));
  prism.position.y = -0.17;
  prism.visible = false;
  const chLight = new THREE.PointLight('#ffcf8f', 11, 9, 2);
  chLight.position.y = -0.05;
  chLight.castShadow = true;
  chLight.shadow.mapSize.set(1024, 1024);
  chLight.shadow.bias = -0.002;
  chand.add(ring, chain, hub, prismSlot, prism, chLight);
  tag(chand, 'chandelier', 'chandelier');
  root.add(chand);
  addLamp(chLight, chGlows);
  parts.prism = prism;
  // the light beam the prism throws onto the map
  const beamFrom = new THREE.Vector3(0.2, 2.08, -1.3);
  const prismBeam = moonbeam(beamFrom, BEAM_TARGET, 0.006, 0.03, '#ffe9a8');
  prismBeam.material.opacity = 0.75;
  prismBeam.visible = false;
  root.add(prismBeam);
  parts.prismBeam = prismBeam;

  // two sconces on the north wall (lamps 1 and 2)
  [-2.25, 2.35].forEach((x) => {
    const g = new THREE.Group();
    g.position.set(x, 2.15, -2.96);
    const plate = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), M.brass);
    plate.rotation.x = Math.PI / 2;
    const arm = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), M.brass);
    arm.rotation.x = Math.PI / 2;
    arm.position.z = 0.09;
    const shade = mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.14, 20, 1, true), glowMat('#ffcf87'), { cast: false });
    shade.material.side = THREE.DoubleSide;
    shade.position.set(0, 0.06, 0.18);
    const l = new THREE.PointLight('#ffc27a', 5, 7, 2);
    l.position.set(0, 0.02, 0.26);
    g.add(plate, arm, shade, l);
    root.add(g);
    addLamp(l, [shade]);
  });

  // ================= NORTH: display case with cabinet below, and the map
  const display = new THREE.Group();
  display.position.set(-1.0, 0, -2.72);
  const cab = mesh(new THREE.BoxGeometry(1.5, 0.95, 0.5), M.wood);
  cab.position.y = 0.475;
  const doors = new THREE.Group();
  [-0.37, 0.37].forEach((x) => {
    const dpanel = mesh(new THREE.BoxGeometry(0.7, 0.8, 0.02), M.wood);
    dpanel.position.set(x, 0.48, 0.26);
    const inset = mesh(new THREE.BoxGeometry(0.5, 0.6, 0.01), M.trim);
    inset.position.set(x, 0.48, 0.272);
    doors.add(dpanel, inset);
  });
  const lockPlate = mesh(new THREE.BoxGeometry(0.22, 0.12, 0.02), M.brass);
  lockPlate.position.set(0, 0.55, 0.285);
  const top = mesh(new THREE.BoxGeometry(1.56, 0.05, 0.54), M.wood);
  top.position.y = 0.975;
  // glass case with pinned moths on velvet
  const caseFrame = new THREE.Group();
  caseFrame.position.y = 1.42;
  const back = mesh(new THREE.BoxGeometry(1.4, 0.8, 0.03), M.velvet);
  back.position.z = -0.14;
  const glassBox = mesh(new THREE.BoxGeometry(1.4, 0.8, 0.3), M.glass, { cast: false });
  const edges = new THREE.Group();
  [[0, 0.4, 1.44, 0.04], [0, -0.4, 1.44, 0.04], [0.7, 0, 0.04, 0.84], [-0.7, 0, 0.04, 0.84]].forEach(([x, y, w, h]) => {
    const e = mesh(new THREE.BoxGeometry(w, h, 0.32), M.brass);
    e.position.set(x, y, 0);
    edges.add(e);
  });
  const mothCols = ['#c9a24e', '#8a6a4a', '#d8d0c0', '#6f7f5a', '#b5643c'];
  const specimens = [];
  mothCols.forEach((col, i) => {
    const m = makeMoth(col, i === 2 ? 0.16 : 0.12);
    m.position.set(-0.52 + i * 0.26, i % 2 ? -0.08 : 0.1, -0.11);
    specimens.push(m);
    const card = mesh(new THREE.PlaneGeometry(0.12, 0.04), std({ color: '#e8dcc0', roughness: 1 }), { cast: false });
    card.position.set(-0.52 + i * 0.26, i % 2 ? -0.26 : -0.08, -0.12);
    caseFrame.add(m, card);
  });
  caseFrame.add(back, glassBox, edges);
  display.add(cab, doors, lockPlate, top, caseFrame);
  tag(cab, 'cabinet', 'cabinet');
  tag(doors, 'cabinet', 'cabinet');
  tag(lockPlate, 'cabinet', 'cabinet');
  tag(caseFrame, 'display', 'display');
  root.add(display);
  Object.assign(parts, { cabinetDoors: doors, specimens });

  const mapG = new THREE.Group();
  mapG.position.set(1.4, 1.7, -2.97);
  const mapFrame = mesh(new THREE.BoxGeometry(1.42, 1.02, 0.05), M.wood);
  const mapMat = std({ map: T.mapTexture(false), roughness: 0.9 });
  const mapPlane = mesh(new THREE.PlaneGeometry(1.3, 0.9), mapMat, { cast: false });
  mapPlane.position.z = 0.03;
  const drawer = mesh(new THREE.BoxGeometry(0.5, 0.1, 0.16), M.wood);
  drawer.position.set(0, -0.6, 0.06);
  const pull = mesh(new THREE.SphereGeometry(0.018, 10, 10), M.brass);
  pull.position.set(0, -0.6, 0.15);
  mapG.add(mapFrame, mapPlane, drawer, pull);
  tag(mapG, 'map', 'map');
  root.add(mapG);
  Object.assign(parts, { mapMat, mapDrawer: drawer, mapPull: pull });

  // ================= EAST: fireplace, star chart, switch panel
  const fire = new THREE.Group();
  fire.position.set(2.72, 0, 0.4);
  // chimney breast with a real opening: upper breast, two pillars and a dark back
  const breast = mesh(new THREE.BoxGeometry(0.55, H - 0.85, 1.7), M.brick);
  breast.position.set(0.05, (H + 0.85) / 2, 0);
  const pillarL = mesh(new THREE.BoxGeometry(0.55, 0.85, 0.36), M.brick);
  pillarL.position.set(0.05, 0.425, -0.67);
  const pillarR = pillarL.clone();
  pillarR.position.z = 0.67;
  const opening = mesh(new THREE.BoxGeometry(0.06, 0.85, 1.0), std({ color: '#0a0705', roughness: 1 }));
  opening.position.set(0.25, 0.425, 0);
  const hearth = mesh(new THREE.BoxGeometry(0.7, 0.06, 1.6), std({ color: '#3a3430', roughness: 0.9 }));
  hearth.position.set(-0.3, 0.03, 0);
  const mantel = mesh(new THREE.BoxGeometry(0.42, 0.08, 1.9), M.wood);
  mantel.position.set(-0.2, 1.22, 0);
  const logs = new THREE.Group();
  [[-0.12, 0.12, -0.1, 0.3], [-0.12, 0.12, 0.12, -0.3], [-0.16, 0.22, 0, 0.1]].forEach(([x, y, z, rz]) => {
    const lg = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.6, 10), std({ color: '#2a1a10', roughness: 1 }));
    lg.rotation.x = Math.PI / 2;
    lg.rotation.z = rz;
    lg.position.set(x + 0.08, y, z);
    logs.add(lg);
  });
  const flames = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.06 + (i % 3) * 0.02, 0.32 + (i % 2) * 0.12, 10), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffb347' : '#ff7a2a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    fl.position.set(-0.04, 0.32, -0.25 + i * 0.08);
    fl.userData.seed = i * 1.7;
    flames.add(fl);
  }
  flames.visible = false;
  const fireLight = new THREE.PointLight('#ff9a4a', 0, 6, 2);
  fireLight.position.set(-0.45, 0.5, 0);
  fireLight.castShadow = true;
  fireLight.shadow.mapSize.set(512, 512);
  fireLight.shadow.bias = -0.002;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0, emissive: '#bfe3ff', emissiveIntensity: 0.8 }));
  crystal.position.set(-0.32, 0.09, 0.3);
  crystal.visible = false;
  const hearthMoth = makeMoth('#d8b25a', 0.06);
  hearthMoth.position.set(-0.34, 0.075, -0.4);
  hearthMoth.rotation.x = -Math.PI / 2;
  hearthMoth.visible = false;
  const chart = new THREE.Group();
  chart.position.set(-0.24, 2.05, 0);
  chart.rotation.y = -Math.PI / 2;
  const chFrame = mesh(new THREE.BoxGeometry(0.9, 0.9, 0.04), M.brass);
  const chPlane = mesh(new THREE.PlaneGeometry(0.8, 0.8), std({ map: T.starChartTexture(), roughness: 0.6 }), { cast: false });
  chPlane.position.z = 0.025;
  chart.add(chFrame, chPlane);
  fire.add(breast, pillarL, pillarR, opening, hearth, mantel, logs, flames, fireLight, crystal, hearthMoth, chart);
  tag(fire, 'fireplace', 'fireplace');
  tag(crystal, 'crystal', 'fireplace');
  tag(hearthMoth, 'hearthMoth', 'fireplace');
  root.add(fire);
  Object.assign(parts, { flames, fireLight, crystal, hearthMoth });

  const panel = new THREE.Group();
  panel.position.set(2.965, 1.35, -1.7);
  panel.rotation.y = -Math.PI / 2;
  const pPlate = mesh(new THREE.BoxGeometry(0.42, 0.22, 0.02), M.brass);
  const toggles = [];
  for (let i = 0; i < 4; i++) {
    const t = mesh(new THREE.BoxGeometry(0.03, 0.07, 0.035), M.iron);
    t.position.set(-0.15 + i * 0.1, 0, 0.025);
    panel.add(t);
    toggles.push(t);
  }
  const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), new THREE.MeshBasicMaterial({ color: '#ff5a3a' }));
  indicator.position.set(0.17, 0.08, 0.02);
  panel.add(pPlate, indicator);
  tag(panel, 'switches', 'switches');
  root.add(panel);
  Object.assign(parts, { toggles, indicator });

  // ================= SOUTH: the locked door back, gramophone, typewriter with a banker's lamp
  const door = new THREE.Group();
  door.position.set(0.6, 1.075, 2.96);
  const dp = mesh(new THREE.BoxGeometry(1.0, 2.15, 0.06), M.wood);
  const dh = mesh(new THREE.SphereGeometry(0.035, 14, 14), M.brass);
  dh.position.set(-0.38, -0.03, -0.05);
  door.add(dp, dh);
  tag(door, 'archiveDoor', 'sdoor');
  root.add(door);

  const gram = new THREE.Group();
  gram.position.set(-1.5, 0, 2.55);
  const table = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 28), M.wood);
  table.position.y = 0.72;
  const stem = mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 12), M.wood);
  stem.position.y = 0.36;
  const gBase = mesh(new THREE.BoxGeometry(0.4, 0.14, 0.4), M.wood);
  gBase.position.y = 0.81;
  const record = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 40), std({ map: T.recordLabelTexture(), roughness: 0.35, metalness: 0.2 }));
  record.position.y = 0.885;
  const arm = new THREE.Group();
  arm.position.set(0.15, 0.9, -0.15);
  const armRod = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), M.brass);
  armRod.rotation.z = Math.PI / 2;
  armRod.position.x = -0.1;
  arm.add(armRod);
  const hornProfile = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; hornProfile.push(new THREE.Vector2(0.015 + Math.pow(t, 3) * 0.17, t * 0.4)); }
  const horn = mesh(new THREE.LatheGeometry(hornProfile, 32), std({ color: '#b8903e', roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide }));
  horn.position.set(0.1, 0.9, 0.12);
  horn.rotation.set(-0.55, 0, -0.35); // tilted up and back, so the record stays visible
  const hornMoth = makeMoth('#d8b25a', 0.07);
  hornMoth.position.set(-0.27, 0.752, 0.1); // on the table, clear of the gramophone base
  hornMoth.rotation.x = -Math.PI / 2;
  hornMoth.visible = false;
  gram.add(table, stem, gBase, record, arm, horn, hornMoth);
  tag(gram, 'gramophone', 'gramophone');
  tag(hornMoth, 'hornMoth', 'gramophone');
  root.add(gram);
  Object.assign(parts, { record, hornMoth });

  const tdesk = new THREE.Group();
  tdesk.position.set(2.0, 0, 2.6);
  const dtop = mesh(new THREE.BoxGeometry(1.0, 0.05, 0.6), M.wood);
  dtop.position.y = 0.76;
  [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]].forEach(([x, z]) => { const l = mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), M.wood); l.position.set(x, 0.37, z); tdesk.add(l); });
  const tw = new THREE.Group();
  tw.position.set(-0.05, 0.79, -0.02);
  const tBody = mesh(new THREE.BoxGeometry(0.36, 0.1, 0.26), M.black);
  tBody.position.y = 0.05;
  const platen = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 16), M.black);
  platen.rotation.z = Math.PI / 2;
  platen.position.set(0, 0.13, 0.1);
  const sheet = mesh(new THREE.PlaneGeometry(0.22, 0.2), std({ map: T.paperTexture(['THE MOTH THAT', 'CAME BACK IS', '_ _ _ _ _ _'], { w: 256, h: 240, font: '22px "Courier New", monospace' }), roughness: 1 }), { cast: false });
  sheet.position.set(0, 0.23, 0.12);
  sheet.rotation.x = -0.25;
  tw.add(tBody, platen, sheet);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { const key = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), std({ color: '#e8dcc0', roughness: 0.6 })); key.position.set(-0.13 + k * 0.032 + r * 0.01, 0.105, -0.07 + r * 0.035); tw.add(key); }
  const lampG = new THREE.Group();
  lampG.position.set(0.36, 0.79, -0.12);
  const lBase = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 16), M.brass);
  const lStem = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8), M.brass);
  lStem.position.y = 0.15;
  const lShade = mesh(new THREE.CylinderGeometry(0.05, 0.11, 0.08, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#1f5a3a', emissive: '#7dffb0', emissiveIntensity: 0, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide }));
  lShade.position.y = 0.3;
  lShade.rotation.z = 0.3;
  const lLight = new THREE.PointLight('#ffe2a8', 4, 4, 2);
  lLight.position.set(0, 0.26, 0);
  lampG.add(lBase, lStem, lShade, lLight);
  tdesk.add(dtop, tw, lampG);
  tag(tdesk, 'typewriter', 'typewriter');
  root.add(tdesk);
  addLamp(lLight, [lShade]);

  // ================= WEST: round window with a telescope, and the bookcase that is a door
  const roundWin = new THREE.Group();
  roundWin.position.set(-2.985, 1.85, -0.9);
  roundWin.rotation.y = Math.PI / 2;
  const sky = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshBasicMaterial({ map: T.skyTexture() }));
  sky.position.z = 0.004;
  const rim = mesh(new THREE.TorusGeometry(0.56, 0.05, 12, 48), M.brass);
  rim.position.z = 0.03;
  const cross = mesh(new THREE.BoxGeometry(1.1, 0.025, 0.03), M.brass);
  cross.position.z = 0.02;
  const cross2 = cross.clone();
  cross2.rotation.z = Math.PI / 2;
  roundWin.add(sky, rim, cross, cross2);
  root.add(roundWin);
  root.add(moonbeam(new THREE.Vector3(-2.95, 1.85, -0.9), new THREE.Vector3(-1.45, 0, -0.75), 0.45, 0.7));

  const scope = new THREE.Group();
  scope.position.set(-2.3, 0, -0.9);
  [0, 2.1, 4.2].forEach((a) => { const leg = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.25, 8), M.wood); leg.position.set(Math.cos(a) * 0.18, 0.6, Math.sin(a) * 0.18); leg.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28); scope.add(leg); });
  const tube = new THREE.Group();
  tube.position.set(0, 1.22, 0);
  tube.rotation.z = -0.35; // the window end points up at the sky
  const tubeM = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.95, 24), M.brass);
  tubeM.rotation.z = Math.PI / 2;
  const capEnd = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 24), M.black);
  capEnd.rotation.z = Math.PI / 2;
  capEnd.position.x = -0.48;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshPhysicalMaterial({ color: '#bfe3ff', roughness: 0, transmission: 0.8, transparent: true, opacity: 0.6 }));
  lens.rotation.y = -Math.PI / 2;
  lens.position.x = -0.512;
  lens.visible = false;
  const eyepiece = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.12, 12), M.black);
  eyepiece.rotation.z = Math.PI / 2;
  eyepiece.position.x = 0.52;
  tube.add(tubeM, capEnd, lens, eyepiece);
  scope.add(tube);
  tag(scope, 'telescope', 'telescope');
  root.add(scope);
  parts.scopeLens = lens;

  const bookcasePivot = new THREE.Group();
  bookcasePivot.position.set(-2.82, 0, 0.6);
  bookcasePivot.rotation.y = Math.PI / 2;
  const bc = new THREE.Group();
  bc.position.x = -0.75; // hinge on the left edge
  [-0.75, 0.75].forEach((x) => { const s = mesh(new THREE.BoxGeometry(0.05, 2.5, 0.36), M.wood); s.position.set(x, 1.25, 0); bc.add(s); });
  [0.08, 0.6, 1.12, 1.64, 2.16, 2.48].forEach((y) => { const b = mesh(new THREE.BoxGeometry(1.5, 0.04, 0.36), M.wood); b.position.set(0, y, 0); bc.add(b); });
  const bcBack = mesh(new THREE.BoxGeometry(1.5, 2.5, 0.02), M.trim);
  bcBack.position.set(0, 1.25, -0.17);
  bc.add(bcBack);
  const cols = ['#3b2a20', '#2a2f26', '#4a2522', '#26303a', '#3e3424', '#2b2226', '#5a3a1a', '#22313a'];
  [0.1, 0.62, 1.66].forEach((y, row) => {
    let x = -0.7;
    let i = row * 5;
    while (x < 0.66) {
      const bw = 0.04 + ((i * 29) % 5) * 0.009;
      const bh = 0.34 + ((i * 41) % 7) * 0.022;
      const b = mesh(new THREE.BoxGeometry(bw, bh, 0.24), std({ map: T.spineTexture(cols[i % cols.length]), roughness: 0.7 }));
      b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0.02);
      bc.add(b);
      x += bw + 0.005;
      i++;
    }
  });
  // the eight titled books at eye level
  const titled = ['#5b1d17', '#2f4d7a', '#b8902e', '#3f6b3a', '#6b3a10', '#4a2a5a', '#2a2a2a', '#7a5a2a'];
  titled.forEach((col, i) => {
    const b = mesh(new THREE.BoxGeometry(0.11, 0.42, 0.26), std({ map: T.spineTexture(col), roughness: 0.6 }));
    b.position.set(-0.62 + i * 0.165, 1.14 + 0.23, 0.02);
    bc.add(b);
  });
  bookcasePivot.add(bc);
  tag(bookcasePivot, 'bookcase', 'bookcase');
  root.add(bookcasePivot);
  const passage = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.5), new THREE.MeshBasicMaterial({ color: '#050302' }));
  passage.position.set(-2.995, 1.25, 1.35);
  passage.rotation.y = Math.PI / 2;
  const passageGlow = new THREE.PointLight('#ffb36b', 0, 4, 2);
  passageGlow.position.set(-2.7, 1.4, 1.35);
  root.add(passage, passageGlow);
  Object.assign(parts, { bookcasePivot, passageGlow });

  // pages 7 and 8 (5 and 6 are inside the map drawer and the cabinet)
  const pageMat = std({ map: T.paperTexture(['~~~~~~~~~~', '~~~~~~~~', '~~~~~~~~~'], { w: 256, h: 340, font: 'italic 34px Georgia, serif' }), roughness: 1, side: THREE.DoubleSide });
  parts.pages = {};
  [['page7', [2.485, 0.5, -0.62], [0, -Math.PI / 2, 0.15], 'fireplace'], ['page8', [1.62, 0.79, 2.5], [-Math.PI / 2, 0, -0.5], 'typewriter']].forEach(([id, pos, rot, zoom]) => {
    const pg = mesh(new THREE.PlaneGeometry(0.1, 0.13), pageMat, { cast: false });
    pg.position.set(...pos);
    pg.rotation.set(...rot);
    tag(pg, id, zoom);
    root.add(pg);
    parts.pages[id] = pg;
  });

  // contact shadows and dust
  const blob = blobTexture();
  [[-1.0, -2.6, 1.8, 0.8], [2.0, 2.6, 1.2, 0.8], [-1.5, 2.55, 0.9, 0.9], [-2.75, 0.6, 0.6, 1.7], [-2.3, -0.9, 0.7, 0.7]].forEach(([x, z, sx, sz]) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.7 }));
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, 0.004, z);
    root.add(b);
  });
  parts.dust = dustMotes(260, { x: [-2.8, 2.8], y: [0.2, 3.1], z: [-2.8, 2.8] });
  root.add(parts.dust);

  return { root, parts };
}
