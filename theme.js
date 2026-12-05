/* Online & Sukses — pilihan tema (tombol di pojok kanan bawah, tampilan PC).
   Tema disimpan per perangkat. Foto custom diperkecil lalu disimpan di browser ini saja. */
(function () {
  'use strict';
  const THEMES = [
    { id: 'gear',   name: 'Gear Hitam Aluminium', fx: '🔥', bar: '#0b0d0f', sw: 'linear-gradient(135deg,#14171a,#4a5158 55%,#c8cfd5)' },
    { id: 'pink',   name: 'Pink Love',            fx: '💗', bar: '#1b0a13', sw: 'linear-gradient(135deg,#2a0f1d,#c2457a 60%,#ffc2d9)' },
    { id: 'xmas',   name: 'Christmas Snow',       fx: '❄️', bar: '#071512', sw: 'linear-gradient(135deg,#0c2420,#1f6b57 55%,#e9f6ff)' },
    { id: 'gold',   name: 'Gold New Year',        fx: '✨', bar: '#0d0a02', sw: 'linear-gradient(135deg,#1c1604,#8a6a12 55%,#ffe27a)' },
    { id: 'cny',    name: 'Chinese New Year',     fx: '🏮', bar: '#1c0303', sw: 'linear-gradient(135deg,#3a0808,#b81d16 55%,#f5c34a)' },
    { id: 'custom', name: 'Custom (foto sendiri)', fx: '✨', bar: '#000000', sw: 'linear-gradient(135deg,#222,#666 50%,#bbb)' }
  ];
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  let cur = get('os_theme', 'gear'), dim = Number(get('os_theme_dim', '55')), img = get('os_theme_img', '');
  if (!THEMES.some(t => t.id === cur)) cur = 'gear';

  const bg = document.createElement('div'); bg.id = 'bgimg'; bg.setAttribute('aria-hidden', 'true'); document.body.prepend(bg);
  function paintBg() { bg.style.backgroundImage = img ? `url("${img}")` : 'none'; document.documentElement.style.setProperty('--dim', String(dim / 100)); }

  /* ---------- panel ---------- */
  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'themefab'; fab.id = 'btn-theme'; fab.setAttribute('aria-label', 'Pilih tema'); fab.setAttribute('aria-expanded', 'false'); fab.title = 'Tema tampilan';
  fab.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.800 0-.5-.2-.9-.5-1.300-.3-.4-.5-.8-.5-1.300 0-1 .8-1.800 1.800-1.800H17a4 4 0 0 0 4-4c0-4-4-7.800-9-7.800z" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/><circle cx="7.500" cy="11" r="1.200" fill="currentColor"/><circle cx="10.500" cy="7" r="1.200" fill="currentColor"/><circle cx="15" cy="7.500" r="1.200" fill="currentColor"/></svg>';
  const panel = document.createElement('div'); panel.className = 'themepanel'; panel.id = 'theme-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Pilih tema');
  const title = document.createElement('div'); title.className = 'tp-title'; title.textContent = 'Tema tampilan';
  const grid = document.createElement('div'); grid.className = 'tp-grid';
  const cards = {};
  THEMES.forEach(t => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tcard' + (t.id === 'custom' ? ' wide' : ''); b.dataset.theme = t.id;
    const sw = document.createElement('span'); sw.className = 'tsw'; sw.style.background = t.sw;
    const nm = document.createElement('span'); nm.className = 'tnm'; nm.textContent = t.name;
    b.append(sw, nm); b.addEventListener('click', () => choose(t.id)); cards[t.id] = b; grid.append(b);
  });
  const cust = document.createElement('div'); cust.className = 'tp-custom'; cust.hidden = true;
  const file = document.createElement('input'); file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
  const pickBtn = document.createElement('button'); pickBtn.type = 'button'; pickBtn.className = 'btn small'; pickBtn.textContent = '📷 Pilih foto…';
  const delBtn = document.createElement('button'); delBtn.type = 'button'; delBtn.className = 'btn small ghost'; delBtn.textContent = 'Hapus foto';
  const row = document.createElement('div'); row.className = 'tp-row'; row.append(pickBtn, delBtn);
  const lab = document.createElement('label'); lab.className = 'tp-dim'; lab.textContent = 'Gelapkan latar ';
  const rng = document.createElement('input'); rng.type = 'range'; rng.min = '15'; rng.max = '85'; rng.value = String(dim); rng.setAttribute('aria-label', 'Gelapkan latar'); lab.append(rng);
  const note = document.createElement('p'); note.className = 'meta tp-note';
  cust.append(row, lab, note, file);
  const foot = document.createElement('p'); foot.className = 'meta tp-note'; foot.textContent = 'Tema tersimpan di perangkat ini saja.';
  panel.append(title, grid, cust, foot);
  document.body.append(fab, panel);

  function paint() {
    document.documentElement.dataset.theme = cur;
    THEMES.forEach(t => { cards[t.id].setAttribute('aria-pressed', t.id === cur); });
    cust.hidden = cur !== 'custom';
    note.textContent = img ? 'Foto dipakai sebagai latar.' : 'Belum ada foto — pilih foto untuk latar.';
    delBtn.hidden = !img;
    const t = THEMES.find(x => x.id === cur);
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', t.bar);
    const fb = document.getElementById('btn-fire'); if (fb) fb.textContent = t.fx;
    paintBg();
    if (window.Fire) window.Fire.setMode(cur === 'custom' ? 'custom' : cur);
  }
  function choose(id) { cur = id; put('os_theme', id); paint(); if (id === 'custom' && !img) file.click(); }

  /* ---------- foto custom ---------- */
  function shrink(f, max, q) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const im = new Image(); im.onerror = rej;
        im.onload = () => {
          const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(f);
    });
  }
  pickBtn.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try {
      let d = await shrink(f, 1920, 0.82);
      if (!put('os_theme_img', d)) { d = await shrink(f, 1280, 0.7); if (!put('os_theme_img', d)) throw new Error('penuh'); }
      img = d; cur = 'custom'; put('os_theme', 'custom'); paint();
    } catch (e) { note.textContent = 'Foto tidak bisa dipakai (format tidak dikenal atau penyimpanan penuh).'; }
  });
  delBtn.addEventListener('click', () => { img = ''; try { localStorage.removeItem('os_theme_img'); } catch (e) { /* abaikan */ } paint(); });
  rng.addEventListener('input', () => { dim = Number(rng.value); put('os_theme_dim', String(dim)); paintBg(); });

  /* ---------- buka / tutup ---------- */
  const setOpen = v => { panel.hidden = !v; fab.setAttribute('aria-expanded', v); };
  fab.addEventListener('click', e => { e.stopPropagation(); setOpen(panel.hidden); });
  document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target) && e.target !== fab) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { setOpen(false); fab.focus(); } });

  window.Theme = { get current() { return cur; } };
  paint();
})();
