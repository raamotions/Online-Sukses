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
  let store, user = null, unsubUsers = null, unsubChat = null, userRows = [], items = [], options = [], registry = new Map(), unsub = null, unsubOpt = null, storeError = null;
  const S = { name: '', colors: new Set(), cards: [], disc: 8, q: '', limit: 80, tab: 'mesin', kind: 'satuan', listKind: 'satuan', editId: null, editPhoto: null, expRows: [] };
  let deferredInstall = null;
  let trash = [], trashErr = null, unsubTrash = null;
  S.trashSel = new Set(); S.trashQ = ''; S.trashLimit = 100;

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
    if (unsubChat) { unsubChat(); unsubChat = null; }
    if (unsubTrash) { unsubTrash(); unsubTrash = null; }
    chatReset();
    if (!u) {
      items = []; userRows = []; trash = []; trashErr = null; S.trashSel.clear(); S.tab = 'mesin'; setRole(null); paintRole();
      $$('#view-auth input').forEach(i => { i.value = ''; i.type = i.type === 'text' && i.id.endsWith('pass') ? 'password' : i.type; }); switchAuth('login'); showView(true); return;
    }
    $('#user-name').textContent = u.name;
    paintRole();
    showView(false);
    resetMachine(true);
    unsubOpt = store.subscribeOptions(onOptions);
    unsub = store.subscribe(onItems);
    unsubTrash = store.subscribeTrash(onTrash);
    if (isOwner()) unsubUsers = store.subscribeUsers(onUsers);
    chatStart(); unsubChat = store.subscribeChat(onChat);
    setTab(S.tab);
    if (new URLSearchParams(location.search).get('tab') === 'chat') { setTab('chat'); try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ } }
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
    $('#pane-mesin').hidden = t !== 'mesin'; $('#pane-data').hidden = !list; $('#pane-ruang').hidden = t !== 'ruang'; $('#pane-chat').hidden = t !== 'chat'; $('#pane-riwayat').hidden = t !== 'riwayat';
    if (t === 'chat') { chatOpened(); }
    if (t === 'riwayat') { S.trashQ = ''; S.trashLimit = 100; $('#tq').value = ''; renderTrash(); }
    if (list) { S.listKind = t; S.scope = 'all'; S.tags.clear(); S.miss.clear(); S.q = ''; S.limit = 80; $('#q').value = ''; paintFilters(); renderData(); }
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
  /* filter di bawah kolom cari: cari di (semua/nama/IMP/NIP/SKU), label (gold/biru/NIP), dan yang belum punya IMP/NIP */
  S.scope = 'all'; S.tags = new Set(); S.miss = new Set();
  const filterOn = () => S.scope !== 'all' || S.tags.size > 0 || S.miss.size > 0;
  /* urutan label dari atas: New gold, New biru, New NIP (hijau), lalu yang tanpa label */
  const rankOf = it => newTier(it) === 'gold' ? 0 : newTier(it) === 'blue' ? 1 : nipNew(it) ? 2 : 3;
  function hayOf(i) {
    const nn = Nip.nipNumber(i.nip), nl = Nip.nipLabel(i.nip);
    switch (S.scope) {
      case 'name': return i.name || '';
      case 'imp': return i.imp != null ? 'imp/' + i.imp : '';
      case 'nip': return nn == null ? '' : nl + ' nip/' + nn;
      case 'sku': return i.sku || '';
      default: return (i.name + ' ' + (i.sku || '') + ' ' + (i.imp != null ? 'imp/' + i.imp : '') + ' ' + nl);
    }
  }
  /* ada kata dicari -> cari di Satuan DAN Gabungan sekaligus (cross=false: hanya daftar yang sedang dibuka, dipakai untuk unduh) */
  function filtered(cross = true) {
    const toks = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    let base = cross && toks.length ? items.slice() : kindItems();
    if (S.tags.size) base = base.filter(i => (S.tags.has('gold') && newTier(i) === 'gold') || (S.tags.has('blue') && newTier(i) === 'blue') || (S.tags.has('nip') && nipNew(i)));
    if (S.miss.has('imp')) base = base.filter(i => E.impNumber(i.imp) == null);
    if (S.miss.has('nip')) base = base.filter(i => Nip.nipNumber(i.nip) == null);
    if (toks.length) base = base.filter(i => { const hay = hayOf(i).toLowerCase(); return toks.every(t => hay.includes(t)); });
    return base.map((it, k) => [it, k]).sort((a, b) => (rankOf(a[0]) - rankOf(b[0])) || ((kindOf(a[0]) === S.listKind ? 0 : 1) - (kindOf(b[0]) === S.listKind ? 0 : 1)) || (a[1] - b[1])).map(x => x[0]);
  }
  const SCOPE_HINT = { all: 'Cari nama, SKU, IMP, atau NIP…', name: 'Cari nama produk…', imp: 'Cari nomor IMP…', nip: 'Cari nomor NIP…', sku: 'Cari SKU…' };
  function paintFilters() {
    $$('[data-scope]').forEach(b => b.setAttribute('aria-pressed', b.dataset.scope === S.scope));
    $$('[data-ftag]').forEach(b => b.setAttribute('aria-pressed', S.tags.has(b.dataset.ftag)));
    $$('[data-fmiss]').forEach(b => b.setAttribute('aria-pressed', S.miss.has(b.dataset.fmiss)));
    $('#q').placeholder = SCOPE_HINT[S.scope];
    $('#btn-freset').hidden = !(filterOn() || S.q);
  }
  function resetFilters() { S.scope = 'all'; S.tags.clear(); S.miss.clear(); S.q = ''; S.limit = 80; $('#q').value = ''; paintFilters(); renderData(); }
  $$('[data-scope]').forEach(b => b.addEventListener('click', () => { S.scope = b.dataset.scope; S.limit = 80; paintFilters(); renderData(); }));
  const toggler = (attr, set, key) => $$(`[${attr}]`).forEach(b => b.addEventListener('click', () => { const k = b.dataset[key]; if (set.has(k)) set.delete(k); else set.add(k); S.limit = 80; paintFilters(); renderData(); }));
  toggler('data-ftag', S.tags, 'ftag'); toggler('data-fmiss', S.miss, 'fmiss');
  $('#btn-freset').addEventListener('click', resetFilters);

  function renderData() {
    const list = filtered();
    const wrap = $('#list');
    const base = kindItems();
    const showSeed = items.length === 0 && S.listKind === 'satuan' && !storeError;
    $('#list-title').textContent = KIND_NAME[S.listKind];
    $('#empty-data').hidden = !showSeed;
    $('#empty-kind').hidden = !(base.length === 0 && !showSeed && !storeError && !S.q);
    $('#empty-kind-t').textContent = `Belum ada ${KIND_NAME[S.listKind].toLowerCase()}`;
    $('#seed-n').textContent = (window.SEED_ITEMS || []).length;
    $('#list').hidden = base.length === 0 && !S.q;
    const nExp = list.filter(i => kindOf(i) === S.listKind).length, nOther = list.length - nExp;
    $('#exp-label').textContent = (S.q || filterOn()) ? `${list.length} hasil pencarian` + (nOther ? ` (${nOther} dari ${S.listKind === 'satuan' ? 'Gabungan' : 'Satuan'})` : '') : `${base.length} produk`;
    $('#btn-export').disabled = nExp === 0;
    wrap.replaceChildren();
    if (!base.length && !list.length) { $('#more').hidden = true; return; }
    if (!list.length) { wrap.append(el('div', { class: 'nores', text: 'Tidak ada produk yang cocok.' })); $('#more').hidden = true; return; }

    const show = list.slice(0, S.limit);
    const thead = el('thead', {}, el('tr', {},
      el('th', { text: 'No' }), el('th', { text: 'IMP' }), el('th', { text: 'NIP' }), el('th', { text: 'SKU' }), el('th', { text: 'Nama Produk' }),
      el('th', { class: 'r', text: 'HPP' }), el('th', { class: 'r', text: 'Persenan HPP' }), el('th', { class: 'r', text: 'HPP - Persenan' }), el('th')));
    const tbody = el('tbody');
    show.forEach((it, i) => {
      const d = it.disc == null ? 8 : it.disc, n = netOf(it.hpp, d);
      const th = el('span', { class: 'ph sm' }); fillPh(th, it.photo);
      tbody.append(el('tr', { 'data-id': it.id },
        el('td', { class: 'no', text: i + 1 }),
        el('td', { class: 'imp' }, E.impLabel(it.imp) ? el('span', { class: 'impchip', text: E.impLabel(it.imp) }) : el('span', { class: 'dim', text: 'IMP/-' })),
        el('td', { class: 'nip' }, Nip.nipLabel(it.nip) ? el('span', { class: 'impchip nipchip', text: Nip.nipLabel(it.nip) }) : el('span', { class: 'dim', text: 'NIP/-' })),
        el('td', { class: 'sku', title: 'Ketuk untuk menyalin', 'data-copy': it.sku || '' }, it.sku || el('span', { class: 'empty-sku', text: '— belum ada SKU' })),
        el('td', { class: 'nm' }, el('div', { class: 'nmrow' }, th, el('span', { class: 'nmt' }, it.name, kindOf(it) !== S.listKind ? el('span', { class: 'kindtag', title: 'Ada di menu ' + KIND_NAME[kindOf(it)] }, KIND_NAME[kindOf(it)].replace('Produk ', '')) : null, newTag(it), nipTag(it)))),
        el('td', { class: 'r h', 'data-l': 'HPP', text: it.hpp == null ? '—' : fmt(it.hpp) }),
        el('td', { class: 'r p', 'data-l': 'Persenan' }, el('span', { class: 'pct', text: +d.toFixed(1) + '%' })),
        el('td', { class: 'r n', 'data-l': 'HPP - Persenan', text: n == null ? '—' : fmt(n) }),
        el('td', { class: 'act' }, el('button', { type: 'button', class: 'ico', 'data-edit': it.id, 'aria-label': 'Ubah ' + it.name }, svgPencil()))));
    });
    wrap.append(el('table', {}, thead, tbody));
    $('#more').hidden = list.length <= S.limit;
    $('#btn-more').textContent = `Tampilkan lebih banyak (${Math.min(list.length - S.limit, 9999)} lagi)`;
  }

  /* label "New": 1–7 hari = emas, >7–14 hari = biru */
  function newTier(it) {
    if (!it.createdAt) return null;
    const days = Math.max(0, (Date.now() - it.createdAt) / 864e5);
    return days > 14 ? null : days <= 7 ? 'gold' : 'blue';
  }
  function newTag(it) {
    const t = newTier(it); if (!t) return null;
    const n = Math.max(1, Math.ceil((Date.now() - it.createdAt) / 864e5));
    return el('span', { class: 'newtag ' + t, title: `Ditambahkan ${n} hari lalu` }, el('span', { text: 'New' }));
  }

  /* label "New NIP" (hijau): produk yang dibuat dari Daftar NIP, bertahan 4 hari. Tampil juga bila "New" biasa masih ada. */
  const NIP_NEW_DAYS = 4;
  const nipAtOf = it => it.nipAt || (it.by === 'Daftar NIP' ? it.updatedAt : 0);   // data lama (sebelum penanda ada): pakai waktu pembuatan
  const nipNew = it => { const at = nipAtOf(it); return !!at && (Date.now() - at) / 864e5 <= NIP_NEW_DAYS; };
  function nipTag(it) {
    if (!nipNew(it)) return null;
    const n = Math.max(1, Math.ceil(Math.max(0, (Date.now() - nipAtOf(it)) / 864e5)));
    return el('span', { class: 'newtag green', title: `Ditambahkan dari Daftar NIP ${n} hari lalu` }, el('span', { text: 'New NIP' }));
  }

  function svgPencil() {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18');
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', 'M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p); return s;
  }

  let qT; $('#q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { S.q = e.target.value; S.limit = 80; paintFilters(); renderData(); }, 120); });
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
  const MODE_TXT = { all: 'Semua (IMP - NIP - SKU)', both: 'IMP - SKU', imp: 'IMP saja', sku: 'SKU saja', nip: 'NIP saja', skunip: 'NIP - SKU', impnip: 'IMP - NIP' };
  const NEED = { all: [], both: [], imp: ['imp'], sku: ['sku'], nip: ['nip'], skunip: [], impnip: [] };
  function prepareExport(mode) {
    const src = filtered(false);
    const hasImp = i => E.impNumber(i.imp) != null, hasSku = i => !!(i.sku || '').trim(), hasNip = i => Nip.nipNumber(i.nip) != null;
    const byImp = (a, b) => (E.impNumber(a.imp) ?? Infinity) - (E.impNumber(b.imp) ?? Infinity);
    const bySku = (a, b) => (a.sku || '').localeCompare(b.sku || '', 'id', { numeric: true });
    let rows;
    const inf = v => v == null ? Infinity : v, cmp = (x, y) => x === y ? 0 : x < y ? -1 : 1;
    if (mode === 'all') rows = src.slice().sort((a, b) => cmp(inf(E.impNumber(a.imp)), inf(E.impNumber(b.imp))) || cmp(inf(Nip.nipNumber(a.nip)), inf(Nip.nipNumber(b.nip))) || bySku(a, b));
    else if (mode === 'imp') rows = src.filter(hasImp).sort(byImp);
    else if (mode === 'sku') rows = src.filter(hasSku).sort(bySku);
    else if (mode === 'nip') rows = src.filter(hasNip).sort((a, b) => Nip.nipNumber(a.nip) - Nip.nipNumber(b.nip));
    else if (mode === 'skunip') rows = src.filter(i => hasNip(i) || hasSku(i)).sort((a, b) => (hasNip(a) && hasNip(b)) ? Nip.nipNumber(a.nip) - Nip.nipNumber(b.nip) : hasNip(a) ? -1 : hasNip(b) ? 1 : bySku(a, b));
    else if (mode === 'impnip') rows = src.filter(i => hasImp(i) || hasNip(i)).sort((a, b) => (hasImp(a) && hasImp(b)) ? byImp(a, b) : hasImp(a) ? -1 : hasImp(b) ? 1 : Nip.nipNumber(a.nip) - Nip.nipNumber(b.nip));
    else rows = src.slice().sort((a, b) => (byImp(a, b) === 0 || isNaN(byImp(a, b))) ? bySku(a, b) : byImp(a, b));
    return { rows, skipped: src.length - rows.length, total: src.length };
  }
  function refreshExportInfo() {
    const mode = fx.basis.value, r = prepareExport(mode);
    $('#exp-info').textContent = `${r.rows.length} produk akan diunduh${S.q ? ' (hasil pencarian)' : ''} · ${MODE_TXT[mode]}.` +
      (r.skipped ? ` ${r.skipped} produk tidak ikut karena kolom yang dipilih kosong.` : '');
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

  /* ---------- cocokkan NIP ---------- */
  const dn = $('#dlg-nip'), fn = $('#form-nip'); let nipPlan = null;
  $('#btn-nip').addEventListener('click', () => {
    const list = window.NIP_LIST || [];
    const usedNip = new Set(items.map(i => Nip.nipNumber(i.nip)).filter(n => n != null));
    const rows = list.filter(r => !usedNip.has(r.nip));
    const cands = items.filter(i => kindOf(i) === 'satuan' && Nip.nipNumber(i.nip) == null);
    $('#nip-msg').textContent = '';
    if (!list.length) { toast('Daftar NIP belum ada di aplikasi.', 'bad'); return; }
    const m = Nip.match(cands, rows);
    nipPlan = { pairs: m.pairs, unmatched: m.unmatched, fuzzy: m.pairs.filter(p => !p.exact) };
    const ex = m.pairs.length - nipPlan.fuzzy.length;
    $('#nip-sum').textContent = `${list.length} NIP di daftar · ${list.length - rows.length} sudah terpasang. ` +
      `Ditemukan ${ex} nama persis sama dan ${nipPlan.fuzzy.length} nama mirip. ${m.unmatched.length} NIP tidak punya pasangan.`;
    const box = $('#nip-review'); box.replaceChildren();
    if (nipPlan.fuzzy.length) {
      box.append(el('p', { class: 'meta', text: 'Nama mirip — hilangkan centang bila bukan produk yang sama:' }));
      nipPlan.fuzzy.forEach(p => {
        p.on = true;
        box.append(el('label', { class: 'opt nipfz' }, el('input', { type: 'checkbox', checked: true, onchange: ev => { p.on = ev.target.checked; } }),
          el('span', {}, el('b', { text: Nip.nipLabel(p.nip) + ' · ' + p.nipName }), el('small', { text: '≈ ' + p.item.name }))));
      });
    }
    $('#btn-nip-go').disabled = !(m.pairs.length || m.unmatched.length);
    dn.showModal();
  });
  $('#btn-nip-cancel').addEventListener('click', () => dn.close());
  dn.addEventListener('click', e => { if (e.target === dn) dn.close(); });
  fn.addEventListener('submit', async e => {
    e.preventDefault(); if (!nipPlan) return;
    const btn = $('#btn-nip-go'); busy(btn, true);
    try {
      const keep = nipPlan.pairs.filter(p => p.exact || p.on);
      const rest = nipPlan.unmatched.concat(nipPlan.pairs.filter(p => !(p.exact || p.on)).map(p => ({ nip: p.nip, name: p.nipName })));
      const creates = $('#nip-create').checked ? Nip.buildNew(rest, items) : [];
      await store.applyNip(keep.map(p => ({ id: p.item.id, nip: p.nip })), creates, user);
      dn.close();
      toast(`NIP terpasang: ${keep.length} produk cocok, ${creates.length} produk baru (IMP/-).`, 'ok');
    } catch (err) { $('#nip-msg').textContent = err.message || 'Gagal menerapkan NIP.'; }
    busy(btn, false);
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
    fe.name.value = it.name; fe.imp.value = it.imp == null ? '' : it.imp; fe.nip.value = it.nip == null ? '' : it.nip; fe.hpp.value = it.hpp == null ? '' : fmt(it.hpp); fe.sku.value = it.sku || '';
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
    const name = fe.name.value.trim(), imp = digits(fe.imp.value), nip = Nip.nipNumber(digits(fe.nip.value)), sku = fe.sku.value.trim();
    let disc = parseFloat(fe.disc.value); if (isNaN(disc)) disc = 8; disc = Math.min(99, Math.max(0, disc));
    if (!name || !sku) { msg.textContent = 'Nama dan SKU wajib diisi.'; return; }
    if (nip != null && items.some(x => x.id !== S.editId && Nip.nipNumber(x.nip) === nip)) { msg.textContent = `NIP/${String(nip).padStart(4, '0')} sudah dipakai produk lain.`; return; }
    busy(btn, true);
    try {
      await store.updateItem(S.editId, { name, imp, nip, sku, hpp: parseHpp(fe.hpp.value), disc, color: editColor.value, variant: editVariant.value, kind: fe.kind.value, photo: S.editPhoto || null }, user);
      dlg.close(); toast('Perubahan disimpan.', 'ok');
    } catch (err) { msg.textContent = err.message; }
    busy(btn, false);
  });
  $('#btn-del').addEventListener('click', async () => {
    const it = items.find(x => x.id === S.editId); if (!it) return;
    if (!confirm(`Hapus "${it.name}" (${E.impLabel(it.imp) || 'tanpa IMP'}) dari daftar?\n\nProduk akan masuk menu Riwayat dan masih bisa dipulihkan.`)) return;
    const id = S.editId, btn = $('#btn-del'); busy(btn, true);
    try { await store.deleteItem(id, user); dlg.close(); toast('Produk dihapus. Bisa dipulihkan dari menu Riwayat.', 'ok', { label: 'Buka Riwayat', fn: () => setTab('riwayat') }); }
    catch (err) { $('#msg-edit').textContent = err.message; }
    busy(btn, false);
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* =====================================================================
     RIWAYAT — produk yang pernah dihapus, bisa dipulihkan satuan / massal
     ===================================================================== */
  function onTrash(list, error) {
    trash = list; trashErr = error || null;
    const ids = new Set(list.map(t => t.id));
    [...S.trashSel].forEach(id => { if (!ids.has(id)) S.trashSel.delete(id); });
    const n = list.length.toLocaleString('id-ID');
    $$('[data-count=trash]').forEach(b => { b.textContent = n; b.hidden = !list.length; });
    renderTrash();
  }
  const pad0 = n => String(n).padStart(2, '0');
  const whenTxt = t => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${pad0(d.getHours())}:${pad0(d.getMinutes())}`; };
  function trashFiltered() {
    const toks = S.trashQ.toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return trash;
    return trash.filter(t => {
      const i = t.item || {};
      const hay = (i.name + ' ' + (i.sku || '') + ' ' + (i.imp != null ? 'imp/' + i.imp : '') + ' ' + Nip.nipLabel(i.nip) + ' ' + (t.deletedBy || '')).toLowerCase();
      return toks.every(k => hay.includes(k));
    });
  }
  function renderTrash() {
    const host = $('#tlist'); if (!host) return;
    const list = trashFiltered(), alive = new Set(items.map(x => x.id));
    const nSel = trash.filter(t => S.trashSel.has(t.id)).length;
    $('#trash-sum').textContent = trash.length ? `${trash.length} data terhapus` : '';
    $('#trash-err').hidden = !trashErr; $('#trash-err-t').textContent = trashErr ? trashErr.message : '';
    const none = !trashErr && trash.length === 0;
    $('#empty-trash').hidden = !(none || (!trashErr && trash.length && !list.length));
    $('#empty-trash-t').textContent = none ? 'Belum ada data terhapus' : 'Tidak ada yang cocok';
    $('#empty-trash-p').textContent = none ? 'Kalau kamu menghapus produk, salinannya muncul di sini dan bisa dipulihkan.' : 'Coba kata pencarian lain.';
    $('#trash-bar').hidden = !list.length; $('.trash-help').hidden = !trash.length;
    const all = $('#t-all'), selInList = list.filter(t => S.trashSel.has(t.id)).length;
    all.checked = list.length > 0 && selInList === list.length; all.indeterminate = selInList > 0 && selInList < list.length;
    $('#btn-restore-sel').textContent = `Pulihkan terpilih (${nSel})`; $('#btn-restore-sel').disabled = nSel === 0;
    $('#btn-restore-all').textContent = `Pulihkan semua (${list.length})`; $('#btn-restore-all').disabled = list.length === 0;
    const show = list.slice(0, S.trashLimit);
    host.replaceChildren(...show.map(t => {
      const it = t.item || {}, on = S.trashSel.has(t.id), th = el('span', { class: 'ph sm' }); fillPh(th, it.photo);
      const chips = [
        E.impLabel(it.imp) ? el('span', { class: 'impchip', text: E.impLabel(it.imp) }) : null,
        Nip.nipLabel(it.nip) ? el('span', { class: 'impchip nipchip', text: Nip.nipLabel(it.nip) }) : null,
        it.sku ? el('span', { class: 'tsku', text: it.sku }) : null,
        el('span', { class: 'tkind', text: kindOf(it) === 'gabungan' ? 'Gabungan' : 'Satuan' })
      ];
      return el('div', { class: 'trow' + (on ? ' on' : ''), 'data-tid': t.id },
        el('input', { type: 'checkbox', checked: on, 'aria-label': 'Pilih ' + it.name, 'data-tpick': t.id }),
        th,
        el('div', { class: 'tinfo' },
          el('div', { class: 'tname', text: it.name }),
          el('div', { class: 'tchips' }, chips),
          el('small', { class: 'meta', text: `Dihapus oleh ${t.deletedBy || '-'} · ${whenTxt(t.deletedAt || 0)}` })),
        el('div', { class: 'tact' },
          el('span', { class: 'tstat ' + (alive.has(t.origId) ? 'over' : 'add'), text: alive.has(t.origId) ? 'Akan menimpa data yang ada' : 'Akan dikembalikan' }),
          el('button', { type: 'button', class: 'btn small', 'data-restore': t.id, text: 'Pulihkan' })));
    }));
    $('#tmore').hidden = list.length <= S.trashLimit;
    $('#btn-tmore').textContent = `Tampilkan lebih banyak (${list.length - S.trashLimit} lagi)`;
  }
  let tqT; $('#tq').addEventListener('input', e => { clearTimeout(tqT); tqT = setTimeout(() => { S.trashQ = e.target.value; S.trashLimit = 100; renderTrash(); }, 120); });
  $('#btn-tmore').addEventListener('click', () => { S.trashLimit += 200; renderTrash(); });
  $('#t-all').addEventListener('change', e => {
    trashFiltered().forEach(t => { if (e.target.checked) S.trashSel.add(t.id); else S.trashSel.delete(t.id); });
    renderTrash();
  });
  $('#tlist').addEventListener('click', e => {
    const b = e.target.closest('[data-restore]');
    if (b) return askRestore([b.dataset.restore]);
    const row = e.target.closest('[data-tid]'); if (!row) return;
    const id = row.dataset.tid, isBox = e.target.matches('input[type=checkbox]');
    const on = isBox ? e.target.checked : !S.trashSel.has(id);
    if (on) S.trashSel.add(id); else S.trashSel.delete(id);
    renderTrash();
  });
  $('#btn-restore-sel').addEventListener('click', () => askRestore(trash.filter(t => S.trashSel.has(t.id)).map(t => t.id)));
  $('#btn-restore-all').addEventListener('click', () => askRestore(trashFiltered().map(t => t.id)));

  /* konfirmasi sebelum memulihkan */
  const drs = $('#dlg-restore'); let restoreIds = [];
  function askRestore(ids) {
    const picks = trash.filter(t => ids.includes(t.id)); if (!picks.length) return;
    restoreIds = picks.map(t => t.id);
    const alive = new Set(items.map(x => x.id));
    const over = picks.filter(t => alive.has(t.origId)).length, add = picks.length - over;
    $('#rs-main').textContent = picks.length === 1
      ? `Apakah kamu yakin ingin mengembalikan “${(picks[0].item || {}).name}”?`
      : `Apakah kamu yakin ingin mengembalikan ${picks.length} produk ini?`;
    $('#rs-detail').textContent = 'Jika datanya masih ada di daftar, data yang lama akan tertimpa oleh data yang kamu pulihkan. Jika sudah tidak ada, data ini akan masuk kembali ke daftar kamu.';
    $('#rs-count').replaceChildren(
      ...(over ? [el('li', { class: 'over', text: `${over} produk akan menimpa data yang ada` })] : []),
      ...(add ? [el('li', { class: 'add', text: `${add} produk akan dikembalikan ke daftar` })] : []));
    $('#btn-rs-go').querySelector('.t').textContent = picks.length === 1 ? 'Ya, pulihkan' : `Ya, pulihkan ${picks.length} produk`;
    drs.showModal();
  }
  $('#btn-rs-cancel').addEventListener('click', () => drs.close());
  drs.addEventListener('click', e => { if (e.target === drs) drs.close(); });
  $('#form-restore').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('#btn-rs-go'); busy(btn, true);
    try {
      const r = await store.restoreTrash(restoreIds, user);
      restoreIds.forEach(id => S.trashSel.delete(id));
      drs.close();
      const n = r.added + r.overwritten;
      toast(`${n} produk dipulihkan` + (r.overwritten ? ` (${r.overwritten} menimpa data lama)` : '') + '.', 'ok', { label: 'Lihat daftar', fn: () => setTab('satuan') });
      if (r.impDropped || r.nipDropped) toast(`${Math.max(r.impDropped, r.nipDropped)} produk kehilangan nomor IMP/NIP karena nomornya sudah dipakai produk lain. Atur lewat tombol ubah.`, 'warn');
    } catch (err) { drs.close(); toast(err.message || 'Gagal memulihkan.', 'bad'); }
    busy(btn, false);
  });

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


  /* =====================================================================
     RUANG DISKUSI
     ===================================================================== */
  const MAX_FILE = 700 * 1024, MAX_REC = 120;
  const C = { nodes: new Map(), list: [], ids: new Set(), first: true, lastRead: null, muted: false, files: new Map(), audio: null, audioId: null, rec: null };
  const readKey = () => 'os_chatread_' + (user ? user.username : '');
  function chatReset() {
    C.list = []; C.ids = new Set(); C.nodes = new Map(); C.first = true; C.lastRead = null;
    if (C.audio) { C.audio.pause(); C.audio = null; C.audioId = null; }
    if (C.rec) { C.rec.cancel = true; try { C.rec.mr.stop(); } catch (e) { /* abaikan */ } }
    paintUnread(0); const l = $('#chat-log'); if (l) l.replaceChildren();
  }
  function chatStart() {
    try { const v = localStorage.getItem(readKey()); C.lastRead = v == null ? null : Number(v); } catch (e) { C.lastRead = null; }
  }
  function setLastRead(t) { C.lastRead = t; try { localStorage.setItem(readKey(), String(t)); } catch (e) { /* abaikan */ } }
  const isMine = m => user && m.byUser === user.username;
  const unreadCount = () => C.list.filter(m => !isMine(m) && m.createdAt > (C.lastRead || 0)).length;
  function paintUnread(n) {
    $$('[data-count=chat]').forEach(b => { b.textContent = n > 99 ? '99+' : n; b.hidden = !n; });
    try { caches.open('os-badge').then(c => c.put('./__badge', new Response(String(n)))).catch(() => {}); } catch (e) { /* abaikan */ }
    document.title = (n ? `(${n > 99 ? '99+' : n}) ` : '') + 'Online & Sukses';
    try { if (navigator.setAppBadge) { n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch (e) { /* abaikan */ }
  }
  function markRead() {
    if (S.tab !== 'chat' || document.visibilityState !== 'visible' || !C.list.length) return;
    const t = Math.max(...C.list.map(m => m.createdAt || 0));
    if (t > (C.lastRead || 0)) setLastRead(t);
    paintUnread(unreadCount());
  }
  function chatOpened() { markRead(); renderChat(true); }
  document.addEventListener('visibilitychange', markRead);

  /* suara notifikasi (dibuat dengan WebAudio, tanpa berkas) */
  let actx = null;
  const unlockAudio = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { /* abaikan */ } };
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  document.addEventListener('keydown', unlockAudio);
  function ding(test) {
    if (!test && !(N.sound && activeNow())) return;
    try {
      unlockAudio(); if (!actx) return;
      const t = actx.currentTime;
      [[880, 0], [1318.5, .14]].forEach(([f, d]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(.3, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .5);
        o.connect(g); g.connect(actx.destination); o.start(t + d); o.stop(t + d + .55);
      });
    } catch (e) { /* abaikan */ }
  }

  /* ---------- pengaturan notifikasi (per perangkat) ---------- */
  const N = { mode: 'auto', start: '08:00', end: '18:00', popup: true, sound: true, remind: true };
  try { Object.assign(N, JSON.parse(localStorage.getItem('os_notif') || '{}')); } catch (e) { /* abaikan */ }
  const toMin = s => { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  function activeNow() {
    if (N.mode === 'off') return false; if (N.mode === 'on') return true;
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), a = toMin(N.start), b = toMin(N.end);
    return a <= b ? (m >= a && m < b) : (m >= a || m < b);
  }
  const permState = () => ('Notification' in window) ? Notification.permission : 'unsupported';
  function paintMute() {
    const on = activeNow(); const t = on ? 'Notifikasi hidup' : 'Notifikasi mute';
    $$('#chat-mute, #btn-notif').forEach(b => { b.textContent = on ? '🔔' : '🔕'; b.title = t; b.setAttribute('aria-label', t); });
  }
  function saveN() { try { localStorage.setItem('os_notif', JSON.stringify(N)); } catch (e) { /* abaikan */ } paintMute(); }
  setInterval(paintMute, 60000);

  const msgBody = m => m.kind === 'image' ? '📷 Foto' + (m.text ? ': ' + m.text : '') : m.kind === 'voice' ? '🎤 Pesan suara' : m.kind === 'file' ? '📎 ' + (m.fname || 'Dokumen') : (m.text || '');
  async function sysNotify(title, body, tag) {
    if (permState() !== 'granted') return false;
    const opt = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag, data: { url: './?tab=chat' } };
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await reg.showNotification(title, opt); else new Notification(title, opt);
      return true;
    } catch (e) { return false; }
  }
  function notifyIncoming(list) {
    if (!activeNow() || !N.popup) return;
    if (document.visibilityState === 'visible' && S.tab === 'chat') return;
    if (list.length > 3) return void sysNotify('Ruang Diskusi', list.length + ' pesan baru', 'chat-sum');
    list.forEach(m => sysNotify(`${m.by || 'Pesan baru'}${ROLE_NAME[m.role] ? ' · ' + ROLE_NAME[m.role] : ''}`, msgBody(m), 'chat-' + m.id));
  }
  /* pengingat berulang selama masih ada pesan belum dibaca */
  C.lastRemind = Date.now();
  setInterval(() => {
    if (!user || !N.remind || !activeNow()) return;
    const n = unreadCount(); if (!n || (document.visibilityState === 'visible' && S.tab === 'chat')) return;
    if (Date.now() - C.lastRemind < 10 * 60000) return;
    C.lastRemind = Date.now(); ding();
    if (N.popup) sysNotify('Ruang Diskusi', `${n} pesan belum dibaca`, 'chat-remind');
  }, 30000);

  /* ---------- dialog ---------- */
  const dlgN = $('#dlg-notif');
  function paintNotifDlg() {
    $$('[name=nmode]').forEach(r => { r.checked = r.value === N.mode; });
    $('#nhours').hidden = N.mode !== 'auto';
    $('#n-start').value = N.start; $('#n-end').value = N.end;
    $('#n-popup').checked = N.popup; $('#n-sound').checked = N.sound; $('#n-remind').checked = N.remind;
    $('#notif-state').textContent = activeNow() ? 'Sekarang: notifikasi HIDUP.' : 'Sekarang: notifikasi MUTE' + (N.mode === 'auto' ? ` (di luar jam ${N.start}–${N.end}).` : '.');
    const p = permState(), btn = $('#btn-perm');
    $('#perm-txt').textContent = p === 'granted' ? 'Izin pop-up: sudah diberikan ✔' : p === 'denied' ? 'Izin pop-up DIBLOKIR — ubah di pengaturan browser/HP untuk situs ini.' : p === 'unsupported' ? 'Perangkat ini tidak mendukung pop-up notifikasi.' : 'Pop-up belum diizinkan.';
    btn.hidden = p !== 'default';
    $('#push-txt').textContent = 'Notifikasi muncul selama aplikasi / tab masih terbuka (boleh di belakang layar).';
  }
  function openNotif() { paintNotifDlg(); dlgN.showModal(); }
  $('#chat-mute').addEventListener('click', openNotif); $('#btn-notif').addEventListener('click', openNotif);
  $('#btn-nclose').addEventListener('click', () => dlgN.close());
  $$('[name=nmode]').forEach(r => r.addEventListener('change', () => { N.mode = r.value; saveN(); paintNotifDlg(); }));
  $('#n-start').addEventListener('change', e => { if (e.target.value) { N.start = e.target.value; saveN(); paintNotifDlg(); } });
  $('#n-end').addEventListener('change', e => { if (e.target.value) { N.end = e.target.value; saveN(); paintNotifDlg(); } });
  $('#n-popup').addEventListener('change', e => { N.popup = e.target.checked; saveN(); });
  $('#n-sound').addEventListener('change', e => { N.sound = e.target.checked; saveN(); });
  $('#n-remind').addEventListener('change', e => { N.remind = e.target.checked; saveN(); });
  $('#btn-perm').addEventListener('click', async () => { try { await Notification.requestPermission(); } catch (e) { /* abaikan */ } paintNotifDlg(); });
  $('#btn-ntest').addEventListener('click', async () => {
    ding(true);
    if (permState() === 'granted') { if (!(await sysNotify('Online & Sukses', 'Ini notifikasi percobaan 🔔', 'chat-test'))) toast('Pop-up gagal ditampilkan.', 'bad'); }
    else toast('Izinkan notifikasi dulu agar pop-up muncul.', 'warn');
  });
  paintMute();
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'open-chat') setTab('chat'); });

  function onChat(list) {
    const incoming = list.filter(m => !C.ids.has(m.id) && !isMine(m));
    if (C.first) {
      C.first = false;
      if (C.lastRead == null) setLastRead(list.length ? Math.max(...list.map(m => m.createdAt || 0)) : Date.now());
    } else if (incoming.length) { C.lastRemind = Date.now(); ding(); notifyIncoming(incoming); }
    C.ids = new Set(list.map(m => m.id)); C.list = list;
    if (S.tab === 'chat') markRead(); else paintUnread(unreadCount());
    renderChat(false);
  }

  /* ---------- tampilan pesan ---------- */
  const pad2 = n => String(n).padStart(2, '0');
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const dayKey = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  function dayLabel(t) {
    const k = dayKey(t), n = Date.now();
    if (k === dayKey(n)) return 'Hari ini'; if (k === dayKey(n - 864e5)) return 'Kemarin';
    const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  const clock = t => { const d = new Date(t); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  const sizeTxt = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const durTxt = s => Math.floor(s / 60) + ':' + pad2(Math.round(s % 60) % 60);

  function fileBlob(m) {
    if (!C.files.has(m.id)) {
      C.files.set(m.id, store.getChatFile(m.id).then(f => {
        const bin = atob(f.data), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const blob = new Blob([u8], { type: f.mime || m.mime || 'application/octet-stream' });
        return { blob, url: URL.createObjectURL(blob), name: f.name || m.fname || 'berkas' };
      }).catch(e => { C.files.delete(m.id); throw e; }));
    }
    return C.files.get(m.id);
  }
  async function downloadFile(m, btn) {
    btn.disabled = true;
    try { const f = await fileBlob(m); const a = el('a', { href: f.url, download: m.fname || f.name }); document.body.append(a); a.click(); a.remove(); }
    catch (e) { toast(e.message, 'bad'); }
    btn.disabled = false;
  }
  const dlgImg = $('#dlg-img');
  $('#img-close').addEventListener('click', () => dlgImg.close());
  dlgImg.addEventListener('click', e => { if (e.target === dlgImg) dlgImg.close(); });
  async function openImage(m) {
    try { const f = await fileBlob(m); $('#img-full').src = f.url; const a = $('#img-dl'); a.href = f.url; a.download = m.fname || 'foto.jpg'; dlgImg.showModal(); }
    catch (e) { toast(e.message, 'bad'); }
  }
  async function playVoice(m, btn) {
    if (C.audio && C.audioId === m.id) { C.audio.paused ? C.audio.play() : C.audio.pause(); return; }
    if (C.audio) { C.audio.pause(); C.audio = null; }
    btn.disabled = true;
    try {
      const f = await fileBlob(m), a = new Audio(f.url);
      C.audio = a; C.audioId = m.id;
      const bar = btn.parentElement.querySelector('.vbar i'), sync = () => { btn.textContent = a.paused ? '▶' : '❚❚'; };
      a.addEventListener('play', sync); a.addEventListener('pause', sync);
      a.addEventListener('timeupdate', () => { if (a.duration) bar.style.width = (a.currentTime / a.duration * 100) + '%'; });
      a.addEventListener('ended', () => { bar.style.width = '0'; btn.textContent = '▶'; C.audio = null; C.audioId = null; });
      await a.play();
    } catch (e) { toast('Tidak bisa memutar suara.', 'bad'); }
    btn.disabled = false;
  }

  function bubble(m) {
    const mine = isMine(m);
    let body;
    if (m.kind === 'image') {
      body = el('button', { type: 'button', class: 'cimg', 'aria-label': 'Buka foto', onclick: () => openImage(m) }, el('img', { src: m.thumb, alt: m.fname || 'Foto' }));
    } else if (m.kind === 'voice') {
      body = el('div', { class: 'cvoice' },
        el('button', { type: 'button', class: 'vplay', 'aria-label': 'Putar pesan suara', text: '▶', onclick: e => playVoice(m, e.currentTarget) }),
        el('span', { class: 'vbar' }, el('i')), el('span', { class: 'vdur', text: durTxt(m.dur || 0) }));
    } else if (m.kind === 'file') {
      body = el('div', { class: 'cfile' }, el('span', { class: 'fi', text: '📄' }),
        el('span', { class: 'fn' }, el('b', { text: m.fname || 'Dokumen' }), el('small', { text: sizeTxt(m.size || 0) })),
        el('button', { type: 'button', class: 'btn small', text: '⬇', 'aria-label': 'Unduh', onclick: e => downloadFile(m, e.currentTarget) }));
    }
    const canDel = mine || isOwner();
    return el('div', { class: 'msg-row ' + (mine ? 'mine' : 'theirs') },
      el('div', { class: 'bub' },
        mine ? null : el('div', { class: 'who2' }, m.by || '?', el('small', { text: ROLE_NAME[m.role] || '' })),
        body, m.text ? el('p', { class: 'ctext', text: m.text }) : null,
        el('div', { class: 'cmeta' }, el('span', { text: clock(m.createdAt) }),
          canDel ? el('button', { type: 'button', class: 'cdel', 'aria-label': 'Hapus pesan', text: '✕', onclick: async () => { if (confirm('Hapus pesan ini?')) { try { await store.deleteChat(m); } catch (e) { toast(e.message, 'bad'); } } } }) : null)));
  }
  function renderChat(forceBottom) {
    const log = $('#chat-log'); if (!log || $('#pane-chat').hidden && !forceBottom) return;
    const nearBottom = forceBottom || log.scrollHeight - log.scrollTop - log.clientHeight < 140;
    const nodes = []; let last = null;
    C.list.forEach(m => {
      const k = dayKey(m.createdAt || Date.now());
      if (k !== last) { nodes.push(el('div', { class: 'dsep' }, el('span', { text: dayLabel(m.createdAt || Date.now()) }))); last = k; }
      let nd = C.nodes.get(m.id); if (!nd) { nd = bubble(m); C.nodes.set(m.id, nd); }
      nodes.push(nd);
    });
    [...C.nodes.keys()].forEach(k => { if (!C.ids.has(k)) C.nodes.delete(k); });
    if (!nodes.length) nodes.push(el('div', { class: 'cempty' }, el('img', { src: 'icons/gear.svg', alt: '', class: 'gear' }), el('p', { text: 'Belum ada obrolan. Mulai diskusi pertama!' })));
    log.replaceChildren(...nodes);
    if (nearBottom) log.scrollTop = log.scrollHeight;
  }

  /* ---------- kirim ---------- */
  const ctext = $('#chat-text');
  const grow = () => { ctext.style.height = 'auto'; ctext.style.height = Math.min(ctext.scrollHeight, 120) + 'px'; };
  ctext.addEventListener('input', grow);
  ctext.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#chat-form').requestSubmit(); }
  });
  const base = () => ({ by: user.name, byUser: user.username, role: user.role });
  async function post(msg, file) {
    try { await store.sendChat({ ...base(), ...msg }, file); const l = $('#chat-log'); l.scrollTop = l.scrollHeight; return true; }
    catch (e) { toast(e.message, 'bad'); return false; }
  }
  $('#chat-form').addEventListener('submit', async e => {
    e.preventDefault();
    const text = ctext.value.trim(); if (!text) return;
    ctext.value = ''; grow();
    if (!(await post({ kind: 'text', text }))) { ctext.value = text; grow(); }
  });
  const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Gagal membaca berkas.')); r.readAsDataURL(blob); });

  $('#chat-photo-btn').addEventListener('click', () => $('#chat-photo').click());
  $('#chat-doc-btn').addEventListener('click', () => $('#chat-doc').click());
  $('#chat-photo').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const full = await readPhoto(f, 1100), thumb = await readPhoto(f, 300);
      await post({ kind: 'image', fname: f.name.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', size: Math.round(full.length * .75), thumb, text: ctext.value.trim() || undefined },
        { data: full.split(',')[1], mime: 'image/jpeg', name: f.name });
      ctext.value = ''; grow();
    } catch (err) { toast('Foto tidak bisa dibaca.', 'bad'); }
  });
  $('#chat-doc').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > MAX_FILE) { toast(`Dokumen terlalu besar (maks ${sizeTxt(MAX_FILE)}).`, 'bad'); return; }
    try { await post({ kind: 'file', fname: f.name, mime: f.type || 'application/octet-stream', size: f.size }, { data: await b64(f), mime: f.type || 'application/octet-stream', name: f.name }); }
    catch (err) { toast(err.message, 'bad'); }
  });

  /* ---------- pesan suara ---------- */
  const recbar = $('#recbar');
  function paintRec() { const on = !!C.rec; recbar.hidden = !on; $('#chat-form').hidden = on; $('#chat-mic').classList.toggle('on', on); }
  async function startRec() {
    if (C.rec) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Perangkat ini tidak mendukung rekam suara.', 'bad');
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('Izin mikrofon ditolak.', 'bad'); }
    const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, mt ? { mimeType: mt, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 });
    const R = { mr, chunks: [], t0: Date.now(), cancel: false };
    mr.ondataavailable = e => { if (e.data && e.data.size) R.chunks.push(e.data); };
    mr.onstop = async () => {
      stream.getTracks().forEach(t => t.stop()); clearInterval(R.timer);
      const dur = (Date.now() - R.t0) / 1000; C.rec = null; paintRec();
      if (R.cancel) return;
      if (dur < 0.8) return toast('Rekaman terlalu pendek.', 'warn');
      const type = (mr.mimeType || mt || 'audio/webm').split(';')[0], blob = new Blob(R.chunks, { type });
      if (blob.size > MAX_FILE) return toast('Rekaman terlalu besar.', 'bad');
      try { await post({ kind: 'voice', dur: Math.round(dur), mime: type, size: blob.size }, { data: await b64(blob), mime: type, name: 'suara' }); } catch (err) { toast(err.message, 'bad'); }
    };
    R.timer = setInterval(() => { const s = (Date.now() - R.t0) / 1000; $('#rec-time').textContent = durTxt(s); if (s >= MAX_REC && mr.state === 'recording') mr.stop(); }, 250);
    C.rec = R; $('#rec-time').textContent = '0:00'; paintRec(); mr.start();
  }
  $('#chat-mic').addEventListener('click', startRec);
  $('#rec-cancel').addEventListener('click', () => { if (C.rec) { C.rec.cancel = true; C.rec.mr.stop(); } });
  $('#rec-send').addEventListener('click', () => { if (C.rec && C.rec.mr.state === 'recording') C.rec.mr.stop(); });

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