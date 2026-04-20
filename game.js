/* ============================================================
   NEON DROP — a merge-and-drop puzzle game
============================================================ */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const TIERS = [
  { r: 14, c1: '#ff00ff', c2: '#ff66ff', pts: 1 },
  { r: 18, c1: '#00ffff', c2: '#66ffff', pts: 3 },
  { r: 24, c1: '#ffee00', c2: '#fff866', pts: 6 },
  { r: 30, c1: '#00ff88', c2: '#66ffaa', pts: 12 },
  { r: 38, c1: '#ff6600', c2: '#ff9944', pts: 25 },
  { r: 48, c1: '#ff0066', c2: '#ff4488', pts: 50 },
  { r: 58, c1: '#aa00ff', c2: '#cc66ff', pts: 100 },
  { r: 72, c1: '#ffffff', c2: '#aaeeff', pts: 250 },
];

const GRAVITY = 0.35;
const FRICTION = 0.985;
const RESTITUTION = 0.35;
const DANGER_LINE_Y_RATIO = 0.12;

let W, H, DPR;
let orbs = [];
let particles = [];
let currentOrb = null;
let nextTier = 0;
let aimX = 0;
let score = 0;
let best = +(localStorage.getItem('neonDropBest') || 0);
let running = false;
let gameOverTimer = 0;
let frame = 0;
let shake = 0;

const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const nextOrbEl = document.getElementById('nextOrb');
const nextTierEl = document.getElementById('nextTier');
bestEl.textContent = best;

function resize() {
  DPR = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  W = rect.width;
  H = rect.height;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);

function pickNextTier() {
  const r = Math.random();
  if (r < 0.55) return 0;
  if (r < 0.85) return 1;
  return 2;
}

function updateNextPreview() {
  const t = TIERS[nextTier];
  nextOrbEl.style.background = `radial-gradient(circle at 30% 30%, ${t.c2}, ${t.c1})`;
  nextOrbEl.style.boxShadow = `0 0 12px ${t.c1}`;
  nextTierEl.textContent = `Tier ${nextTier + 1}`;
}

function spawnCurrentOrb() {
  currentOrb = {
    tier: nextTier,
    x: aimX || W / 2,
    y: TIERS[nextTier].r + 10,
    vx: 0, vy: 0,
    dropped: false
  };
  nextTier = pickNextTier();
  updateNextPreview();
}

function createOrb(tier, x, y, vx = 0, vy = 0) {
  return { tier, x, y, vx, vy, dropped: true, merging: false, mergeT: 0 };
}

function addParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 2 + Math.random() * 4;
    particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 1,
      color,
      size: 2 + Math.random() * 3
    });
  }
}

function updatePhysics() {
  const dangerY = H * DANGER_LINE_Y_RATIO;

  for (const o of orbs) {
    if (o.merging) continue;
    o.vy += GRAVITY;
    o.vx *= FRICTION;
    o.x += o.vx;
    o.y += o.vy;

    const r = TIERS[o.tier].r;
    if (o.x - r < 0) { o.x = r; o.vx = -o.vx * RESTITUTION; }
    if (o.x + r > W) { o.x = W - r; o.vx = -o.vx * RESTITUTION; }
    if (o.y + r > H) {
      o.y = H - r;
      o.vy = -o.vy * RESTITUTION;
      if (Math.abs(o.vy) < 0.5) o.vy = 0;
      o.vx *= 0.9;
    }
  }

  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < orbs.length; i++) {
      for (let j = i + 1; j < orbs.length; j++) {
        const a = orbs[i], b = orbs[j];
        if (a.merging || b.merging) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = TIERS[a.tier].r + TIERS[b.tier].r;

        if (dist < minDist && dist > 0.01) {
          if (a.tier === b.tier && a.tier < TIERS.length - 1 && !a.merging && !b.merging) {
            a.merging = true;
            b.merging = true;
            a.mergeTarget = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            b.mergeTarget = a.mergeTarget;
            a.mergeT = 0;
            b.mergeT = 0;
            continue;
          }
          const overlap = minDist - dist;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * overlap * 0.5;
          a.y -= ny * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.y += ny * overlap * 0.5;
          const dvx = b.vx - a.vx, dvy = b.vy - a.vy;
          const vn = dvx * nx + dvy * ny;
          if (vn < 0) {
            const imp = vn * (1 + RESTITUTION) * 0.5;
            a.vx += imp * nx;
            a.vy += imp * ny;
            b.vx -= imp * nx;
            b.vy -= imp * ny;
          }
        }
      }
    }
  }

  const toRemove = new Set();
  const toAdd = [];
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    if (!o.merging) continue;
    o.mergeT += 0.08;
    if (o.mergeT >= 1 && !toRemove.has(i)) {
      for (let j = 0; j < orbs.length; j++) {
        if (j === i) continue;
        const p = orbs[j];
        if (p.merging && p.mergeTarget === o.mergeTarget && !toRemove.has(j)) {
          const newTier = o.tier + 1;
          const newOrb = createOrb(newTier, o.mergeTarget.x, o.mergeTarget.y, 0, -2);
          toAdd.push(newOrb);
          toRemove.add(i);
          toRemove.add(j);
          score += TIERS[newTier].pts;
          addParticles(o.mergeTarget.x, o.mergeTarget.y, TIERS[newTier].c1, 20);
          shake = Math.min(10, shake + 2 + newTier);
          break;
        }
      }
    }
  }
  if (toRemove.size) {
    orbs = orbs.filter((_, i) => !toRemove.has(i));
    orbs.push(...toAdd);
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      localStorage.setItem('neonDropBest', best);
    }
  }

  for (const p of particles) {
    p.vy += 0.15;
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.025;
  }
  particles = particles.filter(p => p.life > 0);

  let danger = false;
  for (const o of orbs) {
    if (o.merging) continue;
    if (o.y - TIERS[o.tier].r < dangerY && Math.abs(o.vy) < 0.5) {
      danger = true;
      break;
    }
  }
  if (danger) {
    gameOverTimer++;
    if (gameOverTimer > 90) gameOver();
  } else {
    gameOverTimer = Math.max(0, gameOverTimer - 2);
  }
}

