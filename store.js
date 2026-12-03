/* Online & Sukses — penyimpanan data & login
   Dua mode (otomatis):
   - LOKAL    : firebase-config.js kosong -> data tersimpan di browser perangkat ini (untuk coba-coba).
   - FIREBASE : firebase-config.js diisi  -> login (Firebase Auth) & data (Firestore) dibagi ke semua orang.
*/
(function (root) {
  'use strict';
  const E = root.Engine;
  const SEED_TS = 1700000000000;
  const emailOf = u => `${u}@onlinesukses.app`;
  const now = () => Date.now();

  /* ---------- hash password (mode lokal) ---------- */
  const enc = new TextEncoder();
  const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function hashPw(pw, salt) {
    if (root.crypto && root.crypto.subtle) {
      const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
      return toHex(bits);
    }
    let h = 2166136261; const s = salt + pw;      // cadangan bila bukan HTTPS
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'f' + (h >>> 0).toString(16);
  }
  const rnd = () => toHex(crypto.getRandomValues(new Uint8Array(12)));

  function sortItems(arr) {
    return arr.sort((a, b) => (b.createdAt - a.createdAt) || ((a.seq || 0) - (b.seq || 0)));
  }
  function err(code, message) { const e = new Error(message); e.code = code; return e; }

  /* =====================================================================
     MODE LOKAL
     ===================================================================== */
  function LocalStore() {
    const K = { users: 'os_users', session: 'os_session', items: 'os_items' };
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
    const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    let listeners = new Set(), optListeners = new Set(), authCb = null;
    K.options = 'os_options';

    const emit = () => { const l = sortItems(read(K.items, [])); listeners.forEach(f => f(l)); };
    const emitOpt = () => { const l = read(K.options, []); optListeners.forEach(f => f(l)); };
    window.addEventListener('storage', e => { if (e.key === K.items) emit(); if (e.key === K.options) emitOpt(); });

    return {
      mode: 'local',
      async init(onAuth) {
        authCb = onAuth;
        const s = read(K.session, null);
        onAuth(s && read(K.users, {})[s.username] ? { username: s.username, name: read(K.users, {})[s.username].name } : null);
      },
      async signUp(name, username, password) {
        const users = read(K.users, {});
        if (users[username]) throw err('exists', 'Username sudah dipakai, pilih yang lain.');
        const salt = rnd();
        users[username] = { name, salt, hash: await hashPw(password, salt), createdAt: now() };
        write(K.users, users); write(K.session, { username });
        authCb({ username, name });
      },
      async signIn(username, password) {
        const u = read(K.users, {})[username];
        if (!u || (await hashPw(password, u.salt)) !== u.hash) throw err('bad', 'Username atau password salah.');
        write(K.session, { username }); authCb({ username, name: u.name });
      },
      async signOut() { localStorage.removeItem(K.session); authCb(null); },
      subscribe(cb) { listeners.add(cb); cb(sortItems(read(K.items, []))); return () => listeners.delete(cb); },

      subscribeOptions(cb) { optListeners.add(cb); cb(read(K.options, [])); return () => optListeners.delete(cb); },
      async saveOption(o) { const l = read(K.options, []).filter(x => x.id !== o.id); l.push(o); write(K.options, l); emitOpt(); },
      async deleteOption(id) { write(K.options, read(K.options, []).filter(x => x.id !== id)); emitOpt(); },

      async addItems(list, user) {
        const items = read(K.items, []); const out = [];
        for (const raw of list) {
          const it = { ...raw, by: user.name, byUser: user.username, createdAt: now(), updatedAt: now(), seq: 0, id: rnd() };
          let n = E.impNumber(it.imp);
          if (n != null) {
            const taken = new Set(items.map(x => E.impNumber(x.imp)));
            if (taken.has(n)) { it.impChanged = n; n = E.nextImp(items); }
            it.imp = n;
          }
          items.push(it); out.push(it);
        }
        write(K.items, items); emit(); return out;
      },
      async updateItem(id, patch, user) {
        const items = read(K.items, []); const i = items.findIndex(x => x.id === id);
        if (i < 0) throw err('missing', 'Data tidak ditemukan.');
        const n = E.impNumber(patch.imp);
        if (n != null && items.some(x => x.id !== id && E.impNumber(x.imp) === n)) throw err('dup', `IMP/${n} sudah dipakai produk lain.`);
        items[i] = { ...items[i], ...patch, imp: n, updatedAt: now(), editedBy: user.name };
        write(K.items, items); emit();
      },
      async deleteItem(id) { write(K.items, read(K.items, []).filter(x => x.id !== id)); emit(); },
      async importSeed(seed, user) {
        const items = read(K.items, []);
        seed.forEach((s, i) => items.push({ ...s, id: rnd(), by: 'Data awal Excel', byUser: user.username, createdAt: SEED_TS, updatedAt: SEED_TS, seq: i, disc: 8 }));
        write(K.items, items); emit();
      }
    };
  }

  /* =====================================================================
     MODE FIREBASE
     ===================================================================== */
  async function FirebaseStore(cfg) {
    const V = '10.14.1', base = `https://www.gstatic.com/firebasejs/${V}/`;
    const [A, Au, Fs] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
    ]);
    const app = A.initializeApp(cfg);
    const auth = Au.getAuth(app);
    let db;
    try { db = Fs.initializeFirestore(app, { localCache: Fs.persistentLocalCache() }); }
    catch (e) { db = Fs.getFirestore(app); }
    const itemsCol = Fs.collection(db, 'items');
    let live = [];

    const fbErr = e => {
      const c = e && e.code || '';
      if (/email-already-in-use/.test(c)) return err('exists', 'Username sudah dipakai, pilih yang lain.');
      if (/invalid-credential|user-not-found|wrong-password|invalid-login/.test(c)) return err('bad', 'Username atau password salah.');
      if (/weak-password/.test(c)) return err('weak', 'Password terlalu lemah (minimal 6 karakter).');
      if (/network/.test(c)) return err('net', 'Tidak ada koneksi internet. Coba lagi.');
      if (/operation-not-allowed|configuration-not-found/.test(c)) return err('cfg', 'Aktifkan Authentication › Email/Password di Firebase Console.');
      if (/too-many-requests/.test(c)) return err('many', 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
      if (/permission-denied/.test(c)) return err('perm', 'Ditolak oleh aturan Firestore. Periksa Rules di Firebase Console.');
      return err('other', (e && e.message) || 'Terjadi kesalahan.');
    };
    const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
    const fromDoc = d => ({ id: d.id, ...d.data() });

    return {
      mode: 'firebase',
      async init(onAuth) {
        Au.onAuthStateChanged(auth, async u => {
          if (!u) return onAuth(null);
          const username = (u.email || '').split('@')[0];
          let name = username;
          try { const s = await Fs.getDoc(Fs.doc(db, 'users', u.uid)); if (s.exists()) name = s.data().name || username; } catch (e) { /* offline */ }
          onAuth({ username, name, uid: u.uid });
        });
      },
      async signUp(name, username, password) {
        try {
          const c = await Au.createUserWithEmailAndPassword(auth, emailOf(username), password);
          await Fs.setDoc(Fs.doc(db, 'users', c.user.uid), { name, username, createdAt: now() });
        } catch (e) { throw fbErr(e); }
      },
      async signIn(username, password) {
        try { await Au.signInWithEmailAndPassword(auth, emailOf(username), password); } catch (e) { throw fbErr(e); }
      },
      async signOut() { await Au.signOut(auth); },
      subscribe(cb) {
        return Fs.onSnapshot(itemsCol, snap => { live = sortItems(snap.docs.map(fromDoc)); cb(live); },
          e => { console.error(e); cb(live, fbErr(e)); });
      },

      subscribeOptions(cb) {
        return Fs.onSnapshot(Fs.collection(db, 'options'), snap => cb(snap.docs.map(fromDoc)), e => console.error(e));
      },
      async saveOption(o) { try { await Fs.setDoc(Fs.doc(db, 'options', o.id), clean(o)); } catch (e) { throw fbErr(e); } },
      async deleteOption(id) { try { await Fs.deleteDoc(Fs.doc(db, 'options', id)); } catch (e) { throw fbErr(e); } },

      async addItems(list, user) {
        const out = [];
        for (const raw of list) {
          const it = clean({ ...raw, by: user.name, byUser: user.username, createdAt: now(), updatedAt: now(), seq: 0 });
          delete it.impChanged;
          let n = E.impNumber(it.imp);
          if (n == null) {
            try { const ref = Fs.doc(itemsCol); await Fs.setDoc(ref, it); out.push({ id: ref.id, ...it }); }
            catch (e) { throw fbErr(e); }
            continue;
          }
          const asked = n; let changed = null, tries = 0;
          for (;;) {
            const used = new Set([...live, ...out].map(x => E.impNumber(x.imp)));
            if (used.has(n)) { changed = asked; n = E.nextImp([...live, ...out]); }
            const ref = Fs.doc(db, 'items', 'imp-' + n);
            try {
              await Fs.runTransaction(db, async tx => {
                if ((await tx.get(ref)).exists()) throw err('taken', 'taken');
                tx.set(ref, { ...it, imp: n });
              });
              out.push({ id: ref.id, ...it, imp: n, impChanged: changed }); break;
            } catch (e) {
              if (e.code !== 'taken') throw fbErr(e);
              changed = asked; n += 1;
              if (++tries > 40) throw err('busy', 'Gagal mendapat nomor IMP kosong, coba lagi.');
            }
          }
        }
        return out;
      },
      async updateItem(id, patch, user) {
        const n = E.impNumber(patch.imp);
        if (n != null && live.some(x => x.id !== id && E.impNumber(x.imp) === n)) throw err('dup', `IMP/${n} sudah dipakai produk lain.`);
        try { await Fs.updateDoc(Fs.doc(db, 'items', id), clean({ ...patch, imp: n == null ? null : n, updatedAt: now(), editedBy: user.name })); }
        catch (e) { throw fbErr(e); }
      },
      async deleteItem(id) { try { await Fs.deleteDoc(Fs.doc(db, 'items', id)); } catch (e) { throw fbErr(e); } },
      async importSeed(seed, user) {
        try {
          const used = new Set();
          for (let i = 0; i < seed.length; i += 400) {
            const batch = Fs.writeBatch(db);
            seed.slice(i, i + 400).forEach((s, j) => {
              const k = E.impNumber(s.imp);
              const ref = (k != null && !used.has(k)) ? Fs.doc(db, 'items', 'imp-' + k) : Fs.doc(itemsCol);
              if (k != null) used.add(k);
              batch.set(ref, clean({ ...s, by: 'Data awal Excel', byUser: user.username, createdAt: SEED_TS, updatedAt: SEED_TS, seq: i + j, disc: 8 }));
            });
            await batch.commit();
          }
        } catch (e) { throw fbErr(e); }
      }
    };
  }

  async function createStore() {
    const cfg = root.FIREBASE_CONFIG;
    if (cfg && cfg.apiKey && cfg.projectId) {
      try { return await FirebaseStore(cfg); }
      catch (e) { console.error('Firebase gagal dimuat, memakai mode lokal', e); const s = LocalStore(); s.fallback = true; return s; }
    }
    return LocalStore();
  }

  root.createStore = createStore;
})(window);