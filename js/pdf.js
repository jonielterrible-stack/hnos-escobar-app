/* PDFs de contrato y factura dibujados con pdf-lib (sin servidor). Geometría medida sobre tus plantillas originales. */
(function (root) {
  const HE = root.HE = root.HE || {};
  const H = 841.89, W = 595.28;
  const AZUL = [0.2667, 0.4471, 0.7686], AZUL_F = [0.3569, 0.6078, 0.8353], GRIS = [0.851, 0.851, 0.851], NEGRO = [0, 0, 0], BANDA = [0, 0.4392, 0.7529];

  async function fuentes(doc, bytes) {
    const L = PDFLib;
    if (bytes && root.fontkit) {                       // Carlito (equivalente a Calibri) si hay fontkit; si falla, Helvetica
      try {
        doc.registerFontkit(root.fontkit);
        return {R: await doc.embedFont(bytes.R), B: await doc.embedFont(bytes.B), I: await doc.embedFont(bytes.I), BI: await doc.embedFont(bytes.BI), k: 1};
      } catch (e) { console.warn('Carlito no disponible, uso Helvetica', e); }
    }
    return {R: await doc.embedFont(L.StandardFonts.Helvetica), B: await doc.embedFont(L.StandardFonts.HelveticaBold),
            I: await doc.embedFont(L.StandardFonts.HelveticaOblique), BI: await doc.embedFont(L.StandardFonts.HelveticaBoldOblique), k: 0.9};
  }
  function ctx(doc, page, F) {
    const col = c => PDFLib.rgb(c[0], c[1], c[2]);
    const safe = (f, t) => { let o = ''; for (const ch of String(t)) { try { f.widthOfTextAtSize(ch, 1); o += ch; } catch (e) { o += '?'; } } return o; };
    const api = {
      /** Dibuja texto. opts: x (izq) | cx (centro) | rx (derecha); top (como en la plantilla); size; f; color; w (ancho máx.) */
      text(t, o) {
        const f = F[o.f || 'R']; t = safe(f, t); if (!t) return 0;
        let size = (o.size || 10) * F.k;
        if (o.w && f.widthOfTextAtSize(t, size) > o.w) size = size * o.w / f.widthOfTextAtSize(t, size);
        const w = f.widthOfTextAtSize(t, size);
        const x = o.cx !== undefined ? o.cx - w / 2 : o.rx !== undefined ? o.rx - w : o.x;
        const y = H - (o.top + 0.75 * (o.size || 10));
        page.drawText(t, {x, y, size, font: f, color: col(o.color || NEGRO)});
        return {x, w, size};
      },
      line(x1, y1, x2, y2, th, c) { page.drawLine({start: {x: x1, y: H - y1}, end: {x: x2, y: H - y2}, thickness: th || 0.75, color: col(c || NEGRO)}); },
      rect(x1, y1, x2, y2, o) { page.drawRectangle({x: x1, y: H - y2, width: x2 - x1, height: y2 - y1, borderColor: o.stroke ? col(o.stroke) : undefined, borderWidth: o.bw || 0, color: o.fill ? col(o.fill) : undefined}); },
      async img(bytes, x, top, w, h) { const im = await doc.embedJpg(bytes); page.drawImage(im, {x, y: H - top - h, width: w, height: h}); },
      width: (t, size, f) => F[f || 'R'].widthOfTextAtSize(safe(F[f || 'R'], t), size * F.k),
    };
    return api;
  }
  const money = n => HE.fmt(n, 2) + ' €';
  const money0 = n => (Math.abs(n - Math.round(n)) < 0.005 ? HE.fmt(Math.round(n), 0) : HE.fmt(n, 2)) + ' €';

  /** d: igual que el Word (+ firma_mes_full opcional). a: {logoMano, firma, clausulas:[[top,txt]], fuentes?} */
  async function contrato(d, a) {
    const doc = await PDFLib.PDFDocument.create(); const page = doc.addPage([W, H]); const F = await fuentes(doc, a.fuentes); const g = ctx(doc, page, F);
    // cabecera
    const t = g.text('CONTRATO PRIVADO', {cx: 297.05, top: 17.3, size: 14, f: 'BI', color: AZUL}); g.line(235.8, 29.1, 358.3, 29.1, 1.4, AZUL);
    g.text('-ESPECTACULOS HNOS ESCOBAR - URB EL CORNICABRAL CALLE CIPRES N.º 33 PEPINO (TOLEDO) – TFNOS : 616489146 – 661364870 -', {cx: 298.55, top: 34.2, size: 7, f: 'BI', color: AZUL, w: 383});
    g.line(103, 33.4, 491, 33.4, 0.5, AZUL); g.line(102.8, 42.2, 490.9, 42.2, 0.5, AZUL);
    const campo = (txt, x1, x2, yl, topv, bold) => { g.line(x1, yl, x2, yl, 0.9); if (txt) g.text(txt, {cx: (x1 + x2) / 2, top: topv, size: 10, f: bold ? 'B' : 'R', w: Math.max(x2 - x1 - 8, (x2 - x1) * 0.9)}); };
    const lab = (txt, x, top, w, f) => g.text(txt, {x, top, size: 9, f: f || 'R', w});
    lab('Reunidos en', 96.0, 51.2, 45.1); lab('a', 287.6, 51.2, 4.3); lab('de', 338.8, 51.2, 9.1); lab('de', 415.1, 51.2, 9.2);
    campo(d.firma_lugar, 141.2, 285.6, 58.7, 50.7); campo(d.firma_dia, 294.0, 338.7, 58.7, 50.7); campo(d.firma_mes_full || d.firma_mes, 350.0, 413.0, 58.7, 50.7); campo(d.firma_anio, 426.4, 487.4, 58.7, 50.7);
    g.text('COMO ARTISTA', {cx: 297.15, top: 68.6, size: 11, f: 'BI'}); g.line(261.7, 77.8, 332.6, 77.8, 1.1);
    lab('DE UNA PARTE', 110.8, 88.6, 57.5, 'B'); lab('con numero de', 329.1, 88.6, 55.5); lab('C.I.F', 386.7, 88.6, 16.1, 'B');
    campo('ESPECTACULOS HNOS ESCOBAR', 168.4, 325.0, 96.1, 88.0); campo('E-13885025', 408.9, 476.0, 96.1, 88.0);
    lab('Domicilio', 87.8, 105.8, 34.2); lab('Localidad', 282.9, 105.8, 34.5); lab('Provincia', 372.4, 105.8, 33.5); lab('C.P:', 462.9, 105.8, 14.1);
    campo('Urbanización El Cornicabral , Nº 33', 124.2, 278.8, 113.3, 105.1); campo('Pepino', 319.4, 370.1, 113.3, 105.1); campo('Toledo', 407.9, 456.8, 113.3, 105.1); campo('45638', 478.9, 507.6, 113.3, 105.1);
    g.text('COMO CONTRATANTE', {cx: 297.2, top: 123.3, size: 11, f: 'BI'}); g.line(246.6, 132.5, 347.8, 132.5, 1.1);
    lab('DE OTRA PARTE', 105.0, 137.3, 59.3, 'B'); lab('con numero de', 335.3, 137.3, 55.5); lab('C.I.F', 392.9, 137.3, 16.1, 'B');
    campo(d.cli_nombre, 166.4, 331.2, 144.8, 136.6); campo(d.cli_cif, 415.1, 482.2, 144.8, 136.6);
    lab('Domicilio', 85.8, 157.2, 34.3); lab('Localidad', 256.4, 157.2, 34.6); lab('Provincia', 356.1, 157.2, 33.6); lab('C.P:', 464.9, 157.2, 14.2);
    campo(d.cli_domicilio, 122.2, 252.4, 164.7, 156.0); campo(d.cli_localidad, 292.9, 353.9, 164.7, 156.0); campo(d.cli_provincia, 391.6, 458.7, 164.7, 156.0); campo(d.cli_cp, 481.1, 507.5, 164.7, 156.0);
    g.text('Formalizan el presente contrato en los términos indicados en las siguientes clausulas y condiciones.', {x: 90.3, top: 169.3, size: 10, f: 'BI', w: 410});
    // cajas y cláusulas
    g.rect(35.6, 186.4, 339.7, 632.7, {stroke: NEGRO, bw: 0.75}); g.rect(344.9, 187.1, 563.9, 632.7, {stroke: NEGRO, bw: 0.75}); g.rect(36.0, 639.7, 564.6, 710.7, {stroke: NEGRO, bw: 0.75});
    let k8 = 1; for (const [, txt] of a.clausulas) k8 = Math.min(k8, 292 / g.width(txt, 8, 'B'));
    for (const [top, txt] of a.clausulas) g.text(txt, {x: 42.9, top, size: 8 * k8, f: 'B'});
    // panel derecho
    const etq = [['POBLACION', 197.7, 211.1, 76.6], ['LUGAR DE ACTUACION', 243.5, 256.9, 147.8], ['FECHA Y HORA', 288.2, 301.6, 96.1], ['DURACION DEL CONTRATO', 356.6, 370.0, 175.8],
                 ['CONTRATA', 403.3, 416.7, 71.9], ['RETRIBUCION DEL CONTRATO', 496.7, 510.1, 193.7], ['TOTAL I.V.A', 543.4, 556.8, 76.0], ['TOTAL CONTRATO', 590.1, 603.5, 118.7]];
    for (const [txt, top, yl, w] of etq) { const r = g.text(txt, {cx: 453.7, top, size: 16, f: 'I', w}); g.line(r.x, yl, r.x + r.w, yl, 1.6); }
    const val = (txt, top, size) => g.text(txt, {cx: 454.4, top, size: size || 16, f: 'B', w: 200});
    val(d.poblacion, 221.6); val(d.lugar, 265.7); val(d.fecha, 308.8); val(d.horario, 329.9); val(d.duracion, 379.8);
    const sv = (d.servicios || []).map(s => s.trim().toUpperCase()).filter(Boolean); let ls = [];
    if (sv.length <= 3) ls = sv.map((x, i) => x + (i < sv.length - 1 ? ' +' : '')); else { const u = sv.length > 6 ? sv.reduce((r, x, i) => (i % 2 ? (r[r.length - 1] += ' + ' + x, r) : (r.push(x), r)), []) : sv; ls = u.map((x, i) => x + (i < u.length - 1 ? ' +' : '')); }
    const n = Math.max(ls.length, 1), sz = Math.min(16, 66 / (n * 1.25)), pitch = Math.min(22.5, 68 / n);
    ls.forEach((x, i) => val(x, 424.5 + i * pitch, sz));
    val(d.retribucion, 520.7); val(d.iva, 566.4); val(d.total, 611.5);
    // cláusulas adicionales
    const r = g.text('CLAUSULAS ADICIONALES  :', {cx: 301.6, top: 645.7, size: 11, f: 'BI'}); g.line(237.4, 654.9, 362.3, 654.9, 1.1);
    const cl = (d.clausulas || []).filter(Boolean); const m = cl.length, cs = m > 3 ? Math.max(11 * 3 / m, 7) : 11, cp = m > 3 ? 46 / m : 14.5;
    cl.forEach((x, i) => { const top = m > 3 ? 659 + i * cp : 668.2 + i * 14.5; const q = g.text(x, {cx: 299.8, top, size: cs, f: 'BI', w: 500}); g.line(q.x, top + 0.84 * cs, q.x + q.w, top + 0.84 * cs, 1.1); });
    g.text('En prueba de conformidad con todo lo que antecede, se firma el presente contrato, por duplicado, en el lugar y fecha arriba indicados.', {x: 47.5, top: 717.3, size: 9, f: 'BI', w: 499});
    g.text('POR EL CONTRATANTE.', {x: 144.8, top: 736.3, size: 9, f: 'B', w: 87}); g.text('POR EL ARTISTA.', {x: 388.4, top: 736.3, size: 9, f: 'B', w: 62.1});
    await g.img(a.logoMano, 20.5, 8.4, 46, 79.9); await g.img(a.logoMano, 526.0, 8.4, 46, 79.9); await g.img(a.firma, 357.9, 748.6, 112.5, 66.2);
    doc.setTitle(d.titulo || 'Contrato'); doc.setAuthor('Espectáculos Hnos Escobar');
    return doc.save();
  }

  /** d: igual que el Excel: cliente_*, fecha (dd/mm/aaaa), numero, lineas[], iva_pct, irpf_pct, comentarios, iban */
  async function factura(d, a) {
    const doc = await PDFLib.PDFDocument.create(); const page = doc.addPage([W, H]); const F = await fuentes(doc, a.fuentes); const g = ctx(doc, page, F);
    const c = HE.xlsx.calcular(d.lineas, Number(d.iva_pct === undefined ? 21 : d.iva_pct), Number(d.irpf_pct || 0));
    await g.img(a.logo, 50.4, 53.3, 62.5, 109.2);
    g.text('Espectáculos Hnos Escobar', {cx: 209.9, top: 57.0, size: 17.5, f: 'B', w: 190});
    ['NIF - E13885025', 'Urbanización el cornicabral', 'Calle Ciprés, Número 33', 'Pepino ( Toledo ) , España', '616 48 91 46 -- 925 59 90 85', 'Espectaculoshnosescobar@hotmail.com']
      .forEach((x, i) => g.text(x, {cx: 219.6, top: [76.7, 91.2, 106.5, 122.5, 138.5, 154.5][i], size: i === 5 ? 9.5 : 10.7}));
    g.text('Factura', {cx: 455.45, top: 64.7, size: 34.9, f: 'B', color: AZUL_F});
    g.text('Fecha', {cx: 442.65, top: 123.0, size: 10.7}); g.line(366.7, 134.7, 518.6, 134.7, 0.73, GRIS); g.text(d.fecha, {cx: 442.65, top: 154.5, size: 10.7});
    g.text('Nº Factura', {cx: 442.65, top: 187.0, size: 10.7}); g.line(366.7, 198.7, 518.6, 198.7, 0.73, GRIS); g.text(String(d.numero), {cx: 442.65, top: 218.5, size: 10.7});
    g.line(366.7, 246.7, 518.6, 246.7, 0.73, GRIS); g.line(366.7, 294.7, 518.6, 294.7, 0.73, GRIS);
    g.text('Cliente', {x: 51.3, top: 218.2, size: 11.6, f: 'B', color: AZUL_F});
    [d.cliente_nombre, d.cliente_poblacion, d.cliente_direccion, d.cliente_nif].forEach((x, i) => g.text(x || '', {x: 51.3, top: [235.0, 251.0, 267.0, 283.1][i], size: 10.7, w: 300}));
    g.rect(50.4, 320.1, 518.5, 358.6, {fill: BANDA}); const bl = [1, 1, 1];
    g.text('Descripción', {x: 51.3, top: 334.9, size: 11.6, f: 'B', color: [1, 1, 1]}); g.text('Unidad', {x: 330.9, top: 335.3, size: 10.7, f: 'B', color: [1, 1, 1]});
    g.text('Precio/und', {x: 373.3, top: 334.9, size: 11.6, f: 'B', color: [1, 1, 1]}); g.text('Total', {x: 463.9, top: 334.9, size: 11.6, f: 'B', color: [1, 1, 1]});
    [397.2, 435.8, 474.3].forEach(y => g.line(50.3, y, 518.6, y, 0.73, GRIS));
    const tops = [374.2, 412.3, 450.8];
    for (let i = 0; i < 3; i++) {
      const l = d.lineas[i];
      if (!l) { g.text('-', {x: 492.6, top: tops[i], size: 10.7}); g.text('€', {rx: 513.7, top: tops[i], size: 10.7}); continue; }
      const f = i === 0 ? 'BI' : 'R', s = i === 0 ? 9.7 : 9.7, tt = Number(l.unidades) * Number(l.precio);
      g.text(l.descripcion, {x: 51.3, top: tops[i], size: s, f, w: 270}); g.text(String(l.unidades).replace('.', ','), {cx: 347.05, top: tops[i], size: s, f});
      g.text(money(Number(l.precio)), {rx: 430.9, top: tops[i], size: s, f}); g.text(money(tt), {rx: 515.8, top: tops[i], size: i === 0 ? 9.7 : 10.7, f});
    }
    g.text('Subtotal:', {x: 367.7, top: 486.9, size: 10.7, f: 'B'}); g.text(money(c.base), {rx: 514.8, top: 486.9, size: 10.7, f: 'B'});
    g.text('IVA (' + String(parseFloat(Number(d.iva_pct === undefined ? 21 : d.iva_pct).toPrecision(6))) + '%)', {x: 367.7, top: 520.4, size: 10.7, f: 'B'}); g.text(money(c.iva), {rx: 514.3, top: 520.3, size: 10.7, f: 'B'});
    g.text('I R P F', {x: 367.7, top: 553.5, size: 11.6, f: 'B'}); if (c.irpf) g.text(money(c.irpf), {rx: 514.3, top: 554.0, size: 10.7, f: 'B'});
    g.text('Total', {x: 367.7, top: 586.9, size: 11.6, f: 'B'}); g.text(money(c.total), {rx: 513.9, top: 586.9, size: 11.6});
    g.text('Comentarios:', {x: 51.3, top: 519.2, size: 13.6, f: 'BI'}); g.rect(50.3, 541.0, 327.5, 608.4, {stroke: GRIS, bw: 0.73});
    if (d.comentarios) { const palabras = String(d.comentarios).split(/\s+/); const lines = []; let cur = '';
      for (const p of palabras) { const t = cur ? cur + ' ' + p : p; if (g.width(t, 10.7) > 250 && cur) { lines.push(cur); cur = p; } else cur = t; }
      if (cur) lines.push(cur); const t0 = 574.7 - (lines.length * 13) / 2 + 1; lines.slice(0, 4).forEach((x, i) => g.text(x, {cx: 188.9, top: t0 + i * 13, size: 10.7})); }
    g.text('Métodos de pago: Trasferencia Bancaria', {cx: 188.8, top: 613.8, size: 9.7, f: 'B'}); g.text(d.iban || '', {cx: 188.8, top: 632.0, size: 9.7, f: 'B'});
    g.text('ESPECTACULOS HNOS ESCOBAR', {cx: 188.8, top: 648.4, size: 9.7, f: 'B'});
    await g.img(a.firma, 370.0, 611.5, 144, 84.8);
    doc.setTitle(d.titulo || 'Factura'); doc.setAuthor('Espectáculos Hnos Escobar');
    return doc.save();
  }
  HE.pdf = {contrato, factura, money, money0};
})(typeof window !== 'undefined' ? window : globalThis);
