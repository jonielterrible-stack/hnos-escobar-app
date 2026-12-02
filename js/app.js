/* Espectáculos Hnos Escobar – app estática (HTML+JS). Datos en Firestore (o modo local), PDFs en el navegador. */
(function () {
  const U = HE.u, {esc, eur, eurC, num, MESES} = U;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const AJ_DEF = {firma_lugar: 'PEPINO (TOLEDO )', pago: 'Transferencia bancaria', iva: '21', irpf: '15', participacion: '100', inicio_contrato: '1', inicio_factura: '1', fuente_pdf: 'helvetica'};
  const CATEGORIAS = ['Artistas / colaboradores', 'Personal', 'Alquiler de local / almacén', 'Suministros (luz, agua, internet, móvil)', 'Combustible', 'Vehículo (mantenimiento, seguro, peajes)', 'Material y atracciones', 'Reparaciones', 'Publicidad y web', 'Seguros', 'Gestoría y asesoría', 'Cuota de autónomos / seguridad social', 'Impuestos y tasas', 'Otros'];
  const MIME = {docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf', zip: 'application/zip'};
  let DB, AJ = Object.assign({}, AJ_DEF); const app = $('#app');
  const p2 = n => String(n).padStart(2, '0');
  const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const sel = (v, o) => v === o ? 'selected' : '';

  /* ---------- utilidades de interfaz ---------- */
  const cargando = on => $('#cargando').classList.toggle('on', on);
  async function busy(fn) { cargando(true); try { return await fn(); } finally { cargando(false); } }
  function flash(msg, ok) { const d = document.createElement('div'); d.className = ok ? 'ok' : 'flash'; d.textContent = msg; app.prepend(d); window.scrollTo(0, 0); setTimeout(() => d.remove(), 9000); }
  const asset = async url => new Uint8Array(await (await fetch(url)).arrayBuffer());
  function etiquetar() {
    $$('.card table').forEach(t => {
      const th = $$('tr:first-child th', t); if (th.length < 4 || t.classList.contains('rt')) return; t.classList.add('rt');
      $$('tr', t).forEach(r => [...r.children].forEach((c, i) => { if (c.tagName === 'TD' && th[i]) { c.setAttribute('data-label', th[i].textContent); c.innerHTML = '<span class="v">' + c.innerHTML + '</span>'; } }));
    });
  }
  const menu = $('#menu'), burger = $('#burger');
  burger.onclick = () => { const o = menu.classList.toggle('on'); burger.textContent = o ? '✕' : '☰'; burger.setAttribute('aria-expanded', o); };
  document.addEventListener('click', e => { if (!menu.contains(e.target) && !burger.contains(e.target)) { menu.classList.remove('on'); burger.textContent = '☰'; } });
  menu.addEventListener('click', () => { menu.classList.remove('on'); burger.textContent = '☰'; });
  $('#modal').onclick = () => $('#modal').classList.remove('on');

  /* ---------- datos ---------- */
  async function cargarAjustes() { AJ = Object.assign({}, AJ_DEF, (await DB.get('ajustes', 'config')) || {}); }
  async function sembrar() {
    if (!(await DB.list('cuentas')).length) await DB.put('cuentas', {alias: 'Cuenta principal', banco: '', iban: 'ES6430810138655000272019', predeterminada: true});
    if (!(await DB.list('servicios')).length) for (const [n, p, u] of [['Castillo hinchable', 150, 'unidad'], ['Toro mecánico', 500, 'servicio'], ['Tren turístico', 500, 'servicio'], ['Parque infantil', 400, 'servicio'], ['Discoteca móvil / DJ', 600, 'servicio'], ['Animación infantil', 200, 'hora'], ['Orquesta', 2500, 'actuación'], ['Equipo de sonido', 150, 'servicio'], ['Transporte y desplazamiento', 60, 'servicio']])
      await DB.put('servicios', {nombre: n, precio: p, unidad: u, iva: 21, descripcion: '', observaciones: ''});
  }
  const cuentasOrd = async () => (await DB.list('cuentas')).sort((a, b) => (b.predeterminada ? 1 : 0) - (a.predeterminada ? 1 : 0) || a.alias.localeCompare(b.alias));
  const docsOrd = async () => (await DB.list('documentos')).sort((a, b) => (b.creado || 0) - (a.creado || 0));
  async function sugerido(tipo, anio) { const n = await DB.siguienteNumero(tipo, anio); return n === null ? num(AJ['inicio_' + tipo], 1) : n; }

  /* ---------- generación de archivos ---------- */
  async function fuentesPdf() {
    if (AJ.fuente_pdf !== 'carlito') return null;
    try {
      if (!window.fontkit) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      return {R: await asset('/assets/fonts/Carlito-Regular.ttf'), B: await asset('/assets/fonts/Carlito-Bold.ttf'), I: await asset('/assets/fonts/Carlito-Italic.ttf'), BI: await asset('/assets/fonts/Carlito-BoldItalic.ttf')};
    } catch (e) { console.warn('Sin Carlito, uso Helvetica', e); return null; }
  }
  function datosContrato(doc) {
    const D = doc.datos, ev = D.evento, cd = D.cliente, f = new Date(D.fecha_doc + 'T00:00:00'), up = s => String(s || '').toUpperCase();
    const pago = (ev.pago || '').trim(), ib = U.iban(D.cuenta && D.cuenta.iban);
    const clausulas = [(ev.clausulas || '').trim(), pago ? 'FORMA DE PAGO ' + pago.toUpperCase() : '', (ib && /transfer/i.test(pago)) ? 'IBAN: ' + ib : ''].filter(Boolean);
    return {firma_lugar: D.firma_lugar || 'PEPINO (TOLEDO )', firma_dia: String(f.getDate()), firma_mes: MESES[f.getMonth()], firma_mes_full: MESES[f.getMonth()], firma_anio: String(f.getFullYear()),
      cli_nombre: up(cd.nombre), cli_cif: cd.nif, cli_domicilio: up(cd.direccion), cli_localidad: up(cd.localidad), cli_provincia: up(cd.provincia), cli_cp: cd.cp,
      poblacion: up(ev.poblacion), lugar: up(ev.lugar), fecha: ev.fecha, horario: ev.horario, duracion: ev.duracion || '1 DIA', servicios: D.lineas.map(l => l.descripcion),
      retribucion: eurC(doc.base), iva: eurC(doc.iva), total: eurC(doc.base + doc.iva), clausulas, titulo: doc.evento};
  }
  function datosFactura(doc) {
    const D = doc.datos, cd = D.cliente, f = new Date(D.fecha_doc + 'T00:00:00'), ev = D.evento; let lineas = D.lineas;
    if (lineas.length > 3) lineas = [{descripcion: lineas.map(l => l.descripcion).join(' + ') + (ev.fecha ? ' ' + ev.fecha : ''), unidades: 1, precio: doc.base}];   // la plantilla tiene 3 filas
    return {cliente_nombre: String(cd.nombre).toUpperCase(), cliente_direccion: String(cd.direccion || '').toUpperCase(),
      cliente_poblacion: (cd.cp + ' ' + cd.localidad + (cd.provincia ? ', ' + cd.provincia : '')).trim().toUpperCase(), cliente_nif: cd.nif || '',
      fecha: p2(f.getDate()) + '/' + p2(f.getMonth() + 1) + '/' + f.getFullYear(), numero: doc.numero, iban: String(D.cuenta && D.cuenta.iban || '').replace(/\s+/g, '').toUpperCase(),
      lineas, iva_pct: D.iva_pct, irpf_pct: D.irpf_pct, comentarios: D.f_coment || '', titulo: doc.evento};
  }
  const nombreDe = doc => U.nombreArchivo(doc.tipo === 'contrato' ? 'Contrato' : 'Factura', doc.anio, doc.numero, doc.evento);
  async function archivo(doc, fmt) {
    const nombre = nombreDe(doc) + '.' + fmt;
    if (doc.tipo === 'contrato') {
      const d = datosContrato(doc);
      if (fmt === 'docx') return {nombre, bytes: await HE.docx.generar(await asset('/assets/templates/CONTRATO_MAESTRO.docx'), d)};
      return {nombre, bytes: await HE.pdf.contrato(d, {logoMano: await asset('/assets/img/logo_mano.jpg'), firma: await asset('/assets/img/firma_contrato.jpg'), clausulas: await (await fetch('/assets/clausulas_lineas.json')).json(), fuentes: await fuentesPdf()})};
    }
    const d = datosFactura(doc);
    if (fmt === 'xlsx') return {nombre, bytes: await HE.xlsx.generar(await asset('/assets/templates/FACTURA_MAESTRA.xlsx'), d)};
    return {nombre, bytes: await HE.pdf.factura(d, {logo: await asset('/assets/img/factura_logo.jpg'), firma: await asset('/assets/img/factura_firma.jpg'), fuentes: await fuentesPdf()})};
  }
  async function descargarDoc(id, fmt) {
    await busy(async () => { const doc = await DB.get('documentos', id); if (!doc || !doc.datos || !doc.datos.cliente) throw new Error('Este documento no tiene datos para regenerar el archivo'); const a = await archivo(doc, fmt); U.descargar(a.nombre, a.bytes, MIME[fmt]); });
  }
  async function descargarGrupo(grupo) {
    await busy(async () => {
      const docs = (await DB.list('documentos')).filter(d => d.grupo === grupo), z = new JSZip(); let nom = 'Documentos';
      for (const d of docs) { for (const fmt of d.tipo === 'contrato' ? ['docx', 'pdf'] : ['xlsx', 'pdf']) { const a = await archivo(d, fmt); z.file(a.nombre, a.bytes); } nom = d.evento || nom; }
      U.descargar(U.nombreArchivo('Documentos', new Date().getFullYear(), 0, nom).replace(/ \d{4}-000/, '') + '.zip', await z.generateAsync({type: 'uint8array', compression: 'DEFLATE'}), MIME.zip);
    });
  }
  const botones = d => d.datos && d.datos.cliente && !d.datos.manual
    ? (d.tipo === 'contrato' ? '<button class="lnk" data-act="dl" data-id="' + d.id + '" data-fmt="docx">Word</button> · ' : '<button class="lnk" data-act="dl" data-id="' + d.id + '" data-fmt="xlsx">Excel</button> · ') + '<button class="lnk" data-act="dl" data-id="' + d.id + '" data-fmt="pdf">PDF</button>'
    : '<small>sin archivo</small>';

  /* ---------- vistas ---------- */
  const filasDocs = docs => docs.map(r => '<tr><td><span class="tag">' + r.tipo + '</span></td><td>' + r.anio + '-' + String(r.numero).padStart(3, '0') + '</td><td>' + esc(r.cliente_nombre) + '<br><small>' + esc(r.evento) + '</small></td><td>' + r.fecha + '</td><td>' + eur(r.total) + '</td><td>' + botones(r) + '</td></tr>').join('');

  async function vInicio() {
    const docs = await docsOrd(), n = (await DB.list('clientes')).length;
    return '<h1>Panel principal</h1><div class="big-btns"><a class="btn big" href="#/nuevo">➕ Nuevo contrato + factura</a><a class="btn big s" href="#/clientes">👥 Clientes (' + n + ')</a><a class="btn big s" href="#/historial">🗂 Historial</a></div>' +
      '<div class="card" style="margin-top:14px"><b>Últimos documentos</b><table><tr><th>Tipo</th><th>Nº</th><th>Cliente</th><th>Fecha</th><th>Total</th><th></th></tr>' + filasDocs(docs.slice(0, 8)) + '</table></div>';
  }

  async function vClientes(q) {
    const todos = (await DB.list('clientes')).sort((a, b) => a.nombre.localeCompare(b.nombre)), t = (q.q || '').toLowerCase();
    const rows = todos.filter(c => !t || (c.nombre + ' ' + (c.nif || '')).toLowerCase().includes(t)), ed = q.editar ? todos.find(c => c.id === q.editar) : null, v = k => esc(ed ? ed[k] || '' : '');
    return '<h1>Clientes guardados</h1><form class="card" data-form="cliente"><input type="hidden" name="id" value="' + (ed ? ed.id : '') + '"><div class="g">' +
      [['nombre', 'Nombre / razón social', 1], ['nif', 'DNI / CIF'], ['direccion', 'Dirección'], ['cp', 'C.P.'], ['localidad', 'Localidad'], ['provincia', 'Provincia'], ['telefono', 'Teléfono'], ['email', 'Email']]
        .map(([k, l, r]) => '<div><label>' + l + '</label><input name="' + k + '" ' + (r ? 'required ' : '') + 'value="' + v(k) + '"></div>').join('') + '</div><p><button class="btn">Guardar cliente</button></p></form>' +
      '<form class="card" data-form="buscar"><input name="q" placeholder="Buscar por nombre o DNI/CIF" value="' + esc(q.q || '') + '"></form>' +
      '<div class="card"><table><tr><th>Nombre</th><th>NIF</th><th>Localidad</th><th></th></tr>' + rows.map(c => '<tr><td>' + esc(c.nombre) + '</td><td>' + esc(c.nif) + '</td><td>' + esc(c.localidad) + '</td><td><a href="#/clientes?editar=' + c.id + '">Editar</a></td></tr>').join('') + '</table></div>';
  }

  async function vTarifas(q) {
    const rows = (await DB.list('servicios')).sort((a, b) => a.nombre.localeCompare(b.nombre)), ed = q.editar ? rows.find(s => s.id === q.editar) : null, v = k => esc(ed ? ed[k] ?? '' : '');
    return '<h1>Configuración de tarifas</h1><form class="card" data-form="servicio"><input type="hidden" name="id" value="' + (ed ? ed.id : '') + '"><div class="g">' +
      '<div><label>Nombre</label><input name="nombre" required value="' + v('nombre') + '"></div><div><label>Precio (€)</label><input name="precio" inputmode="decimal" value="' + v('precio') + '"></div>' +
      '<div><label>Unidad de facturación</label><input name="unidad" placeholder="servicio, hora, día…" value="' + v('unidad') + '"></div><div><label>IVA %</label><input name="iva" value="' + (ed ? v('iva') : 21) + '"></div>' +
      '<div><label>Descripción</label><input name="descripcion" value="' + v('descripcion') + '"></div><div><label>Observaciones</label><input name="observaciones" value="' + v('observaciones') + '"></div></div><p><button class="btn">Guardar servicio</button></p></form>' +
      '<div class="card"><table><tr><th>Servicio</th><th>Precio</th><th>Unidad</th><th>IVA</th><th></th></tr>' + rows.map(s => '<tr><td>' + esc(s.nombre) + '</td><td>' + eur(s.precio) + '</td><td>' + esc(s.unidad) + '</td><td>' + s.iva + '%</td><td><a href="#/tarifas?editar=' + s.id + '">Editar</a> · <button class="lnk r" data-act="del-servicio" data-id="' + s.id + '">Eliminar</button></td></tr>').join('') + '</table></div>';
  }

  async function vNuevo(q) {
    const [cl, sv, cu] = [(await DB.list('clientes')).sort((a, b) => a.nombre.localeCompare(b.nombre)), (await DB.list('servicios')).sort((a, b) => a.nombre.localeCompare(b.nombre)), await cuentasOrd()];
    const prevDoc = q.desde ? await DB.get('documentos', q.desde) : null, P = prevDoc && prevDoc.datos && prevDoc.datos.cliente ? prevDoc.datos : null, ev = P ? P.evento : {}, y = new Date().getFullYear();
    const nCon = await sugerido('contrato', y), nFac = await sugerido('factura', y), pv = (k, d = '') => esc(ev[k] ?? d);
    app._nuevo = {sv, cl, P};
    return '<h1>Nuevo contrato y factura</h1><form data-form="generar" id="f">' +
      '<div class="card"><b>1 · Cliente</b><label>Cliente guardado</label><select id="selcli" name="cliente_id"><option value="">— Cliente nuevo —</option>' + cl.map(c => '<option value="' + c.id + '" ' + (P && P.cliente_id === c.id ? 'selected' : '') + '>' + esc(c.nombre) + ' (' + esc(c.nif) + ')</option>').join('') + '</select><div class="g">' +
      [['nombre', 'Nombre / razón social'], ['nif', 'DNI / CIF (sale en contrato y factura)'], ['direccion', 'Dirección'], ['cp', 'C.P.'], ['localidad', 'Localidad'], ['provincia', 'Provincia'], ['telefono', 'Teléfono'], ['email', 'Email']]
        .map(([k, l]) => '<div><label>' + l + '</label><input name="c_' + k + '" id="c_' + k + '" ' + (k === 'nif' || k === 'nombre' ? 'required' : '') + ' value="' + esc(P ? P.cliente[k] || '' : '') + '"></div>').join('') + '</div></div>' +
      '<div class="card"><b>2 · Evento</b><div class="g"><div><label>Nombre del evento</label><input name="ev_nombre" value="' + pv('nombre') + '"></div><div><label>Población (ej. ALARCON ( CUENCA ))</label><input name="ev_poblacion" value="' + pv('poblacion') + '"></div>' +
      '<div><label>Lugar de actuación</label><input name="ev_lugar" value="' + pv('lugar') + '"></div><div><label>Fecha (texto del contrato)</label><input name="ev_fecha" placeholder="12 De SEPTIEMBRE" value="' + pv('fecha') + '"></div>' +
      '<div><label>Horario</label><input name="ev_horario" placeholder="Parque Infantil : 10:00 a 14:00" value="' + pv('horario') + '"></div><div><label>Duración</label><input name="ev_duracion" placeholder="1 DIA" value="' + pv('duracion') + '"></div>' +
      '<div><label>Forma de pago</label><input name="ev_pago" value="' + esc(ev.pago ?? AJ.pago) + '"></div><div><label>Lugar de firma</label><input name="firma_lugar" value="' + esc(P ? P.firma_lugar : AJ.firma_lugar) + '"></div></div>' +
      '<label>Cláusulas adicionales / condiciones especiales</label><textarea name="ev_clausulas" rows="2">' + pv('clausulas') + '</textarea></div>' +
      '<div class="card"><b>3 · Servicios y precios</b><p style="font-size:13px;color:#52606d">Elige del catálogo (el precio se rellena solo) y modifícalo si hace falta: no cambia la tarifa general.</p><div id="lineas"></div>' +
      '<button type="button" class="btn s" data-act="add-linea">+ Añadir servicio</button><div class="g" style="margin-top:12px"><div><label>IVA %</label><input name="iva_pct" id="iva" value="' + (P ? P.iva_pct : esc(AJ.iva)) + '"></div>' +
      '<div><label><input type="checkbox" name="usar_irpf" id="uirpf" style="width:auto" ' + (P && P.irpf_pct ? 'checked' : '') + '> Aplicar IRPF</label><input name="irpf_pct" id="irpf" value="' + (P && P.irpf_pct ? P.irpf_pct : esc(AJ.irpf)) + '"></div></div><div class="tot" id="tot"></div></div>' +
      '<div class="card"><b>4 · Documentos</b><div class="g"><div><label>Nombre del documento (para los archivos y el historial)</label><input name="nombre_doc" placeholder="Ej.: Fiesta Pepino 5 enero" value="' + esc(P ? P.nombre_doc || '' : '') + '"></div>' +
      '<div><label>Cuenta bancaria</label><select name="cuenta_id">' + cu.map(c => '<option value="' + c.id + '" ' + (P && P.cuenta && P.cuenta.id === c.id ? 'selected' : (!P && c.predeterminada ? 'selected' : '')) + '>' + esc(c.alias) + (c.banco ? ' · ' + esc(c.banco) : '') + ' · …' + esc(c.iban.slice(-4)) + '</option>').join('') + '</select></div>' +
      '<div><label>Fecha del documento</label><input type="date" name="fecha_doc" value="' + hoy() + '"></div><div><label>Nº contrato</label><input name="num_contrato" data-auto="' + nCon + '" value="' + nCon + '"></div><div><label>Nº factura</label><input name="num_factura" data-auto="' + nFac + '" value="' + nFac + '"></div></div>' +
      '<label>Comentarios en la factura (opcional)</label><input name="f_coment" value="' + esc(P ? P.f_coment || '' : '') + '"><p><label style="display:inline"><input type="checkbox" name="hacer_contrato" checked style="width:auto"> Contrato</label> &nbsp; <label style="display:inline"><input type="checkbox" name="hacer_factura" checked style="width:auto"> Factura</label></p>' +
      '<button class="btn big">GENERAR</button></div></form><datalist id="dl">' + sv.map(s => '<option value="' + esc(s.nombre) + '">').join('') + '</datalist>';
  }
  function initNuevo() {
    const {sv, cl, P} = app._nuevo, f = $('#f'), selc = $('#selcli');
    selc.onchange = () => { const c = cl.find(x => x.id === selc.value) || {}; ['nombre', 'nif', 'direccion', 'cp', 'localidad', 'provincia', 'telefono', 'email'].forEach(k => $('#c_' + k).value = c[k] || ''); };
    const calc = () => {
      let b = 0; $$('#lineas .row').forEach(r => { b += num(r.children[1].value) * num(r.children[2].value); });
      const iv = b * num($('#iva').value) / 100, ir = $('#uirpf').checked ? b * num($('#irpf').value) / 100 : 0;
      $('#tot').innerHTML = 'Base ' + eur(b) + ' · IVA ' + eur(iv) + (ir ? ' · IRPF −' + eur(ir) : '') + '<br>Total contrato ' + eur(b + iv) + ' · <b>Total factura ' + eur(b + iv - ir) + '</b>';
    };
    app._add = (d, u, p) => {
      const r = document.createElement('div'); r.className = 'row';
      r.innerHTML = '<input name="l_desc" list="dl" placeholder="Servicio"><input name="l_uds" value="' + (u || 1) + '"><input name="l_precio" placeholder="Precio €" value="' + (p ?? '') + '"><button type="button" class="btn s" data-act="del-linea">✕</button>';
      r.children[0].value = d || '';
      r.children[0].oninput = e => { const s = sv.find(x => x.nombre === e.target.value); if (s) { r.children[2].value = s.precio; calc(); } };
      r.children[1].oninput = r.children[2].oninput = calc; $('#lineas').appendChild(r); calc();
    };
    app._calc = calc; ['iva', 'irpf'].forEach(i => $('#' + i).oninput = calc); $('#uirpf').onchange = calc;
    $$('input[data-auto]', f).forEach(i => i.oninput = () => { i.dataset.edit = '1'; });
    if (P) P.lineas.forEach(l => app._add(l.descripcion, l.unidades, l.precio)); else app._add();
  }

  async function generar(form) {
    const f = new FormData(form), g = k => (f.get(k) || '').toString().trim();
    const cd = {}; ['nombre', 'nif', 'direccion', 'cp', 'localidad', 'provincia', 'telefono', 'email'].forEach(k => cd[k] = g('c_' + k));
    if (!cd.nombre) return flash('Falta el nombre del cliente');
    const descs = f.getAll('l_desc'), uds = f.getAll('l_uds'), pre = f.getAll('l_precio'); const lineas = [];
    descs.forEach((d, i) => { if (d.trim()) lineas.push({descripcion: d.trim(), unidades: num(uds[i], 1), precio: num(pre[i])}); });
    if (!lineas.length) return flash('Añade al menos un servicio');
    if (!f.get('hacer_contrato') && !f.get('hacer_factura')) return flash('Marca contrato, factura o ambos');
    const ivaPct = num(g('iva_pct'), 21), irpfPct = f.get('usar_irpf') ? num(g('irpf_pct')) : 0, c = HE.xlsx.calcular(lineas, ivaPct, irpfPct);
    const fechaDoc = g('fecha_doc'), anio = parseInt(fechaDoc.slice(0, 4)), ev = {}; ['nombre', 'poblacion', 'lugar', 'fecha', 'horario', 'duracion', 'clausulas', 'pago'].forEach(k => ev[k] = g('ev_' + k));
    const cuenta = (await cuentasOrd()).find(x => x.id === g('cuenta_id')) || (await cuentasOrd())[0];
    const nombreDoc = g('nombre_doc') || (cd.nombre + ' ' + ev.fecha).trim(), grupo = Date.now().toString(36);
    await busy(async () => {
      let prev = g('cliente_id'); if (!prev && cd.nif) { const ex = (await DB.list('clientes')).find(c => (c.nif || '').toLowerCase() === cd.nif.toLowerCase()); if (ex) prev = ex.id; }   // no duplicar clientes con el mismo DNI/CIF
      const cli = await DB.put('clientes', Object.assign({id: prev || undefined}, cd));
      const datos = {cliente: cd, cliente_id: cli.id, lineas, iva_pct: ivaPct, irpf_pct: irpfPct, evento: ev, nombre_doc: g('nombre_doc'), cuenta: {id: cuenta.id, alias: cuenta.alias, iban: cuenta.iban},
        fecha_doc: fechaDoc, firma_lugar: g('firma_lugar'), f_coment: g('f_coment')};
      const pedido = k => { const i = form.elements[k]; return i && i.dataset.edit ? parseInt(i.value) : null; };
      try {
        for (const tipo of ['contrato', 'factura']) {
          if (!f.get('hacer_' + tipo)) continue;
          await DB.guardarDocumento({tipo, anio, cliente_id: cli.id, cliente_nombre: cd.nombre, cliente_nif: cd.nif, fecha: fechaDoc, evento: nombreDoc, base: c.base, iva: c.iva, irpf: tipo === 'factura' ? c.irpf : 0,
            total: tipo === 'factura' ? c.total : c.base + c.iva, estado: 'Emitido', datos, grupo, creado: Date.now()}, pedido('num_' + tipo), num(AJ['inicio_' + tipo], 1));
        }
      } catch (e) { if (e.message === 'DUPLICADO') return flash('Ese número ya existe: la numeración no se puede duplicar. Deja el campo con el número sugerido.'); throw e; }
      location.hash = '#/historial?grupo=' + grupo + '&ok=1';
    });
  }

  async function vHistorial(q) {
    const t = (q.q || '').toLowerCase(); let docs = await docsOrd();
    if (q.tipo) docs = docs.filter(d => d.tipo === q.tipo); if (q.grupo) docs = docs.filter(d => d.grupo === q.grupo);
    if (t) docs = docs.filter(d => [d.cliente_nombre, d.cliente_nif, d.fecha, String(d.numero), d.evento].join(' ').toLowerCase().includes(t));
    const ok = q.ok && docs.length ? '<div class="ok"><b>✅ Documentos creados.</b> Descárgalos con un toque (los archivos llevan el nombre que elegiste):<br>' +
      docs.map(d => '<span style="display:inline-block;margin-top:6px"><b>' + d.tipo + ' ' + d.anio + '-' + String(d.numero).padStart(3, '0') + ':</b> ' + botones(d) + '</span>').join('<br>') +
      '<br><button class="btn sm" data-act="zip" data-grupo="' + q.grupo + '">⬇ Todo en un ZIP</button></div>' : '';
    return '<h1>Historial</h1>' + ok + '<form class="card g" data-form="buscar-hist"><div><input name="q" placeholder="Cliente, DNI/CIF, fecha, nº o nombre" value="' + esc(q.q || '') + '"></div><div><select name="tipo"><option value="">Contratos y facturas</option><option value="contrato" ' + sel(q.tipo, 'contrato') + '>Contratos</option><option value="factura" ' + sel(q.tipo, 'factura') + '>Facturas</option></select></div><div><button class="btn">Buscar</button></div></form>' +
      '<div class="card"><table><tr><th>Tipo</th><th>Nº</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Descargar</th></tr>' +
      docs.map(r => '<tr><td><span class="tag">' + r.tipo + '</span></td><td>' + r.anio + '-' + String(r.numero).padStart(3, '0') + '</td><td>' + esc(r.cliente_nombre) + '<br><small>' + esc(r.evento) + ' · ' + esc(r.cliente_nif) + '</small></td><td>' + r.fecha + '</td><td>' + eur(r.total) + '</td>' +
        '<td><select data-estado="' + r.id + '">' + ['Emitido', 'Enviado', 'Firmado', 'Pagado', 'Anulado'].map(e => '<option ' + sel(r.estado, e) + '>' + e + '</option>').join('') + '</select></td><td>' + botones(r) + (r.tipo === 'contrato' && r.datos && r.datos.cliente ? '<br><a href="#/nuevo?desde=' + r.id + '">Reutilizar</a>' : '') + '</td></tr>').join('') + '</table></div>';
  }

  async function vGastos(q) {
    const todos = (await DB.list('gastos')).sort((a, b) => b.fecha.localeCompare(a.fecha)), t = (q.q || '').toLowerCase();
    const rows = todos.filter(g => (!q.anio || g.fecha.slice(0, 4) === q.anio) && (!t || [g.proveedor, g.concepto, g.nif, g.num_factura].join(' ').toLowerCase().includes(t))), ed = q.editar ? todos.find(g => g.id === q.editar) : null, v = k => esc(ed ? ed[k] ?? '' : '');
    const tot = rows.reduce((a, g) => ({base: a.base + g.base, iva: a.iva + g.iva, total: a.total + g.total}), {base: 0, iva: 0, total: 0});
    return '<h1>Gastos</h1><form class="card" data-form="gasto"><input type="hidden" name="id" value="' + (ed ? ed.id : '') + '"><input type="hidden" name="archivo_actual" value="' + v('archivo') + '"><b>' + (ed ? 'Editar gasto' : 'Nuevo gasto') + '</b><div class="g">' +
      '<div><label>Fecha</label><input type="date" name="fecha" required value="' + (ed ? ed.fecha : hoy()) + '"></div><div><label>Proveedor</label><input name="proveedor" required value="' + v('proveedor') + '"></div><div><label>NIF proveedor</label><input name="nif" value="' + v('nif') + '"></div>' +
      '<div><label>Nº factura / ticket</label><input name="num_factura" value="' + v('num_factura') + '"></div><div><label>Concepto</label><input name="concepto" value="' + v('concepto') + '"></div>' +
      '<div><label>Categoría</label><select name="categoria">' + CATEGORIAS.map(c => '<option ' + sel(ed && ed.categoria, c) + '>' + c + '</option>').join('') + '</select></div><div><label>Importe (€)</label><input name="importe" required inputmode="decimal" value="' + v('base') + '"></div>' +
      '<div><label>IVA %</label><select name="iva_pct">' + [21, 10, 4, 0].map(x => '<option ' + (ed && ed.iva_pct === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div><div><label>Retención IRPF % (si aplica)</label><input name="ret_pct" value="0"></div>' +
      '<div><label>% IVA deducible</label><input name="pct_iva_ded" value="' + (ed ? ed.pct_iva_ded : 100) + '"></div><div><label>% gasto deducible</label><input name="pct_gasto_ded" value="' + (ed ? ed.pct_gasto_ded : 100) + '"></div>' +
      '<div><label>Justificante (foto)</label><input type="file" name="archivo" accept="image/*"></div></div><p><label style="display:inline"><input type="checkbox" name="incluye_iva" style="width:auto"> El importe ya incluye IVA</label> &nbsp; <label style="display:inline"><input type="checkbox" name="pagado" checked style="width:auto"> Pagado</label></p>' +
      '<label>Notas</label><input name="notas" value="' + v('notas') + '"><p><button class="btn">Guardar gasto</button> ' + (ed ? '<a class="btn s" href="#/gastos">Cancelar</a>' : '') + '</p><small>Al editar, el importe mostrado es la base; marca «incluye IVA» solo si vas a escribir el total con IVA.</small></form>' +
      '<form class="card g" data-form="buscar-gastos"><div><input name="q" placeholder="Proveedor, concepto, NIF…" value="' + esc(q.q || '') + '"></div><div><input name="anio" placeholder="Año" value="' + esc(q.anio || '') + '"></div><div><button class="btn s">Filtrar</button></div></form>' +
      '<div class="card"><table><tr><th>Fecha</th><th>Proveedor</th><th>Concepto</th><th>Base</th><th>IVA</th><th>Total</th><th></th></tr>' +
      rows.map(g => '<tr><td>' + g.fecha + '</td><td>' + esc(g.proveedor) + '<br><small>' + esc(g.categoria) + '</small></td><td>' + esc(g.concepto) + '</td><td>' + eur(g.base) + '</td><td>' + eur(g.iva) + '</td><td>' + eur(g.total) + '</td><td><a href="#/gastos?editar=' + g.id + '">Editar</a>' + (g.archivo ? ' · <button class="lnk" data-act="ver-just" data-id="' + g.archivo + '">Justificante</button>' : '') + ' · <button class="lnk r" data-act="del-gasto" data-id="' + g.id + '">Eliminar</button></td></tr>').join('') +
      '<tr><td colspan="3"><b>Total</b></td><td><b>' + eur(tot.base) + '</b></td><td><b>' + eur(tot.iva) + '</b></td><td><b>' + eur(tot.total) + '</b></td><td></td></tr></table></div>';
  }
  async function guardarGasto(form) {
    const f = new FormData(form), g = k => (f.get(k) || '').toString().trim(), ivp = num(g('iva_pct'), 21), imp = num(g('importe'));
    let base = f.get('incluye_iva') ? imp / (1 + ivp / 100) : imp; base = Math.round(base * 100) / 100; const iva = Math.round(base * ivp) / 100, ret = Math.round(base * num(g('ret_pct'))) / 100;
    await busy(async () => {
      let archivo = g('archivo_actual'); const file = f.get('archivo');
      if (file && file.size) { const j = await DB.put('justificantes', {id: archivo || undefined, data: await U.reducirImagen(file)}); archivo = j.id; }
      await DB.put('gastos', {id: g('id') || undefined, fecha: g('fecha'), proveedor: g('proveedor'), nif: g('nif'), num_factura: g('num_factura'), concepto: g('concepto'), categoria: g('categoria'), base, iva_pct: ivp, iva, retencion: ret,
        total: Math.round((base + iva - ret) * 100) / 100, pct_iva_ded: num(g('pct_iva_ded'), 100), pct_gasto_ded: num(g('pct_gasto_ded'), 100), pagado: !!f.get('pagado'), archivo, notas: g('notas')});
    });
    await ir('#/gastos', 'Gasto guardado');
  }

  async function vContab(q) {
    const y = new Date().getFullYear(), anio = parseInt(q.anio || y), sel_ = parseInt(q.q || 0), docs = await DB.list('documentos'), gas = await DB.list('gastos'), part = num(AJ.participacion, 100) || 100;
    const R = HE.contab.resumen(docs, gas, anio, part), anios = [...new Set([y, anio, ...docs.map(d => parseInt((d.fecha || '').slice(0, 4))), ...gas.map(g => parseInt((g.fecha || '').slice(0, 4)))].filter(Boolean))].sort();
    const fac = R.facturas.filter(d => !sel_ || HE.contab.tri(d.fecha) === sel_), gs = R.gastos.filter(g => !sel_ || HE.contab.tri(g.fecha) === sel_), qh = HE.contab.tri(hoy());
    const mx = Math.max(1, ...Object.values(R.meses).map(m => Math.max(m.ing, m.gas))), T = R.tot;
    const cards = [1, 2, 3, 4].map(n => { const x = R.q[n]; return '<div class="card" style="' + (sel_ === n ? 'border:2px solid #0b5cab' : '') + '"><b>T' + n + '</b> ' + (anio === y && n === qh ? '<span class="tag">en curso</span>' : '') + '<br><small>Presentar ' + x.plazo + '</small><table><tr><td>Ingresos</td><td class="tot">' + eur(x.base_ing) + '</td></tr><tr><td>Gastos</td><td class="tot">' + eur(x.base_gas) +
      '</td></tr><tr><td><b>IVA 303</b><br><small>' + (x.res_303 >= 0 ? 'a ingresar' : 'a compensar') + '</small></td><td class="tot"><b>' + eur(x.res_303) + '</b></td></tr><tr><td><b>IRPF 130</b><br><small>orientativo</small></td><td class="tot"><b>' + eur(x.res_130) + '</b></td></tr></table><a href="#/contabilidad?anio=' + anio + '&q=' + n + '">Ver detalle</a></div>'; }).join('');
    let det = ''; if (sel_) { const x = R.q[sel_];
      det = '<div class="card"><b>Detalle T' + sel_ + '</b> · <a href="#/contabilidad?anio=' + anio + '">ver año completo</a><table><tr><th>Modelo 303 (IVA)</th><th class="tot">Base</th><th class="tot">Cuota</th></tr>' +
        Object.entries(x.tipos).sort((a, b) => a[0] - b[0]).map(([t, v]) => '<tr><td>IVA repercutido ' + parseFloat(t) + ' %</td><td class="tot">' + eur(v.base) + '</td><td class="tot">' + eur(v.cuota) + '</td></tr>').join('') +
        '<tr><td>Total IVA repercutido</td><td></td><td class="tot">' + eur(x.iva_rep) + '</td></tr><tr><td>IVA soportado deducible (' + x.n_gas + ' gastos)</td><td class="tot">' + eur(x.base_gas) + '</td><td class="tot">− ' + eur(x.iva_ded) + '</td></tr><tr><td><b>Resultado ' + (x.res_303 >= 0 ? 'a ingresar' : 'a compensar') + '</b></td><td></td><td class="tot"><b>' + eur(x.res_303) + '</b></td></tr></table>' +
        '<table style="margin-top:10px"><tr><th>Modelo 130 (IRPF, estimación directa)</th><th class="tot">Importe</th></tr><tr><td>Rendimiento neto acumulado del año (ingresos − gastos deducibles)</td><td class="tot">' + eur(x.rend_ac) + '</td></tr><tr><td>Retenciones de IRPF que te han practicado en tus facturas</td><td class="tot">' + eur(x.irpf_ret) + '</td></tr>' +
        '<tr><td><b>Pago fraccionado estimado (20 % × ' + Math.round(part) + ' % de tu participación)</b></td><td class="tot"><b>' + eur(x.res_130) + '</b></td></tr><tr><td>Retenciones practicadas por ti (modelo 111, si pagas a profesionales)</td><td class="tot">' + eur(x.ret_prac) + '</td></tr></table></div>'; }
    return '<h1>Contabilidad ' + anio + '</h1><form class="card g" style="align-items:end" data-form="anio"><div><label>Año</label><select name="anio" data-cambia="anio">' + anios.map(a => '<option ' + sel(a, anio) + '>' + a + '</option>').join('') + '</select></div>' +
      '<div><button type="button" class="btn s" data-act="xlsx-conta" data-anio="' + anio + '" data-q="' + sel_ + '">⬇ Excel para el gestor ' + (sel_ ? '(T' + sel_ + ')' : '(año)') + '</button></div><div><a class="btn" href="#/gastos">➕ Añadir gasto</a></div></form>' +
      '<div class="card"><b>Año ' + anio + ' (acumulado)</b><div class="g" style="margin-top:8px"><div><small>Ingresos (sin IVA)</small><br><b>' + eur(T.base_ing) + '</b></div><div><small>Gastos (sin IVA)</small><br><b>' + eur(T.base_gas) + '</b></div><div><small>Beneficio real</small><br><b style="color:' + (T.beneficio >= 0 ? '#0a7d33' : '#b3261e') + '">' + eur(T.beneficio) + '</b></div>' +
      '<div><small>IVA repercutido − soportado</small><br><b>' + eur(T.res_303) + '</b></div><div><small>Pendiente de cobro</small><br><b>' + eur(T.pendiente) + '</b></div><div><small>Facturado (con IVA)</small><br><b>' + eur(T.facturado) + '</b></div></div></div><div class="g">' + cards + '</div>' + det +
      '<div class="card"><b>Facturas emitidas ' + (sel_ ? 'T' + sel_ : anio) + '</b><table><tr><th>Fecha</th><th>Nº</th><th>Cliente</th><th>Base</th><th>IVA</th><th>IRPF</th><th>Total</th><th>Estado</th></tr>' +
      fac.map(d => '<tr><td>' + d.fecha + '</td><td>' + d.anio + '-' + String(d.numero).padStart(3, '0') + '</td><td>' + esc(d.cliente_nombre) + '</td><td>' + eur(d.base) + '</td><td>' + eur(d.iva) + '</td><td>' + eur(d.irpf || 0) + '</td><td>' + eur(d.total) + '</td><td>' + d.estado + '</td></tr>').join('') +
      '</table><small>Se cuentan las facturas del año por su fecha, excepto las anuladas (cámbialas en Historial → estado «Anulado»).</small></div>' +
      '<div class="card"><b>Gastos ' + (sel_ ? 'T' + sel_ : anio) + '</b> · <a href="#/gastos?anio=' + anio + '">gestionar</a><table><tr><th>Fecha</th><th>Proveedor</th><th>Concepto</th><th>Base</th><th>IVA</th><th>Total</th></tr>' +
      gs.map(g => '<tr><td>' + g.fecha + '</td><td>' + esc(g.proveedor) + '</td><td>' + esc(g.concepto) + '</td><td>' + eur(g.base) + '</td><td>' + eur(g.iva) + '</td><td>' + eur(g.total) + '</td></tr>').join('') + '</table></div>' +
      '<div class="card"><b>Mes a mes</b>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => { const v = R.meses[m]; return '<div style="display:grid;grid-template-columns:40px 1fr 90px;gap:8px;align-items:center;margin:4px 0;font-size:13px"><span>' + ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'][m - 1] + '</span><div><div style="background:#0b5cab;height:8px;width:' + (v.ing / mx * 100).toFixed(1) + '%;border-radius:4px"></div><div style="background:#e07b00;height:8px;margin-top:2px;width:' + (v.gas / mx * 100).toFixed(1) + '%;border-radius:4px"></div></div><span class="tot">' + eur(v.ing - v.gas) + '</span></div>'; }).join('') +
      '<small><span style="color:#0b5cab">■</span> ingresos <span style="color:#e07b00">■</span> gastos · a la derecha, el beneficio del mes</small></div>' +
      '<details class="card"><summary><b>Añadir una factura emitida antes de usar la app</b></summary><form data-form="manual"><div class="g"><div><label>Fecha</label><input type="date" name="fecha" required></div><div><label>Nº factura</label><input name="numero" required></div><div><label>Cliente</label><input name="cliente" required></div><div><label>NIF</label><input name="nif"></div><div><label>Base (€)</label><input name="base" required></div><div><label>IVA %</label><input name="iva_pct" value="21"></div><div><label>IRPF %</label><input name="irpf_pct" value="0"></div></div>' +
      '<p><label style="display:inline"><input type="checkbox" name="pagada" checked style="width:auto"> Ya cobrada</label></p><button class="btn s">Añadir</button></form></details>' +
      '<div class="card" style="font-size:13px;color:#52606d"><b>Importante:</b> son cifras orientativas (IVA por criterio de devengo, IRPF por estimación directa), pensadas para llegar al trimestre con todo ordenado; la presentación final conviene validarla con tu gestor. Tu CIF empieza por «E» (comunidad de bienes u otra entidad en régimen de atribución de rentas): el IVA lo presenta la entidad, pero el IRPF (modelo 130) lo presenta cada comunero según su participación; por eso existe el ajuste «% de participación» en Ajustes. Revisa también con tu gestor el calendario de <b>Verifactu</b>: la fecha legal es el 1-jul-2027 para autónomos y otras entidades, pero Hacienda anunció en octubre de 2026 un nuevo aplazamiento aún pendiente de aprobación.</div>';
  }
  async function facturaManual(form) {
    const f = new FormData(form), g = k => (f.get(k) || '').toString().trim(), fecha = g('fecha'), base = num(g('base')), ivp = num(g('iva_pct'), 21), irp = num(g('irpf_pct')), iva = Math.round(base * ivp) / 100, irpf = Math.round(base * irp) / 100;
    try { await DB.guardarDocumento({tipo: 'factura', anio: parseInt(fecha.slice(0, 4)), cliente_nombre: g('cliente'), cliente_nif: g('nif'), fecha, evento: 'Factura anterior (manual)', base, iva, irpf, total: base + iva - irpf, estado: f.get('pagada') ? 'Pagado' : 'Emitido', datos: {iva_pct: ivp, manual: true}, grupo: 'manual', creado: Date.now()}, parseInt(g('numero')), 1); pend = 'Factura anterior añadida'; await route(); }
    catch (e) { flash(e.message === 'DUPLICADO' ? 'Ya existe una factura con ese número en ese año' : e.message); }
  }

  async function vAjustes(q) {
    const cu = await cuentasOrd(), ed = q.editar ? cu.find(c => c.id === q.editar) : null, v = AJ, u = DB.user();
    return '<h1>Configuración de empresa</h1><div class="card"><b>Cuentas bancarias</b><p style="font-size:13px;color:#52606d;margin:4px 0 10px">Al crear un contrato o factura eliges la cuenta; la marcada como principal sale preseleccionada.</p><table><tr><th>Alias</th><th>Banco</th><th>IBAN</th><th></th></tr>' +
      cu.map(c => '<tr><td>' + esc(c.alias) + (c.predeterminada ? ' <span class="tag">principal</span>' : '') + '</td><td>' + esc(c.banco) + '</td><td>' + esc(c.iban) + '</td><td><a href="#/ajustes?editar=' + c.id + '">Editar</a>' + (c.predeterminada ? '' : ' · <button class="lnk" data-act="cuenta-principal" data-id="' + c.id + '">Hacer principal</button> · <button class="lnk r" data-act="cuenta-borrar" data-id="' + c.id + '">Eliminar</button>') + '</td></tr>').join('') + '</table>' +
      '<form data-form="cuenta"><input type="hidden" name="id" value="' + (ed ? ed.id : '') + '"><div class="g"><div><label>Alias (ej. Cuenta del local)</label><input name="alias" value="' + esc(ed ? ed.alias : '') + '"></div><div><label>Banco</label><input name="banco" value="' + esc(ed ? ed.banco : '') + '"></div><div><label>IBAN</label><input name="iban" required value="' + esc(ed ? ed.iban : '') + '"></div></div>' +
      '<p><label style="display:inline"><input type="checkbox" name="predeterminada" style="width:auto"> Usar como principal</label></p><button class="btn s">' + (ed ? 'Guardar cambios' : 'Añadir cuenta') + '</button></form></div>' +
      '<form class="card" data-form="ajustes"><b>Valores por defecto</b><div class="g"><div><label>Lugar de firma por defecto</label><input name="firma_lugar" value="' + esc(v.firma_lugar) + '"></div><div><label>Forma de pago por defecto</label><input name="pago" value="' + esc(v.pago) + '"></div><div><label>IVA por defecto %</label><input name="iva" value="' + esc(v.iva) + '"></div><div><label>IRPF por defecto %</label><input name="irpf" value="' + esc(v.irpf) + '"></div>' +
      '<div><label>Tu % de participación (si sois varios comuneros/socios; si no, 100)</label><input name="participacion" value="' + esc(v.participacion) + '"></div><div><label>Primer nº de contrato (si no hay ninguno)</label><input name="inicio_contrato" value="' + esc(v.inicio_contrato) + '"></div><div><label>Primer nº de factura (si no hay ninguna)</label><input name="inicio_factura" value="' + esc(v.inicio_factura) + '"></div>' +
      '<div><label>Tipografía de los PDF</label><select name="fuente_pdf"><option value="helvetica" ' + sel(v.fuente_pdf, 'helvetica') + '>Estándar (Helvetica) – siempre funciona</option><option value="carlito" ' + sel(v.fuente_pdf, 'carlito') + '>Carlito (como Calibri) – experimental, necesita internet</option></select></div></div>' +
      '<p style="font-size:13px;color:#52606d">Los datos de tu empresa (nombre, CIF, dirección, teléfonos y logos) forman parte de las plantillas Word y Excel.</p><button class="btn">Guardar ajustes</button></form>' +
      '<div class="card"><b>Copias de seguridad</b><p style="font-size:13px;color:#52606d;margin:4px 0 10px">Tus datos viven en la nube de Firebase; aun así, descarga una copia de vez en cuando (por ejemplo cada semana) y guárdala en tu PC o en Drive.</p>' +
      '<button class="btn s" data-act="exportar-zip">⬇ Exportar todo (.zip)</button> <button class="btn s" data-act="exportar-json">⬇ Exportar (.json)</button>' +
      '<form data-form="importar" style="margin-top:12px"><label>Importar una copia (.zip o .json)</label><input type="file" name="copia" accept=".zip,.json" required><p><label style="display:inline"><input type="checkbox" name="borrar" style="width:auto"> Reemplazar todo lo actual (si no, se combinan los datos)</label></p><button class="btn s">Importar</button></form></div>' +
      '<div class="card"><b>Sesión</b><p style="font-size:14px">' + (DB.conAuth ? 'Conectado como <b>' + esc(u && u.email) + '</b> · base de datos Firebase (nube).' : 'Modo prueba local: los datos solo están en este navegador.') + '</p>' + (DB.conAuth ? '<button class="btn s" data-act="salir">🔒 Cerrar sesión</button>' : '') + '</div>';
  }
  async function exportar(fmt) {
    await busy(async () => {
      const o = await DB.exportAll(); const json = JSON.stringify(Object.assign({app: 'hnos-escobar', version: 1, fecha: new Date().toISOString()}, o)), nom = 'Copia Hnos Escobar ' + hoy();
      if (fmt === 'json') return U.descargar(nom + '.json', new TextEncoder().encode(json), 'application/json');
      const z = new JSZip(); z.file('datos.json', json); z.file('LEEME.txt', 'Copia de seguridad de la app de Espectáculos Hnos Escobar (' + new Date().toLocaleString('es-ES') + ').\nPara restaurarla: Ajustes → Importar.\n');
      U.descargar(nom + '.zip', await z.generateAsync({type: 'uint8array', compression: 'DEFLATE'}), MIME.zip);
    });
  }
  async function importar(form) {
    const file = form.elements.copia.files[0], borrar = form.elements.borrar.checked; if (!file) return;
    if (borrar && !confirm('Se borrarán los datos actuales y se sustituirán por los de la copia. ¿Continuar?')) return;
    await busy(async () => {
      let txt; if (/\.zip$/i.test(file.name)) { const z = await JSZip.loadAsync(await file.arrayBuffer()), f = z.file('datos.json'); if (!f) throw new Error('El zip no contiene datos.json'); txt = await f.async('string'); } else txt = await file.text();
      const o = JSON.parse(txt); if (o.app !== 'hnos-escobar') throw new Error('Este archivo no es una copia de la app de Hnos Escobar');
      await DB.importAll(o, borrar);
    });
    await cargarAjustes(); pend = 'Copia importada correctamente'; await route();
  }

  /* ---------- login ---------- */
  const ERR = {'auth/invalid-credential': 'Email o contraseña incorrectos', 'auth/wrong-password': 'Contraseña incorrecta', 'auth/user-not-found': 'No existe ese usuario', 'auth/too-many-requests': 'Demasiados intentos; espera unos minutos', 'auth/network-request-failed': 'Sin conexión a internet', 'auth/invalid-email': 'Email no válido'};
  const vLogin = () => '<form class="card" data-form="login" style="max-width:360px;margin:30px auto;text-align:center"><img src="/icons/icon-192.png" width="90" alt=""><h1>Acceso</h1><input type="email" name="email" placeholder="Email" autocomplete="username" required style="margin-bottom:10px"><input type="password" name="clave" placeholder="Contraseña" autocomplete="current-password" required><p><button class="btn" style="width:100%">Entrar</button></p></form>';

  /* ---------- router ---------- */
  const VISTAS = {'': vInicio, clientes: vClientes, tarifas: vTarifas, nuevo: vNuevo, historial: vHistorial, gastos: vGastos, contabilidad: vContab, ajustes: vAjustes};
  let ruteando = 0, pend = null;
  async function ir(hash, msg) { if (msg) pend = msg; if (location.hash === hash) await route(); else location.hash = hash; }
  async function route() {
    const my = ++ruteando, h = location.hash.replace(/^#\/?/, ''), [r, qs] = h.split('?'), q = Object.fromEntries(new URLSearchParams(qs || ''));
    window.scrollTo(0, 0);
    if (DB.conAuth && !DB.user()) { app.innerHTML = vLogin(); return; }
    if (r === 'copia') { await exportar('zip'); location.hash = '#/ajustes'; return; }
    if (r === 'salir') { await DB.logout(); location.hash = '#/'; return; }
    try {
      const html = await (VISTAS[r] || vInicio)(q); if (my !== ruteando) return;
      app.innerHTML = html; etiquetar(); if (r === 'nuevo') initNuevo(); if (pend) { flash(pend, true); pend = null; }
    } catch (e) { console.error(e); app.innerHTML = '<div class="flash">No se pudo cargar: ' + esc(e.message) + '</div>'; }
  }
  window.addEventListener('hashchange', route);

  /* ---------- eventos ---------- */
  const FORMS = {
    async cliente(f) { const d = {id: f.elements.id.value || undefined}; ['nombre', 'nif', 'direccion', 'cp', 'localidad', 'provincia', 'telefono', 'email'].forEach(k => d[k] = f.elements[k].value.trim()); await DB.put('clientes', d); await ir('#/clientes', 'Cliente guardado'); },
    async servicio(f) { const e = k => f.elements[k].value.trim(); await DB.put('servicios', {id: e('id') || undefined, nombre: e('nombre'), descripcion: e('descripcion'), precio: num(e('precio')), unidad: e('unidad'), iva: num(e('iva'), 21), observaciones: e('observaciones')}); await ir('#/tarifas', 'Servicio guardado'); },
    generar, gasto: guardarGasto, manual: facturaManual, importar,
    buscar(f) { location.hash = '#/clientes' + (f.elements.q.value ? '?q=' + encodeURIComponent(f.elements.q.value) : ''); },
    'buscar-hist'(f) { const p = new URLSearchParams(); ['q', 'tipo'].forEach(k => f.elements[k].value && p.set(k, f.elements[k].value)); location.hash = '#/historial?' + p; },
    'buscar-gastos'(f) { const p = new URLSearchParams(); ['q', 'anio'].forEach(k => f.elements[k].value && p.set(k, f.elements[k].value)); location.hash = '#/gastos?' + p; },
    anio(f) { location.hash = '#/contabilidad?anio=' + f.elements.anio.value; },
    async ajustes(f) { const o = {id: 'config'}; Object.keys(AJ_DEF).forEach(k => o[k] = f.elements[k].value.trim()); await DB.put('ajustes', o); await cargarAjustes(); flash('Ajustes guardados', true); },
    async cuenta(f) {
      const iban = f.elements.iban.value.replace(/\s+/g, '').toUpperCase(); if (iban.length < 15) return flash('El IBAN no parece válido');
      const cu = await cuentasOrd(), pred = f.elements.predeterminada.checked || !cu.length, id = f.elements.id.value || undefined;
      if (pred) for (const c of cu) if (c.predeterminada && c.id !== id) await DB.put('cuentas', Object.assign({}, c, {predeterminada: false}));
      const prev = id ? cu.find(c => c.id === id) : null;
      await DB.put('cuentas', {id, alias: f.elements.alias.value.trim() || 'Cuenta', banco: f.elements.banco.value.trim(), iban, predeterminada: pred || (prev ? prev.predeterminada : false)}); await ir('#/ajustes', 'Cuenta guardada');
    },
    async login(f) { try { await busy(() => DB.login(f.elements.email.value.trim(), f.elements.clave.value)); $('#salir').style.display = ''; await iniciarDatos(); route(); } catch (e) { flash(ERR[e.code] || 'No se pudo entrar: ' + e.message); } },
  };
  document.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    try { await FORMS[f.dataset.form](f); } catch (err) { console.error(err); cargando(false); flash('Error: ' + err.message); }
  });
  document.addEventListener('change', async e => {
    const s = e.target; if (s.dataset.estado) { const d = await DB.get('documentos', s.dataset.estado); await DB.put('documentos', Object.assign({}, d, {estado: s.value})); flash('Estado actualizado', true); }
    if (s.dataset.cambia === 'anio') s.form.requestSubmit();
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id, a = b.dataset.act;
    try {
      if (a === 'dl') await descargarDoc(id, b.dataset.fmt);
      else if (a === 'zip') await descargarGrupo(b.dataset.grupo);
      else if (a === 'add-linea') app._add();
      else if (a === 'del-linea') { b.parentNode.remove(); app._calc(); }
      else if (a === 'del-gasto') { if (confirm('¿Eliminar este gasto?')) { const g = await DB.get('gastos', id); if (g && g.archivo) await DB.remove('justificantes', g.archivo); await DB.remove('gastos', id); route(); } }
      else if (a === 'del-servicio') { if (confirm('¿Eliminar este servicio?')) { await DB.remove('servicios', id); route(); } }
      else if (a === 'ver-just') { const j = await DB.get('justificantes', id); if (j) { $('#modal').innerHTML = '<img alt="Justificante" src="' + j.data + '">'; $('#modal').classList.add('on'); } }
      else if (a === 'cuenta-principal') { for (const c of await cuentasOrd()) await DB.put('cuentas', Object.assign({}, c, {predeterminada: c.id === id})); route(); }
      else if (a === 'cuenta-borrar') { const cu = await cuentasOrd(); if (cu.length <= 1) return flash('Debe quedar al menos una cuenta'); if (confirm('¿Eliminar esta cuenta?')) { await DB.remove('cuentas', id); route(); } }
      else if (a === 'exportar-zip') await exportar('zip'); else if (a === 'exportar-json') await exportar('json');
      else if (a === 'xlsx-conta') await busy(async () => { const R = HE.contab.resumen(await DB.list('documentos'), await DB.list('gastos'), parseInt(b.dataset.anio), num(AJ.participacion, 100)); const q = parseInt(b.dataset.q) || 0; U.descargar('Contabilidad ' + b.dataset.anio + (q ? ' T' + q : '') + '.xlsx', await HE.contab.exportarXlsx(R, b.dataset.anio, q), MIME.xlsx); });
      else if (a === 'salir') { await DB.logout(); location.hash = '#/'; route(); }
    } catch (err) { console.error(err); cargando(false); flash('Error: ' + err.message); }
  });

  async function iniciarDatos() { await sembrar(); await cargarAjustes(); }
  (async function arrancar() {
    DB = HE.DB.crear(); window.__DB = DB;
    try { await DB.init(); } catch (e) { app.innerHTML = '<div class="flash">No se pudo conectar con Firebase: ' + esc(e.message) + '<br>Revisa js/firebase-config.js y tu conexión.</div>'; return; }
    if (!DB.conAuth) { const m = $('#modo'); m.style.display = ''; m.innerHTML = '⚠ <b>Modo prueba:</b> los datos solo se guardan en este navegador. Conecta Firebase para tenerlos en la nube (ver LEEME.md).'; }
    if (DB.conAuth) $('#salir').style.display = DB.user() ? '' : 'none';
    if (!DB.conAuth || DB.user()) { try { await iniciarDatos(); } catch (e) { app.innerHTML = '<div class="flash">No se pudo leer la base de datos: ' + esc(e.message) + '<br>Comprueba las reglas de Firestore (LEEME.md, paso 6).</div>'; return; } }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    route();
  })();
})();
