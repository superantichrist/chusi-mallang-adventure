import { SLIMES, IDOLS } from './data.js';
import { VIEW_W, VIEW_H } from './engine.js';

function rrect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawHeart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s * 0.95, -s * 0.35, -s * 0.55, -s * 1.05, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.55, -s * 1.05, s * 0.95, -s * 0.35, 0, s * 0.35);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export class AdventureRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = {};
    this.particles = [];
    this.time = 0;

    for (const id of Object.keys(IDOLS)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = IDOLS[id].sprite;
      this.sprites[id] = img;
    }
  }

  spawnSplash(x, y, material = 'clear', big = false) {
    const def = SLIMES[material] || SLIMES.clear;
    const count = big ? 16 : 9;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI + Math.random() * Math.PI;
      const spd = (big ? 95 : 55) + Math.random() * 120;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        color: material === 'floam' && i % 2 === 0 ? '#fff' : i % 3 === 0 ? def.accent : def.color,
        size: 3 + Math.random() * 3.5,
        hollow: material === 'clear' || material === 'beads',
        life: 0.42 + Math.random() * 0.3,
        maxLife: 0.72
      });
    }
    if (this.particles.length > 130) this.particles.splice(0, this.particles.length - 130);
  }

  onEvent(ev) {
    if (!ev) return;
    if (ev.type === 'slime_land' || ev.type === 'slime_jump' || ev.type === 'slime_stomp') {
      this.spawnSplash(ev.x, ev.y, ev.material, ev.isSlam || ev.type === 'slime_stomp');
    } else if (ev.type === 'block_pop' || ev.type === 'otaku_cheer' || ev.type === 'buddy' || ev.type === 'uo') {
      this.spawnSplash(ev.x, ev.y, 'butter', true);
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  render(engine, dt = 0.016) {
    this.time += dt;
    this.resize();
    const ctx = this.ctx;
    const s = engine.state;

    // Uniform vertical scaling: zero distortion on both mobile portrait and widescreen!
    const scale = this.canvas.height / VIEW_H;
    const viewW = Math.max(240, this.canvas.width / scale);
    engine.setViewWidth(viewW);

    ctx.save();
    ctx.scale(scale, scale);

    if (s.shakeTimer > 0) {
      const m = s.shakePower * (s.shakeTimer / 0.22);
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }

    this.drawParallaxBackdrop(ctx, s, viewW);

    // World space
    ctx.save();
    ctx.translate(-s.cameraX, 0);

    const viewLeft = s.cameraX - 90;
    const viewRight = s.cameraX + viewW + 90;

    // Platforms
    for (const p of s.level.platforms) {
      if (p.broken || p.x + p.w < viewLeft || p.x > viewRight) continue;
      this.drawPlatform(ctx, p);
    }

    // Mario ? Blocks & Floam Bricks
    for (const b of s.level.blocks) {
      if (b.broken || b.x + b.w < viewLeft || b.x > viewRight) continue;
      this.drawBlock(ctx, b);
    }

    // Goal Flagpole!
    this.drawGoalFlag(ctx, s.level.goalX, s.level.goalY);

    // Coins & Cheki tickets
    for (const c of s.level.coins) {
      if (c.taken || c.x < viewLeft || c.x > viewRight) continue;
      this.drawCoin(ctx, c);
    }

    // Popped Pickups
    for (const pk of s.pickups) {
      this.drawPickup(ctx, pk);
    }

    // Buddy NPCs waiting on platforms
    for (const npc of s.level.npcs) {
      if (npc.joined || npc.x < viewLeft || npc.x > viewRight) continue;
      this.drawNpc(ctx, npc);
    }

    // Slime Mobs & Otaku
    for (const m of s.level.mobs) {
      if (m.x < viewLeft || m.x > viewRight) continue;
      this.drawMob(ctx, m);
    }

    // Heart Res Projectiles
    for (const h of s.hearts) {
      drawHeart(ctx, h.x, h.y, 8, h.color);
    }

    // Following Buddies behind Chusi!
    this.drawFollowingBuddies(ctx, s);

    // Player Chusi
    this.drawChusi(ctx, s);

    // Particles
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.hollow) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.6;
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    this.particles = this.particles.filter(p => p.life > 0);

    // Floating ASMR Popups
    for (const pop of s.popups) {
      const a = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${pop.size}px "Pretendard", "Apple SD Gothic Neo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(24, 14, 46, 0.88)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(pop.text, pop.x, Math.max(54, pop.y));
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, Math.max(54, pop.y));
      ctx.restore();
    }

    ctx.restore(); // end world space

    // Stage banner
    if (s.bannerTimer > 0) {
      const a = Math.min(1, s.bannerTimer * 2);
      const bw = Math.min(viewW - 24, 360);
      ctx.save();
      ctx.globalAlpha = a;
      rrect(ctx, viewW / 2 - bw / 2, 58, bw, 50, 14);
      ctx.fillStyle = 'rgba(22, 13, 42, 0.86)';
      ctx.fill();
      ctx.strokeStyle = s.bannerColor || '#ffd83b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '900 14px "Pretendard", sans-serif';
      ctx.fillStyle = s.bannerColor || '#ffd83b';
      ctx.fillText(s.bannerText, viewW / 2, 79);
      if (s.bannerSub) {
        ctx.font = '600 10.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(s.bannerSub, viewW / 2, 97);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  drawParallaxBackdrop(ctx, s, viewW = VIEW_W) {
    const w = s.level.world;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, s.uoTimer > 0 ? '#5c1f00' : w.skyTop);
    g.addColorStop(1, s.uoTimer > 0 ? '#ff9933' : w.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, VIEW_H);

    // Night stars & concert spotlights OR daytime Maple clouds!
    if (w.dark) {
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 97 - s.cameraX * 0.08) % viewW + viewW) % viewW;
        const sy = 18 + (i * 43) % 150;
        ctx.fillStyle = `rgba(255, 244, 180, ${0.35 + 0.4 * Math.sin(this.time * 3 + i)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Concert spotlights
      const sweep = Math.sin(this.time * 1.4) * 50;
      ctx.fillStyle = 'rgba(255, 216, 59, 0.08)';
      ctx.beginPath();
      ctx.moveTo(viewW * 0.25, 0); ctx.lineTo(viewW * 0.25 + 35, 0); ctx.lineTo(viewW * 0.25 + 110 + sweep, VIEW_H); ctx.lineTo(viewW * 0.25 - 50 + sweep, VIEW_H);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 150 - s.cameraX * 0.14 + this.time * 6) % (viewW + 120) + viewW + 120) % (viewW + 120) - 60;
        const cy = 42 + (i % 3) * 34;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.arc(cx + 18, cy - 6, 22, 0, Math.PI * 2);
        ctx.arc(cx + 38, cy, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Far rounded MapleStory hills
    ctx.fillStyle = w.hillFar;
    const farCount = Math.ceil(viewW / 160) + 3;
    for (let i = -1; i < farCount; i++) {
      const hx = i * 160 - ((s.cameraX * 0.22) % 160);
      ctx.beginPath();
      ctx.arc(hx + 80, VIEW_H - 12, 118, Math.PI, 0);
      ctx.fill();
    }
    // Near hills
    ctx.fillStyle = w.hillNear;
    const nearCount = Math.ceil(viewW / 130) + 3;
    for (let i = -1; i < nearCount; i++) {
      const hx = i * 130 - ((s.cameraX * 0.42) % 130);
      ctx.beginPath();
      ctx.arc(hx + 65, VIEW_H + 8, 86, Math.PI, 0);
      ctx.fill();
    }

    if (w.rain) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 24; i++) {
        const rx = ((i * 59 + this.time * 40) % viewW);
        const ry = ((i * 71 + this.time * 360) % VIEW_H);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 13);
        ctx.stroke();
      }
    }
  }

  drawPlatform(ctx, p) {
    const def = SLIMES[p.material] || SLIMES.clear;
    const sqY = p.squish * 7;

    ctx.save();
    ctx.translate(p.x, p.y + sqY);

    if (p.material === 'cloud' && p.oneWay) {
      const bumps = Math.max(3, Math.round(p.w / 26));
      ctx.fillStyle = '#fff';
      for (let i = 0; i < bumps; i++) {
        const bx = 14 + (i / (bumps - 1)) * (p.w - 28);
        ctx.beginPath();
        ctx.arc(bx, 12, 15.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = def.color;
      for (let i = 0; i < bumps; i++) {
        const bx = 14 + (i / (bumps - 1)) * (p.w - 28);
        ctx.beginPath();
        ctx.arc(bx, 12, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Main soil / slime body
    const g = ctx.createLinearGradient(0, 0, 0, Math.min(p.h, 54));
    g.addColorStop(0, def.accent);
    g.addColorStop(0.24, def.color);
    g.addColorStop(1, def.deep);
    rrect(ctx, 0, 0, p.w, Math.max(14, p.h - sqY * 0.5), p.oneWay ? 12 : 10);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glossy slime top cap & texture marks
    if (p.material === 'clear') {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.4;
      for (let bx = 18; bx < p.w - 14; bx += 32) {
        ctx.beginPath();
        ctx.arc(bx, 12 + (bx % 5), 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (p.material === 'floam') {
      ctx.fillStyle = '#fff';
      for (let bx = 12; bx < p.w - 10; bx += 16) {
        ctx.beginPath();
        ctx.arc(bx, 10 + (bx % 2) * 6, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.material === 'beads') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let bx = 14; bx < p.w - 10; bx += 20) {
        ctx.beginPath();
        ctx.arc(bx, 10, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.material === 'butter') {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(10, 8);
      ctx.lineTo(p.w - 10, 8);
      ctx.stroke();
    } else if (p.material === 'jelly') {
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText('▲ 탱글 점프! ▲', p.w / 2, 16);
    }

    ctx.restore();
  }

  drawBlock(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y + b.bumpY);
    if (b.kind === 'mystery') {
      rrect(ctx, 0, 0, b.w, b.h, 7);
      ctx.fillStyle = b.hit ? '#8b7ea8' : '#ffd83b';
      ctx.fill();
      ctx.strokeStyle = b.hit ? '#564b70' : '#fff5b8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = '900 18px "Pretendard", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = b.hit ? '#dfd6f2' : '#4a2600';
      ctx.fillText(b.hit ? '·' : '?', b.w / 2, 23);
    } else {
      // Breakable crunchy floam brick!
      rrect(ctx, 0, 0, b.w, b.h, 6);
      ctx.fillStyle = '#ff8ec0';
      ctx.fill();
      ctx.strokeStyle = '#ffe0ef';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      for (const [cx, cy] of [[9, 10], [22, 10], [15, 20], [8, 24], [24, 23]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCoin(ctx, c) {
    const bob = Math.sin(this.time * 6 + c.x * 0.05) * 3;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    if (c.kind === 'cheki') {
      ctx.fillStyle = '#fff';
      rrect(ctx, -8, -10, 16, 20, 3);
      ctx.fill();
      ctx.fillStyle = '#ff6ba9';
      ctx.fillRect(-6, -7, 12, 10);
    } else {
      ctx.fillStyle = '#ffe55c';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 8.5 : 3.8;
        const a = (Math.PI * i) / 4;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPickup(ctx, pk) {
    ctx.save();
    ctx.translate(pk.x, pk.y);
    const col = pk.type === 'uo' ? '#ff7b00' : pk.type === 'kingblade' ? '#ffd83b' : pk.type === 'cheki' ? '#ff6ba9' : '#ffbe4d';
    ctx.fillStyle = '#1f1338';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(pk.type === 'uo' ? '🔥' : pk.type === 'kingblade' ? '🔦' : pk.type === 'cheki' ? '📸' : '🍯', 0, 4);
    ctx.restore();
  }

  drawMob(ctx, m) {
    ctx.save();
    ctx.translate(m.x, m.y);

    if (m.kind === 'slime') {
      const def = SLIMES[m.material] || SLIMES.clear;
      const sx = m.squished ? 1.45 : 1 + Math.sin(this.time * 8 + m.id) * 0.08;
      const sy = m.squished ? 0.35 : 1 - Math.sin(this.time * 8 + m.id) * 0.08;
      ctx.scale(sx, sy);
      ctx.fillStyle = def.color;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -11, 14, Math.PI, 0);
      ctx.lineTo(14, 0);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cute MapleStory slime eyes
      ctx.fillStyle = '#24183d';
      ctx.beginPath();
      ctx.arc(-5, -11, 2.2, 0, Math.PI * 2);
      ctx.arc(5, -11, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-6, -18, 4.5, 2, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cute underground idol Otaku!
      const cheer = m.converted || m.kind === 'oshi';
      ctx.fillStyle = cheer ? '#ffd83b' : m.kind === 'dd' ? '#6c4ca6' : '#394257';
      ctx.beginPath();
      ctx.arc(0, -8, 12, Math.PI, 0);
      ctx.lineTo(12, 0);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe3cf';
      ctx.beginPath();
      ctx.arc(0, -21, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241c38';
      ctx.beginPath();
      ctx.arc(0, -24, 10.5, Math.PI * 1.05, -0.05);
      ctx.fill();

      if (cheer) {
        ctx.fillStyle = '#ff4f8b';
        ctx.beginPath();
        ctx.arc(-4, -20, 2, 0, Math.PI * 2);
        ctx.arc(4, -20, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(13, -15);
        ctx.rotate(0.3 + Math.sin(this.time * 11) * 0.35);
        ctx.strokeStyle = '#ffd83b';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(0, -10);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = '#241c38';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-6, -20); ctx.lineTo(-2, -20);
        ctx.moveTo(2, -20); ctx.lineTo(6, -20);
        ctx.stroke();
      }

      if (m.speech) {
        ctx.font = '800 10px "Pretendard", sans-serif';
        const tw = ctx.measureText(m.speech).width + 10;
        rrect(ctx, -tw / 2, -48, tw, 17, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fill();
        ctx.fillStyle = '#24183d';
        ctx.textAlign = 'center';
        ctx.fillText(m.speech, 0, -36);
      }
    }

    ctx.restore();
  }

  drawNpc(ctx, npc) {
    const idol = IDOLS[npc.idolId];
    const img = this.sprites[npc.idolId];
    const bob = Math.sin(this.time * 5) * 3;
    ctx.save();
    ctx.translate(npc.x, npc.y - 24 + bob);

    // Floating MapleStory NPC name tag!
    ctx.font = '800 10px "Pretendard", sans-serif';
    ctx.textAlign = 'center';
    rrect(ctx, -28, -42, 56, 16, 8);
    ctx.fillStyle = idol.color;
    ctx.fill();
    ctx.fillStyle = '#1f1235';
    ctx.fillText(`★ ${idol.name}`, 0, -31);

    if (img && img.complete && img.naturalWidth > 0) {
      const dh = 48;
      const dw = dh * (img.naturalWidth / img.naturalHeight);
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    }
    ctx.restore();
  }

  drawFollowingBuddies(ctx, s) {
    s.buddies.forEach((id, idx) => {
      const trailIdx = Math.min(s.trail.length - 1, (idx + 1) * 14);
      const pos = s.trail[trailIdx];
      if (!pos) return;
      const img = this.sprites[id];
      if (!img || !img.complete || !img.naturalWidth) return;
      ctx.save();
      ctx.translate(pos.x, pos.y + Math.sin(this.time * 9 + idx) * 2);
      if (pos.facing < 0) ctx.scale(-1, 1);
      const dh = 42;
      const dw = dh * (img.naturalWidth / img.naturalHeight);
      ctx.drawImage(img, -dw / 2, -dh / 2 + 2, dw, dh);
      ctx.restore();
    });
  }

  drawChusi(ctx, s) {
    const blink = s.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (blink) ctx.globalAlpha = 0.5;

    // UO Superstar glowing aura!
    if (s.uoTimer > 0) {
      ctx.fillStyle = 'rgba(255, 130, 20, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 30 + Math.sin(this.time * 18) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luna Mint Shield bubble!
    if (s.shield > 0) {
      ctx.strokeStyle = 'rgba(77, 225, 214, 0.9)';
      ctx.fillStyle = 'rgba(77, 225, 214, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (s.facing < 0) ctx.scale(-1, 1);
    ctx.scale(s.scaleX, s.scaleY);

    const img = this.sprites.chusi;
    if (img && img.complete && img.naturalWidth > 0) {
      const dh = 54;
      const dw = dh * (img.naturalWidth / img.naturalHeight);
      ctx.drawImage(img, -dw / 2, -dh / 2 - 2, dw, dh);
    } else {
      ctx.fillStyle = '#ffd83b';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawGoalFlag(ctx, gx, gy) {
    ctx.save();
    ctx.translate(gx, gy);
    // Neon stage flagpole
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(-3, -150, 6, 150);
    ctx.fillStyle = '#ffd83b';
    ctx.beginPath();
    ctx.arc(0, -154, 9, 0, Math.PI * 2);
    ctx.fill();
    // Fluttering flag
    const wave = Math.sin(this.time * 6) * 4;
    ctx.fillStyle = '#ff6ba9';
    ctx.beginPath();
    ctx.moveTo(3, -146);
    ctx.lineTo(66, -130 + wave);
    ctx.lineTo(3, -108);
    ctx.closePath();
    ctx.fill();
    ctx.font = '900 10px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('LIVE!', 11, -124 + wave * 0.4);
    ctx.restore();
  }
}
