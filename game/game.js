// Lullock — the bedtime puzzle that dims you to sleep.
//
// One slow rotating puzzle, written from scratch for the make.fun bounty
// "Lullock: the bedtime puzzle that dims you to sleep".
//
// A session: a crescent moon piece turns at a gentle pace. The player drags
// it, slowly, into its place in the night sky. As the piece nears home the
// scene gradually dims and the ambient sound gradually quiets. When the moon
// slots in, the session closes on a short breathing cue, then goodnight.
// No score, no timer, no fail state, no fast action. Everything is drawn in
// code; the sound is generated with WebAudio. No network, no assets.

'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const titleEl = document.getElementById('title');
const endEl = document.getElementById('end');
const beginBtn = document.getElementById('beginBtn');
const againBtn = document.getElementById('againBtn');
const soundBtn = document.getElementById('soundBtn');

let W = 0; // canvas CSS width
let H = 0; // canvas CSS height
let DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layout();
}
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ layout

// The socket (where the moon belongs) and the piece's resting place,
// recomputed from the window size so the game fits any desktop window.
const socket = { x: 0, y: 0, angle: -0.5, r: 78 };
const piece = { x: 0, y: 0, tx: 0, ty: 0, angle: 0.9, r: 78, dragging: false };

function layout() {
  socket.x = W * 0.62;
  socket.y = H * 0.36;
  if (!state.started) {
    piece.x = W * 0.26;
    piece.y = H * 0.66;
    piece.tx = piece.x;
    piece.ty = piece.y;
  }
}

// ------------------------------------------------------------------ state

const state = {
  phase: 'title', // title | playing | settle | breathing | goodnight
  started: false,
  elapsed: 0, // seconds since Begin
  progress: 0, // 0..1 — how far the night has dimmed
  settleT: 0,
  breathT: 0,
  breathCycle: 0, // 0..1 within the current in/out half
  breathIn: true,
  breathsDone: 0,
  muted: false,
  snapGlow: 0,
};

// Stars, fixed at load: position, radius, twinkle phase and speed.
const stars = [];
for (let i = 0; i < 110; i++) {
  stars.push({
    x: Math.random(),
    y: Math.random() * 0.62,
    r: 0.6 + Math.random() * 1.5,
    ph: Math.random() * Math.PI * 2,
    sp: 0.25 + Math.random() * 0.6,
  });
}

// ------------------------------------------------------------------ audio

// A soft pad chord, generated, never fetched. Its volume follows the dimming:
// as the night deepens the sound quiets with it.
let audio = null; // { ctx, master, padGain, breathGain }

function ensureAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const master = ac.createGain();
    master.gain.value = state.muted ? 0 : 0.9;
    master.connect(ac.destination);

    const padGain = ac.createGain();
    padGain.gain.value = 0.055;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    padGain.connect(filter);
    filter.connect(master);

    // F major 7, low and warm: F3, A3, C4, E4.
    const freqs = [174.61, 220.0, 261.63, 329.63];
    for (const f of freqs) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 6;
      o.connect(padGain);
      o.start();
    }
    // A slow swell so the pad breathes on its own.
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();

    const breathGain = ac.createGain();
    breathGain.gain.value = 0;
    const breathOsc = ac.createOscillator();
    breathOsc.type = 'sine';
    breathOsc.frequency.value = 392.0;
    breathOsc.connect(breathGain);
    breathGain.connect(master);
    breathOsc.start();

    audio = { ctx: ac, master, padGain, breathGain };
  } catch (e) {
    audio = null; // sound is optional; the game plays on without it
  }
}

function chime() {
  if (!audio) return;
  try {
    const ac = audio.ctx;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 2.5);
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = 880;
    o.connect(g);
    g.connect(audio.master);
    o.start();
    o.stop(ac.currentTime + 2.6);
    const o2 = ac.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 1318.5;
    const g2 = ac.createGain();
    g2.gain.setValueAtTime(0.05, ac.currentTime);
    g2.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 2.0);
    o2.connect(g2);
    g2.connect(audio.master);
    o2.start();
    o2.stop(ac.currentTime + 2.1);
  } catch (e) { /* soft sound, never fatal */ }
}

