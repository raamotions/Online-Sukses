/* Online & Sukses — mesin pembuat SKU & IMP
   Pola dipelajari dari HPP_online_3.xlsx › Sheet6 + Sheet7:
   - IMP  : "IMP/<nomor urut>"  (tampil di nama produk sebagai "(IMP/668) Nama Produk")
   - SKU  : <PREFIX>-1<BB>0<CC>  contoh KBLBUSI-100001
            BB = kode varian dasar (00 = tanpa varian, 01 = dasar hitam, 06 = dasar silver)
            CC = kode warna (01 Black, 02 Blue, 03 Red, ... lihat COLORS)
*/
(function (root) {
  'use strict';

  const BASE_COLORS = [
    { code: '01', en: 'Black',    id: 'Hitam',   alts: ['black', 'hitam', 'blk'],        hex: '#15181b' },
    { code: '02', en: 'Blue',     id: 'Biru',    alts: ['blue', 'biru'],                 hex: '#3b82f6' },
    { code: '03', en: 'Red',      id: 'Merah',   alts: ['red', 'merah'],                 hex: '#ef4444' },
    { code: '04', en: 'Gray',     id: 'Abu-abu', alts: ['gray', 'grey', 'abu', 'abu-abu'], hex: '#8b9299' },
    { code: '05', en: 'White',    id: 'Putih',   alts: ['white', 'putih'],               hex: '#f3f4f6' },
    { code: '06', en: 'Silver',   id: 'Silver',  alts: ['silver', 'perak'],              hex: '#c3cad0' },
    { code: '07', en: 'Green',    id: 'Hijau',   alts: ['green', 'hijau'],               hex: '#22c55e' },
    { code: '08', en: 'Yellow',   id: 'Kuning',  alts: ['yellow', 'kuning'],             hex: '#facc15' },
    { code: '09', en: 'Gold',     id: 'Emas',    alts: ['gold', 'emas'],                 hex: '#d4a82f' },
    { code: '10', en: 'Pink',     id: 'Pink',    alts: ['pink'],                         hex: '#ec6fb0' },
    { code: '11', en: 'Ice Blue', id: 'Biru Es', alts: [],                               hex: '#9ad7f0' },
    { code: '12', en: 'Orange',   id: 'Oranye',  alts: ['orange', 'oranye'],             hex: '#f97316' },
    { code: '14', en: 'Purple',   id: 'Ungu',    alts: ['purple', 'pruple', 'ungu'],     hex: '#a855f7' },
    { code: '15', en: 'Stabilo',  id: 'Stabilo', alts: ['stabilo'],                      hex: '#b6f01f' },
    { code: '16', en: 'Titanium', id: 'Titanium', alts: ['titanium'],                    hex: '#7b8794' }
  ];
  /* Varian dasar (BB di SKU): 00 = tanpa varian */
  const BASE_VARIANTS = [
    { code: '00', name: 'Tanpa varian' },
    { code: '01', name: 'Dasar Black' },
    { code: '06', name: 'Dasar Silver' }
  ];
  /* daftar yang bisa bertambah (warna/varian baru dari pengguna) — diubah di tempat agar semua pemakai ikut */
  const COLORS = BASE_COLORS.slice();
  const COLOR_BY_CODE = {};
  const WORD2CODE = {};
  const VARIANTS = BASE_VARIANTS.slice();
  const VARIANT_BY_CODE = {};
  function rebuildMaps() {
    Object.keys(COLOR_BY_CODE).forEach(k => delete COLOR_BY_CODE[k]);
    Object.keys(WORD2CODE).forEach(k => delete WORD2CODE[k]);
    Object.keys(VARIANT_BY_CODE).forEach(k => delete VARIANT_BY_CODE[k]);
    COLORS.forEach(c => { COLOR_BY_CODE[c.code] = c; c.alts.forEach(a => { WORD2CODE[a] = c.code; }); });
    VARIANTS.forEach(v => { VARIANT_BY_CODE[v.code] = v; });
  }
  /* opts: [{type:'color'|'variant', code:'13', name:'Brown', hex:'#8b5a2b'}] */
  function applyOptions(opts) {
    COLORS.length = 0; COLORS.push(...BASE_COLORS);
    VARIANTS.length = 0; VARIANTS.push(...BASE_VARIANTS);
    const have = new Set(COLORS.map(c => c.code)), haveV = new Set(VARIANTS.map(v => v.code));
    (opts || []).slice().sort((a, b) => String(a.code).localeCompare(String(b.code))).forEach(o => {
      if (!/^\d{2}$/.test(o.code || '')) return;
      if (o.type === 'color' && !have.has(o.code)) {
        const w = String(o.name || '').trim().toLowerCase();
        COLORS.push({ code: o.code, en: o.name, id: o.name, alts: /^[a-z][a-z\-]*$/.test(w) && !WORD2CODE[w] ? [w] : [], hex: o.hex || '#8b9299', custom: true });
        have.add(o.code);
      } else if (o.type === 'variant' && !haveV.has(o.code)) {
        VARIANTS.push({ code: o.code, name: o.name, custom: true }); haveV.add(o.code);
      }
    });
    rebuildMaps();
  }
  function nextFreeCode(type) {
    const used = type === 'variant' ? VARIANT_BY_CODE : COLOR_BY_CODE;
    for (let i = 1; i < 100; i++) { const c = String(i).padStart(2, '0'); if (!used[c]) return c; }
    return '';
  }
  rebuildMaps();

  const CJK = /[⺀-鿿豈-﫿＀-￯]+/g;

  function clean(name) {
    return String(name || '')
      .replace(/\(\s*IMP\/\d+\s*\)/gi, ' ')
      .replace(CJK, ' ')
      .replace(/\*+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Cari warna di nama. Mengembalikan kode warna atau null. Kata warna terakhir menang. */
  function detectColor(name) {
    const n = clean(name).toLowerCase();
    let code = null, at = -1;
    const ice = n.search(/\bice\s*blue\b/);
    if (ice >= 0) { code = '11'; at = ice; }
    const re = /[a-z]+(?:-[a-z]+)?/g; let m;
    while ((m = re.exec(n))) {
      const w = m[0];
      if (WORD2CODE[w] && m.index > at) {
        // "ice blue" sudah ditangani sebagai satu warna
        if (w === 'blue' && /ice\s*$/.test(n.slice(0, m.index))) continue;
        code = WORD2CODE[w]; at = m.index;
      }
    }
    return code;
  }

  function isColorToken(tok) {
    const parts = tok.toLowerCase().split('/').filter(Boolean);
    return parts.length > 0 && parts.every(p => WORD2CODE[p]);
  }

  /* Nama tanpa kata warna (untuk mengenali produk yang sama) */
  function baseName(name) {
    let n = clean(name).replace(/\bice\s*blue\b/gi, ' ');
    const toks = n.split(' ').filter(t => t && t !== '-' && !isColorToken(t));
    return toks.join(' ').replace(/[\s\-–]+$/, '').trim();
  }
  const baseKey = name => baseName(name).toLowerCase();

  /* Nama bersih dari warna di ujung (dipakai bila warna dipilih lewat chip) */
  function stripTrailingColor(name) {
    const toks = clean(name).split(' ');
    while (toks.length) {
      const t = toks[toks.length - 1].replace(/[\-–]+$/, '');
      if (t === '' || isColorToken(t)) toks.pop(); else break;
    }
    if (toks.length >= 2 && /^ice$/i.test(toks[toks.length - 1])) toks.pop();
    return toks.join(' ');
  }

  /* ---------- SKU ---------- */
  const SKU_RE = /^(.*?)\s*-?\s*1(\d{2})0(\d{2})$/;
  function parseSku(sku) {
    const m = SKU_RE.exec(String(sku || '').trim());
    if (!m) return null;
    return { prefix: m[1].trim().replace(/-+$/, ''), base: m[2], color: m[3] };
  }
  function buildSku(prefix, color, base) {
    prefix = String(prefix || '').toUpperCase().replace(/[^A-Z0-9\/\-+]/g, '').replace(/-+$/, '');
    if (!prefix) return '';
    return `${prefix}-1${base || '00'}0${color || '01'}`;
  }

  const BIGRAM = {
    'bak kopling': 'BK', 'kabel busi': 'KBLBUSI', 'kabel kopling': 'KBLKOPLNG', 'tutup oli': 'TTPOLI',
    'cop busi': 'CPBUSI', 'master rem': 'MR', 'holder hp': 'HDHP', 'gas spontan': 'GAS',
    'lampu sen': 'LMP', 'jari jari': 'JARI', 'jari-jari': 'JARI', 'piringan bulat': 'PIR'
  };
  const UNIGRAM = {
    handgrip: 'GRIP', karburator: 'KBR', piringan: 'PIR', shock: 'SHCK', tabung: 'TBNG',
    velg: 'VELG', lampu: 'LMP', kabel: 'KBL', spion: 'SPN', stabilizer: 'STABILIZER', radiator: 'RAD'
  };
  const STOP = new Set(['model', 'dan', 'untuk', 'tdx', 'with', 'new', 'the', '+', '&', '-', 'universal']);

  function compress(w) {
    w = w.toUpperCase().replace(/\*/g, 'X').replace(/[^A-Z0-9\/]/g, '');
    if (!w) return '';
    if (/\d/.test(w) || w.length <= 4) return w;
    return (w[0] + w.slice(1).replace(/[AEIOU]/g, '')).slice(0, 5);
  }

  /* Prefix otomatis dari nama (dipakai bila produk ini belum pernah dibuat SKU-nya) */
  function generatePrefix(name) {
    const toks = baseName(name).replace(/\+/g, ' ').split(/\s+/).filter(Boolean)
      .filter(t => !STOP.has(t.toLowerCase()));
    let out = '', i = 0, used = 0;
    while (i < toks.length && used < 5 && out.length < 22) {
      const two = (toks[i] + ' ' + (toks[i + 1] || '')).toLowerCase();
      let piece;
      if (toks[i + 1] && BIGRAM[two]) { piece = BIGRAM[two]; i += 2; }
      else {
        const one = toks[i].toLowerCase();
        piece = BIGRAM[one] || UNIGRAM[one] || compress(toks[i]); i += 1;
      }
      out += piece; used++;
    }
    return out || 'PRODUK';
  }

  /* Registri: nama dasar -> prefix yang paling sering dipakai (dari data yang sudah ada) */
  function buildRegistry(items) {
    const reg = new Map();
    for (const it of items) {
      const p = parseSku(it.sku);
      if (!p || !p.prefix) continue;
      const k = baseKey(it.name);
      if (!k) continue;
      if (!reg.has(k)) reg.set(k, new Map());
      const m = reg.get(k); m.set(p.prefix, (m.get(p.prefix) || 0) + 1);
    }
    const out = new Map();
    reg.forEach((m, k) => { out.set(k, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]); });
    return out;
  }

  /* Prefix untuk sebuah nama: pakai yang sudah ada bila produk sama, kalau tidak buat baru */
  function prefixFor(name, registry) {
    const k = baseKey(name);
    if (registry && registry.has(k)) return { prefix: registry.get(k), known: true };
    return { prefix: generatePrefix(name), known: false };
  }

  /* ---------- IMP ---------- */
  function impNumber(imp) {
    const m = /(\d+)/.exec(String(imp == null ? '' : imp));
    return m ? parseInt(m[1], 10) : null;
  }
  function nextImp(items) {
    let max = 0;
    for (const it of items) { const n = impNumber(it.imp); if (n && n > max) max = n; }
    return max + 1;
  }
  const impLabel = n => (n == null || n === '' ? '' : 'IMP/' + impNumber(n));

  /* Warna sebuah produk: yang tersimpan, kalau tidak ada dari SKU, kalau tidak ada dari nama */
  function guessColor(it) {
    if (it.color && COLOR_BY_CODE[it.color]) return it.color;
    const p = parseSku(it.sku);
    if (p && COLOR_BY_CODE[p.color]) return p.color;
    return detectColor(it.name) || '01';
  }
  /* Ganti kode warna di SKU (awalan & varian dasar tetap) */
  function recolorSku(sku, color) {
    const p = parseSku(sku);
    return p ? buildSku(p.prefix, color, p.base) : String(sku || '');
  }

  root.Engine = {
    guessColor, recolorSku, applyOptions, nextFreeCode, VARIANTS, VARIANT_BY_CODE,
    COLORS, COLOR_BY_CODE, detectColor, baseName, baseKey, stripTrailingColor, clean,
    parseSku, buildSku, generatePrefix, buildRegistry, prefixFor, impNumber, nextImp, impLabel
  };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);