function drawOrb(o, alpha = 1) {
  const t = TIERS[o.tier];
  let r = t.r;
  if (o.merging) {
    r = t.r * (1 - o.mergeT * 0.5);
    const dx = o.mergeTarget.x - o.x;
    const dy = o.mergeTarget.y - o.y;
    o.x += dx * 0.25;
    o.y += dy * 0.25;
  }

  ctx.save();
  ctx.globalAlpha = alpha;

  const glow = ctx.createRadialGradient(o.x, o.y, r * 0.5, o.x, o.y, r * 2.2);
  glow.addColorStop(0, t.c1 + 'cc');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(o.x, o.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(o.x - r * 0.3, o.y - r * 0.3, r * 0.1, o.x, o.y, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.15, t.c2);
  body.addColorStop(0.7, t.c1);
  body.addColorStop(1, t.c1 + '88');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(o.x - r * 0.35, o.y - r * 0.4, r * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = t.c2;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function draw() {
  const sx = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;
  const sy = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;
  shake *= 0.85;

  ctx.save();
  ctx.translate(sx, sy);

  ctx.fillStyle = 'rgba(10,0,21,0.25)';
  ctx.fillRect(-20, -20, W + 40, H + 40);

  const dangerY = H * DANGER_LINE_Y_RATIO;
  const pulse = 0.3 + 0.2 * Math.sin(frame * 0.1);
  ctx.strokeStyle = `rgba(255,0,255,${pulse + (gameOverTimer > 0 ? 0.4 : 0)})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -frame * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, dangerY);
  ctx.lineTo(W, dangerY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (currentOrb && !currentOrb.dropped && running) {
    ctx.strokeStyle = 'rgba(0,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(currentOrb.x, currentOrb.y + TIERS[currentOrb.tier].r);
    ctx.lineTo(currentOrb.x, H);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const o of orbs) drawOrb(o);

  if (currentOrb && !currentOrb.dropped && running) {
    drawOrb(currentOrb, 0.9 + 0.1 * Math.sin(frame * 0.15));
  }

  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function loop() {
  frame++;
  if (running) updatePhysics();
  draw();
  requestAnimationFrame(loop);
}

function getPointerX(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  return clientX - rect.left;
}

function onPointerMove(e) {
  if (!running || !currentOrb || currentOrb.dropped) return;
  e.preventDefault();
  const x = getPointerX(e);
  const r = TIERS[currentOrb.tier].r;
  aimX = Math.max(r, Math.min(W - r, x));
  currentOrb.x = aimX;
}

function onPointerUp(e) {
  if (!running || !currentOrb || currentOrb.dropped) return;
  e.preventDefault();
  currentOrb.dropped = true;
  orbs.push(currentOrb);
  currentOrb = null;
  setTimeout(() => { if (running) spawnCurrentOrb(); }, 350);
}

canvas.addEventListener('touchstart', onPointerMove, { passive: false });
canvas.addEventListener('touchmove', onPointerMove, { passive: false });
canvas.addEventListener('touchend', onPointerUp, { passive: false });
canvas.addEventListener('mousedown', onPointerMove);
canvas.addEventListener('mousemove', (e) => { if (e.buttons) onPointerMove(e); });
canvas.addEventListener('mouseup', onPointerUp);

function startGame() {
  orbs = [];
  particles = [];
  score = 0;
  scoreEl.textContent = 0;
  nextTier = pickNextTier();
  running = true;
  gameOverTimer = 0;
  aimX = W / 2;
  spawnCurrentOrb();
  document.getElementById('startOverlay').classList.remove('show');
  document.getElementById('gameOverOverlay').classList.remove('show');
}

function gameOver() {
  running = false;
  currentOrb = null;
  document.getElementById('finalScore').textContent = score;
  document.getElementById('finalBest').textContent = `Best: ${best}`;
  document.getElementById('gameOverOverlay').classList.add('show');
  shake = 15;
}

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('againBtn').addEventListener('click', startGame);
document.getElementById('resetBtn').addEventListener('click', () => {
  if (confirm('Reset current game?')) startGame();
});
document.getElementById('helpBtn').addEventListener('click', () => {
  running = false;
  document.getElementById('startOverlay').classList.add('show');
});

resize();
setTimeout(resize, 100);
document.getElementById('startOverlay').classList.add('show');
updateNextPreview();
loop();

document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.target === canvas || e.target === document.body) e.preventDefault(); }, { passive: false });