function updateAudio() {
  if (!audio) return;
  try {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    const quiet = 1 - 0.85 * state.progress; // the sound quiets as night falls
    audio.padGain.gain.value = 0.055 * quiet;
    const breathTarget = state.phase === 'breathing'
      ? (state.breathIn ? 0.05 * state.breathCycle : 0.05 * (1 - state.breathCycle))
      : 0;
    audio.breathGain.gain.value += (breathTarget - audio.breathGain.gain.value) * 0.06;
    audio.master.gain.value = state.muted ? 0 : 0.9;
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------ the moon

// The crescent, pre-rendered once to an offscreen canvas so the piece and
// the socket share exactly the same shape.
const MOON_SIZE = 260;
const moonCanvas = document.createElement('canvas');
moonCanvas.width = MOON_SIZE;
moonCanvas.height = MOON_SIZE;
(function paintMoon() {
  const m = moonCanvas.getContext('2d');
  const c = MOON_SIZE / 2;
  const grad = m.createRadialGradient(c, c, 10, c, c, 95);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.7, '#f5d67b');
  grad.addColorStop(1, '#e8b64c');
  m.fillStyle = grad;
  m.beginPath();
  m.arc(c, c, 82, 0, Math.PI * 2);
  m.fill();
  // Bite out the crescent's hollow.
  m.globalCompositeOperation = 'destination-out';
  m.beginPath();
  m.arc(c + 36, c - 20, 74, 0, Math.PI * 2);
  m.fill();
  m.globalCompositeOperation = 'source-over';
})();

function drawMoon(x, y, r, angle, alpha, glow) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (glow > 0) {
    ctx.shadowColor = 'rgba(245, 214, 123, 0.8)';
    ctx.shadowBlur = 26 * glow;
  }
  const s = (r * 2 / 190) * (MOON_SIZE / MOON_SIZE);
  ctx.scale(s, s);
  ctx.drawImage(moonCanvas, -MOON_SIZE / 2, -MOON_SIZE / 2);
  ctx.restore();
}

function drawSocket(t) {
  const pulse = 0.32 + 0.13 * Math.sin(t * 0.9);
  ctx.save();
  ctx.translate(socket.x, socket.y);
  ctx.rotate(socket.angle);
  ctx.globalAlpha = pulse * (1 - state.progress * 0.4);
  ctx.strokeStyle = '#f5d67b';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(245, 214, 123, 0.7)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, socket.r, 0.35, Math.PI * 2 - 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, socket.r * 0.72, 0.5, Math.PI * 2 - 0.5);
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ scenery

function drawSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1030');
  g.addColorStop(0.55, '#141b42');
  g.addColorStop(1, '#1d2447');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawStars(t) {
  const fade = 1 - state.progress * 0.75;
  for (const s of stars) {
    const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph))) * fade;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHills() {
  ctx.fillStyle = '#0d1330';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    ctx.lineTo(x, H * 0.86 + Math.sin(x * 0.004 + 1.2) * H * 0.03);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#090d24';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    ctx.lineTo(x, H * 0.93 + Math.sin(x * 0.006 + 4.0) * H * 0.025);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawCottage() {
  // A small house with one warm window; its light dims with the night too.
  const cx = W * 0.13;
  const cy = H * 0.88;
  const w = Math.min(110, W * 0.09);
  const h = w * 0.72;
  const warm = 1 - state.progress * 0.8;
  ctx.save();
  ctx.fillStyle = '#101736';
  ctx.fillRect(cx - w / 2, cy - h, w, h);
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 - 8, cy - h);
  ctx.lineTo(cx, cy - h - w * 0.45);
  ctx.lineTo(cx + w / 2 + 8, cy - h);
  ctx.closePath();
  ctx.fillStyle = '#0b1030';
  ctx.fill();
  ctx.fillStyle = `rgba(255, 196, 110, ${0.25 + 0.65 * warm})`;
  ctx.shadowColor = 'rgba(255, 196, 110, 0.9)';
  ctx.shadowBlur = 22 * warm;
  ctx.fillRect(cx - w * 0.16, cy - h * 0.62, w * 0.32, h * 0.42);
  ctx.restore();
}

function drawHint(t) {
  if (state.phase !== 'playing') return;
  ctx.save();
  ctx.globalAlpha = 0.75 * (1 - state.progress * 0.6);
  ctx.fillStyle = '#cfd4ee';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Drag the moon into its place in the sky — slowly. There is no hurry.', W / 2, H - 26);
  ctx.restore();
}

