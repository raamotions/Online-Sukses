/* Online & Sukses — efek latar per tema (hiasan saja, ringan).
   gear = bara api · pink = hati melayang · xmas = salju · gold = konfeti emas + kembang api
   cny = lampion + percikan merah-emas · custom = cahaya bokeh lembut.
   Berhenti saat tab tidak terlihat, mati otomatis bila "kurangi animasi" aktif, bisa dimatikan dengan tombol di atas. */
(function () {
  'use strict';
  const cv = document.getElementById('fire');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, parts = [], acc = 0, raf = 0, last = 0, on = false, mode = 'gear', fw = 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TARGET = {
    gear: () => Math.max(16, Math.min(46, W / 38)), pink: () => Math.round(Math.min(34, W / 46)),
    xmas: () => Math.round(Math.min(110, W / 14)), gold: () => Math.round(Math.min(60, W / 26)),
    cny: () => Math.round(Math.min(34, W / 40)), custom: () => Math.round(Math.min(26, W / 60))
  };
  const HEART = ['255,120,170', '255,170,205', '255,255,255', '255,90,140'];
  const GOLD = ['255,215,90', '255,236,160', '230,170,40', '255,255,255'];
  const RED = ['255,70,50', '255,200,90', '255,230,150', '230,40,30'];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------- pembuat partikel ---------- */
  function spawn() {
    const base = { x0: 0, y: 0, vy: 0, vx: 0, g: 0, amp: 0, f: 1, ph: Math.random() * 6.28, r: 2, t: 0, life: 99, peak: 1, col: '255,255,255', rot: 0, vr: 0 };
    let p;
    if (mode === 'gear') {
      const zone = Math.max(90, W * 0.2), left = Math.random() < 0.5, k = Math.pow(Math.random(), 1.7) * zone;
      p = { ...base, type: 'ember', x0: left ? k : W - k, y: H + 6 - Math.random() * H * 0.05, vy: -(14 + Math.random() * 26), amp: 5 + Math.random() * 14, f: 0.4 + Math.random() * 0.8,
        r: 0.7 + Math.random() * 1.5, life: 4.5 + Math.random() * 4, peak: 0.3 + Math.random() * 0.25 };
    } else if (mode === 'pink') {
      p = { ...base, type: 'heart', x0: rand(0, W), y: H + 20, vy: -rand(18, 46), amp: rand(10, 30), f: rand(0.4, 1), r: rand(6, 16), peak: rand(0.25, 0.55), col: pick(HEART) };
    } else if (mode === 'xmas') {
      const r = rand(1, 3.8);
      p = { ...base, type: 'flake', x0: rand(0, W), y: -8, vy: 14 + r * 12 + rand(0, 14), amp: rand(8, 26), f: rand(0.3, 0.9), r, peak: rand(0.4, 0.9) };
    } else if (mode === 'gold' || mode === 'cny') {
      if (mode === 'cny' && parts.filter(q => q.type === 'lantern').length < 5 && Math.random() < 0.06) {
        p = { ...base, type: 'lantern', x0: rand(W * 0.04, W * 0.96), y: H + 50, vy: -rand(14, 28), amp: rand(10, 24), f: rand(0.3, 0.7), r: rand(14, 26), peak: rand(0.45, 0.75) };
      } else {
        const star = Math.random() < 0.22;
        p = { ...base, type: star ? 'star' : 'conf', x0: rand(0, W), y: -10, vy: rand(24, 70), amp: rand(6, 20), f: rand(0.5, 1.4), r: star ? rand(4, 8) : rand(2.5, 5),
          peak: rand(0.45, 0.9), col: pick(mode === 'gold' ? GOLD : RED), rot: rand(0, 6.28), vr: rand(-3, 3) };
      }
    } else {
      p = { ...base, type: 'bokeh', x0: rand(0, W), y: H + 30, vy: -rand(8, 22), amp: rand(10, 30), f: rand(0.2, 0.6), r: rand(8, 26), peak: rand(0.05, 0.12) };
    }
    p.x = p.x0; parts.push(p);
  }
  function burst() {
    const x = rand(W * 0.15, W * 0.85), y = rand(H * 0.1, H * 0.42), cols = mode === 'gold' ? GOLD : RED, n = 26, c = pick(cols);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rand(-0.1, 0.1), s = rand(60, 150);
      parts.push({ type: 'spark', x, y, x0: x, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 90, t: 0, life: rand(0.9, 1.5), r: rand(1, 2), peak: 0.55, col: c, amp: 0, f: 1, ph: 0, rot: 0, vr: 0 });
    }
  }

  /* ---------- gambar ---------- */
  function heart(p, a) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.t * p.f + p.ph) * 0.35); const s = p.r / 16; ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-1, 3, -8, 1, -8, -4); ctx.bezierCurveTo(-8, -9, -2, -10, 0, -5);
    ctx.bezierCurveTo(2, -10, 8, -9, 8, -4); ctx.bezierCurveTo(8, 1, 1, 3, 0, 5); ctx.closePath();
    ctx.fillStyle = `rgba(${p.col},${a})`; ctx.fill(); ctx.restore();
  }
  function lantern(p, a) {
    const s = p.r, x = p.x, y = p.y;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 2.2); g.addColorStop(0, `rgba(255,150,60,${a * 0.38})`); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s * 2.2, 0, 6.283); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(214,36,28,${a})`; ctx.beginPath(); ctx.ellipse(x, y, s * 0.62, s * 0.5, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(255,205,90,${a})`; ctx.fillRect(x - s * 0.22, y - s * 0.56, s * 0.44, s * 0.1); ctx.fillRect(x - s * 0.22, y + s * 0.46, s * 0.44, s * 0.1);
    ctx.strokeStyle = `rgba(255,205,90,${a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + s * 0.56); ctx.lineTo(x, y + s * 0.95); ctx.stroke();
  }
  function draw(p, a) {
    switch (p.type) {
      case 'heart': heart(p, a); break;
      case 'lantern': lantern(p, a); break;
      case 'flake':
        if (p.r > 2.6) { ctx.fillStyle = `rgba(255,255,255,${a * 0.18})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.2, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); break;
      case 'conf': {
        const tw = 0.55 + 0.45 * Math.sin(p.t * 6 + p.ph);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.vr * p.t); ctx.fillStyle = `rgba(${p.col},${a * tw})`;
        ctx.fillRect(-p.r, -p.r * 0.35, p.r * 2, p.r * 0.7 + Math.abs(Math.sin(p.t * 3 + p.ph)) * p.r * 0.5); ctx.restore(); break; }
      case 'star': {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(p.t * 3 + p.ph)), s = p.r * tw;
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${p.col},${a * tw})`; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x, p.y + s); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over'; break; }
      case 'spark':
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(${p.col},${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        ctx.globalCompositeOperation = 'source-over'; break;
      case 'bokeh': {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; break; }
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const target = TARGET[mode]();
    acc += dt * target / (mode === 'xmas' ? 9 : 6);
    const count = parts.filter(q => q.type !== 'spark').length;
    let room = target - count;
    while (acc >= 1 && room > 0) { spawn(); acc -= 1; room--; }
    if (acc > 3) acc = 0;
    if (mode === 'gold' || mode === 'cny') { fw -= dt; if (fw <= 0) { burst(); fw = rand(3.2, 6.5); } }
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; p.vy += p.g * dt; p.y += p.vy * dt;
      if (p.type === 'spark') p.x += p.vx * dt; else p.x = p.x0 + Math.sin(p.t * p.f + p.ph) * p.amp;
      const u = p.t / p.life;
      if (u >= 1 || p.y < -70 || p.y > H + 70) { parts.splice(i, 1); continue; }
      let a;
      if (p.type === 'ember') {
        const rise = Math.max(0, 1 - (H - p.y) / (H * 0.5));
        a = p.peak * (u < 0.12 ? u / 0.12 : Math.pow(1 - u, 1.4)) * rise;
        if (a <= 0.01) continue;
        const hue = 38 - 24 * u, light = 62 - 12 * u;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `hsla(${hue},100%,${light}%,${a * 0.2})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, 6.283); ctx.fill();
        ctx.fillStyle = `hsla(${hue},100%,${light + 8}%,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        ctx.globalCompositeOperation = 'source-over'; continue;
      }
      const fadeIn = Math.min(1, p.t / 0.6);
      if (p.type === 'spark') a = p.peak * Math.pow(1 - u, 1.3);
      else if (p.type === 'heart' || p.type === 'lantern' || p.type === 'bokeh') a = p.peak * fadeIn * clamp(p.y / (H * 0.35), 0, 1);
      else a = p.peak * fadeIn * clamp((H - p.y) / (H * 0.1), 0, 1);
      if (a > 0.01) draw(p, a);
    }
  }

  function start() { if (raf || document.hidden) return; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function setEnabled(v) {
    on = !!v && !reduce;
    document.body.classList.toggle('nofire', !v);
    cv.style.display = on ? 'block' : 'none';
    if (on) { resize(); start(); } else { stop(); parts = []; ctx.clearRect(0, 0, cv.width, cv.height); }
  }

  window.addEventListener('resize', () => { if (on) resize(); });
  document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) stop(); else start(); });

  let pref = true; try { pref = localStorage.getItem('os_fire') !== '0'; } catch (e) { /* abaikan */ }
  window.Fire = {
    setEnabled(v) { try { localStorage.setItem('os_fire', v ? '1' : '0'); } catch (e) { /* abaikan */ } setEnabled(v); },
    setMode(m) { if (!TARGET[m]) m = 'gear'; mode = m; parts = []; acc = 0; fw = 2; if (on) ctx.clearRect(0, 0, W, H); },
    get mode() { return mode; },
    get enabled() { return !document.body.classList.contains('nofire'); }
  };
  setEnabled(pref);
})();