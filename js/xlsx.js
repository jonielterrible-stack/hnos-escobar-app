/* Rellena la plantilla Excel original editando su XML (idéntico al motor Python). */
(function (root) {
  const HE = root.HE = root.HE || {};
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const num = x => String(parseFloat(Number(x).toFixed(6)));
  const g = x => String(parseFloat(Number(x).toPrecision(6)));        // equivale a '%g'
  const cellRe = ref => new RegExp('<c r="' + ref + '"([^>]*?)(?:/>|>.*?</c>)', 's');
  const sinTipo = a => a.replace(/\s+t="[^"]*"/g, '');
  function reemplazar(xml, ref, fn) {
    const re = cellRe(ref); if (!re.test(xml)) throw new Error('Celda no encontrada en la plantilla: ' + ref);
    return xml.replace(re, (m, a) => fn(m, a));
  }
  const setText = (xml, ref, t) => reemplazar(xml, ref, (m, a) => '<c r="' + ref + '"' + sinTipo(a) + ' t="inlineStr"><is><t xml:space="preserve">' + esc(t) + '</t></is></c>');
  const setNumber = (xml, ref, v) => reemplazar(xml, ref, (m, a) => '<c r="' + ref + '"' + sinTipo(a) + '><v>' + num(v) + '</v></c>');
  const setCached = (xml, ref, v) => reemplazar(xml, ref, m => m.replace(/<v>.*?<\/v>/s, () => '<v>' + (typeof v === 'string' ? esc(v) : num(v)) + '</v>'));

  function calcular(lineas, ivaPct = 21, irpfPct = 0) {
    const base = lineas.reduce((s, l) => s + Number(l.unidades) * Number(l.precio), 0);
    const iva = base * ivaPct / 100;                                  // IVA sobre el importe final (suma de las líneas)
    const irpf = irpfPct ? Math.round(base * irpfPct) / 100 : 0;
    return {base, iva, irpf, total: base + iva - irpf};
  }
  /** d: cliente_nombre, cliente_direccion, cliente_poblacion, cliente_nif, fecha (texto), numero, lineas[], iva_pct, irpf_pct, comentarios, iban */
  async function generar(plantilla, d) {
    const lineas = d.lineas;
    if (lineas.length > 3) throw new Error('La plantilla tiene 3 filas de líneas; agrupa los servicios.');
    const ivaPct = Number(d.iva_pct === undefined ? 21 : d.iva_pct), irpfPct = Number(d.irpf_pct || 0);
    const {base, iva, irpf, total} = calcular(lineas, ivaPct, irpfPct);
    const z = await JSZip.loadAsync(plantilla);
    let s1 = await z.file('xl/worksheets/sheet1.xml').async('string'), s2 = await z.file('xl/worksheets/sheet2.xml').async('string'), wb = await z.file('xl/workbook.xml').async('string');
    const l1 = lineas[0];
    s2 = setText(s2, 'B1', d.cliente_nombre); s2 = setText(s2, 'B2', d.cliente_direccion); s2 = setText(s2, 'B3', d.cliente_poblacion); s2 = setText(s2, 'B4', d.cliente_nif);
    s2 = setNumber(s2, 'B5', l1.precio); s2 = setText(s2, 'B6', l1.descripcion); s2 = setText(s2, 'B7', d.fecha); s2 = setNumber(s2, 'B8', d.numero);
    s1 = setNumber(s1, 'C20', l1.unidades);
    lineas.slice(1).forEach((l, k) => { const i = 21 + k; s1 = setText(s1, 'A' + i, l.descripcion); s1 = setNumber(s1, 'C' + i, l.unidades); s1 = setNumber(s1, 'D' + i, l.precio); });
    if (irpf) s1 = setNumber(s1, 'E25', irpf);
    if (d.comentarios) s1 = setText(s1, 'D27', d.comentarios);
    if (d.iban) s1 = setText(s1, 'A28', d.iban);
    if (Math.abs(ivaPct - 21) > 1e-9) {
      if (!s1.includes('<f>E23*0.21</f>')) throw new Error('Fórmula del IVA no encontrada');
      s1 = s1.replace('<f>E23*0.21</f>', () => '<f>E23*' + g(ivaPct / 100) + '</f>'); s1 = setText(s1, 'D24', 'IVA (' + g(ivaPct) + '%)');
    }
    const q = lineas.map(l => Number(l.unidades) * Number(l.precio)).concat([0, 0]);
    s1 = setCached(s1, 'D8', d.fecha); s1 = setCached(s1, 'D11', d.numero); s1 = setCached(s1, 'A13', d.cliente_nombre); s1 = setCached(s1, 'A14', d.cliente_poblacion);
    s1 = setCached(s1, 'A15', d.cliente_direccion); s1 = setCached(s1, 'A16', d.cliente_nif); s1 = setCached(s1, 'A20', l1.descripcion); s1 = setCached(s1, 'D20', l1.precio);
    s1 = setCached(s1, 'E20', q[0]); s1 = setCached(s1, 'E21', q[1]); s1 = setCached(s1, 'E22', q[2]);
    s1 = setCached(s1, 'E23', base); s1 = setCached(s1, 'E24', iva); s1 = setCached(s1, 'E26', total);
    wb = wb.replace('<calcPr calcId="191029"/>', '<calcPr calcId="191029" fullCalcOnLoad="1"/>');
    z.file('xl/worksheets/sheet1.xml', s1); z.file('xl/worksheets/sheet2.xml', s2); z.file('xl/workbook.xml', wb);
    return z.generateAsync({type: 'uint8array', compression: 'DEFLATE'});
  }
  HE.xlsx = {generar, calcular};
})(typeof window !== 'undefined' ? window : globalThis);