// ------------------------------------------------------------------ breathing

const BREATH_HALF = 4; // seconds per inhale / exhale
const BREATH_CYCLES = 2; // two full breaths, then goodnight

function drawBreathing(t) {
  const cx = W / 2;
  const cy = H * 0.44;
  const base = Math.min(W, H) * 0.11;
  const swell = base * (0.55 + 0.45 * (state.breathIn ? state.breathCycle : 1 - state.breathCycle));
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, swell + 40);
  g.addColorStop(0, 'rgba(196, 181, 253, 0.55)');
  g.addColorStop(0.7, 'rgba(147, 140, 220, 0.18)');
  g.addColorStop(1, 'rgba(147, 140, 220, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, swell + 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, swell, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8e4d8';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.breathIn ? 'Breathe in…' : 'Breathe out…', cx, cy + H * 0.28);
  ctx.font = '15px Georgia, serif';
  ctx.globalAlpha = 0.7;
  ctx.fillText('Follow the circle. Let the night finish the work.', cx, cy + H * 0.28 + 30);
  ctx.restore();
}

function drawGoodnight() {
  // The DOM overlay carries the words; the canvas keeps the settled sky.
}

// ------------------------------------------------------------------ dimming

function drawDim() {
  const p = state.progress;
  if (p <= 0) return;
  // The scene dims smoothly as the session deepens, strongest at the edges.
  const v = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, `rgba(3, 5, 18, ${0.28 * p})`);
  v.addColorStop(1, `rgba(3, 5, 18, ${0.62 * p})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// ------------------------------------------------------------------ update

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function update(dt, t) {
  if (state.phase === 'playing') {
    state.elapsed += dt;
    // The piece turns at a gentle pace, on its own, all session long.
    piece.angle += dt * 0.07;
    // Keep the piece's target inside the window: keyboard nudges and fast
    // drags can otherwise push it off-screen, where it cannot be reached.
    piece.tx = Math.max(50, Math.min(W - 50, piece.tx));
    piece.ty = Math.max(50, Math.min(H - 50, piece.ty));
    // Ease toward the pointer when dragged.
    piece.x += (piece.tx - piece.x) * 0.14;
    piece.y += (piece.ty - piece.y) * 0.14;

    const dx = socket.x - piece.x;
    const dy = socket.y - piece.y;
    const dist = Math.hypot(dx, dy);
    const ad = Math.abs(angleDiff(piece.angle, socket.angle));

    // Near home, the moon is gently guided in: rotation eases to the
    // socket's angle and the piece drifts toward it. Nothing can fail.
    if (dist < 150) {
      piece.angle += angleDiff(socket.angle, piece.angle) * 0.03;
      piece.tx += dx * 0.02;
      piece.ty += dy * 0.02;
    }

    // Dimming builds two ways: slowly with time, faster as the moon nears
    // home. Either alone can carry the night most of the way.
    const timeP = Math.min(1, state.elapsed / 60);
    const nearP = Math.max(0, 1 - dist / 520);
    const target = Math.max(timeP * 0.85, nearP);
    state.progress += (target - state.progress) * Math.min(1, dt * 0.5);
    state.progress = Math.max(0, Math.min(1, state.progress));

    if (dist < 26 && ad < 0.14) {
      piece.x = socket.x;
      piece.y = socket.y;
      piece.angle = socket.angle;
      state.phase = 'settle';
      state.settleT = 0;
      state.snapGlow = 1;
      chime();
    }
  } else if (state.phase === 'settle') {
    state.settleT += dt;
    state.snapGlow = Math.max(0, 1 - state.settleT / 1.2);
    state.progress += (1 - state.progress) * Math.min(1, dt * 0.8);
    if (state.settleT > 1.4) {
      state.phase = 'breathing';
      state.breathT = 0;
      state.breathIn = true;
      state.breathCycle = 0;
      state.breathsDone = 0;
    }
  } else if (state.phase === 'breathing') {
    state.breathT += dt;
    state.breathCycle = Math.min(1, state.breathT / BREATH_HALF);
    // The night keeps deepening through the breathing cue, to its darkest.
    state.progress += (1 - state.progress) * Math.min(1, dt * 0.4);
    if (state.breathCycle >= 1) {
      state.breathT = 0;
      state.breathCycle = 0;
      if (state.breathIn) {
        state.breathIn = false;
      } else {
        state.breathIn = true;
        state.breathsDone += 1;
        if (state.breathsDone >= BREATH_CYCLES) {
          state.phase = 'goodnight';
          endEl.classList.remove('hidden');
        }
      }
    }
  }
  updateAudio();
}

// ------------------------------------------------------------------ render

function render(t) {
  ctx.clearRect(0, 0, W, H);
  drawSky(t);
  drawStars(t);
  drawHills();
  drawCottage();

  if (state.phase === 'title') {
    drawMoon(piece.x, piece.y, piece.r, piece.angle, 0.9, 0.4);
    drawSocket(t);
  } else if (state.phase === 'playing' || state.phase === 'settle') {
    drawSocket(t);
    const glow = 0.5 + state.snapGlow * 1.6;
    drawMoon(piece.x, piece.y, piece.r, piece.angle, 1, glow);
  } else if (state.phase === 'breathing' || state.phase === 'goodnight') {
    drawMoon(socket.x, socket.y, socket.r, socket.angle, 1, 0.9);
  }

  if (state.phase === 'breathing') drawBreathing(t);
  drawHint(t);
  drawDim();
}

// ------------------------------------------------------------------ loop

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ input

function pointerPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.phase !== 'playing') return;
  const p = pointerPos(e);
  if (Math.hypot(p.x - piece.x, p.y - piece.y) < 150) {
    piece.dragging = true;
    piece.tx = p.x;
    piece.ty = p.y;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(e.pointerId);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!piece.dragging || state.phase !== 'playing') return;
  const p = pointerPos(e);
  piece.tx = p.x;
  piece.ty = p.y;
});

function endDrag() {
  piece.dragging = false;
  canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (e) => {
  if (state.phase !== 'playing') return;
  const step = 26;
  if (e.key === 'ArrowLeft') { piece.tx -= step; e.preventDefault(); }
  if (e.key === 'ArrowRight') { piece.tx += step; e.preventDefault(); }
  if (e.key === 'ArrowUp') { piece.ty -= step; e.preventDefault(); }
  if (e.key === 'ArrowDown') { piece.ty += step; e.preventDefault(); }
});

// ------------------------------------------------------------------ buttons

function start() {
  if (state.phase !== 'title') return;
  ensureAudio();
  state.started = true;
  state.phase = 'playing';
  titleEl.classList.add('hidden');
  piece.tx = piece.x;
  piece.ty = piece.y;
}

beginBtn.addEventListener('click', start);

againBtn.addEventListener('click', () => {
  endEl.classList.add('hidden');
  titleEl.classList.remove('hidden');
  state.phase = 'title';
  state.started = false;
  state.elapsed = 0;
  state.progress = 0;
  state.snapGlow = 0;
  state.breathsDone = 0;
  state.breathIn = true;
  state.breathCycle = 0;
  piece.angle = 0.9;
  layout();
});

soundBtn.addEventListener('click', () => {
  state.muted = !state.muted;
  soundBtn.textContent = state.muted ? 'Sound: off' : 'Sound: on';
  if (audio) audio.master.gain.value = state.muted ? 0 : 0.9;
});

// ------------------------------------------------------------------ test handle

window.__lullock = {
  state: () => ({
    phase: state.phase,
    progress: +state.progress.toFixed(3),
    elapsed: +state.elapsed.toFixed(1),
    piece: { x: Math.round(piece.x), y: Math.round(piece.y), angle: +piece.angle.toFixed(3) },
    socket: { x: Math.round(socket.x), y: Math.round(socket.y) },
    dist: Math.round(Math.hypot(socket.x - piece.x, socket.y - piece.y)),
    angleDiff: +Math.abs(angleDiff(piece.angle, socket.angle)).toFixed(3),
    breathsDone: state.breathsDone,
  }),
  start,
  reset: () => againBtn.click(),
  // Staging helpers for screenshots and tests only.
  setElapsed: (s) => { state.elapsed = s; },
  placeNearSocket: () => {
    piece.x = socket.x - 60;
    piece.y = socket.y + 40;
    piece.tx = socket.x;
    piece.ty = socket.y;
    piece.angle = socket.angle + 0.1;
  },
};

resize();
requestAnimationFrame(frame);
