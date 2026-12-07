/* Online & Sukses — pencocokan NIP dengan nama produk (sama atau mirip, mis. "Vixion" ~ "Vixioon").
   Aturan: warna harus sama, kata ber-angka (tipe/ukuran) harus sama persis, kata lain boleh beda ejaan tipis. */
(function (root) {
  'use strict';
  const E = root.Engine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const STOPW = new Set(['dan', 'untuk', 'yang', 'dengan', 'dgn', 'ke', 'di', 'the', 'with', 'and', 'jgn', 'pakai', 'tanpa', 'menggunakan']);

  function norm(name) {
    return String(name || '').toLowerCase()
      .replace(/\(\s*imp\/\d+\s*\)/g, ' ').replace(/\(\s*nip\/\d+\s*\)/g, ' ')
      .replace(/[⺀-鿿豈-﫿＀-￯]+/g, ' ')
      .replace(/\(([^)]*)\)/g, ' $1 ')
      .replace(/[*_,;:!?"'`]+/g, ' ').replace(/\+/g, ' plus ').replace(/&/g, ' dan ')
      .replace(/(\d)\s*(inc|inch|in)\b/g, '$1inch')
      .replace(/[\-–—]+(?=\s|$)/g, ' ').replace(/(?<=\s|^)[\-–—]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function tokens(name) {
    return norm(name).split(/[\s\/]+/).map(t => t.replace(/^[.\-]+|[.\-]+$/g, '')).filter(t => t && !STOPW.has(t));
  }
  function lev(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  const hasDigit = t => /\d/.test(t);
  function tokEq(a, b) {                       // 1 = sama, 0.8 = ejaan mirip, 0 = beda
    if (a === b) return 1;
    if (hasDigit(a) || hasDigit(b)) return 0;
    const L = Math.min(a.length, b.length);
    if (L < 4 || a[0] !== b[0]) return 0;
    const d = lev(a, b, L >= 7 ? 2 : 1);
    return d <= (L >= 7 ? 2 : 1) ? 0.8 : 0;
  }
  const colorSet = toks => { const s = new Set(); toks.forEach(t => { const c = E && E.COLOR_BY_CODE && (E.detectColor ? E.detectColor(t) : null); if (c) s.add(c); }); return s; };
  const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));

  /* skor 0..1 antara dua nama (0 bila warna / tipe berangka berbeda) */
  function score(na, nb) {
    const A = tokens(na), B = tokens(nb);
    if (!A.length || !B.length) return 0;
    if (norm(na) === norm(nb)) return 1;
    if (!sameSet(colorSet(A), colorSet(B))) return 0;
    const dA = A.filter(hasDigit), dB = B.filter(hasDigit);
    if (dA.length !== dB.length || !dA.every(t => dB.includes(t))) return 0;
    const used = new Set(); let sum = 0;
    for (const a of A) {
      let best = 0, bi = -1;
      B.forEach((b, i) => { if (used.has(i)) return; const s = tokEq(a, b); if (s > best) { best = s; bi = i; } });
      if (bi >= 0) { used.add(bi); sum += best; }
    }
    return 2 * sum / (A.length + B.length);
  }

  /* items: [{id,name,nip?}] ; list: [{nip,name}] -> {pairs:[{nip,item,score}], unmatched:[nipRow]} satu-ke-satu */
  function match(items, list) {
    const cand = [];
    const byTok = new Map();
    items.forEach((it, i) => { tokens(it.name).forEach(t => { if (!byTok.has(t)) byTok.set(t, new Set()); byTok.get(t).add(i); }); });
    list.forEach((row, ri) => {
      const ids = new Set(); const toks = tokens(row.name);
      toks.forEach(t => { (byTok.get(t) || []).forEach(i => ids.add(i)); });
      if (ids.size < 1) items.forEach((_, i) => ids.add(i));        // jaga ejaan beda di semua kata
      if (ids.size < 40) items.forEach((it, i) => { if (!ids.has(i) && toks.some(t => tokens(it.name).some(u => tokEq(t, u) > 0))) ids.add(i); });
      ids.forEach(i => { const s = score(row.name, items[i].name); if (s >= 0.7) cand.push({ ri, i, s }); });
    });
    cand.sort((a, b) => b.s - a.s);
    const usedI = new Set(), usedR = new Set(), pairs = [];
    for (const c of cand) {
      if (usedI.has(c.i) || usedR.has(c.ri)) continue;
      usedI.add(c.i); usedR.add(c.ri);
      pairs.push({ nip: list[c.ri].nip, nipName: list[c.ri].name, item: items[c.i], score: c.s, exact: c.s >= 0.999 });
    }
    const unmatched = list.filter((_, ri) => !usedR.has(ri));
    return { pairs, unmatched };
  }
  /* Produk baru dari baris NIP yang tidak ada di daftar: SKU otomatis (unik), IMP dikosongkan (tampil "IMP/-") */
  function buildNew(rows, existing) {
    const taken = new Set(existing.map(i => String(i.sku || '').toUpperCase()).filter(Boolean));
    const made = []; let reg = E.buildRegistry(existing);
    for (const r of rows) {
      const nm = r.name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || r.name;
      const color = E.detectColor(nm) || '01';
      const { prefix } = E.prefixFor(nm, reg);
      let sku = E.buildSku(prefix, color, '00'), k = 2;
      while (taken.has(sku)) sku = E.buildSku(prefix + k++, color, '00');
      taken.add(sku);
      const it = { name: r.name, nip: r.nip, imp: null, sku, hpp: null, disc: 8, color, variant: '00', kind: 'satuan', photo: null };
      made.push(it);
      const p = E.parseSku(sku); if (p) reg.set(E.baseKey(nm), p.prefix);
    }
    return made;
  }
  const nipLabel = n => (n == null || n === '' ? '' : 'NIP/' + String(parseInt(String(n).replace(/\D/g, ''), 10)).padStart(4, '0'));
  const nipNumber = n => { const m = /(\d+)/.exec(String(n == null ? '' : n)); return m ? parseInt(m[1], 10) : null; };

  root.Nip = { norm, tokens, score, match, buildNew, nipLabel, nipNumber };
  if (typeof module !== 'undefined') module.exports = root.Nip;
})(typeof window !== 'undefined' ? window : globalThis);
