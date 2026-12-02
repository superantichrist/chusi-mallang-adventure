import { SLIMES, SLIME_IDS, WORLDS } from './data.js';
import { MallangAdventureEngine } from './engine.js';
import { AdventureRenderer } from './renderer.js';

const SAVE_KEY = 'chusi.mallang.adventure.v1';
const $ = id => document.getElementById(id);

function loadSave() {
  const base = { sound: true, cleared: [], bestScore: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!raw) return base;
    if (typeof raw.sound === 'boolean') base.sound = raw.sound;
    if (Array.isArray(raw.cleared)) base.cleared = [...new Set(raw.cleared.filter(n => Number.isInteger(n) && n >= 0 && n < WORLDS.length))];
    if (Number.isFinite(raw.bestScore)) base.bestScore = Math.max(0, Math.floor(raw.bestScore));
  } catch (_) {}
  return base;
}

const save = loadSave();
const audio = window.SlimeAsmrAudio;
const renderer = new AdventureRenderer($('game-canvas'));
const engine = new MallangAdventureEngine(onGameEvent);

let screen = 'home';
let toastTimer = null;
let lastFrame = performance.now();
let resultNextAction = null;

function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {}
}

function toast(msg) {
  clearTimeout(toastTimer);
  $('toast').textContent = msg;
  $('toast').classList.add('visible');
  toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 1900);
}

function syncAudio() {
  audio?.setMuted(!save.sound);
  audio?.setVolume(0.72);
  const icon = save.sound ? '🔊' : '🔇';
  $('home-sound-btn').textContent = icon;
  $('hud-sound-btn').textContent = icon;
}

function setScreen(next) {
  screen = next;
  $('console-shell').dataset.screen = next;
  $('home-screen').hidden = next !== 'home';
  $('hud').hidden = next !== 'play';
  $('pause-screen').hidden = next !== 'pause';
  $('result-screen').hidden = next !== 'result';
}

function nextWorldIndex() {
  for (let i = 0; i < WORLDS.length; i++) {
    if (!save.cleared.includes(i)) return i;
  }
  return 0;
}

function updateHome() {
  const idx = nextWorldIndex();
  $('start-btn').textContent = `▶ 모험 출발! (${WORLDS[idx].id})`;
}

function updateHUD() {
  const s = engine.state;
  const mat = SLIMES[s.groundMaterial] || SLIMES.clear;
  $('hud-world').textContent = s.level.world.title;
  const hearts = '♥'.repeat(Math.max(0, s.hp)) + '♡'.repeat(Math.max(0, s.maxHp - s.hp)) + (s.shield > 0 ? ' 🛡' : '');
  $('hud-hearts').textContent = hearts;
  $('hud-slime').textContent = `${mat.name} · ${mat.word}`;
  $('hud-score').textContent = `★${s.coins} · ${s.score.toLocaleString('ko-KR')}`;
}

function onGameEvent(ev) {
  renderer.onEvent(ev);
  const sfx = fn => { if (save.sound) fn(); };

  if (ev.type === 'slime_jump') {
    sfx(() => audio?.playSlime(ev.material, ev.isDouble ? 0.6 : 0.72, false));
  } else if (ev.type === 'slime_land') {
    sfx(() => audio?.playSlime(ev.material, ev.isSlam ? 1.15 : 0.78, ev.isSlam));
  } else if (ev.type === 'slime_stomp') {
    sfx(() => audio?.playSlime(ev.material, 1.1, true));
  } else if (ev.type === 'slam_start') {
    sfx(() => audio?.cue('slam'));
  } else if (ev.type === 'res_shot' || ev.type === 'coin') {
    sfx(() => audio?.cue('star'));
  } else if (ev.type === 'block_pop' || ev.type === 'kingblade') {
    sfx(() => audio?.cue('kingblade'));
  } else if (ev.type === 'cheki') {
    sfx(() => audio?.cue('cheki'));
  } else if (ev.type === 'uo') {
    sfx(() => audio?.cue('uo'));
  } else if (ev.type === 'otaku_cheer' || ev.type === 'buddy') {
    sfx(() => audio?.cue('buddy'));
  } else if (ev.type === 'cushion') {
    sfx(() => audio?.cue('cushion'));
  } else if (ev.type === 'hurt') {
    sfx(() => audio?.cue('fall'));
  } else if (ev.type === 'world_clear') {
    sfx(() => audio?.cue('fever'));
    if (!save.cleared.includes(ev.worldIndex)) save.cleared.push(ev.worldIndex);
    save.bestScore = Math.max(save.bestScore, ev.score);
    persist();
    showResult(true, ev);
  } else if (ev.type === 'game_over') {
    sfx(() => audio?.cue('fall'));
    save.bestScore = Math.max(save.bestScore, ev.score);
    persist();
    showResult(false, ev);
  }
}

