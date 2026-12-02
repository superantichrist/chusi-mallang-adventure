import { WORLDS } from './data.js';

export const GROUND_Y = 304;

// Handcrafted Mario/MapleStory-inspired side-scrolling level generator with curated setpieces!
export function buildLevel(worldIndex = 0) {
  const idx = Math.max(0, Math.min(WORLDS.length - 1, Math.floor(Number(worldIndex) || 0)));
  const world = WORLDS[idx];
  const length = world.length;

  const platforms = []; // { id, x, y, w, h, material, solid, oneWay, squish, squishVel, broken, vx, minX, maxX }
  const blocks = [];    // { id, x, y, w, h, kind: 'mystery'|'floam', reward, hit, bumpY, material }
  const coins = [];     // { id, x, y, kind: 'star'|'cheki', taken }
  const mobs = [];      // { id, x, y, vx, minX, maxX, kind: 'slime'|'jijang'|'oshi'|'dd', material, squished, squishTimer, converted, speech }
  const npcs = [];      // { id, x, y, idolId, joined, speech }
  let nextId = 1;

  const addPlat = (x, y, w, h, material, opts = {}) => {
    platforms.push({
      id: nextId++,
      x,
      y,
      w,
      h,
      material,
      oneWay: Boolean(opts.oneWay),
      squish: 0,
      squishVel: 0,
      broken: false,
      vx: opts.vx || 0,
      minX: opts.minX ?? x,
      maxX: opts.maxX ?? x
    });
  };

  const addBlock = (x, y, reward = 'star', kind = 'mystery', material = 'floam') => {
    blocks.push({
      id: nextId++,
      x,
      y,
      w: 32,
      h: 32,
      kind,
      reward,
      hit: false,
      bumpY: 0,
      material
    });
  };

  const addCoinArc = (cx, cy, count = 5, spread = 28, arcH = 34, kind = 'star') => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = cx + (t - 0.5) * spread * (count - 1);
      const y = cy - Math.sin(t * Math.PI) * arcH;
      coins.push({ id: nextId++, x, y, kind, taken: false });
    }
  };

  const addMob = (x, y, kind, material, minX, maxX, speed = 58) => {
    mobs.push({
      id: nextId++,
      x,
      y,
      vx: -speed,
      minX,
      maxX,
      kind,
      material,
      squished: false,
      squishTimer: 0,
      converted: false,
      speech: ''
    });
  };

  // World texture palette
  const groundSeqByWorld = [
    ['clear', 'butter', 'beads', 'clear', 'floam', 'clear'],
    ['butter', 'beads', 'clear', 'butter', 'cloud', 'beads'],
    ['floam', 'clear', 'butter', 'beads', 'floam', 'clear'],
    ['clear', 'beads', 'butter', 'floam', 'cloud', 'clear'],
    ['clear', 'butter', 'floam', 'beads', 'jelly', 'clear']
  ];
  const groundSeq = groundSeqByWorld[idx] || groundSeqByWorld[0];

  // 1. Safe starting lawn!
  addPlat(0, GROUND_Y, 440, 80, groundSeq[0]);
  addCoinArc(220, GROUND_Y - 52, 4, 30, 22, 'star');
  // Classic Mario 1-1 opening ? blocks!
  addBlock(260, GROUND_Y - 98, 'kingblade', 'mystery', 'butter');
  addBlock(296, GROUND_Y - 98, 'star', 'floam', 'floam');
  addBlock(332, GROUND_Y - 98, 'cheki', 'mystery', 'butter');
  addMob(375, GROUND_Y, 'slime', 'clear', 240, 420, 48);

  // 2. Build varied platforming chunks across the whole stage!
  let cursor = 440;
  let chunk = 0;
  const finishX = length - 220;

  while (cursor < finishX - 240) {
    chunk++;
    const mat = groundSeq[chunk % groundSeq.length];
    const pattern = (chunk + idx) % 6;

    if (pattern === 1) {
      // Gap + elevated Maple-style slime clouds + jelly spring!
      const gap = 74 + Math.min(28, idx * 6);
      cursor += gap;
      addPlat(cursor, GROUND_Y, 310, 80, mat);
      addPlat(cursor + 45, GROUND_Y - 78, 110, 24, 'cloud', { oneWay: true });
      addCoinArc(cursor + 100, GROUND_Y - 116, 4, 28, 18, 'star');
      // Bouncy jelly trampoline to high secret cloud!
      addPlat(cursor + 185, GROUND_Y - 22, 68, 22, 'jelly', { oneWay: true });
      addPlat(cursor + 190, GROUND_Y - 154, 125, 24, 'cloud', { oneWay: true });
      addBlock(cursor + 236, GROUND_Y - 220, chunk % 3 === 1 ? 'uo' : 'cheki', 'mystery', 'butter');
      addCoinArc(cursor + 252, GROUND_Y - 180, 3, 28, 14, 'cheki');
      addMob(cursor + 150, GROUND_Y, 'jijang', 'clear', cursor + 30, cursor + 280, 44);
      cursor += 310;
    } else if (pattern === 2) {
      // Crunchy Floam stepping stones over pit + bonus star arc!
      cursor += 58;
      for (let s = 0; s < 3; s++) {
        const px = cursor + s * 108;
        const py = GROUND_Y - 28 - (s === 1 ? 26 : 0);
        addPlat(px, py, 82, 24, s === 1 ? 'jelly' : 'floam', { oneWay: true });
        addCoinArc(px + 41, py - 34, 2, 24, 10, 'star');
      }
      cursor += 335;
      addPlat(cursor, GROUND_Y, 260, 80, 'beads');
      addMob(cursor + 130, GROUND_Y, 'slime', 'floam', cursor + 25, cursor + 235, 62);
      cursor += 260;
    } else if (pattern === 3) {
      // MapleStory multi-tier platforms + Buddy NPC encounter!
      cursor += 64;
      addPlat(cursor, GROUND_Y, 390, 80, mat);
      addPlat(cursor + 48, GROUND_Y - 74, 130, 24, 'butter', { oneWay: true });
      addPlat(cursor + 210, GROUND_Y - 122, 135, 24, 'beads', { oneWay: true });
      addBlock(cursor + 96, GROUND_Y - 150, 'honey', 'mystery', 'butter');
      addBlock(cursor + 262, GROUND_Y - 196, 'kingblade', 'mystery', 'butter');
      addCoinArc(cursor + 276, GROUND_Y - 154, 4, 26, 16, 'star');

      if (npcs.length === 0) {
        npcs.push({
          id: nextId++,
          x: cursor + 110,
          y: GROUND_Y - 74,
          idolId: world.buddy,
          joined: false,
          speech: ''
        });
      }
      addMob(cursor + 170, GROUND_Y, 'oshi', 'butter', cursor + 30, cursor + 350, 42);
      addMob(cursor + 310, GROUND_Y, 'slime', 'beads', cursor + 160, cursor + 365, 58);
      cursor += 390;
    } else if (pattern === 4) {
      // Moving Butter Slime ferry over wide sky gap!
      cursor += 60;
      addPlat(cursor + 20, GROUND_Y - 36, 94, 24, 'butter', {
        oneWay: true,
        vx: 72 + idx * 8,
        minX: cursor,
        maxX: cursor + 155
      });
      addCoinArc(cursor + 125, GROUND_Y - 94, 5, 28, 28, 'star');
      cursor += 275;
      addPlat(cursor, GROUND_Y, 270, 80, 'clear');
      addBlock(cursor + 95, GROUND_Y - 98, 'floam', 'floam', 'floam');
      addBlock(cursor + 129, GROUND_Y - 98, 'uo', 'mystery', 'butter');
      addBlock(cursor + 163, GROUND_Y - 98, 'floam', 'floam', 'floam');
      addMob(cursor + 200, GROUND_Y, 'dd', 'jelly', cursor + 30, cursor + 245, 54);
      cursor += 270;
    } else if (pattern === 5) {
      // Jelly staircase rush + high sky road!
      cursor += 55;
      addPlat(cursor, GROUND_Y, 340, 80, 'clear');
      addPlat(cursor + 45, GROUND_Y - 22, 64, 22, 'jelly', { oneWay: true });
      addPlat(cursor + 135, GROUND_Y - 120, 165, 24, 'cloud', { oneWay: true });
      addCoinArc(cursor + 216, GROUND_Y - 158, 5, 28, 24, 'cheki');
      addMob(cursor + 190, GROUND_Y, 'slime', 'jelly', cursor + 95, cursor + 315, 65);
      addMob(cursor + 285, GROUND_Y, 'jijang', 'clear', cursor + 120, cursor + 320, 48);
      cursor += 340;
    } else {
      // Fast ASMR runway with alternating slime textures & question blocks!
      cursor += 54;
      addPlat(cursor, GROUND_Y, 150, 80, 'clear');
      addPlat(cursor + 150, GROUND_Y, 150, 80, 'floam');
      addPlat(cursor + 300, GROUND_Y, 150, 80, 'beads');
      addCoinArc(cursor + 225, GROUND_Y - 56, 6, 32, 26, 'star');
      addBlock(cursor + 185, GROUND_Y - 102, 'kingblade', 'mystery', 'butter');
      addBlock(cursor + 255, GROUND_Y - 102, 'cheki', 'mystery', 'butter');
      addMob(cursor + 120, GROUND_Y, 'slime', 'clear', cursor + 20, cursor + 220, 56);
      addMob(cursor + 340, GROUND_Y, 'slime', 'floam', cursor + 220, cursor + 430, 64);
      cursor += 450;
    }
  }

  // 3. Classic Mario-style slime staircase leading to the Live Stage Goal Flag!
  cursor += 56;
  const finaleStart = cursor;
  addPlat(finaleStart, GROUND_Y, 520, 80, 'clear');
  // 3-step squishy jelly/cloud staircase
  addPlat(finaleStart + 40, GROUND_Y - 36, 56, 36, 'butter');
  addPlat(finaleStart + 96, GROUND_Y - 72, 56, 72, 'floam');
  addPlat(finaleStart + 152, GROUND_Y - 108, 56, 108, 'jelly');
  addCoinArc(finaleStart + 250, GROUND_Y - 150, 4, 28, 22, 'cheki');

  const goalX = finaleStart + 335;
  const goalY = GROUND_Y;

  return {
    worldIndex: idx,
    world,
    width: finaleStart + 520,
    goalX,
    goalY,
    platforms,
    blocks,
    coins,
    mobs,
    npcs
  };
}
