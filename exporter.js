/* Online & Sukses — pembuat file Excel (.xlsx) dan PDF tanpa library luar (jalan offline). */
(function (root) {
  'use strict';
  const W_R = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584], W_B = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];           // lebar huruf Helvetica (per 1000 unit), ASCII 32..126
  const te = new TextEncoder();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const SEED_TS = 1700000000000;
  const fmtDate = t => t && t !== SEED_TS ? new Date(t).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
  const stamp = () => new Date().toLocaleString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fileStamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

  function net(it) { return it.hpp == null ? null : Math.round(it.hpp * (1 - (it.disc == null ? 8 : it.disc) / 100)); }
  function discLabel(items) {
    const set = new Set(items.map(i => i.disc == null ? 8 : i.disc));
    return set.size === 1 ? `HPP -${[...set][0]}%` : 'HPP Net';
  }
  const impText = it => it.imp == null ? '' : 'IMP/' + it.imp;
  const discOf = it => it.disc == null ? 8 : it.disc;
  /* meta.cols: 'imp' (IMP saja) | 'sku' (SKU saja) | 'both' (IMP & SKU) */
  const MODES = {
    all: { name: 'IMP&NIP&SKU', text: 'Semua (IMP - NIP - SKU)', k: ['imp', 'nip', 'sku'] },
    both: { name: 'IMP&SKU', text: 'IMP - SKU', k: ['imp', 'sku'] }, imp: { name: 'IMP', text: 'IMP saja', k: ['imp'] }, sku: { name: 'SKU', text: 'SKU saja', k: ['sku'] },
    nip: { name: 'NIP', text: 'NIP saja', k: ['nip'] }, skunip: { name: 'SKU&NIP', text: 'NIP - SKU', k: ['nip', 'sku'] }, impnip: { name: 'IMP&NIP', text: 'IMP - NIP', k: ['imp', 'nip'] }
  };
  const modeOf = m => (m && MODES[m.cols]) ? m.cols : 'both';
  const modeName = m => MODES[modeOf(m)].name;
  const modeText = m => MODES[modeOf(m)].text;
  const colKeys = m => ['no'].concat(MODES[modeOf(m)].k, ['name', 'var', 'col', 'hpp', 'disc', 'net']);
  const nipText = it => it.nip == null || it.nip === '' ? '' : 'NIP/' + String(it.nip).replace(/\D/g, '').padStart(4, '0');
  /* Data varian: nama varian dari kode BB di SKU (sama seperti form Ubah); 00 = tanpa varian -> kosong */
  const varText = it => {
    const E = root.Engine; if (!E) return '';
    const ps = E.parseSku ? E.parseSku(it.sku) : null, code = (ps && ps.base) || it.variant || '00';
    if (code === '00') return '';
    const v = E.VARIANT_BY_CODE && E.VARIANT_BY_CODE[code];
    return v ? v.name : code + ' (kode lama)';
  };
  /* Warna: yang tersimpan, kalau tidak ada dari kode di SKU, kalau tidak ada dari nama; tidak ketemu = kosong */
  const colText = it => {
    const E = root.Engine; if (!E || !E.COLOR_BY_CODE) return '';
    const ps = E.parseSku ? E.parseSku(it.sku) : null;
    const code = [it.color, ps && ps.color, E.detectColor && E.detectColor(it.name)].find(c => c && E.COLOR_BY_CODE[c]);
    return code ? E.COLOR_BY_CODE[code].en : '';
  };
  const HDR = { no: 'No', imp: 'IMP', nip: 'NIP', sku: 'SKU', name: 'Nama Produk', var: 'Varian', col: 'Warna', hpp: 'HPP', disc: 'Persenan HPP', net: 'HPP - Persenan' };
  const kindText = m => m && m.kind === 'gabungan' ? 'Produk Gabungan' : 'Produk Satuan';
  const fileName = (m, ext) => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `ONLINE-SUKSES-${m && m.kind === 'gabungan' ? 'GABUNGAN-' : ''}${modeName(m)}-${p(d.getDate())}${p(d.getMonth() + 1)}${d.getFullYear()}.${ext}`; };

  function download(bytes, name, type) {
    const blob = new Blob([bytes], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  /* ------------------------------ ZIP (tanpa kompresi) ------------------------------ */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const chunks = [], central = []; let offset = 0;
    const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
      const name = te.encode(f.name), data = te.encode(f.data), crc = crc32(data);
      const head = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), 0, 0]);
      chunks.push(head, name, data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(offset)]), name);
      offset += head.length + name.length + data.length;
    }
    const cdSize = central.reduce((s, c) => s + c.length, 0);
    chunks.push(...central, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), 0, 0]));
    const out = new Uint8Array(offset + cdSize + 22); let p = 0;
    chunks.forEach(c => { out.set(c, p); p += c.length; });
    return out;
  }

  /* ------------------------------ XLSX ------------------------------ */
  function buildXlsx(items, meta) {
    const K = colKeys(meta), cols = K.map(k => HDR[k]);
    const WID = { no: 6, imp: 13, nip: 13, sku: 34, name: 62, var: 20, col: 14, hpp: 14, disc: 15, net: 18 };
    const L = k => String.fromCharCode(65 + K.indexOf(k)), LAST = L('net');
    const colL = i => String.fromCharCode(65 + i);
    const cell = (r, c, v, s, kind) => {
      const ref = colL(c) + r;
      if (v === null || v === undefined || v === '') return `<c r="${ref}" s="${s}"/>`;
      if (kind === 'n') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
      return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    };
    let rows = '';
    rows += `<row r="1" ht="24" customHeight="1">${cell(1, 0, 'ONLINE & SUKSES  —  Daftar SKU & IMP', 4)}</row>`;
    rows += `<row r="2">${cell(2, 0, `Diekspor ${stamp()} oleh ${meta.user || '-'}  ·  ${items.length} produk  ·  ${kindText(meta)}  ·  ${modeText(meta)}`, 5)}</row>`;
    rows += `<row r="4" ht="22" customHeight="1">${cols.map((h, i) => cell(4, i, h, 1)).join('')}</row>`;
    items.forEach((it, i) => {
      const r = 5 + i, zb = i % 2 === 1, TX = zb ? 6 : 2, NM = zb ? 7 : 3, PC = zb ? 11 : 10, n = net(it);
      const val = k => {
        const c = K.indexOf(k);
        if (k === 'no') return cell(r, c, i + 1, NM, 'n');
        if (k === 'imp') return cell(r, c, impText(it), TX);
        if (k === 'nip') return cell(r, c, nipText(it), TX);
        if (k === 'sku') return cell(r, c, it.sku, TX);
        if (k === 'name') return cell(r, c, it.name, TX);
        if (k === 'var') return cell(r, c, varText(it), TX);
        if (k === 'col') return cell(r, c, colText(it), TX);
        if (k === 'hpp') return cell(r, c, it.hpp, NM, 'n');
        if (k === 'disc') return cell(r, c, discOf(it), PC, 'n');
        return it.hpp == null ? cell(r, c, '', TX)
          : `<c r="${LAST}${r}" s="${NM}"><f>ROUND(${L('hpp')}${r}*(1-${L('disc')}${r}/100),0)</f><v>${n}</v></c>`;
      };
      rows += `<row r="${r}">${K.map(val).join('')}</row>`;
    });
    const last = Math.max(5, 4 + items.length);
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${K.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${WID[k]}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData><autoFilter ref="A4:${LAST}${last}"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="0.##&quot;%&quot;"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF15181B"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B747B"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF15181B"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B3035"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F3F4"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD3D8DC"/></left><right style="thin"><color rgb="FFD3D8DC"/></right><top style="thin"><color rgb="FFD3D8DC"/></top><bottom style="thin"><color rgb="FFD3D8DC"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    // style 7 (zebra angka) ditambahkan di bawah
    const styles2 = styles.replace('<cellXfs count="7">', '<cellXfs count="12">').replace('</cellXfs>',
      '<xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"/>' +
      '<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>' +
      '<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
      '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' +
      '<xf numFmtId="165" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"/></cellXfs>');
    return zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="SKU &amp; IMP" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'SKU &amp; IMP\'!$A$4:$' + LAST + '$' + last + '</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: styles2 },
      { name: 'xl/worksheets/sheet1.xml', data: sheet }
    ]);
  }

  function exportExcel(items, meta) {
    meta = meta || {};
    download(buildXlsx(items, meta), fileName(meta, 'xlsx'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  /* ------------------------------ PDF ------------------------------ */
  const ascii = s => String(s == null ? '' : s).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
  const pdfEsc = s => s.replace(/[\\()]/g, '\\$&');
  const tw = (s, size, bold) => { const T = bold ? W_B : W_R; let w = 0; for (let i = 0; i < s.length; i++) w += T[s.charCodeAt(i) - 32] || 556; return w * size / 1000; };
  function wrap(text, width, size, bold) {
    const words = ascii(text).split(' ').filter(Boolean), lines = []; let cur = '';
    const push = w => {
      while (tw(w, size, bold) > width) {                         // pecah kata yang kepanjangan
        let k = w.length; while (k > 1 && tw(w.slice(0, k), size, bold) > width) k--;
        lines.push(w.slice(0, k)); w = w.slice(k);
      }
      return w;
    };
    for (const w0 of words) {
      const t = cur ? cur + ' ' + w0 : w0;
      if (tw(t, size, bold) <= width) cur = t;
      else { if (cur) lines.push(cur); cur = push(w0); }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');

  function buildPdf(items, meta) {
    const PW = 842, PH = 595, M = 30, K = colKeys(meta);
    const W = { no: 30, imp: 64, nip: 64, sku: 172, var: 70, col: 54, hpp: 68, disc: 84, net: 92 }, AL = { no: 'c', imp: 'l', nip: 'l', sku: 'l', name: 'l', var: 'l', col: 'l', hpp: 'r', disc: 'r', net: 'r' };
    const fixed = K.reduce((t, k) => t + (W[k] || 0), 0);
    W.name = 782 - fixed;
    const cols = K.map(k => ({ h: HDR[k], w: W[k], a: AL[k] }));
    const tableW = cols.reduce((s, c) => s + c.w, 0), x0 = (PW - tableW) / 2;
    const FS = 8, LH = 10.5, PAD = 4, HEAD_H = 20, FOOT = 34;
    const rows = items.map((it, i) => {
      const cv = { no: String(i + 1), imp: impText(it) || '-', nip: nipText(it) || '-', sku: it.sku || '-', name: it.name, var: varText(it) || '-', col: colText(it) || '-', hpp: it.hpp == null ? '-' : it.hpp.toLocaleString('id-ID'), disc: discOf(it) + '%', net: it.hpp == null ? '-' : net(it).toLocaleString('id-ID') };
      const cells = K.map(k => cv[k]);
      const lines = cells.map((c, k) => wrap(c, cols[k].w - PAD * 2, FS, false));
      return { lines, h: Math.max(...lines.map(l => l.length)) * LH + PAD * 2 - 2 };
    });
    // paginasi
    const pages = []; let cur = [], y = 0; const firstTop = PH - M - 62, nextTop = PH - M - 8;
    let avail = firstTop - HEAD_H - FOOT;
    for (const r of rows) {
      if (r.h > avail && cur.length) { pages.push(cur); cur = []; avail = nextTop - HEAD_H - FOOT; }
      cur.push(r); avail -= r.h;
    }
    pages.push(cur);

    const objs = []; const add = s => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(''); // pages placeholder
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    pages.forEach((pr, pi) => {
      let c = '';
      const rect = (x, y, w, h, col) => { c += `${hex(col)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f\n`; };
      const text = (s, x, y, size, bold, col) => { c += `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${hex(col)} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEsc(s)}) Tj ET\n`; };
      let top = PH - M;
      if (pi === 0) {
        rect(M, PH - M - 46, PW - M * 2, 46, '#15181b');
        rect(M, PH - M - 48, PW - M * 2, 2, '#b4bcc3');
        // roda gigi sederhana (lingkaran bergerigi) sebagai logo
        const gx = M + 26, gy = PH - M - 23;
        let g = ''; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, ax = gx + Math.cos(a) * 13.5, ay = gy + Math.sin(a) * 13.5; g += `${(ax - 2.2).toFixed(2)} ${(ay - 2.2).toFixed(2)} 4.4 4.4 re `; }
        c += `${hex('#c9d0d6')} rg ${g}f\n`;
        c += `${hex('#c9d0d6')} rg ${gx - 11} ${gy - 11} 22 22 re f\n${hex('#15181b')} rg ${gx - 4} ${gy - 4} 8 8 re f\n`;
        text('ONLINE & SUKSES', M + 52, PH - M - 22, 17, true, '#f2f4f6');
        text(ascii('Daftar SKU & IMP  -  ' + kindText(meta) + '  -  ' + modeText(meta)), M + 52, PH - M - 37, 9, false, '#aeb6bd');
        const info = ascii(`${items.length} produk  |  ${stamp()}  |  ${meta.user || ''}`);
        text(info, PW - M - 14 - tw(info, 8, false), PH - M - 27, 8, false, '#aeb6bd');
        top = firstTop;
      } else top = nextTop;
      // header tabel
      rect(x0, top - HEAD_H, tableW, HEAD_H, '#2b3035');
      let x = x0;
      cols.forEach(col => {
        const h = ascii(col.h), w = tw(h, 8, true);
        const tx = col.a === 'r' ? x + col.w - 10 - w : col.a === 'c' ? x + (col.w - w) / 2 : x + PAD;
        text(h, tx, top - 13, 8, true, '#ffffff'); x += col.w;
      });
      let yy = top - HEAD_H;
      pr.forEach((r, ri) => {
        const gi = pages.slice(0, pi).reduce((s, p) => s + p.length, 0) + ri;
        if (gi % 2) rect(x0, yy - r.h, tableW, r.h, '#f1f3f4');
        x = x0;
        r.lines.forEach((ln, k) => {
          const col = cols[k];
          ln.forEach((t, li) => {
            const w = tw(t, FS, false);
            const tx = col.a === 'r' ? x + col.w - 10 - w : col.a === 'c' ? x + (col.w - w) / 2 : x + PAD;
            text(t, tx, yy - PAD - 7 - li * LH + 1, FS, K[k] === 'imp' || K[k] === 'nip' || K[k] === 'sku', K[k] === 'imp' || K[k] === 'nip' || K[k] === 'sku' ? '#15181b' : '#2d3338');
          });
          x += col.w;
        });
        c += `${hex('#d6dadd')} RG 0.4 w ${x0} ${(yy - r.h).toFixed(2)} m ${x0 + tableW} ${(yy - r.h).toFixed(2)} l S\n`;
        yy -= r.h;
      });
      rect(M, M - 6, PW - M * 2, 0.6, '#b4bcc3');
      text('Online & Sukses', M, M - 18, 7.5, true, '#6b747b');
      const pg = `Halaman ${pi + 1} / ${pages.length}`; text(pg, PW - M - tw(pg, 7.5, false), M - 18, 7.5, false, '#6b747b');
      const cid = add(`<< /Length ${c.length} >>\nstream\n${c}endstream`);
      const pid = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`);
      kids.push(pid);
    });
    objs[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
    let out = '%PDF-1.4\n', offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info << /Title (Online & Sukses - Daftar SKU & IMP) >> >>\nstartxref\n${xref}\n%%EOF`;
    const u8 = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u8[i] = out.charCodeAt(i) & 255;
    return u8;
  }
  function exportPdf(items, meta) {
    meta = meta || {};
    download(buildPdf(items, meta), fileName(meta, 'pdf'), 'application/pdf');
  }

  root.Exporter = { exportExcel, exportPdf, buildXlsx, buildPdf };
})(typeof window !== 'undefined' ? window : globalThis);