function startWorld(idx) {
  closeModal();
  audio?.unlock();
  syncAudio();
  engine.startWorld(idx);
  setScreen('play');
  updateHUD();
}

function showResult(cleared, ev) {
  setScreen('result');
  const w = WORLDS[ev.worldIndex];
  if (cleared) {
    $('result-eyebrow').textContent = 'LIVE STAGE CLEAR!!';
    $('result-title').textContent = `${w.title} 클리어! 🎉`;
    $('result-summary').textContent = `점수 ${ev.score.toLocaleString('ko-KR')} · 별사탕 ${ev.coins} · 체키 ${ev.cheki}장 · 입덕 ${ev.fansConverted}명`;
    const hasNext = ev.worldIndex + 1 < WORLDS.length;
    $('result-next-btn').textContent = hasNext ? `▶ 다음 월드 (${WORLDS[ev.worldIndex + 1].id})` : '▶ 1-1부터 다시 모험!';
    resultNextAction = () => startWorld(hasNext ? ev.worldIndex + 1 : 0);
  } else {
    $('result-eyebrow').textContent = 'TRY AGAIN';
    $('result-title').textContent = '잠깐 넘어졌어요! 다시 도전!';
    $('result-summary').textContent = `획득 점수 ${ev.score.toLocaleString('ko-KR')} · 별사탕 ${ev.coins}개`;
    $('result-next-btn').textContent = '▶ 바로 재도전!';
    resultNextAction = () => startWorld(ev.worldIndex);
  }
}

// Modals
function openModal(title, html) {
  if (screen === 'play') { engine.pause(); setScreen('pause'); }
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = html;
  $('modal-backdrop').hidden = false;
  $('modal-box').focus({ preventScroll: true });
}

function closeModal() {
  $('modal-backdrop').hidden = true;
}

function openWorldsModal() {
  const html = WORLDS.map((w, idx) => {
    const done = save.cleared.includes(idx);
    return `
      <div class="world-row">
        <div>
          <strong>${done ? '⭐ ' : ''}${w.title}</strong>
          <small>${w.subtitle}</small>
        </div>
        <button class="btn btn-primary" data-world="${idx}" type="button">출발</button>
      </div>
    `;
  }).join('');
  openModal('🗺 5개 횡스크롤 월드 선택', html);
  $('modal-body').querySelectorAll('[data-world]').forEach(btn => {
    btn.addEventListener('click', () => startWorld(Number(btn.dataset.world)));
  });
}

function openAsmrModal() {
  const html = `
    <p style="margin:0;font-size:12px;color:var(--ink-soft);">각 액괴 카드를 눌러 점프·슬램 ASMR 소리를 바로 들어보세요!</p>
    <div class="slime-grid">
      ${SLIME_IDS.map(id => {
        const m = SLIMES[id];
        return `
          <button class="slime-btn" data-slime="${id}" type="button" style="border-left:6px solid ${m.color}">
            <strong>${m.name}</strong>
            <small>${m.word} · 딥: ${m.slamWord}</small>
          </button>
        `;
      }).join('')}
    </div>
  `;
  openModal('🫧 6종 액괴 ASMR 미리 듣기', html);
  $('modal-body').querySelectorAll('[data-slime]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await audio?.unlock();
      if (!save.sound) { save.sound = true; syncAudio(); persist(); }
      const id = btn.dataset.slime;
      audio?.playSlime(id, 1.05, true);
      toast(`${SLIMES[id].name} · ${SLIMES[id].slamWord}`);
    });
  });
}

