/* Contabilidad por trimestre (cifras orientativas: IVA por devengo, IRPF en estimación directa). */
(function (root) {
  const HE = root.HE = root.HE || {};
  const PLAZOS = {1: 'del 1 al 20 de abril', 2: 'del 1 al 20 de julio', 3: 'del 1 al 20 de octubre', 4: 'del 1 al 30 de enero (año siguiente)'};
  const tri = iso => Math.floor((parseInt(iso.slice(5, 7)) - 1) / 3) + 1;
  function tipoIva(d) { const v = d.datos && d.datos.iva_pct; if (v !== undefined && v !== null) return Number(v); return d.base ? Math.round(d.iva / d.base * 100) : 0; }

  function resumen(docs, gastos, anio, part) {
    anio = String(anio); const k = (part || 100) / 100;
    const fac = docs.filter(d => d.tipo === 'factura' && d.estado !== 'Anulado' && (d.fecha || '').slice(0, 4) === anio).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const gas = gastos.filter(g => (g.fecha || '').slice(0, 4) === anio).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const qs = {}; for (let q = 1; q <= 4; q++) qs[q] = {q, plazo: PLAZOS[q], n_fac: 0, base_ing: 0, iva_rep: 0, irpf_ret: 0, facturado: 0, cobrado: 0, pendiente: 0, n_gas: 0, base_gas: 0, iva_sop: 0, iva_ded: 0, gasto_irpf: 0, ret_prac: 0, gastado: 0, tipos: {}};
    const meses = {}; for (let m = 1; m <= 12; m++) meses[m] = {ing: 0, gas: 0};
    for (const d of fac) {
      const q = qs[tri(d.fecha)], m = parseInt(d.fecha.slice(5, 7));
      q.n_fac++; q.base_ing += d.base; q.iva_rep += d.iva; q.irpf_ret += d.irpf || 0; q.facturado += d.total;
      if (d.estado === 'Pagado') q.cobrado += d.total; else q.pendiente += d.total;
      const t = tipoIva(d); const r = q.tipos[t] = q.tipos[t] || {base: 0, cuota: 0}; r.base += d.base; r.cuota += d.iva; meses[m].ing += d.base;
    }
    for (const g of gas) {
      const q = qs[tri(g.fecha)], m = parseInt(g.fecha.slice(5, 7));
      const pi = (g.pct_iva_ded ?? 100) / 100, pg = (g.pct_gasto_ded ?? 100) / 100;
      q.n_gas++; q.base_gas += g.base; q.iva_sop += g.iva; q.iva_ded += g.iva * pi; q.gasto_irpf += (g.base + g.iva * (1 - pi)) * pg; q.ret_prac += g.retencion || 0; q.gastado += g.total; meses[m].gas += g.base;
    }
    let ingAc = 0, gasAc = 0, retAc = 0, previos = 0;
    for (let n = 1; n <= 4; n++) {
      const q = qs[n]; q.res_303 = q.iva_rep - q.iva_ded;
      ingAc += q.base_ing; gasAc += q.gasto_irpf; retAc += q.irpf_ret; q.rend_ac = ingAc - gasAc;
      const bruto = Math.max(0, q.rend_ac * 0.20 * k); q.res_130 = Math.max(0, bruto - retAc * k - previos); previos += q.res_130; q.beneficio = q.base_ing - q.base_gas;
    }
    const sum = f => [1, 2, 3, 4].reduce((s, n) => s + qs[n][f], 0);
    const tot = {base_ing: sum('base_ing'), iva_rep: sum('iva_rep'), irpf_ret: sum('irpf_ret'), facturado: sum('facturado'), cobrado: sum('cobrado'), pendiente: sum('pendiente'),
      base_gas: sum('base_gas'), iva_ded: sum('iva_ded'), gastado: sum('gastado'), res_303: sum('res_303'), res_130: previos, rend: ingAc - gasAc, ret_prac: sum('ret_prac')};
    tot.beneficio = tot.base_ing - tot.base_gas;
    return {q: qs, tot, meses, facturas: fac, gastos: gas};
  }

  /* ---- Excel mínimo para el gestor (sin librerías de Excel: se escribe el XML a mano) ---- */
  const col = i => String.fromCharCode(65 + i);
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function hoja(filas, anchos) {
    let r = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' +
      anchos.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>';
    filas.forEach((fila, ri) => {
      r += '<row r="' + (ri + 1) + '">';
      fila.forEach((c, ci) => {
        if (c === null || c === undefined || c === '') return; const ref = col(ci) + (ri + 1);
        if (typeof c === 'object' && c.f) r += '<c r="' + ref + '" s="' + (c.s || 0) + '"><f>' + x(c.f) + '</f></c>';
        else if (typeof c === 'object') r += typeof c.v === 'number' ? '<c r="' + ref + '" s="' + (c.s || 0) + '"><v>' + c.v + '</v></c>' : '<c r="' + ref + '" s="' + (c.s || 0) + '" t="inlineStr"><is><t xml:space="preserve">' + x(c.v) + '</t></is></c>';
        else if (typeof c === 'number') r += '<c r="' + ref + '" s="0"><v>' + c + '</v></c>';
        else r += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + x(c) + '</t></is></c>';
      });
      r += '</row>';
    });
    return r + '</sheetData></worksheet>';
  }
  async function exportarXlsx(R, anio, q) {
    const H = t => ({v: t, s: 1}), E = n => ({v: Math.round(n * 100) / 100, s: 2}), rango = q ? [q] : [1, 2, 3, 4];
    const resumenFilas = [[{v: 'Espectáculos Hnos Escobar – Resumen contable ' + anio + (q ? ' T' + q : ''), s: 3}], [], [H('Concepto')].concat(rango.map(n => H('T' + n)), [H('Total')])];
    [['Facturas emitidas (base)', 'base_ing'], ['IVA repercutido', 'iva_rep'], ['IRPF retenido por clientes', 'irpf_ret'], ['Total facturado', 'facturado'], ['Cobrado', 'cobrado'], ['Pendiente de cobro', 'pendiente'],
     ['Gastos (base)', 'base_gas'], ['IVA soportado deducible', 'iva_ded'], ['Retenciones practicadas (mod. 111)', 'ret_prac'], ['Beneficio (ingresos − gastos, sin IVA)', 'beneficio'],
     ['IVA a ingresar (+) / compensar (−) – mod. 303', 'res_303'], ['Pago fraccionado IRPF – mod. 130 (orientativo)', 'res_130']].forEach(([t, f]) => {
      const v = rango.map(n => R.q[n][f]); resumenFilas.push([t].concat(v.map(E), [E(v.reduce((a, b) => a + b, 0))]));
    });
    const fac = R.facturas.filter(d => !q || HE.u.trimestre(d.fecha) === q), gas = R.gastos.filter(g => !q || HE.u.trimestre(g.fecha) === q);
    const ff = [['Fecha', 'Nº', 'Cliente', 'NIF', 'Base', 'IVA', 'IRPF', 'Total', 'Estado'].map(H)];
    fac.forEach(d => ff.push([d.fecha, d.anio + '-' + String(d.numero).padStart(3, '0'), d.cliente_nombre, d.cliente_nif, E(d.base), E(d.iva), E(d.irpf || 0), E(d.total), d.estado]));
    if (fac.length) ff.push(['', '', '', {v: 'TOTAL', s: 1}].concat(['E', 'F', 'G', 'H'].map(c => ({f: 'SUM(' + c + '2:' + c + (fac.length + 1) + ')', s: 2}))));
    const gg = [['Fecha', 'Proveedor', 'NIF', 'Nº factura', 'Concepto', 'Categoría', 'Base', 'IVA', 'Retención', 'Total', '% IVA deducible', '% gasto deducible'].map(H)];
    gas.forEach(g => gg.push([g.fecha, g.proveedor, g.nif, g.num_factura, g.concepto, g.categoria, E(g.base), E(g.iva), E(g.retencion || 0), E(g.total), g.pct_iva_ded ?? 100, g.pct_gasto_ded ?? 100]));
    if (gas.length) gg.push(['', '', '', '', '', {v: 'TOTAL', s: 1}].concat(['G', 'H', 'I', 'J'].map(c => ({f: 'SUM(' + c + '2:' + c + (gas.length + 1) + ')', s: 2}))));
    const nombres = ['Resumen', 'Facturas emitidas', 'Gastos'], hojas = [hoja(resumenFilas, [52, 16, 16, 16, 16, 16]), hoja(ff, [12, 12, 34, 14, 14, 14, 14, 14, 12]), hoja(gg, [12, 26, 14, 14, 28, 30, 12, 12, 12, 12, 16, 18])];
    const z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + hojas.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + nombres.map((n, i) => '<sheet name="' + n + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>');
    z.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + hojas.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    z.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00&quot; €&quot;"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B5CAB"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" fontId="2" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    hojas.forEach((h, i) => z.file('xl/worksheets/sheet' + (i + 1) + '.xml', h));
    return z.generateAsync({type: 'uint8array', compression: 'DEFLATE'});
  }
  HE.contab = {resumen, exportarXlsx, PLAZOS, tri};
})(typeof window !== 'undefined' ? window : globalThis);
