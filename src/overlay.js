/* Celebration overlay: classic script (window.createCelebrationOverlay) and CommonJS. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, CAP = 1800, H = 10;
  const SNOW = 0, RAIN = 1, SPLASH = 2, CONF = 3, BALL = 4, ROCKET = 5, SPARK = 6, SMOKE = 7,
    LEAF = 8, FLY = 10, EMBER = 11, BUBBLE = 12, METEOR = 13, FLASH = 14, SEED = 15;
  const EFFECTS = ['snow', 'rain', 'confetti', 'balloons', 'fireworks',
    'leaves', 'fireflies', 'embers', 'bubbles', 'meteors'];
  const KIND = { snow: SNOW, rain: RAIN, confetti: CONF, balloons: BALL, leaves: LEAF, fireflies: FLY, embers: EMBER, bubbles: BUBBLE };
  const COUNT = { snow: 260, rain: 320, confetti: 240, balloons: 30, leaves: 70, fireflies: 70, embers: 190, bubbles: 45 };
  /* 1-D value noise: irregular gusts instead of a visible sine rhythm. */
  const NOISE = Float32Array.from({ length: 256 }, () => Math.random() * 2 - 1);
  const noise = x => { const i = Math.floor(x), u = x - i, a = NOISE[i & 255]; return a + (NOISE[(i + 1) & 255] - a) * u * u * (3 - 2 * u); };
  const DEFAULT_SCHEDULE = [
    { effect: 'fireworks', from: '12-31 18:00', to: '01-01 02:00', priority: 20 }
  ];
  const R = (a, b) => a + Math.random() * (b - a);

  function localStamp(date, timeZone) {
    const p = {};
    new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    })
      .formatToParts(date).forEach(x => { p[x.type] = x.value; });
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
  }
  function pickScheduled(schedule, date, timeZone) {
    const now = localStamp(date, timeZone);
    let best = null;
    for (const s of schedule) {
      const absolute = /^\d{4}-/.test(s.from);
      const n = absolute ? now : now.slice(5);
      const day = absolute ? 10 : 5;
      const from = s.from.length === day ? s.from + ' 00:00' : s.from;
      const to = s.to.length === day ? s.to + ' 23:59' : s.to;
      const hit = from <= to ? n >= from && n <= to : n >= from || n <= to; // year wrap
      if (hit && (!best || (s.priority || 0) > (best.priority || 0))) best = s;
    }
    return best ? best.effect : null;
  }

  /* Structure-of-arrays pool with swap-remove: no allocation after creation. */
  function createPool(cap) {
    const f = {};
    ['x', 'y', 'vx', 'vy', 'rot', 'va', 'age', 'life', 'size', 'depth', 'phase', 'type', 'color', 'tail']
      .forEach(k => { f[k] = new Float32Array(cap); });
    const keys = Object.keys(f), hx = new Float32Array(cap * H), hy = new Float32Array(cap * H);
    const pool = {
      f, hx, hy, n: 0, cap,
      add() {
        if (pool.n >= cap) return -1;
        const i = pool.n++;
        for (let k = 0; k < keys.length; k++) f[keys[k]][i] = 0;
        return i;
      },
      remove(i) {
        const j = --pool.n;
        if (i === j) return;
        for (let k = 0; k < keys.length; k++) f[keys[k]][i] = f[keys[k]][j];
        for (let k = 0; k < H; k++) { hx[i * H + k] = hx[j * H + k]; hy[i * H + k] = hy[j * H + k]; }
      }
    };
    return pool;
  }

  /* Sprites are baked once. Soft variants use a wide falloff for depth of field. */
  function bake(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c;
  }
  function glow(color, core, size) {
    return bake(size || 64, size || 64, (g, w) => {
      const r = w / 2, d = g.createRadialGradient(r, r, 0, r, r, r);
      d.addColorStop(0, core); d.addColorStop(.3, color); d.addColorStop(1, color.slice(0, 7) + '00');
      g.fillStyle = d; g.fillRect(0, 0, w, w);
    });
  }
  const FIRE = ['#ff3333', '#33ff66', '#3366ff', '#ffaa33', '#ff8822'];
  const PAPER = ['#ff3b5c', '#ffb800', '#2ecc71', '#3498db', '#9b59b6', '#ff6ec7', '#ffffff', '#d4af37'];
  const LATEX = ['#e63950', '#f5a623', '#27ae60', '#2d8cf0', '#8e44ad', '#ff6ec7'];
  function buildSprites() {
    const crystal = bake(64, 64, g => {
      g.translate(32, 32); g.strokeStyle = 'rgba(245,250,255,.95)'; g.lineCap = 'round'; g.lineWidth = 2.5;
      for (let a = 0; a < 6; a++) {
        g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -28);
        for (const y of [-12, -20]) { g.moveTo(-7, y - 6); g.lineTo(0, y); g.lineTo(7, y - 6); }
        g.stroke();
      }
    });
    return {
      snow: [glow('#eaf2ffcc', '#ffffff'), crystal, glow('#eaf2ff55', '#ffffff88'), bake(64, 64, g => {
        g.translate(32, 32); g.strokeStyle = '#f5faffee'; g.fillStyle = '#eaf2ff55'; g.lineWidth = 2; g.beginPath();
        for (let a = 0; a <= 6; a++) g.lineTo(Math.cos(a * TAU / 6) * 15, Math.sin(a * TAU / 6) * 15);
        g.fill(); g.stroke();
        for (let a = 0; a < 6; a++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(28, 0); g.moveTo(21, -5); g.lineTo(24, 0); g.lineTo(21, 5); g.stroke(); }
      })],
      ribbon: PAPER.map(c => bake(16, 64, g => {
        g.strokeStyle = c; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(8, 4);
        g.bezierCurveTo(20, 20, -4, 40, 8, 60); g.stroke();
      })),
      drop: bake(4, 64, g => {
        const d = g.createLinearGradient(0, 0, 0, 64);
        d.addColorStop(0, '#bfd8ff00'); d.addColorStop(1, '#bfd8ff'); g.fillStyle = d; g.fillRect(1, 0, 2, 64);
      }),
      ring: bake(64, 24, g => {
        g.strokeStyle = '#bfd8ff'; g.lineWidth = 2; g.beginPath(); g.ellipse(32, 12, 29, 9, 0, 0, TAU); g.stroke();
      }),
      paper: PAPER.map(col => [0, 1].map(side => bake(24, 16, g => {
        g.fillStyle = col; g.fillRect(0, 0, 24, 16);
        const d = g.createLinearGradient(side ? 24 : 0, 0, side ? 0 : 24, 16);
        d.addColorStop(0, '#ffffffaa'); d.addColorStop(.5, '#ffffff00'); d.addColorStop(1, '#00000055');
        g.fillStyle = d; g.fillRect(0, 0, 24, 16);
      }))),
      balloon: LATEX.map(col => bake(100, 180, g => {
        g.strokeStyle = '#88888899'; g.beginPath(); g.moveTo(50, 118); g.bezierCurveTo(36, 138, 64, 156, 50, 178); g.stroke();
        const d = g.createRadialGradient(34, 34, 2, 50, 60, 62);
        d.addColorStop(0, '#ffffffee'); d.addColorStop(.18, col); d.addColorStop(.8, col); d.addColorStop(1, '#00000088');
        g.globalAlpha = .93; g.fillStyle = d; g.beginPath(); g.ellipse(50, 60, 44, 56, 0, 0, TAU); g.fill();
        g.fillStyle = col; g.beginPath(); g.moveTo(50, 114); g.lineTo(43, 122); g.lineTo(57, 122); g.fill();
      })),
      fire: FIRE.map(c => glow(c, '#ffffff')),
      smoke: glow('#55555555', '#55555577'),
      leaf: ['#d9822b', '#b5451f', '#d9b72b', '#6f8f2f'].map(c => bake(48, 48, g => {
        const d = g.createRadialGradient(18, 14, 2, 24, 24, 30); d.addColorStop(0, '#ffe08a'); d.addColorStop(.45, c); d.addColorStop(1, c);
        g.fillStyle = d; g.beginPath();
        if (c < '#c') { [24, 2, 29, 14, 38, 9, 36, 21, 46, 22, 37, 29, 40, 37, 27, 35, 24, 42, 21, 35, 8, 37, 11, 29, 2, 22, 12, 21, 10, 9, 19, 14].forEach((v, i, a) => { if (i % 2 === 0) g.lineTo(v, a[i + 1]); }); }
        else { g.moveTo(24, 2); g.quadraticCurveTo(48, 20, 24, 42); g.quadraticCurveTo(0, 20, 24, 2); }
        g.fill();
        g.strokeStyle = '#00000066'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(24, 6); g.lineTo(24, 47);
        for (let y = 14; y < 36; y += 7) { g.moveTo(15, y); g.lineTo(24, y + 6); g.lineTo(33, y); }
        g.stroke();
      })),
      fly: glow('#a8ff8088', '#fff6a0'),
      ember: glow('#ff5500aa', '#ffcc66'),
      bubble: bake(96, 96, g => {
        const d = g.createRadialGradient(48, 48, 26, 48, 48, 46);
        d.addColorStop(0, '#e8f4ff00'); d.addColorStop(.85, '#e8f4ff66'); d.addColorStop(.91, '#8fe8ffaa'); d.addColorStop(.95, '#ff9fe0bb'); d.addColorStop(1, '#e8f4ff00');
        g.fillStyle = d; g.fillRect(0, 0, 96, 96);
        g.fillStyle = '#ffffffdd'; g.beginPath(); g.ellipse(34, 30, 9, 5, -.7, 0, TAU); g.fill();
      }),
      meteor: bake(256, 8, g => {
        const d = g.createLinearGradient(0, 0, 256, 0);
        d.addColorStop(0, '#88aaff00'); d.addColorStop(.7, '#88aaffaa'); d.addColorStop(1, '#ffffff');
        g.fillStyle = d; g.beginPath(); g.moveTo(0, 4); g.lineTo(256, 1); g.lineTo(256, 7); g.fill();
      })
    };
  }

  function createCelebrationOverlay(opts) {
    const o = Object.assign({
      schedule: DEFAULT_SCHEDULE, timezone: undefined, zIndex: 2147483000,
      maxDpr: 2, respectReducedMotion: true, urlOverrides: true,
      duration: 0, showToggle: false
    }, opts);
    const pool = createPool(CAP), p = pool.f;
    let canvas, ctx, sprites, raf = 0, last = 0, t = 0, active = null, paused = false;
    let W = 0, Hh = 0, dpr = 1, nextBurst = 0, palette = 0, resizeTimer = 0, destroyed = false, started = false;
    let unit = 1, clock = 0, want = 0, kind = -1;
    const stars = new Float32Array(270);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = () => o.respectReducedMotion && motion.matches;
    let wanted = null, planned, toggle = null, endAt = Infinity, ending = false, quality = 1, spent = 0, frames = 0;
    const saveData = () => !!(navigator.connection && navigator.connection.saveData);
    const low = (navigator.hardwareConcurrency || 4) <= 2;

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, o.maxDpr);
      W = innerWidth; Hh = innerHeight;
      canvas.width = W * dpr; canvas.height = Hh * dpr;
      configure();
    }
    /* Everything derived from size or effect is computed here, never per frame. */
    function configure() {
      unit = Math.max(.65, Math.min(1, Math.min(W, Hh) / 800)); // size scale: phones smaller, desktop capped
      kind = active in KIND ? KIND[active] : -1;
      want = (COUNT[active] || 0) * Math.min(1.4, W * Hh / 1e6) * (low ? .5 : 1) | 0;
      if (active === 'balloons') want = Math.max(4, want);
      for (let i = 0; i < stars.length; i += 3) { stars[i] = R(0, W); stars[i + 1] = R(0, Hh); stars[i + 2] = R(0, TAU); }
    }
    function onResize() { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); }
    function onVisibility() { if (document.hidden) halt(); else run(); }
    function init() {
      if (canvas) return;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true'); canvas.setAttribute('tabindex', '-1');
      canvas.dataset.overlay = 'celebration';
      canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${o.zIndex}`;
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d'); sprites = buildSprites(); resize();
      addEventListener('resize', onResize); document.addEventListener('visibilitychange', onVisibility);
    }
    function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function run() {
      if (!raf && active && !paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    function spawn(type, x, y) {
      const i = pool.add();
      if (i < 0) return -1;
      p.type[i] = type; p.x[i] = x; p.y[i] = y; p.phase[i] = R(0, TAU); p.depth[i] = Math.random();
      p.life[i] = 1e9;
      for (let k = 0; k < H; k++) { pool.hx[i * H + k] = x; pool.hy[i * H + k] = y; }
      return i;
    }
    function ambient(kind, anywhere) {
      const y = anywhere ? R(0, Hh) : -30;
      const i = spawn(kind, R(-50, W + 50), kind === BALL ? (anywhere ? R(Hh * .5, Hh) : Hh + 120) : y);
      if (i < 0) return;
      const d = p.depth[i];
      if (kind === SNOW) {
        const r = Math.random(); p.color[i] = r < .55 ? 0 : r < .72 ? 1 : r < .85 ? 3 : 2;
        p.size[i] = p.color[i] === 2 ? R(14, 26) : p.color[i] === 1 || p.color[i] === 3 ? R(10, 22) : R(4, 9); p.vy[i] = 40 + d * 70;
      }
      else if (kind === RAIN) { p.vy[i] = R(900, 1400); p.vx[i] = p.vy[i] * R(.14, .28); }
      else if (kind === CONF) {
        p.vy[i] = R(40, 200); p.vx[i] = R(-90, 90); p.va[i] = R(4, 12) * (Math.random() < .5 ? -1 : 1);
        p.color[i] = Math.random() * PAPER.length | 0; p.size[i] = R(11, 20); p.tail[i] = Math.random() < .12;
      }
      else if (kind === BALL) { p.vy[i] = -R(40, 70); p.size[i] = R(18, 38); p.color[i] = Math.random() * LATEX.length | 0; }
      else if (kind === LEAF) {
        p.vy[i] = R(50, 120); p.va[i] = R(-2.5, 2.5); p.rot[i] = R(0, TAU);
        p.color[i] = Math.random() * 4 | 0; p.size[i] = R(24, 46);
      }
      else if (kind === FLY) { p.y[i] = R(Hh * .3, Hh); p.x[i] = R(0, W); p.size[i] = R(12, 22); }
      else if (kind === EMBER) { if (!anywhere) p.y[i] = Hh + 10; p.vy[i] = -R(70, 220); p.life[i] = R(2, 5); p.size[i] = R(5, 12); }
      else { if (!anywhere) p.y[i] = Hh + 60; p.vy[i] = -R(30, 70); p.size[i] = R(8, 30); p.life[i] = R(6, 16); }
      for (let k = 0; k < H; k++) { pool.hx[i * H + k] = p.x[i]; pool.hy[i * H + k] = p.y[i]; } // trail starts at the final position
    }
    function cannon() {
      for (let k = 0; k < want; k++) {
        const left = k % 2, i = spawn(CONF, left ? -10 : W + 10, Hh * .85);
        if (i < 0) return;
        p.vx[i] = (left ? 1 : -1) * R(150, 800); p.vy[i] = -R(400, 1100); p.va[i] = R(-12, 12);
        p.color[i] = Math.random() * PAPER.length | 0; p.size[i] = R(10, 18);
      }
    }
    function burst(x, y, color) {
      const n = (low ? 60 : 130) * quality | 0, ring = Math.random() < .25;
      for (let k = 0; k < n; k++) {
        const i = spawn(SPARK, x, y);
        if (i < 0) break;
        const a = R(0, TAU), z = R(-1, 1), s = ring ? R(300, 320) : R(180, 440) * Math.sqrt(1 - z * z);
        p.vx[i] = Math.cos(a) * s; p.vy[i] = Math.sin(a) * s; p.life[i] = R(1.2, 2.2);
        p.color[i] = color; p.size[i] = 16 + z * 5;
      }
      let i = spawn(FLASH, x, y); if (i >= 0) { p.life[i] = .18; p.color[i] = color; }
      i = spawn(SEED, x, y); if (i >= 0) { p.life[i] = .4; p.color[i] = (color + 1) % FIRE.length; }
      for (let k = 0; k < 4; k++) {
        const i = spawn(SMOKE, x + R(-30, 30), y + R(-30, 30));
        if (i >= 0) { p.life[i] = 1.5; p.size[i] = R(60, 110); p.vy[i] = -12; }
      }
    }
    function launch() {
      const h = Hh * R(.5, .8), g = 900, i = spawn(ROCKET, W * R(.15, .85), Hh);
      if (i < 0) return;
      p.vy[i] = -Math.sqrt(2 * g * h); p.vx[i] = R(-30, 30);
      palette = (palette + 1 + (Math.random() * (FIRE.length - 1) | 0)) % FIRE.length;
      p.color[i] = palette;
    }
    function step(dt) {
      t += dt;
      const wind = noise(t * .3) * 40 + noise(t * 1.1 + 40) * 12;
      if (!ending && t >= endAt) { // duration reached: fade everything out
        ending = true;
        for (let i = 0; i < pool.n; i++) p.life[i] = Math.min(p.life[i], p.age[i] + 1);
      }
      if (!ending && kind >= 0) {
        let have = 0;
        for (let i = 0; i < pool.n; i++) if (p.type[i] === kind && (p.life[i] > 1e8 || kind === EMBER || kind === BUBBLE)) have++;
        for (let k = 0; k < 5 && have < want * quality; k++, have++) ambient(kind, false);
      } else if (!ending && active === 'fireworks' && t >= nextBurst) { launch(); nextBurst = t + R(.5, 1.4); if (Math.random() < .3) launch(); }
      else if (!ending && active === 'meteors' && t >= nextBurst) {
        const i = spawn(METEOR, R(W * .2, W), R(0, Hh * .4));
        if (i >= 0) { p.vx[i] = -R(500, 750); p.vy[i] = R(220, 380); p.life[i] = R(.7, 1.2); }
        nextBurst = t + R(.5, 1.8);
      }
      for (let i = pool.n - 1; i >= 0; i--) {
        const type = p.type[i], d = p.depth[i], par = d > .66 ? 1.2 : 1, ph = p.phase[i];
        p.age[i] += dt;
        if (type === SPARK || type === ROCKET || type === FLY || type === EMBER) {
          const h = i * H;
          for (let k = H - 1; k > 0; k--) { pool.hx[h + k] = pool.hx[h + k - 1]; pool.hy[h + k] = pool.hy[h + k - 1]; }
          pool.hx[h] = p.x[i]; pool.hy[h] = p.y[i];
        }
        if (type === SNOW) {
          p.x[i] += (wind * par + Math.sin(t * (2.5 + d * 5) + ph) * (60 - d * 40)) * dt;
        } else if (type === CONF) {
          const drag = Math.exp(-1.4 * dt);
          p.vx[i] *= drag; p.vy[i] = p.vy[i] * drag + 500 * dt;
          p.x[i] += wind * dt; p.y[i] += Math.sin(t * 25 + ph) * 90 * dt; p.rot[i] += p.va[i] * dt;
        } else if (type === LEAF) {
          p.x[i] += (wind * par + Math.sin(t * 2 + ph) * 70) * dt; p.y[i] += Math.sin(t * 4 + ph) * 35 * dt; p.rot[i] += p.va[i] * dt;
        } else if (type === BALL || type === BUBBLE) {
          p.x[i] += (Math.sin(t * (type === BALL ? .8 : 2) + ph) * 22 + wind * .3) * dt;
        } else if (type === RAIN) {
          p.x[i] += wind * 2 * dt;
        } else if (type === FLY) {
          p.x[i] += noise(t * .6 + ph * 9) * 45 * dt; p.y[i] += noise(t * .6 + ph * 17) * 45 * dt;
        } else if (type === EMBER) {
          p.x[i] += (wind + noise(t * 2 + ph * 9) * 60) * dt;
        } else if (type === SPARK || type === ROCKET || type === SPLASH) {
          const drag = Math.exp(-(type === SPARK ? .9 : .05) * dt);
          p.vx[i] *= drag; p.vy[i] = p.vy[i] * drag + (type === SPARK ? 300 : 900) * dt;
        }
        p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt;

        if (type === ROCKET && p.vy[i] >= -40) {
          const x = p.x[i], y = p.y[i], c = p.color[i];
          pool.remove(i); burst(x, y, c); continue;
        }
        if (type === SEED && p.age[i] > p.life[i]) {
          const x = p.x[i], y = p.y[i], c = p.color[i];
          pool.remove(i);
          for (let k = 0; k < 36; k++) {
            const j = spawn(SPARK, x, y); if (j < 0) break;
            const a = k / 36 * TAU, v = R(110, 160);
            p.vx[j] = Math.cos(a) * v; p.vy[j] = Math.sin(a) * v; p.life[j] = R(.8, 1.3); p.color[j] = c; p.size[j] = 9;
          }
          continue;
        }
        if (type === RAIN && p.y[i] > Hh * R(.92, 1)) {
          const x = p.x[i], y = p.y[i];
          pool.remove(i);
          if (Math.random() < .65) {
            let j = spawn(SPLASH, x, y); if (j >= 0) { p.life[j] = .2; p.size[j] = 1; }
            for (let k = 0; k < 3; k++) {
              j = spawn(SPLASH, x, y);
              if (j >= 0) { p.vx[j] = R(-90, 90); p.vy[j] = -R(100, 220); p.life[j] = .25; }
            }
          }
          continue;
        }
        if (type === BUBBLE && p.age[i] > p.life[i]) { // pop into droplets
          const x = p.x[i], y = p.y[i];
          pool.remove(i);
          for (let k = 0; k < 7; k++) {
            const j = spawn(SPLASH, x, y); if (j < 0) break;
            p.vx[j] = Math.cos(k) * 90; p.vy[j] = Math.sin(k) * 90; p.life[j] = .3;
          }
          continue;
        }
        const up = type === BALL || type === BUBBLE || type === EMBER;
        if (p.age[i] > p.life[i] || (up ? p.y[i] < -180 : p.y[i] > Hh + 60)) pool.remove(i);
      }
    }

    function streak(i, color, width, alpha) {
      const o6 = i * H + 4, end = i * H + H - 1;
      ctx.strokeStyle = color; ctx.lineCap = 'round';
      ctx.globalAlpha = alpha * .75; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(p.x[i], p.y[i]);
      for (let k = i * H; k <= o6; k++) ctx.lineTo(pool.hx[k], pool.hy[k]);
      ctx.stroke(); ctx.globalAlpha = alpha * .3; ctx.lineWidth = width * .5; ctx.beginPath(); ctx.moveTo(pool.hx[o6], pool.hy[o6]);
      for (let k = o6 + 1; k <= end; k++) ctx.lineTo(pool.hx[k], pool.hy[k]);
      ctx.stroke();
    }
    function img(s, x, y, w, h, a) { ctx.globalAlpha = a; ctx.drawImage(s, x - w / 2, y - h / 2, w, h); }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, Hh);
      ctx.globalCompositeOperation = 'lighter';
      if (active === 'meteors') for (let i = 0; i < stars.length; i += 3)
        img(sprites.snow[0], stars[i], stars[i + 1], 3 + i % 5, 3 + i % 5, .35 + .3 * Math.sin(t * 1.5 + stars[i + 2]));
      if (active === 'embers') img(sprites.ember, W / 2, Hh + 20, W * 1.4, 260, .3 + .08 * noise(t * 4));
      for (let i = 0; i < pool.n; i++) {
        const type = p.type[i], x = p.x[i], y = p.y[i], d = p.depth[i];
        const sc = (d < .33 ? .45 : d < .66 ? .75 : 1.3) * unit, al = d < .33 ? .55 : d < .66 ? .85 : 1;
        const k = Math.max(0, 1 - p.age[i] / p.life[i]);
        const fade = p.life[i] > 1e8 ? 1 : Math.min(1, (p.life[i] - p.age[i]) / .8);
        const additive = type === SPARK || type === ROCKET || type === FLY || type === EMBER || type === FLASH || type === METEOR;
        ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
        if (type === SEED) continue;
        if (type === SNOW) {
          const s = p.size[i] * sc;
          const n = d < .33 && (p.color[i] === 1 || p.color[i] === 3) ? 0 : p.color[i];
          if (n === 1 || n === 3) {
            const a = p.phase[i] + t * (d - .5), c = Math.cos(a), q = Math.sin(a);
            ctx.setTransform(dpr * c, dpr * q, -dpr * q, dpr * c, x * dpr, y * dpr);
            img(sprites.snow[n], 0, 0, s, s, al * fade); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          } else img(sprites.snow[n], x, y, s, s, al * .95 * fade);
        } else if (type === RAIN) {
          const len = p.vy[i] * .025 * sc, a = -Math.atan2(p.vx[i], p.vy[i]);
          ctx.setTransform(dpr * Math.cos(a), dpr * Math.sin(a), -dpr * Math.sin(a), dpr * Math.cos(a), x * dpr, y * dpr);
          img(sprites.drop, 0, -len / 2, 4 * sc, len * 1.2, al * fade);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else if (type === SPLASH) {
          if (p.size[i] === 1) img(sprites.ring, x, y, 8 + (1 - k) * 22, 3 + (1 - k) * 7, k * .7);
          else img(sprites.snow[0], x, y, 4, 4, k);
        } else if (type === CONF) {
          const c = Math.cos(p.rot[i]), s = Math.sin(p.rot[i]), flip = Math.cos(p.age[i] * 7 + p.phase[i]);
          ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, x * dpr, y * dpr);
          if (p.tail[i]) img(sprites.ribbon[p.color[i]], 0, 0, p.size[i] * sc * Math.max(.3, Math.abs(flip)), p.size[i] * sc * 2.6, al * fade);
          else img(sprites.paper[p.color[i]][flip > 0 ? 0 : 1], 0, 0, p.size[i] * sc, p.size[i] * sc * .65 * Math.max(.12, Math.abs(flip)), al * fade);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else if (type === BALL) {
          const w = p.size[i] * (.7 + d * .5) * unit;
          const a = Math.cos(t * .8 + p.phase[i]) * .1, c = Math.cos(a), q = Math.sin(a);
          ctx.setTransform(dpr * c, dpr * q, -dpr * q, dpr * c, x * dpr, y * dpr);
          img(sprites.balloon[p.color[i]], 0, 0, w, w * 1.8, al * fade * .96); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else if (type === LEAF) {
          const c = Math.cos(p.rot[i]), s = Math.sin(p.rot[i]), w = p.size[i] * sc;
          ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, x * dpr, y * dpr);
          img(sprites.leaf[p.color[i]], 0, 0, w * Math.max(.2, Math.abs(Math.cos(t * 3 + p.phase[i]))), w, al * fade);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else if (type === FLY) {
          const a = .3 + .7 * (.5 + .5 * Math.sin(t * (3 + d * 6) + p.phase[i])), w = p.size[i] * sc * (a > .8 ? 1.2 : 1);
          streak(i, '#c8ff80', 2 * sc, a * fade * .5); img(sprites.fly, x, y, w * 1.6, w * 1.6, a * fade);
        } else if (type === EMBER) {
          const a = Math.max(0, k * (.8 + .2 * Math.sin(t * 20 + p.phase[i])));
          streak(i, '#ff7a1a', p.size[i] * sc * .25, a); img(sprites.ember, x, y, p.size[i] * sc * 1.5, p.size[i] * sc * 1.5, a);
        } else if (type === BUBBLE) {
          img(sprites.bubble, x, y, p.size[i] * sc, p.size[i] * sc, .9 * fade);
        } else if (type === METEOR) {
          const a = Math.atan2(p.vy[i], p.vx[i]), c = Math.cos(a), s = Math.sin(a), alpha = Math.min(1, p.age[i] * 6) * Math.min(1, k * 3);
          ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, x * dpr, y * dpr);
          img(sprites.meteor, -90, 0, 180, 5, alpha); img(sprites.snow[0], 0, 0, 12, 12, alpha);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else if (type === FLASH) {
          img(sprites.fire[p.color[i]], x, y, 260, 260, k * .8);
        } else if (type === SMOKE) {
          const s = p.size[i] * (1 + (1 - k));
          img(sprites.smoke, x, y, s, s, .3 * k);
        } else {
          const a = (type === SPARK ? Math.min(1, Math.exp(-2.2 * p.age[i] / p.life[i]) * 1.3) * Math.min(1, k * 4) : 1) * fade, s = type === SPARK ? p.size[i] : 18;
          const glitter = type === SPARK && k < .35 && Math.random() < .5 ? .15 : 1;
          streak(i, FIRE[p.color[i]], type === SPARK ? 2.4 : 3, a * glitter);
          img(sprites.fire[p.color[i]], x, y, s, s, a * glitter);
          if (p.age[i] < .08) img(sprites.snow[0], x, y, s, s, 1);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    /* Average frame time over each second: shed particles when slow, restore slowly. */
    function adapt(ms) {
      if (ms <= 0 || ms > 250) return; // ignore tab switches
      spent += ms; frames++;
      if (spent < 1000) return;
      const avg = spent / frames;
      if (avg > 22) quality = Math.max(.4, quality - .15); else if (avg < 18) quality = Math.min(1, quality + .05);
      spent = frames = 0;
    }
    function frame(now) {
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
      const raw = now - last;
      last = now; step(dt); draw(); adapt(raw);
      if (ending && !pool.n) { wanted = null; stop(); return; }
      raf = requestAnimationFrame(frame);
    }

    function scheduled() {
      const name = pickScheduled(o.schedule, new Date(), o.timezone);
      if (name === planned) return; // act only on schedule changes, so a finished effect stays finished
      planned = name;
      if (EFFECTS.includes(name)) apply(name); else api.off();
    }
    function apply(name) {
      if (destroyed) return false;
      wanted = name;
      if (reduced() || saveData()) return false;
      if (!document.body) { document.addEventListener('DOMContentLoaded', onReady, { once: true }); return true; }
      init(); halt();
      for (let i = 0; i < pool.n; i++) p.life[i] = Math.min(p.life[i], p.age[i] + .8); // old effect fades out
      active = name; paused = false; nextBurst = t; configure();
      endAt = o.duration > 0 ? t + o.duration / 1000 : Infinity; ending = false;
      if (active === 'confetti') cannon();
      else if (kind >= 0) for (let k = want * quality | 0; k > 0; k--) ambient(kind, true);
      run(); return true;
    }
    function stop() {
      active = null; configure(); halt(); pool.n = 0;
      if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    }
    function updateToggle() {
      if (!toggle) return;
      toggle.textContent = stored() ? 'Turn on effects' : 'Turn off effects';
      toggle.hidden = !!(reduced() || saveData());
    }
    function mountToggle() {
      if (!o.showToggle || toggle || destroyed || !document.body) return;
      toggle = document.createElement('button');
      toggle.type = 'button'; toggle.dataset.overlay = 'toggle';
      toggle.style.cssText = `position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:${o.zIndex};font:13px system-ui;padding:8px 12px;border:1px solid #8888;border-radius:6px;background:#fff;color:#111;cursor:pointer`;
      toggle.addEventListener('click', () => { if (stored()) api.optIn(); else api.optOut(); });
      document.body.appendChild(toggle); updateToggle();
    }
    function onReady() { if (destroyed) return; mountToggle(); if (wanted) apply(wanted); }
    function onMotion() {
      if (reduced()) stop(); else if (wanted && !paused) apply(wanted);
      updateToggle();
    }
    motion.addEventListener('change', onMotion);
    const stored = () => { try { return localStorage.getItem('celebration-overlay:off'); } catch (e) { return null; } };
    const api = {
      start() {
        if (destroyed) return;
        if (!document.body) { document.addEventListener('DOMContentLoaded', () => api.start(), { once: true }); return; }
        mountToggle(); planned = undefined;
        started = true; clearInterval(clock);
        const q = o.urlOverrides ? new URLSearchParams(location.search).get('fx') : null;
        if (q) { const name = q.replace('preset:', ''); if (EFFECTS.includes(name)) apply(name); else api.off(); return; }
        if (stored()) return api.off();
        scheduled(); clock = setInterval(scheduled, 60000);
      },
      set(name) {
        if (!EFFECTS.includes(name)) throw new Error('Unknown effect: ' + name);
        clearInterval(clock); // a manual choice overrides the schedule
        return apply(name);
      },
      off() { wanted = null; stop(); },
      optOut() { clearInterval(clock); try { localStorage.setItem('celebration-overlay:off', '1'); } catch (e) { /* blocked */ } api.off(); updateToggle(); },
      optIn() { try { localStorage.removeItem('celebration-overlay:off'); } catch (e) { /* blocked */ } api.start(); updateToggle(); },
      pause() { paused = true; halt(); },
      resume() { paused = false; run(); },
      stats: () => ({ active, quality, particles: pool.n, rAF: raf !== 0, started }),
      destroy() {
        api.off(); destroyed = true; clearInterval(clock);
        motion.removeEventListener('change', onMotion); document.removeEventListener('DOMContentLoaded', onReady);
        if (toggle) toggle.remove(); toggle = null; clearTimeout(resizeTimer);
        removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVisibility);
        if (canvas) canvas.remove();
        canvas = ctx = sprites = null;
      }
    };
    return api;
  }
  const exported = { createCelebrationOverlay, pickScheduled, createPool, EFFECTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.createCelebrationOverlay = createCelebrationOverlay;
})(typeof window !== 'undefined' ? window : this);
