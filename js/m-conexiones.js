/* Conexiones visibles: cada código de documento se puede abrir donde aparezca, cada documento muestra de dónde viene
   y qué generó, y una revisión comprueba que todas las conexiones cuadren (inventario, cartera, dinero, nómina). */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc;

/* ---------- códigos que se abren donde aparezcan: avisos, bitácora, tablas ---------- */
const RX = /\b(?:FV|OC|RC|CE|GA|NO|AJ|EN|PLN|CC|CI|EG|TR|CTB|IP|DS|PD)-\d{4,}\b|\b[A-Z]{2,6}\d{10}#\d+/g;
E.RXDOC = RX;
E.ligar = html => String(html).replace(RX, m => sv.existe(m) ? `<button type="button" class="dl" data-act="doc-ver" data-id="${m}">${m}</button>` : m);
E.lkDoc = (id, txt) => id ? `<button type="button" class="lk" data-act="doc-ver" data-id="${esc(id)}">${esc(txt || id)}</button>` : '';

/* ir a un módulo desde dentro de una ventana: la cierra primero */
E.acts['ir-cerrar'] = b => { document.querySelectorAll('#modal-root .ov').forEach(o => o.remove()); E.acts.ir(b); };

/* ---------- el hilo del documento: de dónde viene, el documento, qué generó ---------- */
const MAX = 6;
const item = h => {
  const m = E.meta[h.mod] ? h.mod : 'archivos', g = E.meta[m].g;
  const inner = `${E.icon(m, 16)}<span class="ht"><small>${esc(h.t)}${h.f ? ' · ' + E.fdate(h.f) : ''}</small>${h.id && !h.act ? `<b class="hid">${esc(h.id)}</b><em>${esc(h.d || '')}</em>` : `<b>${esc(h.d || '')}</b>`}</span>`;
  const attrs = h.ir ? `data-act="ir-cerrar" data-m="${h.ir[0]}" ${h.ir[1] ? `data-tk="${h.ir[1]}" data-tv="${h.ir[2]}"` : ''}`
    : h.go ? `data-go="${h.go}"`
    : h.id ? `data-act="${h.act || 'doc-ver'}" data-id="${esc(h.id)}"` : '';
  return `<li>${attrs ? `<button type="button" class="hitem g-${g}" ${attrs}>${inner}</button>` : `<span class="hitem g-${g} quieto">${inner}</span>`}</li>`;
};
const lista = (arr, vacio) => !arr.length ? `<ul><li class="hv">${vacio}</li></ul>`
  : `<ul>${arr.slice(0, MAX).map(item).join('')}</ul>${arr.length > MAX ? `<details class="hmas"><summary>Ver ${arr.length - MAX} más</summary><ul>${arr.slice(MAX).map(item).join('')}</ul></details>` : ''}`;
E.hilo = id => {
  let h;
  try { h = sv.hilo(id); } catch (err) { console.error(err); return ''; }
  if (!h.antes.length && !h.despues.length) return '';
  return `<section class="hilo" aria-label="Cómo se conecta ${esc(id)}"><p class="hilo-t">${E.icon('inicio', 14)}Cómo se conecta</p><div class="hilo-g">
    <div class="hc hc-a"><p class="hk">Viene de</p>${lista(h.antes, 'Empieza aquí')}</div>
    <div class="hyo" aria-hidden="true"><i></i><span><b>${esc(id)}</b><small>este documento</small></span><i></i></div>
    <div class="hc hc-d"><p class="hk">Generó</p>${lista(h.despues, h.vacio || 'Todavía nada')}</div></div></section>`;
};

/* ---------- todo cuadra: la revisión de cada conexión ---------- */
E.cuadraPill = () => {
  let r;
  try { r = sv.cuadra(); } catch (err) { console.error(err); return ''; }
  const ok = r.filter(x => x.ok).length;
  return `<button type="button" class="cq ${ok === r.length ? 'ok' : 'bad'}" data-act="cuadra-ver"><i aria-hidden="true">${ok === r.length ? '✓' : '!'}</i><span>${ok === r.length ? 'Todo cuadra' : `${r.length - ok} por revisar`}</span><small>${ok} de ${r.length} conexiones</small></button>`;
};
E.acts['cuadra-ver'] = () => {
  const r = sv.cuadra(), ok = r.filter(x => x.ok).length, todo = ok === r.length;
  const malos = x => x.malos.map(m => m.id ? E.lkDoc(m.id) : `<span>${esc(m.t)}</span>`).join(', ') + (x.n > x.malos.length ? ` y ${x.n - x.malos.length} más` : '');
  E.modal({
    title: 'Revisión de conexiones', ok: '', wide: true,
    body: `<div class="cq-top ${todo ? 'ok' : 'bad'}"><i aria-hidden="true">${todo ? '✓' : '!'}</i><div><b>${todo ? 'Todo cuadra' : `${r.length - ok} conexión${r.length - ok > 1 ? 'es' : ''} por revisar`}</b><p class="note">${ok} de ${r.length} revisiones bien. Cada cifra se compara con su contraparte: la bodega con el kardex, las facturas con los recaudos, la nómina con los escaneos.</p></div></div>
      <ul class="cq-l">${r.map(x => `<li class="${x.ok ? 'ok' : 'bad'}"><i aria-hidden="true">${x.ok ? '✓' : '!'}</i><div><b>${esc(x.t)}</b><p class="note">${x.ok ? esc(x.d) : `${x.n} no cuadra${x.n > 1 ? 'n' : ''}: ${malos(x)}`}</p></div>${E.meta[x.mod] ? E.chip(x.mod) : ''}</li>`).join('')}</ul>
      <p class="note">La revisión se hace cada vez que abres esta ventana, con los datos guardados en este navegador.</p>`
  });
};
}
