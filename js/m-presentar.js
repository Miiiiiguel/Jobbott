/* Jobbott: pantalla de entrada, modo presentación guiado y copiar tablas para Excel */
{
const E = ERP, esc = E.esc, $ = s => document.querySelector(s);
const svg = (d, s = 18, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const PLAY = 'M4 5h16v11H4zM12 16v4M8 20h8M10 8.5v4l3.5-2z';

/* ---------- pantalla de entrada: una vez por pestaña, se salta con un clic ---------- */
const sp = $('#splash');
if (sp) {
  try { sessionStorage.setItem('jb-splash', '1'); } catch (err) { /* sin almacenamiento */ }
  let ido = false;
  const quitar = () => { if (ido) return; ido = true; sp.classList.add('fuera'); setTimeout(() => sp.remove(), 520); };
  const espera = Math.max(250, (E.quieto() ? 650 : 1850) - performance.now());
  setTimeout(quitar, espera);
  sp.addEventListener('click', quitar);
  addEventListener('keydown', quitar, { once: true });
}

/* aviso corto sin módulo: se va solo a los 4 s */
E.aviso = txt => {
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `<p>${esc(txt)}</p><button type="button" class="tx" aria-label="Cerrar aviso">×</button>`;
  const box = $('#toasts'); box.prepend(el); while (box.children.length > 3) box.lastChild.remove();
  el.querySelector('.tx').addEventListener('click', () => el.remove()); setTimeout(() => el.remove(), 4000);
};
/* ---------- copiar una tabla para pegarla en Excel (el visor no deja descargar archivos) ---------- */
const celda = td => {
  const c = td.cloneNode(true);
  c.querySelectorAll('button[data-act$="-ver"]:only-child, .sr').forEach(x => x.remove());
  return c.innerText.replace(/\s+/g, ' ').trim();
};
const copiar = async t => {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return; } } catch (err) { /* el visor puede negar el portapapeles: plan B abajo */ }
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-9999px'; document.body.append(a); a.select();
  const ok = document.execCommand('copy'); a.remove(); if (!ok) throw Error('sin portapapeles');
};
E.copiar = copiar;
E.acts['copiar-tabla'] = b => {
  const tb = b.closest('.tcopy').nextElementSibling.querySelector('table'); if (!tb) return;
  const filas = [...tb.rows].map(r => [...r.cells].map(c => (r.parentElement.tagName === 'THEAD' ? c.innerText.trim() : celda(c)).replace(/\t/g, ' ')));
  const txt = filas.filter(f => f.some(Boolean)).map(f => f.join('\t')).join('\n');
  copiar(txt).then(() => E.aviso(`Tabla copiada: ${filas.length - 1} fila${filas.length === 2 ? '' : 's'}. Pégala en Excel con Ctrl V.`))
    .catch(() => E.aviso('No se pudo copiar. Selecciona la tabla con el mouse y cópiala con Ctrl C.'));
};
const ponerCopiar = () => {
  document.querySelectorAll('#view .scroll').forEach(w => {
    const t = w.querySelector(':scope > table.t');
    if (!t || t.rows.length < 4 || (w.previousElementSibling && w.previousElementSibling.classList.contains('tcopy'))) return;
    w.insertAdjacentHTML('beforebegin', `<div class="tcopy"><button type="button" data-act="copiar-tabla" title="Copia la tabla para pegarla en Excel o en Google Sheets">${svg('M8 8h11v13H8zM5 16H4V3h11v1', 15, 1.8)}Copiar para Excel</button></div>`);
  });
};
E.hooks.push(() => ponerCopiar());

