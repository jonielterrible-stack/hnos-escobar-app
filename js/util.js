(function (root) {
  const HE = root.HE = root.HE || {};
  /** Formato español: 1.234,56 (el 'es-ES' de Intl no agrupa los miles de 4 cifras). */
  function fmtNum(n, dec) {
    n = Number(n) || 0; const neg = n < 0; n = Math.abs(n);
    let [i, f] = n.toFixed(dec).split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + i + (dec ? ',' + f : '');
  }
  const eur = n => fmtNum(n, 2) + ' €';
  const eurC = n => (Math.abs(n - Math.round(n)) < 0.005 ? fmtNum(Math.round(n), 0) : fmtNum(n, 2)) + ' €';   // 1.900 € / 451,50 €
  const num = (x, d = 0) => { const v = parseFloat(String(x ?? '').replace(/\./g, m => m).replace(',', '.').trim()); return isNaN(v) ? d : v; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const iban = i => String(i || '').replace(/\s+/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();
  const nombreArchivo = (pref, anio, n, nombre) => {
    let l = String(nombre || '').replace(/[\\/:*?"<>|#%&\r\n\t]+/g, ' ').replace(/\s+/g, ' ').slice(0, 70).trim().replace(/^[ .]+|[ .]+$/g, '');
    return pref + ' ' + anio + '-' + String(n).padStart(3, '0') + (l ? ' - ' + l : '');
  };
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const trimestre = iso => Math.floor((parseInt(iso.slice(5, 7)) - 1) / 3) + 1;
  function descargar(nombre, bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], {type: mime || 'application/octet-stream'}));
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  /** Reduce una foto a JPEG ≤ ~250 KB para guardarla dentro de Firestore (el plan gratis no incluye Cloud Storage). */
  async function reducirImagen(file, max = 1400) {
    const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.75, 0.6, 0.45, 0.3]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 330000) return d; }
    return c.toDataURL('image/jpeg', 0.25);
  }
  HE.u = {fmtNum, eur, eurC, num, esc, iban, nombreArchivo, MESES, trimestre, descargar, reducirImagen};
  HE.fmt = fmtNum;
})(typeof window !== 'undefined' ? window : globalThis);
