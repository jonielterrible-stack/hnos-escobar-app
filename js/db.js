/* Capa de datos. Con Firebase configurado usa Firestore + Auth (datos en la nube, mismos en móvil y PC).
   Sin configurar usa el almacenamiento del navegador ("modo prueba local"). */
(function (root) {
  const HE = root.HE = root.HE || {};
  const COLS = ['clientes', 'servicios', 'cuentas', 'documentos', 'gastos', 'justificantes', 'ajustes'];
  const SDK_V = '10.14.1', CDN = 'https://www.gstatic.com/firebasejs/' + SDK_V + '/';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clean = o => JSON.parse(JSON.stringify(o, (k, v) => v === undefined ? null : v));    // Firestore no admite undefined

  /* ---------------- almacenamiento local (modo prueba) ---------------- */
  function Local() {
    const KEY = 'hnos_escobar_db_v1';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const save = d => localStorage.setItem(KEY, JSON.stringify(d));
    return {
      nombre: 'local', conAuth: false,
      async init() {}, user: () => ({email: 'modo prueba (solo este navegador)'}), async login() {}, async logout() {}, onAuth(cb) { cb({email: 'local'}); },
      async list(col) { return Object.values(load()[col] || {}); },
      async get(col, id) { return (load()[col] || {})[id] || null; },
      async put(col, o) { const d = load(); o = clean(Object.assign({}, o)); o.id = o.id || uid(); (d[col] = d[col] || {})[o.id] = o; save(d); return o; },
      async remove(col, id) { const d = load(); if (d[col]) delete d[col][id]; save(d); },
      async siguienteNumero(tipo, anio) { const d = load(); const u = ((d.contadores || {})[tipo + '-' + anio] || {}).ultimo; return u === undefined ? null : u + 1; },
      async guardarDocumento(doc, pedido, inicio) {
        const d = load(); d.contadores = d.contadores || {}; d.documentos = d.documentos || {};
        const ck = doc.tipo + '-' + doc.anio; const ult = (d.contadores[ck] || {}).ultimo;
        const num = pedido || ((ult === undefined ? (inicio || 1) - 1 : ult) + 1);
        const id = doc.tipo + '-' + doc.anio + '-' + String(num).padStart(3, '0');
        if (d.documentos[id]) throw new Error('DUPLICADO');
        doc = clean(Object.assign({}, doc, {id, numero: num})); d.documentos[id] = doc; d.contadores[ck] = {ultimo: Math.max(ult === undefined ? 0 : ult, num)}; save(d); return doc;
      },
      async exportAll() { const d = load(); const o = {}; COLS.forEach(c => o[c] = Object.values(d[c] || {})); o.contadores = d.contadores || {}; return o; },
      async importAll(o, borrar) {
        const d = borrar ? {} : load();
        COLS.forEach(c => { d[c] = d[c] || {}; (o[c] || []).forEach(x => { d[c][x.id] = x; }); });
        d.contadores = Object.assign(d.contadores || {}, o.contadores || {}); save(d);
      },
    };
  }

  /* ---------------- Firestore + Auth ---------------- */
  function Cloud(cfg, fake) {
    let fs, au, db, auth, current = null;
    return {
      nombre: 'firebase', conAuth: true,
      async init() {
        const m = fake || await (async () => {
          const [a, b, c] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
          return {app: a, auth: b, fs: c};
        })();
        fs = m.fs; au = m.auth; const app = m.app.initializeApp(cfg);
        auth = au.getAuth(app);
        try { db = fs.initializeFirestore(app, {localCache: fs.persistentLocalCache({tabManager: fs.persistentMultipleTabManager()})}); }
        catch (e) { db = fs.getFirestore(app); }
        await new Promise(res => au.onAuthStateChanged(auth, u => { current = u; res(); }));
      },
      user: () => current,
      async login(email, pass) { const r = await au.signInWithEmailAndPassword(auth, email, pass); current = r.user; },
      async logout() { await au.signOut(auth); current = null; },
      onAuth(cb) { au.onAuthStateChanged(auth, u => { current = u; cb(u); }); },
      async list(col) { const s = await fs.getDocs(fs.collection(db, col)); return s.docs.map(d => Object.assign({id: d.id}, d.data())); },
      async get(col, id) { const s = await fs.getDoc(fs.doc(db, col, id)); return s.exists() ? Object.assign({id: s.id}, s.data()) : null; },
      async put(col, o) { o = clean(Object.assign({}, o)); o.id = o.id || uid(); await fs.setDoc(fs.doc(db, col, o.id), o); return o; },
      async remove(col, id) { await fs.deleteDoc(fs.doc(db, col, id)); },
      async siguienteNumero(tipo, anio) { const s = await fs.getDoc(fs.doc(db, 'contadores', tipo + '-' + anio)); return s.exists() ? s.data().ultimo + 1 : null; },
      /** Transacción: el número se reserva de forma atómica (correlativo y sin duplicados aunque uses móvil y PC a la vez). */
      async guardarDocumento(doc, pedido, inicio) {
        return fs.runTransaction(db, async tx => {
          const cref = fs.doc(db, 'contadores', doc.tipo + '-' + doc.anio); const cs = await tx.get(cref);
          const ult = cs.exists() ? cs.data().ultimo : undefined;
          const num = pedido || ((ult === undefined ? (inicio || 1) - 1 : ult) + 1);
          const id = doc.tipo + '-' + doc.anio + '-' + String(num).padStart(3, '0'); const dref = fs.doc(db, 'documentos', id);
          if ((await tx.get(dref)).exists()) throw new Error('DUPLICADO');
          const final = clean(Object.assign({}, doc, {id, numero: num}));
          tx.set(dref, final); tx.set(cref, {ultimo: Math.max(ult === undefined ? 0 : ult, num)}); return final;
        });
      },
      async exportAll() { const o = {}; for (const c of COLS) o[c] = await this.list(c); o.contadores = {}; (await this.list('contadores')).forEach(x => { o.contadores[x.id] = {ultimo: x.ultimo}; }); return o; },
      async importAll(o, borrar) {
        if (borrar) for (const c of COLS.concat(['contadores'])) for (const x of await this.list(c)) await this.remove(c, x.id);
        const ops = []; COLS.forEach(c => (o[c] || []).forEach(x => ops.push(['set', c, x.id, clean(x)])));
        Object.entries(o.contadores || {}).forEach(([id, v]) => ops.push(['set', 'contadores', id, {ultimo: v.ultimo}]));
        for (let i = 0; i < ops.length; i += 400) {
          const b = fs.writeBatch(db); ops.slice(i, i + 400).forEach(([, c, id, data]) => b.set(fs.doc(db, c, id), data)); await b.commit();
        }
      },
    };
  }

  HE.DB = {
    COLS, uid,
    crear() {
      const cfg = root.FIREBASE_CONFIG;
      if (root.__FAKE_FIREBASE__ && cfg) return Cloud(cfg, root.__FAKE_FIREBASE__);
      if (cfg && cfg.apiKey && !/PEGA|TU_/i.test(cfg.apiKey)) return Cloud(cfg);
      return Local();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