/* ---------- modo presentación: un recorrido por la fábrica que navega solo ---------- */
const PASOS = [
  { cover: 'ini' },
  { go: 'inicio', sel: '.hero', k: 'El inicio', t: 'Cada mañana empieza aquí', d: 'Jobbott resume el día: curvas en producción, pendientes y plata por cobrar. Se le pregunta como a un compañero.' },
  { go: 'inicio', sel: '.rz', k: 'Todo conectado', t: 'La ruta del zapato y del dinero', d: 'Ocho estaciones, del pedido del cliente al dinero en el banco. Cada cifra se abre con un clic.' },
  { go: 'ventas', ui: ['ven', 'cat'], sel: '.v-ventas .ct-g', k: 'Catálogo', t: 'El catálogo se arma solo', d: 'Cada zapato dibujado con los colores de su combinación y los pares libres por talla. Un clic y la disponibilidad sale por WhatsApp.' },
  { go: 'ventas', ui: ['ven', 'ped'], sel: '.v-ventas .sec', k: 'Ventas', t: 'Llega el pedido del cliente', d: 'Jobbott aparta lo que ya hay en bodega, calcula qué fecha puede cumplir la planta y revisa el cupo de crédito antes de fabricar.' },
  { go: 'produccion', ui: ['prd', 'plan'], sel: '.v-produccion .sec', k: 'Producción', t: 'Se planea por curvas', d: 'Se escoge la referencia y las curvas. Jobbott calcula los insumos, los manda a cada área y compra lo que no alcanza.' },
  { go: 'planta', sel: '.v-planta .pl-hero', k: 'Modo planta', t: 'Cada curva lleva su vale QR', d: 'El operario escanea al empezar y al terminar. Así avanza el lote y queda sumado su destajo, sin papeles.' },
  { go: 'produccion', ui: ['prd', 'tab'], sel: '.v-produccion .sec', k: 'Producción', t: 'El tablero de la planta', d: 'Dónde va cada curva, qué área está cargada y qué va atrasado, en tiempo real.' },
  { go: 'produccion', run: () => E.tv && E.tv.abrir(false), sel: '#tv .tv-line', k: 'Pantalla de planta', t: 'La planta, en el televisor', d: 'Para el TV de la fábrica: la meta del día, dónde va cada curva y quién produce más. Cada escaneo la mueve en vivo.' },
  { go: 'nomina', sel: '.v-nomina .sec', k: 'Nómina', t: 'La quincena se liquida sola', d: 'El destajo sale de los escaneos: cada persona, cada operación y cada par, sin sumar a mano.' },
  { go: 'ventas', ui: ['ven', 'fac'], sel: '.v-ventas .kpis', k: 'Ventas', t: 'Se factura lo que está listo', d: 'La factura descuenta la bodega, cierra el pedido y suma la cartera del cliente, respetando su cupo.' },
  { go: 'inicio', sel: '.qz', k: 'Dinero', t: '¿Alcanza para la quincena?', d: 'Jobbott proyecta caja, cobros, pagos y destajo hasta el próximo pago de nómina, y avisa a tiempo si falta plata.' },
  { go: 'inicio', sel: '.hzs', k: 'Inteligencia', t: 'Jobbott nota lo que nadie ve', d: 'Cruza los datos solo: el cuello de botella, la talla que se va a acabar, la referencia que más deja y el operario estrella.' },
  { go: 'inicio', run: () => E.wa && E.wa.resumen(), sel: '#modal-root .dlg', k: 'WhatsApp', t: 'El día entero, en un mensaje', d: 'Un clic arma el resumen para el dueño. También el cobro a cada cliente y el estado de su pedido, listos para enviar.' },
  { go: 'inicio', run: () => E.acts['cuadra-ver'](), sel: '#modal-root .dlg', k: 'Control', t: 'Todo cuadra', d: 'Revisiones automáticas cruzan la bodega con el kardex, las facturas con los recaudos y la nómina con los escaneos.' },
  { go: 'inicio', run: () => { if (E.asis) { E.asis.open(); E.asis.ask('¿Qué debo atender hoy?'); } }, sel: '#asis', k: 'Inteligencia artificial', t: 'Jobbott, el asistente', d: 'Responde con los datos reales, lleva al módulo correcto y deja los formularios listos para revisar.' },
  { cover: 'fin' }
];
const CAPS = ['Catálogo', 'Pedidos', 'Planeación', 'Vales QR', 'Pantalla de planta', 'Destajo', 'Facturación', 'Cartera', 'Caja y bancos', 'WhatsApp', 'Todo cuadra', 'Asistente IA'];
let st = null;
const limpiar = () => {
  document.querySelectorAll('#modal-root .ov').forEach(o => o.remove());
  if (E.tv && E.tv.abierta()) E.tv.cerrar();
  if (E.asis && $('#asis') && !$('#asis').hidden) E.asis.close();
};
const cerrar = () => {
  if (!st) return;
  cancelAnimationFrame(st.raf); st.el.remove(); removeEventListener('keydown', tecla, true);
  limpiar();
  document.body.classList.remove('presentando');
  if (st.rol !== undefined) { if (st.rol) E.pref.rol = st.rol; else delete E.pref.rol; E.nav(); }
  const de = st.de; st = null;
  E.go('inicio');
  if (de && document.contains(de)) de.focus();
};
const dots = i => `<div class="pres-dots" aria-hidden="true">${PASOS.map((_, j) => `<i class="${j === i ? 'on' : j < i ? 'ya' : ''}"></i>`).join('')}</div>`;
const pie = (i, cover) => `<div class="pres-f">${cover ? '' : dots(i)}${i === 0 && E.videos ? `<button type="button" class="btn pri" data-p="voz" title="Jobbott explica cada área con voz, sin que tengas que hacer nada">${svg('M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19.2 5.8a9 9 0 0 1 0 12.4')}<span class="bt-t">Que Jobbott lo presente con voz</span></button>` : ''}${i > 0 ? `<button type="button" class="btn" data-p="prev">${svg('M15 6l-6 6 6 6')}<span class="bt-t">Anterior</span></button>` : ''}${i < PASOS.length - 1 ? `<button type="button" class="btn ${i === 0 && E.videos ? '' : 'pri'}" data-p="next"><span>${i === 0 ? (E.videos ? 'Pasarla yo' : 'Empezar') : 'Siguiente'}</span>${svg('M9 6l6 6-6 6')}</button>` : `<button type="button" class="btn" data-p="again">Ver otra vez</button><button type="button" class="btn pri" data-p="exit">Usar Jobbott</button>`}</div>`;
const marco = () => {
  if (!st) return;
  const r = st.el.querySelector('.pres-ring'), c = st.el.querySelector('.pres-card'), t = st.target;
  if (r && t && document.contains(t)) {
    const b = t.getBoundingClientRect(), ch = c ? c.getBoundingClientRect().height + 34 : 0, pad = 8;
    const top = Math.max(76, b.top - pad), bot = Math.min(innerHeight - ch, b.bottom + pad);
    const left = Math.max(6, b.left - pad), right = Math.min(innerWidth - 6, b.right + pad);
    if (bot - top > 40) { r.classList.remove('off'); Object.assign(r.style, { left: left + 'px', top: top + 'px', width: right - left + 'px', height: bot - top + 'px' }); }
    else r.classList.add('off');
  } else if (r) r.classList.add('off');
  st.raf = requestAnimationFrame(marco);
};
const esperar = (sel, ms = 2500) => new Promise(res => {
  const t0 = performance.now();
  const mira = () => { const el = sel && document.querySelector(sel); if (el && el.getBoundingClientRect().height > 0) res(el); else if (performance.now() - t0 > ms) res(null); else setTimeout(mira, 60); };
  setTimeout(mira, 120);
});
const mostrar = async i => {
  if (!st) return;
  st.i = i; const p = PASOS[i], n = ++st.n;
  limpiar();
  if (p.cover) {
    st.target = null;
    st.el.innerHTML = `<div class="pres-cover" role="dialog" aria-modal="true" aria-labelledby="pres-h">${E.logo(120)}${p.cover === 'ini'
      ? `<p class="pres-k">Presentación · ${esc(E.S.cfg.empresa)}</p><h2 id="pres-h">Jobbott</h2><p>El sistema de la fábrica de calzado. Del pedido del cliente al cobro, todo conectado.</p><ul class="pres-pasos">${CAPS.map(x => `<li>${x}</li>`).join('')}</ul>`
      : `<p class="pres-k">Eso es Jobbott</p><h2 id="pres-h">Todo <em>conectado</em></h2><p>Cada vale escaneado mueve el inventario, el destajo y la cartera. Cada cifra sale de un dato real y se puede abrir.</p>`}${pie(i, true)}</div>`;
    setTimeout(() => { const b = st && st.el.querySelector('[data-p=voz],[data-p=next],[data-p=exit]'); if (b) b.focus(); }, 60);
    return;
  }
  if (p.ui) E.ui[p.ui[0]] = p.ui[1];
  if (E.current() !== p.go) location.hash = p.go; else E.refresh();
  st.el.innerHTML = `<div class="pres-ring off"></div><div class="pres-card" role="dialog" aria-modal="false" aria-labelledby="pres-h">${E.logo(52)}<p class="pres-k">${String(i).padStart(2, '0')} / ${PASOS.length - 2} · ${esc(p.k)}</p><h2 id="pres-h">${esc(p.t)}</h2><p class="pres-d">${esc(p.d)}</p>${pie(i)}<button type="button" class="pres-x" data-p="exit" aria-label="Salir de la presentación">×</button></div>`;
  setTimeout(() => { const b = st && st.el.querySelector('[data-p=next]'); if (b) b.focus({ preventScroll: true }); }, 60);
  await new Promise(r => setTimeout(r, 380));
  if (!st || n !== st.n) return;
  if (p.run) { try { p.run(); } catch (err) { console.error(err); } }
  const el = await esperar(p.sel);
  if (!st || n !== st.n) return;
  st.target = el;
  const sig = st.el.querySelector('[data-p=next],[data-p=exit]'); if (sig) sig.focus({ preventScroll: true });
  if (el && !el.closest('#asis,#modal-root')) {
    const b = el.getBoundingClientRect(), y = b.top + scrollY - 92;
    scrollTo({ top: Math.max(0, y), behavior: E.quieto() ? 'auto' : 'smooth' });
  }
};
const ir = d => { if (st) mostrar(Math.max(0, Math.min(PASOS.length - 1, st.i + d))); };
/* las flechas pasan de paso salvo que se esté escribiendo algo en un campo */
const escribiendo = () => { const a = document.activeElement; return !!a && (a.tagName === 'SELECT' || (/INPUT|TEXTAREA/.test(a.tagName) && a.value !== '')); };
function tecla(e) {
  if (!st) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
  else if (escribiendo()) return;
  else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); ir(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); ir(-1); }
}
E.presentar = () => {
  if (st) return;
  if (E.side && E.side.abierto()) E.side.close();
  document.querySelectorAll('.tour').forEach(t => t.remove());
  const el = document.createElement('div'); el.className = 'pres';
  document.body.append(el); document.body.classList.add('presentando');
  st = { el, i: 0, n: 0, raf: 0, target: null, de: document.activeElement, rol: E.rol() !== 'gerente' ? (E.pref.rol || '') : undefined };
  if (st.rol !== undefined) { E.pref.rol = 'gerente'; E.nav(); }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const a = b.dataset.p;
    if (a === 'next') ir(1); else if (a === 'prev') ir(-1); else if (a === 'again') mostrar(1);
    else if (a === 'voz') { cerrar(); E.videos.todo(true); } else cerrar();
  });
  addEventListener('keydown', tecla, true);
  marco();
  mostrar(0);
};

/* el botón Presentar: arriba en el computador y en el menú del celular */
const top = $('.topact');
if (top) {
  top.insertAdjacentHTML('afterbegin', `<button id="pres-btn" class="btn" type="button" title="Presentar Jobbott paso a paso">${svg(PLAY)}<span class="bt">Presentar</span></button>`);
  $('#pres-btn').addEventListener('click', () => E.presentar());
}
const sx = $('.side-x');
if (sx) {
  sx.insertAdjacentHTML('afterbegin', `<button type="button" class="btn pri" id="side-pres" style="margin-bottom:8px">${svg(PLAY)}<span class="bt">Presentar Jobbott</span></button>`);
  sx.querySelector('#side-pres').addEventListener('click', () => { E.side.close(); E.presentar(); });
}
}