// Responsive Multi-Touch Gamepad Binding!
function bindHold(el, onDown, onUp) {
  const start = e => {
    e.preventDefault();
    audio?.unlock();
    el.classList.add('pressed');
    onDown();
  };
  const end = e => {
    e.preventDefault();
    el.classList.remove('pressed');
    if (onUp) onUp();
  };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
}

bindHold($('btn-left'), () => engine.setMove('left', true), () => engine.setMove('left', false));
bindHold($('btn-right'), () => engine.setMove('right', true), () => engine.setMove('right', false));
bindHold($('btn-jump'), () => engine.pressJump(), () => engine.releaseJump());
bindHold($('btn-slam'), () => engine.triggerSlam());
bindHold($('btn-res'), () => engine.fireHeart());

// PC Keyboard Controls (MapleStory / Mario classic!)
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!$('modal-backdrop').hidden) { closeModal(); return; }
    if (screen === 'play') { engine.pause(); setScreen('pause'); }
    else if (screen === 'pause') { engine.resume(); setScreen('play'); }
    return;
  }
  if (screen !== 'play') return;
  audio?.unlock();
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') engine.setMove('left', true);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') engine.setMove('right', true);
  if (!e.repeat && (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'z' || e.key === 'Z')) {
    e.preventDefault();
    engine.pressJump();
  }
  if (!e.repeat && (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')) {
    e.preventDefault();
    engine.triggerSlam();
  }
  if (!e.repeat && (e.key === 'x' || e.key === 'X' || e.key === 'Shift')) {
    engine.fireHeart();
  }
});

window.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') engine.setMove('left', false);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') engine.setMove('right', false);
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'z' || e.key === 'Z') {
    engine.releaseJump();
  }
});

// Menu buttons
$('start-btn').addEventListener('click', () => startWorld(nextWorldIndex()));
$('worlds-btn').addEventListener('click', openWorldsModal);
$('asmr-btn').addEventListener('click', openAsmrModal);
$('home-studio-btn').addEventListener('click', openAsmrModal);
const toggleSound = () => {
  save.sound = !save.sound;
  syncAudio();
  persist();
  toast(save.sound ? '액괴 ASMR ON 🔊' : '음소거 🔇');
};
$('home-sound-btn').addEventListener('click', toggleSound);
$('hud-sound-btn').addEventListener('click', toggleSound);
$('hud-pause-btn').addEventListener('click', () => { if (engine.pause()) setScreen('pause'); });
$('pause-resume-btn').addEventListener('click', () => { if (engine.resume()) setScreen('play'); });
$('pause-restart-btn').addEventListener('click', () => startWorld(engine.state.worldIndex));
$('pause-home-btn').addEventListener('click', () => { engine.state.mode = 'idle'; setScreen('home'); updateHome(); });
$('result-next-btn').addEventListener('click', () => { if (resultNextAction) resultNextAction(); });
$('result-retry-btn').addEventListener('click', () => startWorld(engine.state.worldIndex));
$('result-home-btn').addEventListener('click', () => { engine.state.mode = 'idle'; setScreen('home'); updateHome(); });
$('modal-close-btn').addEventListener('click', closeModal);
$('modal-backdrop').addEventListener('click', e => { if (e.target === $('modal-backdrop')) closeModal(); });

function loop(now) {
  const dt = Math.min(0.04, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  engine.step(dt);
  renderer.render(engine, dt);
  if (screen === 'play') updateHUD();
  requestAnimationFrame(loop);
}

syncAudio();
updateHome();
setScreen('home');
requestAnimationFrame(loop);
