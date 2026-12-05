/* Online & Sukses — logika aplikasi (UI) */
(function () {
  'use strict';
  const E = window.Engine;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const kindOf = it => it.kind === 'gabungan' ? 'gabungan' : 'satuan';
  const KIND_NAME = { satuan: 'Produk Satuan', gabungan: 'Produk Gabungan' };
  const fmt = n => (n == null || n === '' || isNaN(n)) ? '' : Math.round(n).toLocaleString('id-ID');
  const digits = s => String(s == null ? '' : s).replace(/\D/g, '');
  const fmtDigits = s => { const d = digits(s); return d ? Number(d).toLocaleString('id-ID') : ''; };
  const parseHpp = s => { const d = digits(s); return d ? Number(d) : null; };

  /* ---------- foto ---------- */
  function readPhoto(file, max) {
    max = max || 480;
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('bukan gambar'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('gagal baca')); };
      img.src = url;
    });
  }

  /* elemen aman (tanpa innerHTML dari data pengguna) */
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => { if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c)); });
    return n;
  }

  function fillPh(host, photo) {
    host.replaceChildren(photo ? el('img', { src: photo, alt: 'Foto produk' }) : el('span', { class: 'phd' }, el('img', { src: 'icons/gear.svg', alt: '' })));
  }

  /* ---------- state ---------- */
  const ROLE_NAME = { online: 'Online Adm', sukses: 'Sukses Adm', owner: 'Owner' };
  let store, user = null, unsubUsers = null, userRows = [], items = [], options = [], registry = new Map(), unsub = null, unsubOpt = null, storeError = null;
  const S = { name: '', colors: new Set(), cards: [], disc: 8, q: '', limit: 80, tab: 'mesin', kind: 'satuan', listKind: 'satuan', editId: null, editPhoto: null, expRows: [] };
  let deferredInstall = null;

  /* ---------- toast ---------- */
  function toast(msg, kind, action) {
    const t = el('div', { class: 'toast ' + (kind || '') }, el('span', { text: msg }));
    if (action) t.append(el('button', { type: 'button', text: action.label, onclick: () => { action.fn(); t.remove(); } }));
    $('#toasts').append(t);
    setTimeout(() => t.remove(), action ? 7000 : 4200);
  }
  /* layar loading: gear berputar + "Loading..." (muncul bila proses > 0,2 detik) */
  let loadN = 0, loadT = 0;
  const loaderEl = $('#loader');
  loaderEl.addEventListener('cancel', e => e.preventDefault());
  function loading(on) {
    if (on) {
      if (++loadN === 1) loadT = setTimeout(() => { if (loadN > 0 && !loaderEl.open) loaderEl.showModal(); }, 200);
    } else {
      loadN = Math.max(0, loadN - 1);
      if (loadN === 0) { clearTimeout(loadT); if (loaderEl.open) loaderEl.close(); }
    }
  }
  function busy(btn, on) { btn.classList.toggle('loading', on); btn.disabled = on; loading(on); }

  /* =====================================================================
     AUTH
     ===================================================================== */
  function showView(auth) {
    $('#boot').hidden = true;
    $('#view-auth').hidden = !auth;
    $('#view-main').hidden = auth;
  }
  function switchAuth(which) {
    const login = which === 'login';
    $('#form-login').hidden = !login; $('#form-signup').hidden = login;
    $('#tab-login').setAttribute('aria-selected', login); $('#tab-signup').setAttribute('aria-selected', !login);
    $('#msg-login').textContent = ''; $('#msg-login').classList.remove('ok'); $('#msg-signup').textContent = '';
  }
  $$('[data-auth]').forEach(b => b.addEventListener('click', () => switchAuth(b.dataset.auth)));
  $$('[data-eye]').forEach(b => b.addEventListener('click', () => {
    const i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password';
  }));
  const lowerUser = e => { const v = e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); if (v !== e.target.value) e.target.value = v; };
  $('#l-user').addEventListener('input', lowerUser); $('#s-user').addEventListener('input', lowerUser);

  $('#form-login').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#msg-login'), btn = e.submitter || $('#form-login button[type=submit]');
    const u = $('#l-user').value.trim(), p = $('#l-pass').value;
    msg.textContent = ''; msg.classList.remove('ok');
    if (!u || !p) { msg.textContent = 'Isi username dan password.'; return; }
    busy(btn, true);
    try { await store.signIn(u, p); } catch (err) { msg.textContent = err.message; }
    busy(btn, false);
  });
  $('#form-signup').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#msg-signup'), btn = $('#form-signup button[type=submit]');
    const name = $('#s-name').value.trim().replace(/\s+/g, ' '), u = $('#s-user').value.trim(), p = $('#s-pass').value;
    msg.textContent = '';
    if (name.length < 2) { msg.textContent = 'Isi nama (minimal 2 huruf).'; return; }
    if (!/^[a-z0-9._]{3,20}$/.test(u)) { msg.textContent = 'Username 3–20 karakter: huruf kecil, angka, titik atau garis bawah.'; return; }
    if (p.length < 6) { msg.textContent = 'Password minimal 6 karakter.'; return; }
    if (!S.role) { msg.textContent = 'Pilih role dulu: Online Adm, Sukses Adm, atau gembok untuk Owner.'; return; }
    busy(btn, true);
    try {
      const r = await store.signUp(name, u, p, S.role, S.ownerCode);
      if (r && r.pending) {
        switchAuth('login'); $('#l-user').value = u;
        const m = $('#msg-login'); m.textContent = 'Akun dibuat. Tunggu Owner meng-ACC akunmu, lalu masuk.'; m.classList.add('ok');
        toast('Akun dibuat — menunggu ACC Owner.', 'ok');
      } else toast('Akun Owner dibuat. Selamat datang, ' + name + '!', 'ok');
    }
    catch (err) { msg.textContent = err.message; if (err.code === 'ownercode') setRole(null); }
    busy(btn, false);
  });
  $('#btn-logout').addEventListener('click', () => store.signOut());

  /* ---------- pilih role (daftar) & gembok Owner ---------- */
  S.role = null; S.ownerCode = '';
  function setRole(r) {
    S.role = r; if (r !== 'owner') S.ownerCode = '';
    $$('[data-role]').forEach(b => b.setAttribute('aria-checked', b.dataset.role === r));
    $('#role-hint').textContent = r === 'owner' ? 'Mendaftar sebagai Owner (kode akan diperiksa saat Buat Akun).'
      : 'Akun Admin baru harus di-ACC Owner dulu sebelum bisa masuk.';
    $('#btn-owner .lock').textContent = r === 'owner' ? '🔓' : '🔒';
  }
  const dlgOwner = $('#dlg-owner');
  $$('[data-role]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.role !== 'owner') return setRole(b.dataset.role);
    if (S.role === 'owner') return setRole(null);
    $('#owner-code').value = ''; $('#msg-owner').textContent = ''; dlgOwner.showModal(); $('#owner-code').focus();
  }));
  $('#btn-owner-cancel').addEventListener('click', () => dlgOwner.close());
  $('#form-owner').addEventListener('submit', async e => {
    e.preventDefault();
    const code = $('#owner-code').value.trim();
    if (!code) { $('#msg-owner').textContent = 'Isi kode Owner.'; return; }
    if (store.mode === 'local' && !(await store.checkOwnerCode(code))) { $('#msg-owner').textContent = 'Kode Owner salah.'; return; }
    S.ownerCode = code; setRole('owner'); S.ownerCode = code; dlgOwner.close();
  });

  const isOwner = () => !!user && user.role === 'owner';
  function paintRole() {
    const o = isOwner();
    $('#view-main').classList.toggle('is-owner', o);
    $$('[data-owner]').forEach(b => { b.hidden = !o; });
    const rb = $('#role-badge'); rb.hidden = !user; rb.textContent = user ? (ROLE_NAME[user.role] || 'Admin') : ''; rb.classList.toggle('owner', o);
  }

  function onAuth(u) {
    const same = user && u && user.username === u.username;
    user = u;
    if (same) { paintRole(); if (!isOwner() && S.tab === 'ruang') setTab('mesin'); return; }
    if (unsub) { unsub(); unsub = null; }
    if (unsubOpt) { unsubOpt(); unsubOpt = null; }
    if (unsubUsers) { unsubUsers(); unsubUsers = null; }
    if (!u) {
      items = []; userRows = []; S.tab = 'mesin'; setRole(null); paintRole();
      $$('#view-auth input').forEach(i => { i.value = ''; i.type = i.type === 'text' && i.id.endsWith('pass') ? 'password' : i.type; }); switchAuth('login'); showView(true); return;
    }
    $('#user-name').textContent = u.name;
    paintRole();
    showView(false);
    resetMachine(true);
    unsubOpt = store.subscribeOptions(onOptions);
    unsub = store.subscribe(onItems);
    if (isOwner()) unsubUsers = store.subscribeUsers(onUsers);
    setTab(S.tab);
  }

  /* =====================================================================
     RUANG KERJA (khusus Owner)
     ===================================================================== */
  function onUsers(list) {
    userRows = list;
    const pend = list.filter(x => !x.approved).length;
    $$('[data-count=pending]').forEach(b => { b.textContent = pend; b.hidden = !pend; });
    renderUsers();
  }
  async function act(btn, fn, okMsg) {
    busy(btn, true);
    try { await fn(); if (okMsg) toast(okMsg, 'ok'); } catch (e) { toast(e.message, 'bad'); }
    busy(btn, false);
  }
  function renderUsers() {
    const host = $('#ulist'); if (!host) return;
    const pend = userRows.filter(x => !x.approved).length;
    $('#ruang-sum').textContent = `${userRows.length} akun${pend ? ' · ' + pend + ' menunggu ACC' : ''}`;
    host.replaceChildren(...userRows.map(r => {
      const me = user && r.username === user.username;
      const roleCtl = r.role === 'owner' || me
        ? el('span', { class: 'rolebadge' + (r.role === 'owner' ? ' owner' : ''), text: ROLE_NAME[r.role] || 'Tanpa role' })
        : el('select', { 'aria-label': 'Role ' + r.name, onchange: ev => act(ev.target, () => store.setRole(r, ev.target.value), 'Role diubah.') },
            !r.role ? el('option', { value: '', text: 'Pilih role…', selected: true, disabled: true }) : null,
            ['online', 'sukses'].map(k => el('option', { value: k, text: ROLE_NAME[k], selected: r.role === k })));
      const btns = me ? [el('span', { class: 'meta', text: 'akun kamu' })] : [
        r.approved
          ? el('button', { type: 'button', class: 'btn small ghost', text: 'Cabut ACC', onclick: ev => act(ev.currentTarget, () => store.setApproved(r, false), 'ACC dicabut.') })
          : el('button', { type: 'button', class: 'btn small primary', text: '✔ ACC', onclick: ev => { if (!r.role) return toast('Pilih role dulu sebelum ACC.', 'bad'); act(ev.currentTarget, () => store.setApproved(r, true), r.name + ' di-ACC.'); } }),
        el('button', { type: 'button', class: 'btn small', text: 'Ubah password', onclick: () => openPw(r) }),
        el('button', { type: 'button', class: 'btn small danger', text: 'Hapus', onclick: ev => { if (confirm(`Hapus akun ${r.name} (@${r.username})? Ia tidak bisa masuk lagi.`)) act(ev.currentTarget, () => store.deleteUser(r), 'Akun dihapus.'); } })
      ];
      return el('div', { class: 'urow' + (r.approved ? '' : ' pending') },
        el('div', null, el('div', { class: 'uname' }, r.name, el('small', { text: '@' + r.username })),
          el('span', { class: 'ustat ' + (r.approved ? 'on' : 'off'), text: r.approved ? 'Aktif' : 'Menunggu ACC' })),
        el('div', { class: 'uact' }, roleCtl, btns));
    }));
    if (!userRows.length) host.append(el('p', { class: 'meta', text: 'Belum ada akun.' }));
  }

  const dlgPw = $('#dlg-pw'); let pwTarget = null;
  function openPw(target) {
    pwTarget = target || null;
    $('#pw-title').textContent = target ? 'Ubah password ' + target.name : 'Ubah password saya';
    $('#pw-help').textContent = target ? `Password baru untuk @${target.username}. Beritahu orangnya setelah disimpan.` : '';
    $('#pw-old-wrap').hidden = !!target;
    $('#pw-old').value = ''; $('#pw-new').value = ''; $('#msg-pw').textContent = '';
    dlgPw.showModal();
  }
  $('#btn-mypw').addEventListener('click', () => openPw(null));
  $('#btn-pw-cancel').addEventListener('click', () => dlgPw.close());
  $('#form-pw').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.submitter || $('#form-pw button[type=submit]'), np = $('#pw-new').value, msg = $('#msg-pw');
    if (np.length < 6) { msg.textContent = 'Password baru minimal 6 karakter.'; return; }
    busy(btn, true);
    try {
      if (pwTarget) await store.resetPassword(pwTarget, np); else await store.changeOwnPassword($('#pw-old').value, np);
      dlgPw.close(); toast('Password diubah.', 'ok');
    } catch (err) { msg.textContent = err.message; }
    busy(btn, false);
  });

  /* =====================================================================
     DATA MASUK DARI STORE
     ===================================================================== */
  function onItems(list, error) {
    items = list; storeError = error || null;
    registry = E.buildRegistry(items);
    if (error) toast(error.message, 'bad');
    ['satuan', 'gabungan'].forEach(k => { const n = items.filter(i => kindOf(i) === k).length.toLocaleString('id-ID'); $$(`[data-count=${k}]`).forEach(b => { b.textContent = n; }); });
    renderData();
    rebuildCards();
  }

  function onOptions(list) {
    options = list; E.applyOptions(list);
    [...S.colors].forEach(c => { if (!E.COLOR_BY_CODE[c]) S.colors.delete(c); });
    renderChips(); rebuildCards(); renderOptList();
  }

  /* =====================================================================
     TAB
     ===================================================================== */
  function setTab(t) {
    if (t === 'ruang' && !isOwner()) t = 'mesin';
    S.tab = t;
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
    const list = t === 'satuan' || t === 'gabungan';
    $('#pane-mesin').hidden = t !== 'mesin'; $('#pane-data').hidden = !list; $('#pane-ruang').hidden = t !== 'ruang';
    if (list) { S.listKind = t; S.q = ''; S.limit = 80; $('#q').value = ''; renderData(); }
    window.scrollTo({ top: 0 });
  }
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

  /* =====================================================================
     MESIN SKU & IMP
     ===================================================================== */
  function paintKind() {
    $$('[data-kind]').forEach(b => b.setAttribute('aria-selected', b.dataset.kind === S.kind));
    $('#kind-hint').textContent = S.kind === 'satuan'
      ? 'Masuk ke menu Produk Satuan.' : 'Masuk ke menu Produk Gabungan (daftar terpisah).';
    const t = $('#btn-save .t'); if (t) t.textContent = saveLabel();
  }
  const saveLabel = () => (S.cards.length > 1 ? `Simpan ${S.cards.length} Produk` : 'Simpan') + ' ke ' + KIND_NAME[S.kind];
  $$('[data-kind]').forEach(b => b.addEventListener('click', () => { S.kind = b.dataset.kind; paintKind(); }));

  const chipsBox = $('#chips');
  function renderChips() {
    chipsBox.replaceChildren();
    E.COLORS.forEach(c => {
      chipsBox.append(el('button', {
        type: 'button', class: 'cc', 'aria-pressed': S.colors.has(c.code), 'data-c': c.code, title: 'Kode ' + c.code,
        onclick: ev => {
          const b = ev.currentTarget;
          if (S.colors.has(c.code)) S.colors.delete(c.code); else S.colors.add(c.code);
          b.setAttribute('aria-pressed', S.colors.has(c.code));
          rebuildCards();
        }
      }, el('i', { style: `background:${c.hex}` }), c.en));
    });
    chipsBox.append(el('button', { type: 'button', class: 'cc add', id: 'btn-add-opt', onclick: () => openOpt('color') }, '＋ Warna / varian baru'));
  }
  renderChips();

  $('#pname').addEventListener('input', e => { S.name = e.target.value; rebuildCards(); });
  $('#disc').addEventListener('input', e => {
    const v = parseFloat(e.target.value); S.disc = isNaN(v) ? 0 : Math.min(99, Math.max(0, v));
    S.cards.forEach(updateMeta);
  });

  const netOf = (hpp, disc) => hpp == null ? null : Math.round(hpp * (1 - disc / 100));

  function rebuildCards() {
    const name = S.name.trim();
    const old = new Map(S.cards.map(c => [c.key, c]));
    if (!name) { S.cards = []; renderCards(); return; }

    let defs;
    if (S.colors.size) {
      const base = E.stripTrailingColor(name) || name;
      defs = [...S.colors].sort().map(code => ({ key: code, color: code, detected: true, name: `${base} ${E.COLOR_BY_CODE[code].en}` }));
    } else {
      const c = E.detectColor(name);
      defs = [{ key: 'auto', color: c || '01', detected: !!c, name }];
    }
    const { prefix, known } = E.prefixFor(name, registry);
    const taken = new Set(items.map(i => E.impNumber(i.imp)));
    old.forEach(c => { if (c.impDirty) taken.add(E.impNumber(c.imp)); });
    let n = E.nextImp(items);

    S.cards = defs.map(d => {
      const o = old.get(d.key) || {};
      const c = {
        key: d.key, name: o.nameDirty ? o.name : d.name, nameDirty: !!o.nameDirty,
        color: o.colorDirty ? o.color : d.color, colorDirty: !!o.colorDirty, detected: d.detected, variant: o.variant || '00',
        prefix, known, hpp: o.hpp ?? null, hppText: o.hppText || '', photo: o.photo || null,
        imp: '', impDirty: !!o.impDirty, sku: '', skuDirty: !!o.skuDirty
      };
      if (c.impDirty) c.imp = o.imp; else { while (taken.has(n)) n++; c.imp = String(n); taken.add(n); }
      c.sku = c.skuDirty ? o.sku : E.buildSku(prefix, c.color, c.variant);
      return c;
    });
    renderCards();
  }

  function colorHex(code) { return (E.COLOR_BY_CODE[code] || {}).hex || '#888'; }

  function renderCards() {
    const box = $('#results'); box.replaceChildren();
    $('#empty-machine').hidden = S.cards.length > 0;
    $('#actions').hidden = S.cards.length === 0;
    $('#btn-save').querySelector('.t').textContent = saveLabel();

    S.cards.forEach(c => {
      const sel = el('select', { 'aria-label': 'Kode warna', onchange: ev => { c.color = ev.target.value; c.colorDirty = true; c.detected = true; if (!c.skuDirty) { c.sku = E.buildSku(c.prefix, c.color, c.variant); c._sku.value = c.sku; } c._sw.style.background = colorHex(c.color); updateMeta(c); } },
        ...E.COLORS.map(k => el('option', { value: k.code, selected: k.code === c.color }, `${k.code} · ${k.en}`)));
      const vsel = el('select', { 'aria-label': 'Varian', onchange: ev => { c.variant = ev.target.value; if (!c.skuDirty) { c.sku = E.buildSku(c.prefix, c.color, c.variant); c._sku.value = c.sku; } updateMeta(c); } },
        ...E.VARIANTS.map(v => el('option', { value: v.code, selected: v.code === c.variant }, `${v.code} · ${v.name}`)));
      c._sw = el('span', { class: 'sw', style: `background:${colorHex(c.color)}` });
      c._name = el('input', { class: 'rname', type: 'text', value: c.name, 'aria-label': 'Nama produk', oninput: ev => { c.name = ev.target.value; c.nameDirty = true; } });
      c._imp = el('input', { class: 'imp readout', type: 'text', inputmode: 'numeric', value: c.imp, 'aria-label': 'Nomor IMP', oninput: ev => { const v = digits(ev.target.value); ev.target.value = v; c.imp = v; c.impDirty = true; updateMeta(c); } });
      c._sku = el('input', { class: 'readout', type: 'text', value: c.sku, autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'SKU', oninput: ev => { c.sku = ev.target.value.toUpperCase().replace(/\s+/g, ''); c.skuDirty = true; updateMeta(c); } });
      c._hpp = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'opsional', value: c.hppText, 'aria-label': 'HPP', oninput: ev => { ev.target.value = fmtDigits(ev.target.value); c.hppText = ev.target.value; c.hpp = parseHpp(ev.target.value); updateMeta(c); } });
      c._net = el('span', { class: 'net' });
      c._file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async ev => {
        const f = ev.target.files[0]; if (!f) return;
        try { c.photo = await readPhoto(f); paintPhoto(c); } catch (err) { toast('Foto tidak bisa dibaca. Coba gambar lain.', 'bad'); }
        ev.target.value = '';
      } });
      c._ph = el('button', { type: 'button', class: 'ph', title: 'Tambah foto (opsional)', 'aria-label': 'Tambah atau ganti foto', onclick: () => c._file.click() });
      c._phx = el('button', { type: 'button', class: 'ph-x', title: 'Hapus foto', 'aria-label': 'Hapus foto', onclick: () => { c.photo = null; paintPhoto(c); } }, '✕');
      paintPhoto(c);
      c._hint = el('div', { class: 'hint' });
      const card = el('article', { class: 'panel rcard' },
        el('div', { class: 'rhead' }, el('div', { class: 'phwrap' }, c._ph, c._phx, c._file), c._sw, c._name,
          el('div', { class: 'rsels' }, el('label', { class: 'rcolor' }, 'Warna', sel), el('label', { class: 'rcolor' }, 'Varian', vsel))),
        el('div', { class: 'rgrid' },
          el('label', { class: 'f-imp' }, 'IMP', el('span', { class: 'pre' }, el('i', { text: 'IMP/' }), c._imp)),
          el('label', { class: 'f-sku' }, 'SKU', c._sku),
          el('label', { class: 'f-hpp' }, 'HPP (Rp)', c._hpp, c._net)),
        c._hint);
      box.append(card);
      updateMeta(c);
    });
  }

  function paintPhoto(c) { fillPh(c._ph, c.photo); c._phx.hidden = !c.photo; c._ph.classList.toggle('has', !!c.photo); }

  function updateMeta(c) {
    const n = netOf(c.hpp, S.disc);
    c._net.replaceChildren(n == null ? 'HPP -' + (+S.disc.toFixed(1)) + '%: —' : el('span', {}, `HPP -${+S.disc.toFixed(1)}% = `, el('b', { text: 'Rp ' + fmt(n) })));
    const tags = [];
    const impN = E.impNumber(c.imp);
    const clashDb = impN != null && items.find(i => E.impNumber(i.imp) === impN);
    const clashCard = impN != null && S.cards.some(o => o !== c && E.impNumber(o.imp) === impN);
    if (impN == null) tags.push(['bad', 'IMP belum diisi']);
    else if (clashDb) tags.push(['bad', `IMP/${impN} sudah dipakai: ${clashDb.name.slice(0, 32)}`]);
    else if (clashCard) tags.push(['bad', `IMP/${impN} dobel di kartu lain`]);
    else tags.push(['ok', `IMP/${impN} kosong`]);
    if (!c.sku) tags.push(['bad', 'SKU kosong']);
    else {
      const d = items.find(i => i.sku && i.sku.replace(/\s/g, '') === c.sku);
      if (d) tags.push(['warn', `SKU sama dengan ${E.impLabel(d.imp) || 'produk lain'}`]);
      else if (S.cards.some(o => o !== c && o.sku === c.sku)) tags.push(['warn', 'SKU sama dengan kartu lain']);
    }
    tags.push(c.known ? ['ok', 'Awalan SKU dikenali dari produk serupa'] : ['', 'Awalan SKU baru (dibuat otomatis) — cek & ubah bila perlu']);
    if (!c.detected) tags.push(['warn', 'Warna tidak terdeteksi — pilih warna']);
    c._hint.replaceChildren(...tags.map(([k, t]) => el('span', { class: 'tag ' + k, text: t })));
  }

  function resetMachine(keepDisc) {
    S.name = ''; S.colors.clear(); S.cards = [];
    $('#pname').value = ''; $$('.cc[data-c]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    if (!keepDisc) { S.disc = 8; $('#disc').value = 8; }
    renderCards();
  }
  $('#btn-reset').addEventListener('click', () => { resetMachine(true); $('#pname').focus(); });

  $('#btn-save').addEventListener('click', async e => {
    const btn = e.currentTarget;
    const seen = new Set(); const payload = [];
    for (const c of S.cards) {
      const name = c.name.trim(), imp = E.impNumber(c.imp), sku = c.sku.trim();
      if (!name) return toast('Nama produk tidak boleh kosong.', 'bad');
      if (imp == null) return toast('Nomor IMP belum diisi.', 'bad');
      if (!sku) return toast('SKU belum diisi.', 'bad');
      if (seen.has(imp)) return toast(`IMP/${imp} dobel di kartu. Ubah salah satunya.`, 'bad');
      seen.add(imp);
      if (items.some(i => E.impNumber(i.imp) === imp)) return toast(`IMP/${imp} sudah dipakai produk lain. Ubah nomornya.`, 'bad');
      payload.push({ imp, name, sku, hpp: c.hpp, disc: S.disc, color: c.color, variant: c.variant, kind: S.kind, photo: c.photo || null });
    }
    if (!payload.length) return;
    busy(btn, true); $('#logo-gear').classList.add('busy');
    const kind = S.kind;
    try {
      const saved = await store.addItems(payload, user);
      const ch = saved.filter(s => s.impChanged);
      toast(`${saved.length} produk tersimpan ke ${KIND_NAME[kind]}.`, 'ok', { label: 'Lihat daftar', fn: () => setTab(kind) });
      if (ch.length) toast(`IMP/${ch[0].impChanged} sudah terpakai orang lain, otomatis diganti IMP/${ch[0].imp}.`, 'warn');
      resetMachine(true); $('#pname').focus();
    } catch (err) { toast(err.message || 'Gagal menyimpan.', 'bad'); }
    busy(btn, false); $('#logo-gear').classList.remove('busy');
  });

  /* =====================================================================
     DAFTAR
     ===================================================================== */
  const kindItems = () => items.filter(i => kindOf(i) === S.listKind);
  function filtered() {
    const toks = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    const base = kindItems();
    if (!toks.length) return base;
    return base.filter(i => {
      const hay = (i.name + ' ' + (i.sku || '') + ' ' + (i.imp != null ? 'imp/' + i.imp : '')).toLowerCase();
      return toks.every(t => hay.includes(t));
    });
  }

  function renderData() {
    const list = filtered();
    const wrap = $('#list');
    const base = kindItems();
    const showSeed = items.length === 0 && S.listKind === 'satuan' && !storeError;
    $('#list-title').textContent = KIND_NAME[S.listKind];
    $('#empty-data').hidden = !showSeed;
    $('#empty-kind').hidden = !(base.length === 0 && !showSeed && !storeError);
    $('#empty-kind-t').textContent = `Belum ada ${KIND_NAME[S.listKind].toLowerCase()}`;
    $('#seed-n').textContent = (window.SEED_ITEMS || []).length;
    $('#list').hidden = base.length === 0;
    $('#exp-label').textContent = S.q ? `${list.length} hasil pencarian` : `${base.length} produk`;
    $('#btn-export').disabled = list.length === 0;
    wrap.replaceChildren();
    if (!base.length) { $('#more').hidden = true; return; }
    if (!list.length) { wrap.append(el('div', { class: 'nores', text: 'Tidak ada produk yang cocok.' })); $('#more').hidden = true; return; }

    const show = list.slice(0, S.limit);
    const thead = el('thead', {}, el('tr', {},
      el('th', { text: 'No' }), el('th', { text: 'IMP' }), el('th', { text: 'SKU' }), el('th', { text: 'Nama Produk' }),
      el('th', { class: 'r', text: 'HPP' }), el('th', { class: 'r', text: 'Persenan HPP' }), el('th', { class: 'r', text: 'HPP - Persenan' }), el('th')));
    const tbody = el('tbody');
    show.forEach((it, i) => {
      const d = it.disc == null ? 8 : it.disc, n = netOf(it.hpp, d);
      const th = el('span', { class: 'ph sm' }); fillPh(th, it.photo);
      tbody.append(el('tr', { 'data-id': it.id },
        el('td', { class: 'no', text: i + 1 }),
        el('td', { class: 'imp', text: E.impLabel(it.imp) || '—' }),
        el('td', { class: 'sku', title: 'Ketuk untuk menyalin', 'data-copy': it.sku || '' }, it.sku || el('span', { class: 'empty-sku', text: '— belum ada SKU' })),
        el('td', { class: 'nm' }, el('div', { class: 'nmrow' }, th, el('span', { class: 'nmt', text: it.name }))),
        el('td', { class: 'r h', 'data-l': 'HPP', text: it.hpp == null ? '—' : fmt(it.hpp) }),
        el('td', { class: 'r p', 'data-l': 'Persenan', text: +d.toFixed(1) + '%' }),
        el('td', { class: 'r n', 'data-l': 'HPP - Persenan', text: n == null ? '—' : fmt(n) }),
        el('td', { class: 'act' }, el('button', { type: 'button', class: 'ico', 'data-edit': it.id, 'aria-label': 'Ubah ' + it.name }, svgPencil()))));
    });
    wrap.append(el('table', {}, thead, tbody));
    $('#more').hidden = list.length <= S.limit;
    $('#btn-more').textContent = `Tampilkan lebih banyak (${Math.min(list.length - S.limit, 9999)} lagi)`;
  }

  function svgPencil() {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18');
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', 'M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p); return s;
  }

  let qT; $('#q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { S.q = e.target.value; S.limit = 80; renderData(); }, 120); });
  $('#btn-more').addEventListener('click', () => { S.limit += 200; renderData(); });

  $('#list').addEventListener('click', async e => {
    const ed = e.target.closest('[data-edit]');
    if (ed) return openEdit(ed.dataset.edit);
    const cp = e.target.closest('[data-copy]');
    if (cp && cp.dataset.copy) {
      try { await navigator.clipboard.writeText(cp.dataset.copy); toast('SKU disalin: ' + cp.dataset.copy, 'ok'); }
      catch (err) { toast('Tidak bisa menyalin otomatis.', 'warn'); }
    }
  });

  /* ---------- unduh ---------- */
  const dx = $('#dlg-export'), fx = $('#form-export');
  const MODE_TXT = { both: 'IMP & SKU', imp: 'IMP saja', sku: 'SKU saja' };
  function prepareExport(mode) {
    const src = filtered();
    const hasImp = i => E.impNumber(i.imp) != null, hasSku = i => !!(i.sku || '').trim();
    const byImp = (a, b) => (E.impNumber(a.imp) ?? Infinity) - (E.impNumber(b.imp) ?? Infinity);
    const bySku = (a, b) => (a.sku || '').localeCompare(b.sku || '', 'id', { numeric: true });
    let rows;
    if (mode === 'imp') rows = src.filter(hasImp).sort(byImp);
    else if (mode === 'sku') rows = src.filter(hasSku).sort(bySku);
    else rows = src.slice().sort((a, b) => (byImp(a, b) === 0 || isNaN(byImp(a, b))) ? bySku(a, b) : byImp(a, b));
    return { rows, skipped: src.length - rows.length, total: src.length };
  }
  function refreshExportInfo() {
    const mode = fx.basis.value, r = prepareExport(mode);
    $('#exp-info').textContent = `${r.rows.length} produk akan diunduh${S.q ? ' (hasil pencarian)' : ''} · ${MODE_TXT[mode]}.` +
      (r.skipped ? ` ${r.skipped} produk tidak punya ${mode.toUpperCase()} sehingga tidak ikut.` : '');
    $('#btn-exp-go').disabled = r.rows.length === 0;
  }
  $('#btn-export').addEventListener('click', () => { refreshExportInfo(); dx.showModal(); });
  $$('input[name=basis]', fx).forEach(i => i.addEventListener('change', refreshExportInfo));
  $('#btn-exp-cancel').addEventListener('click', () => dx.close());
  dx.addEventListener('click', e => { if (e.target === dx) dx.close(); });
  fx.addEventListener('submit', e => {
    e.preventDefault();
    const mode = fx.basis.value, fmtSel = fx.fmt.value, r = prepareExport(mode);
    if (!r.rows.length) return;
    const meta = { user: user.name, cols: mode, kind: S.listKind };
    try {
      if (fmtSel === 'pdf') window.Exporter.exportPdf(r.rows, meta); else window.Exporter.exportExcel(r.rows, meta);
      dx.close(); toast(`${fmtSel === 'pdf' ? 'PDF' : 'Excel'} dibuat: ${r.rows.length} produk (${MODE_TXT[mode]}).`, 'ok');
    } catch (err) { toast('Gagal membuat file: ' + err.message, 'bad'); }
  });

  $('#btn-to-mesin').addEventListener('click', () => { S.kind = S.listKind; paintKind(); setTab('mesin'); });
  $('#btn-seed').addEventListener('click', async e => {
    const btn = e.currentTarget; busy(btn, true);
    try { await store.importSeed(window.SEED_ITEMS, user); toast('Data awal dimuat.', 'ok'); }
    catch (err) { toast(err.message || 'Gagal memuat data awal.', 'bad'); }
    busy(btn, false);
  });

  /* ---------- ubah / hapus ---------- */
  const dlg = $('#dlg-edit'), fe = $('#form-edit');
  const editColor = $('#edit-color');
  const editVariant = $('#edit-variant');
  function fillEditSelects(color, variant) {
    editColor.replaceChildren(...E.COLORS.map(k => el('option', { value: k.code, text: `${k.code} · ${k.en}` })));
    if (!E.COLOR_BY_CODE[color]) editColor.append(el('option', { value: color, text: `${color} · (kode lama)` }));
    editVariant.replaceChildren(...E.VARIANTS.map(v => el('option', { value: v.code, text: `${v.code} · ${v.name}` })));
    if (!E.VARIANT_BY_CODE[variant]) editVariant.append(el('option', { value: variant, text: `${variant} · (kode lama)` }));
    editColor.value = color; editVariant.value = variant;
  }
  function paintEditPhoto() { fillPh($('#edit-ph'), S.editPhoto); $('#btn-edit-photo-del').hidden = !S.editPhoto; $('#btn-edit-photo').textContent = S.editPhoto ? 'Ganti foto' : 'Tambah foto'; }
  function openEdit(id) {
    const it = items.find(x => x.id === id); if (!it) return;
    S.editId = id; S.editPhoto = it.photo || null; paintEditPhoto();
    fe.kind.value = kindOf(it);
    fe.name.value = it.name; fe.imp.value = it.imp == null ? '' : it.imp; fe.hpp.value = it.hpp == null ? '' : fmt(it.hpp); fe.sku.value = it.sku || '';
    fe.disc.value = it.disc == null ? 8 : it.disc;
    const ps = E.parseSku(it.sku); fillEditSelects(E.guessColor(it), (ps && ps.base) || it.variant || '00');
    $('#msg-edit').textContent = '';
    $('#edit-meta').textContent = `Dibuat oleh ${it.by || '-'}${it.editedBy ? ' · terakhir diubah oleh ' + it.editedBy : ''}`;
    dlg.showModal();
  }
  $('#btn-edit-photo').addEventListener('click', () => $('#edit-file').click());
  $('#edit-ph').addEventListener('click', () => $('#edit-file').click());
  $('#btn-edit-photo-del').addEventListener('click', () => { S.editPhoto = null; paintEditPhoto(); });
  $('#edit-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { S.editPhoto = await readPhoto(f); paintEditPhoto(); } catch (err) { $('#msg-edit').textContent = 'Foto tidak bisa dibaca. Coba gambar lain.'; }
    e.target.value = '';
  });
  const recompose = () => { const p = E.parseSku(fe.sku.value); if (p) fe.sku.value = E.buildSku(p.prefix, editColor.value, editVariant.value); };
  editColor.addEventListener('change', recompose); editVariant.addEventListener('change', recompose);
  fe.hpp.addEventListener('input', e => { e.target.value = fmtDigits(e.target.value); });
  fe.imp.addEventListener('input', e => { e.target.value = digits(e.target.value); });
  fe.sku.addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/\s+/g, ''); });
  $('#btn-edit-cancel').addEventListener('click', () => dlg.close());
  fe.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = fe.querySelector('button[type=submit]'), msg = $('#msg-edit');
    const name = fe.name.value.trim(), imp = digits(fe.imp.value), sku = fe.sku.value.trim();
    let disc = parseFloat(fe.disc.value); if (isNaN(disc)) disc = 8; disc = Math.min(99, Math.max(0, disc));
    if (!name || !imp || !sku) { msg.textContent = 'Nama, IMP, dan SKU wajib diisi.'; return; }
    busy(btn, true);
    try {
      await store.updateItem(S.editId, { name, imp, sku, hpp: parseHpp(fe.hpp.value), disc, color: editColor.value, variant: editVariant.value, kind: fe.kind.value, photo: S.editPhoto || null }, user);
      dlg.close(); toast('Perubahan disimpan.', 'ok');
    } catch (err) { msg.textContent = err.message; }
    busy(btn, false);
  });
  $('#btn-del').addEventListener('click', async () => {
    const it = items.find(x => x.id === S.editId); if (!it) return;
    if (!confirm(`Hapus "${it.name}" (${E.impLabel(it.imp) || 'tanpa IMP'}) dari daftar?`)) return;
    try { await store.deleteItem(S.editId); dlg.close(); toast('Produk dihapus.', 'ok'); } catch (err) { $('#msg-edit').textContent = err.message; }
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* ---------- warna / varian baru ---------- */
  const dopt = $('#dlg-opt'), fo = $('#form-opt'); let optType = 'color';
  function setOptType(t) {
    optType = t;
    $$('[data-opt]', fo).forEach(b => b.setAttribute('aria-selected', b.dataset.opt === t));
    $('#opt-hex-wrap').hidden = t !== 'color';
    $('#opt-help').textContent = t === 'color'
      ? 'Warna baru memakai kode 2 angka di bagian belakang SKU (contoh …-100013). Kode yang sudah dipakai tidak bisa dipilih lagi.'
      : 'Varian dasar adalah 2 angka di tengah SKU (contoh …-101006). 00 berarti tanpa varian.';
    fo.code.value = E.nextFreeCode(t); $('#msg-opt').textContent = '';
    $('#opt-name').placeholder = t === 'color' ? 'contoh: Brown' : 'contoh: Dasar Biru';
  }
  function openOpt(t) { setOptType(t || 'color'); fo.name.value = ''; renderOptList(); dopt.showModal(); $('#opt-name').focus(); }
  $$('[data-opt]', fo).forEach(b => b.addEventListener('click', () => setOptType(b.dataset.opt)));
  fo.code.addEventListener('input', e => { e.target.value = digits(e.target.value).slice(0, 2); });
  $('#btn-opt-cancel').addEventListener('click', () => dopt.close());
  dopt.addEventListener('click', e => { if (e.target === dopt) dopt.close(); });
  function renderOptList() {
    const box = $('#opt-list'); if (!box) return;
    box.replaceChildren();
    if (!options.length) return;
    box.append(el('div', { class: 'lbl', text: 'Yang sudah kamu tambahkan' }));
    options.slice().sort((a, b) => (a.type + a.code).localeCompare(b.type + b.code)).forEach(o => box.append(
      el('div', { class: 'optrow' },
        o.type === 'color' ? el('i', { class: 'dot', style: `background:${o.hex || '#888'}` }) : el('i', { class: 'dot v', text: 'V' }),
        el('span', { class: 'mono', text: o.code }), el('span', { class: 'on', text: o.name }),
        el('small', { text: o.type === 'color' ? 'warna' : 'varian' }),
        el('button', { type: 'button', class: 'ico', 'aria-label': 'Hapus ' + o.name, onclick: async () => {
          if (!confirm(`Hapus ${o.type === 'color' ? 'warna' : 'varian'} "${o.name}" (kode ${o.code})? Produk yang sudah memakainya tidak berubah.`)) return;
          try { await store.deleteOption(o.id); } catch (err) { toast(err.message, 'bad'); }
        } }, '✕'))));
  }
  fo.addEventListener('submit', async e => {
    e.preventDefault();
    const name = fo.name.value.trim().replace(/\s+/g, ' '), code = fo.code.value, msg = $('#msg-opt');
    const btn = fo.querySelector('button[type=submit]');
    if (name.length < 2) { msg.textContent = 'Isi nama (minimal 2 huruf).'; return; }
    if (!/^\d{2}$/.test(code) || code === '00') { msg.textContent = 'Kode harus 2 angka, selain 00.'; return; }
    const used = optType === 'color' ? E.COLOR_BY_CODE : E.VARIANT_BY_CODE;
    if (used[code]) { msg.textContent = `Kode ${code} sudah dipakai oleh "${optType === 'color' ? used[code].en : used[code].name}". Pilih kode lain (kosong: ${E.nextFreeCode(optType)}).`; return; }
    const same = (optType === 'color' ? E.COLORS.map(c => c.en) : E.VARIANTS.map(v => v.name)).some(n => n.toLowerCase() === name.toLowerCase());
    if (same) { msg.textContent = `Nama "${name}" sudah ada.`; return; }
    busy(btn, true);
    try {
      const o = { id: (optType === 'color' ? 'c-' : 'v-') + code, type: optType, code, name };
      if (optType === 'color') o.hex = fo.hex.value || '#8b9299';
      await store.saveOption(o);
      toast(`${optType === 'color' ? 'Warna' : 'Varian'} "${name}" (kode ${code}) ditambahkan.`, 'ok');
      fo.name.value = ''; setOptType(optType);
    } catch (err) { msg.textContent = err.message; }
    busy(btn, false);
  });

  /* ---------- bantuan & pasang ---------- */
  const help = $('#dlg-help');
  $$('[data-help]').forEach(b => b.addEventListener('click', () => help.showModal()));
  $('[data-close]', help).addEventListener('click', () => help.close());
  help.addEventListener('click', e => { if (e.target === help) help.close(); });
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferredInstall = e;
    $('#btn-install').hidden = false; $('#btn-install-auth').hidden = false;
  });
  const doInstall = async () => {
    if (!deferredInstall) return help.showModal();
    deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null;
    $('#btn-install').hidden = true; $('#btn-install-auth').hidden = true;
  };
  $('#btn-install').addEventListener('click', doInstall); $('#btn-install-auth').addEventListener('click', doInstall);
  window.addEventListener('appinstalled', () => { $('#btn-install').hidden = true; $('#btn-install-auth').hidden = true; });

  const fireBtn = $('#btn-fire');
  const paintFire = () => { fireBtn.setAttribute('aria-pressed', window.Fire ? window.Fire.enabled : false); fireBtn.classList.toggle('off', !(window.Fire && window.Fire.enabled)); };
  fireBtn.addEventListener('click', () => { if (window.Fire) { window.Fire.setEnabled(!window.Fire.enabled); paintFire(); } });
  paintFire(); paintKind();

  $('#banner-close').addEventListener('click', () => { $('#banner-local').hidden = true; try { sessionStorage.setItem('os_banner', '1'); } catch (e) { /* abaikan */ } });

  /* =====================================================================
     START
     ===================================================================== */
  (async function boot() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    store = await window.createStore();
    const local = store.mode === 'local';
    $('#mode-auth').textContent = local ? (store.fallback ? 'Mode lokal (Firebase gagal dimuat — cek koneksi / konfigurasi)' : 'Mode lokal · data tersimpan di perangkat ini') : 'Tersambung ke Firebase';
    let dismissed = false; try { dismissed = sessionStorage.getItem('os_banner') === '1'; } catch (e) { /* abaikan */ }
    $('#banner-local').hidden = !local || dismissed;
    await store.init(onAuth);
    setTimeout(() => { $('#boot').hidden = true; }, 3000);   // jaga-jaga bila Firebase lambat
  })();
})();