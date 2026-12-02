/* Rellena la plantilla Word original (idéntico al motor Python): solo cambia el TEXTO de los cuadros variables. */
(function (root) {
  const HE = root.HE = root.HE || {};
  const MAPA = {0:'firma_lugar',3:'firma_dia',2:'firma_mes',1:'firma_anio',10:'cli_nombre',11:'cli_cif',16:'cli_domicilio',15:'cli_localidad',
    14:'cli_provincia',13:'cli_cp',27:'poblacion',17:'lugar',18:'fecha_hora',23:'duracion',22:'contrata',21:'retribucion',19:'iva',20:'total',24:'clausulas'};
  const ANCHO = {firma_lugar:152,firma_anio:41,firma_mes:41,firma_dia:41,cli_nombre:176,cli_cif:76,cli_domicilio:158,cli_localidad:70,cli_provincia:77,
    cli_cp:51,poblacion:179,lugar:219,fecha_hora:219,duracion:219,contrata:219,retribucion:222,iva:219,total:219};
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const RT = /<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g, RT_TXT = /<w:t(?: [^>]*)?>[^<]+<\/w:t>/;
  const paras = s => [...s.matchAll(/<w:p[ >].*?<\/w:p>/gs)];

  function setParagraph(p, text) {
    const ts = [...p.matchAll(RT)]; if (!ts.length) return p;
    const reales = ts.filter(m => m[1].trim()); const obj = reales.length ? reales[0] : ts[0];
    let out = '', last = 0;
    for (const m of ts) {
      out += p.slice(last, m.index);
      if (m === obj) out += '<w:t xml:space="preserve">' + esc(text) + '</w:t>';
      else if (m[1].trim()) out += '<w:t></w:t>'; else out += m[0];
      last = m.index + m[0].length;
    }
    return out + p.slice(last);
  }
  function setBox(box, lines) {
    const ps = paras(box); const con = ps.filter(m => RT_TXT.test(m[0]));
    if (con.length && lines.length > con.length) {
      const u = con[con.length - 1]; const fin = u.index + u[0].length;
      return setBox(box.slice(0, fin) + u[0].repeat(lines.length - con.length) + box.slice(fin), lines);
    }
    let out = '', last = 0, k = 0;
    for (const m of ps) {
      out += box.slice(last, m.index); let p = m[0];
      if (con.includes(m)) { p = setParagraph(p, k < lines.length ? lines[k] : ''); k++; }
      out += p; last = m.index + m[0].length;
    }
    return out + box.slice(last);
  }
  function lineasServiciosOrig(serv, n = 3) {
    const s = serv.map(x => x.trim().toUpperCase()).filter(Boolean); if (!s.length) return [''];
    if (s.length <= n) return s.map((x, i) => x + (i < s.length - 1 ? ' +' : ''));
    const g = Array.from({length: n}, () => []);
    s.forEach((x, i) => g[Math.min(Math.floor(i * n / s.length), n - 1)].push(x));
    return g.filter(a => a.length).map((a, i) => a.join(' + ') + (i < n - 1 ? ' +' : ''));
  }
  function lineasServicios(serv, n = 3) {
    let s = serv.map(x => x.trim().toUpperCase()).filter(Boolean);
    if (s.length > n) {
      if (s.length > 6) { const t = []; for (let i = 0; i < s.length; i += 2) t.push(s.slice(i, i + 2).join(' + ')); s = t; }
      return s.map((x, i) => x + (i < s.length - 1 ? ' +' : ''));
    }
    return lineasServiciosOrig(serv, n);
  }
  function anchoTexto(t, pt, negrita) {
    let w = 0;
    for (const c of t) {
      if (c === ' ') w += 0.23; else if (/\p{Nd}/u.test(c)) w += 0.53; else if (/\p{Lu}/u.test(c)) w += 0.64;
      else if (/\p{L}/u.test(c)) w += 0.52; else w += 0.40;
    }
    return w * pt * (negrita ? 1.06 : 1.0);
  }
  const SZ = /<w:(sz|szCs) w:val="(\d+)"\/>/g;
  const capSz = (box, nuevo) => box.replace(SZ, (m, a, b) => '<w:' + a + ' w:val="' + Math.min(parseInt(b), nuevo) + '"/>');
  function ajustar(box, lines, ancho) {
    const larga = lines.filter(Boolean).reduce((a, b) => b.length > a.length ? b : a, '');
    const m = box.match(/<w:sz w:val="(\d+)"\/>/); if (!larga || !m) return box;
    const base = parseInt(m[1]) / 2, neg = box.includes('<w:b/>'), util = (ancho - 14.4) * 0.88, w = anchoTexto(larga, base, neg);
    if (w <= util) return box;
    return capSz(box, Math.max(Math.floor(base * util / w * 2), 12));
  }
  function quitarVacios(box, pos) {
    let out = '', last = 0;
    for (const pm of paras(box)) if (pm.index >= pos && !RT_TXT.test(pm[0])) { out += box.slice(last, pm.index); last = pm.index + pm[0].length; }
    return out + box.slice(last);
  }
  function reducir(box, lines) {
    const n = lines.length, maxlen = Math.max(...lines.map(l => l.length));
    return capSz(box, Math.floor(Math.min(56 / n, 215 / (0.58 * maxlen), 14) * 2));
  }

  /** d: campos de MAPA + servicios[] + fecha, horario, clausulas[]  →  Uint8Array (.docx) */
  async function generar(plantilla, d) {
    const zip = await JSZip.loadAsync(plantilla);
    const xml = await zip.file('word/document.xml').async('string');
    const val = Object.assign({}, d);
    let mes = d.firma_mes || '';
    if (mes && anchoTexto(mes, 8, false) > (ANCHO.firma_mes - 14.4) * 0.95) mes = mes.toLowerCase() === 'septiembre' ? 'Sept.' : mes.slice(0, 3) + '.';
    val.firma_mes = mes; val.contrata = lineasServicios(d.servicios || []); val.fecha_hora = [d.fecha || '', d.horario || ''];
    const cl = d.clausulas || ''; val.clausulas = (Array.isArray(cl) ? cl : [cl]).filter(Boolean); if (!val.clausulas.length) val.clausulas = [''];
    let i = 0;
    const xml2 = xml.replace(/(<w:txbxContent>)(.*?)(<\/w:txbxContent>)/gs, (all, a, box0, c) => {
      const idx = Math.floor(i / 2); i++;
      const campo = MAPA[idx]; if (campo === undefined) return all;
      const v = val[campo] === undefined ? '' : val[campo]; const lines = Array.isArray(v) ? v : [v];
      if (campo === 'clausulas') {
        const ps = paras(box0), con = ps.filter(m => RT_TXT.test(m[0]));
        if (con.length >= 2) {
          let base = con[1][0];
          if (v.length >= 2) base = !base.includes('<w:spacing') ? base.replace('<w:pPr>', '<w:pPr><w:spacing w:before="0" w:after="0"/>') : base.replace(/<w:spacing [^>]*\/>/, '<w:spacing w:before="0" w:after="0"/>');
          const nuevos = v.map(t => setParagraph(base, t)).join('');
          let nuevo = box0.slice(0, con[1].index) + nuevos + box0.slice(con[1].index + con[1][0].length);
          nuevo = quitarVacios(nuevo, con[1].index);
          if (v.length >= 3) nuevo = capSz(nuevo, v.length === 3 ? 20 : 18);
          if (Math.max(...v.map(t => t.length)) > 70) nuevo = ajustar(nuevo, v, 529 + 14.4);
          return a + nuevo + c;
        }
        return all;
      }
      let box = setBox(box0, lines);
      if (campo === 'contrata' && lines.length > 3) box = reducir(box, lines);
      if (ANCHO[campo] !== undefined) box = ajustar(box, lines, ANCHO[campo]);
      return a + box + c;
    });
    if (i !== 56) throw new Error('La plantilla Word ha cambiado: se esperaban 28 cuadros y hay ' + (i / 2));
    zip.file('word/document.xml', xml2);
    return zip.generateAsync({type: 'uint8array', compression: 'DEFLATE'});
  }
  HE.docx = {generar, anchoTexto, lineasServicios};
})(typeof window !== 'undefined' ? window : globalThis);
