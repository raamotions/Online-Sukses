/* Online & Sukses — efek bara api tipis di sisi bawah layar (hiasan saja).
   Ringan: <= ~46 partikel, berhenti saat tab tidak terlihat, mati otomatis bila "kurangi animasi" aktif,
   dan bisa dimatikan dengan tombol 🔥 di atas. */
(function () {
  'use strict';
  const cv = document.getElementById('fire');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, parts = [], acc = 0, raf = 0, last = 0, on = false;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn() {
    const zone = Math.max(90, W * 0.2), left = Math.random() < 0.5, k = Math.pow(Math.random(), 1.7) * zone;
    parts.push({
      x0: left ? k : W - k, y: H + 6 - Math.random() * H * 0.05,
      vy: -(14 + Math.random() * 26), amp: 5 + Math.random() * 14, f: 0.4 + Math.random() * 0.8, ph: Math.random() * 6.28,
      r: 0.7 + Math.random() * 1.5, life: 4.5 + Math.random() * 4, t: 0, peak: 0.3 + Math.random() * 0.25
    });
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const target = Math.max(16, Math.min(46, W / 38));
    acc += dt * target / 6;
    while (acc >= 1 && parts.length < target) { spawn(); acc -= 1; }
    if (acc > 3) acc = 0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; p.y += p.vy * dt;
      const u = p.t / p.life;
      if (u >= 1) { parts.splice(i, 1); continue; }
      const rise = Math.max(0, 1 - (H - p.y) / (H * 0.5));            // memudar saat naik
      const a = p.peak * (u < 0.12 ? u / 0.12 : Math.pow(1 - u, 1.4)) * rise;
      if (a <= 0.01) continue;
      const x = p.x0 + Math.sin(p.t * p.f + p.ph) * p.amp;
      const hue = 38 - 24 * u, light = 62 - 12 * u;
      ctx.fillStyle = `hsla(${hue},100%,${light}%,${a * 0.2})`;
      ctx.beginPath(); ctx.arc(x, p.y, p.r * 3.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = `hsla(${hue},100%,${light + 8}%,${a})`;
      ctx.beginPath(); ctx.arc(x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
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
    get enabled() { return !document.body.classList.contains('nofire'); }
  };
  setEnabled(pref);
})();
