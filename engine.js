import { SLIMES, IDOLS, WORLDS } from './data.js';
import { buildLevel, GROUND_Y } from './levels.js';

export const VIEW_W = 640;
export const VIEW_H = 360;

const GRAVITY = 1320;
const JUMP_VEL = -490;
const DOUBLE_JUMP_VEL = -445;
const MAX_RUN_SPEED = 248;

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export class MallangAdventureEngine {
  constructor(onEvent = () => {}) {
    this.onEvent = onEvent;
    this.nextId = 1;
    this.viewW = VIEW_W;
    this.state = this.createEmptyState();
  }

  setViewWidth(w) {
    if (Number.isFinite(w) && w >= 200) this.viewW = w;
  }

  createEmptyState() {
    return {
      mode: 'idle', // idle | play | pause | clear | over
      worldIndex: 0,
      level: buildLevel(0),
      elapsed: 0,
      // Player Chusi
      x: 84,
      y: GROUND_Y - 22,
      w: 28,
      h: 44,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      groundMaterial: 'clear',
      coyoteTimer: 0,
      jumpBuffer: 0,
      airJumps: 1,
      slamming: false,
      scaleX: 1,
      scaleY: 1,
      hp: 3,
      maxHp: 3,
      shield: 0,
      invulnTimer: 0,
      kingbladeLv: 1,
      uoTimer: 0,
      momoTimer: 0,
      rabiBuff: false,
      fireCooldown: 0,
      lastSafeX: 84,
      lastSafeY: GROUND_Y - 22,
      // Follower trail for buddies
      trail: [],
      buddies: [],
      // Dynamic entities
      pickups: [],
      hearts: [],
      popups: [],
      // Camera & stats
      cameraX: 0,
      score: 0,
      coins: 0,
      cheki: 0,
      stompCount: 0,
      fansConverted: 0,
      shakeTimer: 0,
      shakePower: 0,
      bannerText: '',
      bannerSub: '',
      bannerColor: '#ffd83b',
      bannerTimer: 0,
      // Input state
      input: { left: false, right: false, jumpHeld: false }
    };
  }

  emit(ev) {
    try { this.onEvent(ev); } catch (_) {}
  }

  startWorld(worldIndex = 0) {
    const idx = clamp(Math.floor(Number(worldIndex) || 0), 0, WORLDS.length - 1);
    const s = this.createEmptyState();
    s.mode = 'play';
    s.worldIndex = idx;
    s.level = buildLevel(idx);
    s.x = 84;
    s.y = GROUND_Y - s.h / 2;
    s.lastSafeX = s.x;
    s.lastSafeY = s.y;
    s.grounded = true;
    s.groundMaterial = s.level.platforms[0]?.material || 'clear';
    this.state = s;
    this.showBanner(s.level.world.title, s.level.world.subtitle, s.level.world.accent, 2.6);
    this.emit({ type: 'start', worldIndex: idx, world: s.level.world });
  }

  pause() {
    if (this.state.mode !== 'play') return false;
    this.state.mode = 'pause';
    this.state.input.left = false;
    this.state.input.right = false;
    return true;
  }

  resume() {
    if (this.state.mode !== 'pause') return false;
    this.state.mode = 'play';
    return true;
  }

  setMove(dir, active) {
    if (dir === 'left') this.state.input.left = Boolean(active);
    if (dir === 'right') this.state.input.right = Boolean(active);
  }

  pressJump() {
    const s = this.state;
    if (s.mode !== 'play') return false;
    s.input.jumpHeld = true;
    s.jumpBuffer = 0.12;
    // Try immediate jump (ground, coyote, or MapleStory double-jump!)
    return this.tryExecuteJump();
  }

  releaseJump() {
    const s = this.state;
    s.input.jumpHeld = false;
    if (s.vy < -200 && !s.slamming) {
      s.vy *= 0.62;
    }
  }

  tryExecuteJump() {
    const s = this.state;
    const jumpBoost = s.rabiBuff ? 1.12 : 1.0;

    if (s.grounded || s.coyoteTimer > 0) {
      s.grounded = false;
      s.coyoteTimer = 0;
      s.jumpBuffer = 0;
      s.slamming = false;
      const mat = SLIMES[s.groundMaterial] || SLIMES.clear;
      s.vy = JUMP_VEL * Math.min(1.32, mat.bounce) * jumpBoost;
      s.scaleX = 0.8;
      s.scaleY = 1.24;
      this.emit({ type: 'slime_jump', material: s.groundMaterial, x: s.x, y: s.y + s.h / 2, isDouble: false });
      return true;
    }

    if (s.airJumps > 0) {
      s.airJumps--;
      s.jumpBuffer = 0;
      s.slamming = false;
      s.vy = DOUBLE_JUMP_VEL * jumpBoost;
      s.scaleX = 0.82;
      s.scaleY = 1.22;
      this.addPopup(s.x, s.y + 12, '2단 점프! ✨', '#ffd83b', 12);
      this.emit({ type: 'slime_jump', material: s.groundMaterial, x: s.x, y: s.y + s.h / 2, isDouble: true });
      return true;
    }

    return false;
  }

  triggerSlam() {
    const s = this.state;
    if (s.mode !== 'play' || s.grounded || s.slamming) return false;
    s.slamming = true;
    s.vy = Math.max(s.vy, 640);
    s.vx *= 0.35;
    s.scaleX = 0.78;
    s.scaleY = 1.28;
    this.emit({ type: 'slam_start', x: s.x, y: s.y });
    return true;
  }

  fireHeart() {
    const s = this.state;
    if (s.mode !== 'play' || s.fireCooldown > 0) return false;
    s.fireCooldown = s.kingbladeLv >= 2 ? 0.22 : 0.32;
    const count = s.kingbladeLv >= 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      s.hearts.push({
        id: this.nextId++,
        x: s.x + s.facing * 18,
        y: s.y - 4 + (i === 1 ? -10 : 0),
        vx: s.facing * (410 + i * 35),
        vy: i === 1 ? -40 : 0,
        color: s.uoTimer > 0 ? '#ff7b00' : '#ffd83b',
        life: 0.72
      });
    }
    this.emit({ type: 'res_shot', x: s.x, y: s.y });
    return true;
  }

  showBanner(text, sub = '', color = '#ffd83b', duration = 2.2) {
    this.state.bannerText = text;
    this.state.bannerSub = sub;
    this.state.bannerColor = color;
    this.state.bannerTimer = duration;
  }

  addPopup(x, y, text, color = '#fff', size = 13) {
    this.state.popups.push({
      id: this.nextId++,
      x,
      y,
      text,
      color,
      size,
      life: 0.9,
      maxLife: 0.9
    });
    if (this.state.popups.length > 32) this.state.popups.shift();
  }

  step(dt) {
    const d = clamp(Number(dt) || 0, 0, 0.04);
    const s = this.state;
    if (s.mode !== 'play') return;

    s.elapsed += d;
    if (s.coyoteTimer > 0) s.coyoteTimer = Math.max(0, s.coyoteTimer - d);
    if (s.jumpBuffer > 0) s.jumpBuffer = Math.max(0, s.jumpBuffer - d);
    if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - d);
    if (s.uoTimer > 0) s.uoTimer = Math.max(0, s.uoTimer - d);
    if (s.momoTimer > 0) s.momoTimer = Math.max(0, s.momoTimer - d);
    if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - d);
    if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - d);
    if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - d);

    s.scaleX += (1 - s.scaleX) * Math.min(1, d * 14);
    s.scaleY += (1 - s.scaleY) * Math.min(1, d * 14);

    // Update platforms (moving butter ferries & squish oscillation!)
    for (const p of s.level.platforms) {
      if (p.vx !== 0) {
        p.x += p.vx * d;
        if (p.x < p.minX) { p.x = p.minX; p.vx = Math.abs(p.vx); }
        if (p.x > p.maxX) { p.x = p.maxX; p.vx = -Math.abs(p.vx); }
      }
      if (Math.abs(p.squish) > 0.001 || Math.abs(p.squishVel) > 0.001) {
        const f = -210 * p.squish - 15 * p.squishVel;
        p.squishVel += f * d;
        p.squish += p.squishVel * d;
      }
    }

    for (const b of s.level.blocks) {
      if (b.bumpY < 0) {
        b.bumpY = Math.min(0, b.bumpY + 95 * d);
      }
    }

    // Horizontal movement (extra silky glide on Butter Slime!)
    const maxSpd = MAX_RUN_SPEED * (s.uoTimer > 0 ? 1.32 : 1.0);
    const slippery = s.grounded && s.groundMaterial === 'butter';
    const accel = slippery ? 780 : 1750;
    const friction = slippery ? 420 : 1650;

    if (s.input.left && !s.input.right) {
      s.facing = -1;
      s.vx = Math.max(-maxSpd, s.vx - accel * d);
    } else if (s.input.right && !s.input.left) {
      s.facing = 1;
      s.vx = Math.min(maxSpd, s.vx + accel * d);
    } else {
      if (Math.abs(s.vx) <= friction * d) s.vx = 0;
      else s.vx -= Math.sign(s.vx) * friction * d;
    }

    // Apply X & solid block wall collision
    const halfW = s.w / 2;
    const halfH = s.h / 2;
    s.x = clamp(s.x + s.vx * d, halfW + 4, s.level.width - halfW - 4);

    for (const b of s.level.blocks) {
      if (b.broken) continue;
      if (this.rectOverlap(s.x - halfW, s.y - halfH, s.w, s.h, b.x, b.y, b.w, b.h)) {
        if (s.vx > 0) s.x = b.x - halfW;
        else if (s.vx < 0) s.x = b.x + b.w + halfW;
        s.vx = 0;
      }
    }

    // Gravity & Y movement
    const prevBottom = s.y + halfH;
    const prevTop = s.y - halfH;
    const wasGrounded = s.grounded;
    s.vy = Math.min(s.slamming ? 780 : 620, s.vy + GRAVITY * d);
    s.y += s.vy * d;
    s.grounded = false;

    // Platform landing collisions
    if (s.vy >= 0) {
      const nowBottom = s.y + halfH;
      for (const p of s.level.platforms) {
        if (p.broken) continue;
        const withinX = s.x + halfW - 4 > p.x && s.x - halfW + 4 < p.x + p.w;
        if (withinX && prevBottom <= p.y + 10 && nowBottom >= p.y) {
          this.landOnPlatform(p, wasGrounded);
          break;
        }
      }
    }

    // Block vertical collisions (land on top OR Mario head-bonk from below!)
    for (const b of s.level.blocks) {
      if (b.broken) continue;
      const withinX = s.x + halfW - 3 > b.x && s.x - halfW + 3 < b.x + b.w;
      if (!withinX) continue;

      if (s.vy >= 0 && prevBottom <= b.y + 10 && s.y + halfH >= b.y) {
        s.y = b.y - halfH;
        const wasSlam = s.slamming;
        s.slamming = false;
        s.vy = 0;
        s.grounded = true;
        s.airJumps = 1;
        s.groundMaterial = b.material || 'floam';
        if (wasSlam && b.kind === 'floam') {
          b.broken = true;
          s.vy = -260;
          s.grounded = false;
          s.score += 80;
          this.addPopup(b.x + 16, b.y, '와작— 바사삭!!', '#ffe0ef', 14);
          this.emit({ type: 'slime_land', material: 'floam', isSlam: true, x: b.x + 16, y: b.y });
        } else if (!wasGrounded) {
          this.emit({ type: 'slime_land', material: s.groundMaterial, isSlam: wasSlam, x: s.x, y: b.y });
        }
      } else if (s.vy < 0 && prevTop >= b.y + b.h - 10 && s.y - halfH <= b.y + b.h) {
        s.y = b.y + b.h + halfH;
        s.vy = 45;
        this.hitBlockFromBelow(b);
      }
    }

    if (wasGrounded && !s.grounded && s.vy >= 0) {
      s.coyoteTimer = 0.11;
    }

    // Buffered jump executes right on landing!
    if (s.grounded && s.jumpBuffer > 0) {
      this.tryExecuteJump();
    }

    // Record breadcrumb trail for following idol buddies!
    s.trail.unshift({ x: s.x, y: s.y, facing: s.facing });
    if (s.trail.length > 90) s.trail.pop();

    // Update collectibles, pickups, hearts, mobs, NPCs
    this.updateCoins();
    this.updatePickups(d);
    this.updateHearts(d);
    this.updateMobs(d);
    this.updateNpcs();
    this.updatePopups(d);

    // Smooth camera tracking ahead of Chusi
    const vw = this.viewW || VIEW_W;
    const targetCamX = clamp(s.x - vw * 0.36, 0, Math.max(0, s.level.width - vw));
    s.cameraX += (targetCamX - s.cameraX) * Math.min(1, d * 8);

    // Pitfall safety respawn
    if (s.y > VIEW_H + 64) {
      this.handlePitfall();
    }

    // Check Live Stage Goal Flag!
    if (s.x >= s.level.goalX - 18) {
      s.mode = 'clear';
      s.score += 500 + s.hp * 150 + s.cheki * 80;
      this.emit({
        type: 'world_clear',
        worldIndex: s.worldIndex,
        score: s.score,
        coins: s.coins,
        cheki: s.cheki,
        stompCount: s.stompCount,
        fansConverted: s.fansConverted
      });
    }
  }

  landOnPlatform(p, wasGrounded) {
    const s = this.state;
    const mat = SLIMES[p.material] || SLIMES.clear;
    const wasSlam = s.slamming;
    const halfH = s.h / 2;

    s.y = p.y - halfH;
    s.slamming = false;
    s.airJumps = 1;
    s.groundMaterial = p.material;

    // Carry Chusi along moving Butter Slime ferries
    if (p.vx !== 0) s.x += p.vx * 0.016;

    // Remember safe ground for pitfall rescue
    if (!p.oneWay && p.w >= 140 && p.material !== 'floam') {
      s.lastSafeX = clamp(s.x, p.x + 28, p.x + p.w - 28);
      s.lastSafeY = p.y - halfH;
    }

    // Bouncy Jelly Spring Pad (automatic sky-high Maple bounce!)
    if (mat.spring) {
      s.vy = JUMP_VEL * (wasSlam ? 1.62 : 1.44);
      s.grounded = false;
      s.scaleX = 1.32;
      s.scaleY = 0.72;
      p.squish = 1.25;
      p.squishVel = 6;
      s.score += wasSlam ? 90 : 40;
      this.addPopup(s.x, p.y - 18, wasSlam ? mat.slamWord : mat.word, mat.accent, wasSlam ? 15 : 13);
      this.emit({ type: 'slime_land', material: 'jelly', isSlam: true, x: s.x, y: p.y });
      return;
    }

    s.vy = 0;
    s.grounded = true;

    if (!wasGrounded || wasSlam) {
      p.squish = wasSlam ? 1.2 : 0.75;
      p.squishVel = wasSlam ? 5.5 : 3.4;
      s.scaleX = wasSlam ? 1.35 : 1.2;
      s.scaleY = wasSlam ? 0.68 : 0.82;

      if (wasSlam) {
        s.shakeTimer = 0.16;
        s.shakePower = 4.5;
        s.score += 50;
        // Slam shockwave converts nearby otaku and pops nearby slime mobs!
        for (const m of s.level.mobs) {
          if (!m.squished && !m.converted && Math.abs(m.x - s.x) < 95 && Math.abs(m.y - p.y) < 42) {
            this.stompMob(m, true);
          }
        }
        if (mat.breakable && p.oneWay) p.broken = true;
      }

      this.addPopup(s.x, p.y - 16, wasSlam ? mat.slamWord : mat.word, mat.accent, wasSlam ? 14.5 : 12);
      this.emit({ type: 'slime_land', material: p.material, isSlam: wasSlam, x: s.x, y: p.y });
    }
  }

  hitBlockFromBelow(b) {
    const s = this.state;
    b.bumpY = -10;
    if (b.kind === 'floam') {
      b.broken = true;
      s.score += 60;
      this.addPopup(b.x + 16, b.y - 6, '바사삭! +60', '#ffe0ef', 13);
      this.emit({ type: 'slime_land', material: 'floam', isSlam: true, x: b.x + 16, y: b.y });
      return;
    }

    if (b.hit) {
      this.emit({ type: 'slime_land', material: 'butter', isSlam: false, x: b.x + 16, y: b.y });
      return;
    }

    b.hit = true;
    const reward = b.reward || 'star';
    if (reward === 'star') {
      s.coins += 3;
      s.score += 90;
      this.addPopup(b.x + 16, b.y - 14, '★ ×3!', '#ffd83b', 14);
      this.emit({ type: 'coin', x: b.x + 16, y: b.y });
    } else {
      s.pickups.push({
        id: this.nextId++,
        type: reward,
        x: b.x + 16,
        y: b.y - 14,
        vx: 42,
        vy: -210,
        alive: true
      });
      this.addPopup(b.x + 16, b.y - 16, '아이템 뿅! ✨', '#ffd83b', 13);
      this.emit({ type: 'block_pop', reward, x: b.x + 16, y: b.y });
    }
  }

  updateCoins() {
    const s = this.state;
    const mult = s.momoTimer > 0 ? 2 : 1;
    for (const c of s.level.coins) {
      if (c.taken) continue;
      if (Math.hypot(s.x - c.x, s.y - c.y) < 28) {
        c.taken = true;
        if (c.kind === 'cheki') {
          s.cheki++;
          s.score += 120 * mult;
          this.addPopup(c.x, c.y - 10, '📸 체키 +120', '#ff6ba9', 13);
          this.emit({ type: 'cheki', x: c.x, y: c.y });
        } else {
          s.coins++;
          s.score += 25 * mult;
          this.emit({ type: 'coin', x: c.x, y: c.y });
        }
      }
    }
  }

  updatePickups(d) {
    const s = this.state;
    for (const pk of s.pickups) {
      if (!pk.alive) continue;
      pk.vy += 880 * d;
      pk.x += pk.vx * d;
      pk.y += pk.vy * d;
      for (const p of s.level.platforms) {
        if (p.broken) continue;
        if (pk.x > p.x && pk.x < p.x + p.w && pk.y + 12 >= p.y && pk.y < p.y + 14 && pk.vy > 0) {
          pk.y = p.y - 12;
          pk.vy = -120;
        }
      }
      if (Math.hypot(s.x - pk.x, s.y - pk.y) < 32) {
        pk.alive = false;
        this.collectPickup(pk);
      } else if (pk.y > VIEW_H + 60) {
        pk.alive = false;
      }
    }
    s.pickups = s.pickups.filter(p => p.alive);
  }

  collectPickup(pk) {
    const s = this.state;
    if (pk.type === 'kingblade') {
      s.kingbladeLv = 2;
      s.score += 200;
      this.addPopup(pk.x, pk.y - 12, '🔦 더블 킹블 파워 UP!', '#ffd83b', 15);
      this.emit({ type: 'kingblade', x: pk.x, y: pk.y });
    } else if (pk.type === 'uo') {
      s.uoTimer = 6.5;
      s.score += 300;
      this.showBanner('울트라 오렌지 (UO) 슈퍼스타!!', '6.5초간 무적 질주 & 연쇄 액괴 ASMR!', '#ff7b00', 2.0);
      this.emit({ type: 'uo', x: pk.x, y: pk.y });
    } else if (pk.type === 'cheki') {
      s.cheki++;
      s.score += 180;
      this.addPopup(pk.x, pk.y - 12, '📸 황금 체키권!', '#ff6ba9', 14);
      this.emit({ type: 'cheki', x: pk.x, y: pk.y });
    } else if (pk.type === 'honey') {
      s.hp = Math.min(s.maxHp, s.hp + 1);
      s.score += 120;
      this.addPopup(pk.x, pk.y - 12, '🍯 꿀물 하트 회복 ♥', '#ffbe4d', 14);
      this.emit({ type: 'buddy', x: pk.x, y: pk.y });
    }
  }

  updateHearts(d) {
    const s = this.state;
    for (const h of s.hearts) {
      h.life -= d;
      h.x += h.vx * d;
      h.y += h.vy * d;
      for (const m of s.level.mobs) {
        if (m.squished || m.converted) continue;
        if (Math.hypot(h.x - m.x, h.y - (m.y - 16)) < 24) {
          h.life = 0;
          this.stompMob(m, false, true);
          break;
        }
      }
    }
    s.hearts = s.hearts.filter(h => h.life > 0);
  }

  updateMobs(d) {
    const s = this.state;
    for (const m of s.level.mobs) {
      if (m.squished) {
        m.squishTimer -= d;
        continue;
      }
      if (!m.converted) {
        m.x += m.vx * d;
        if (m.x < m.minX) { m.x = m.minX; m.vx = Math.abs(m.vx); }
        if (m.x > m.maxX) { m.x = m.maxX; m.vx = -Math.abs(m.vx); }
      }

      const dx = Math.abs(s.x - m.x);
      const dy = s.y - (m.y - 16);
      if (dx < 26 && Math.abs(dy) < 28) {
        if (s.uoTimer > 0) {
          this.stompMob(m, true);
        } else if (m.kind === 'oshi' || m.kind === 'jijang' || m.kind === 'dd') {
          if (!m.converted) this.stompMob(m, s.vy > 40);
        } else {
          // Mischievous Slime Mob: Mario stomp from above, or bump damage from side!
          if (s.vy > 40 && s.y < m.y - 12) {
            this.stompMob(m, true);
            s.vy = s.slamming ? -430 : -380;
            s.slamming = false;
            s.airJumps = 1;
          } else if (s.invulnTimer <= 0) {
            this.takeDamage(m.x);
          }
        }
      }
    }
    s.level.mobs = s.level.mobs.filter(m => !m.squished || m.squishTimer > 0);
  }

  stompMob(m, bounce = false, fromHeart = false) {
    const s = this.state;
    if (m.kind === 'slime') {
      if (m.squished) return;
      m.squished = true;
      m.squishTimer = 0.45;
      s.stompCount++;
      s.score += 120 * (s.momoTimer > 0 ? 2 : 1);
      const mat = SLIMES[m.material] || SLIMES.clear;
      this.addPopup(m.x, m.y - 26, mat.slamWord, mat.accent, 14);
      this.emit({ type: 'slime_stomp', material: m.material, x: m.x, y: m.y - 12 });
    } else {
      if (m.converted) return;
      m.converted = true;
      s.fansConverted++;
      s.score += 160 * (s.momoTimer > 0 ? 2 : 1);
      m.speech = m.kind === 'jijang' ? '입덕 완료!! 💛' : m.kind === 'dd' ? '오늘부터 츄시!!' : '츄시 최고!!';
      this.addPopup(m.x, m.y - 34, m.speech, '#ffd83b', 14);
      if (bounce && !fromHeart) {
        s.vy = -370;
        s.airJumps = 1;
      }
      this.emit({ type: 'otaku_cheer', kind: m.kind, x: m.x, y: m.y - 16 });
    }
  }

  updateNpcs() {
    const s = this.state;
    for (const npc of s.level.npcs) {
      if (npc.joined) continue;
      if (Math.hypot(s.x - npc.x, s.y - (npc.y - 22)) < 42) {
        npc.joined = true;
        const idol = IDOLS[npc.idolId];
        if (!s.buddies.includes(npc.idolId)) s.buddies.push(npc.idolId);
        if (npc.idolId === 'luna') s.shield = Math.min(2, s.shield + 1);
        if (npc.idolId === 'momo') s.momoTimer = 25;
        if (npc.idolId === 'rabi') s.rabiBuff = true;
        this.showBanner(`${idol.name} 동료 합류!!`, idol.buff, idol.color, 2.4);
        this.addPopup(npc.x, npc.y - 44, `${idol.name} JOIN!`, idol.color, 15);
        this.emit({ type: 'buddy', idolId: npc.idolId, x: npc.x, y: npc.y });
      }
    }
  }

  takeDamage(sourceX) {
    const s = this.state;
    if (s.shield > 0) {
      s.shield--;
      s.invulnTimer = 1.2;
      s.vy = -260;
      this.addPopup(s.x, s.y - 24, '루나 실드 방어!', '#4de1d6', 14);
      this.emit({ type: 'cushion', x: s.x, y: s.y });
      return;
    }
    s.hp = Math.max(0, s.hp - 1);
    s.invulnTimer = 1.5;
    s.vy = -280;
    s.vx = s.x < sourceX ? -180 : 180;
    s.shakeTimer = 0.22;
    s.shakePower = 6;
    this.addPopup(s.x, s.y - 24, '아야! 조심!', '#ff526b', 14);
    this.emit({ type: 'hurt', hp: s.hp });
    if (s.hp <= 0) {
      s.mode = 'over';
      this.emit({ type: 'game_over', worldIndex: s.worldIndex, score: s.score, coins: s.coins });
    }
  }

  handlePitfall() {
    const s = this.state;
    if (s.shield > 0) {
      s.shield--;
      s.x = s.lastSafeX;
      s.y = s.lastSafeY - 30;
      s.vx = 0;
      s.vy = -220;
      s.invulnTimer = 1.4;
      this.addPopup(s.x, s.y - 20, '루나 민트 구출!', '#4de1d6', 14);
      this.emit({ type: 'cushion', x: s.x, y: s.y });
      return;
    }
    s.hp = Math.max(0, s.hp - 1);
    if (s.hp <= 0) {
      s.mode = 'over';
      this.emit({ type: 'game_over', worldIndex: s.worldIndex, score: s.score, coins: s.coins });
    } else {
      s.x = s.lastSafeX;
      s.y = s.lastSafeY - 30;
      s.vx = 0;
      s.vy = -180;
      s.invulnTimer = 1.6;
      this.addPopup(s.x, s.y - 20, '안전 발판 복귀!', '#ffd83b', 14);
      this.emit({ type: 'hurt', hp: s.hp });
    }
  }

  updatePopups(d) {
    const s = this.state;
    for (const p of s.popups) {
      p.life -= d;
      p.y -= 34 * d;
    }
    s.popups = s.popups.filter(p => p.life > 0);
  }

  rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }
}
