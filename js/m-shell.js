/* Marco de la app: contadores de pendientes en el menú, barra inferior del celular
   (Inicio, Buscar, Crear, Asistente, Menú) y "Primeros pasos": una lista corta por rol
   que se marca sola cuando la persona hace cada cosa. */
{
const E = ERP, esc = E.esc, $ = s => document.querySelector(s);
const svg = (d, s = 22, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const IC = {
  casa: 'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  lupa: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  mas: 'M12 5v14M5 12h14',
  scan: 'M4 8.5V5a1 1 0 0 1 1-1h3.5M15.5 4H19a1 1 0 0 1 1 1v3.5M20 15.5V19a1 1 0 0 1-1 1h-3.5M8.5 20H5a1 1 0 0 1-1-1v-3.5M7 12h10',
  menu: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  play: 'M7 5.5v13l11-6.5z',
  ok: 'M5 12.5l4.2 4.2L19 7'
};
const home = () => (E.ROLES[E.rol()] || {}).home || 'inicio';
const visible = el => el && el.getClientRects().length > 0;

/* ---------- contadores del menú: lo que espera en cada módulo, con el tono del más urgente ---------- */
E.badges = () => {
  if (!E.S || !E.pendientes) return;
  const c = {};
  let it = [];
  try { it = E.pendientes(); } catch (err) { console.error(err); }
  it.forEach(([t, , m, , n]) => {
    const x = c[m] || (c[m] = { n: 0, t: '' });
    x.n += n || 1;
    if (t === 'bad' || (t === 'warn' && x.t !== 'bad')) x.t = t;
  });
  document.querySelectorAll('#nav .ni[data-id]').forEach(a => {
    const x = c[a.dataset.id];
    let b = a.querySelector('.nb');
    if (!x) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('b'); a.append(b); }
    b.className = 'nb' + (x.t ? ' ' + x.t : '');
    const h = `<span aria-hidden="true">${x.n > 99 ? '99+' : x.n}</span><span class="sr">, ${x.n} pendiente${x.n === 1 ? '' : 's'}</span>`;
    if (b.innerHTML !== h) b.innerHTML = h;
  });
  const tot = Object.values(c).reduce((a, x) => a + x.n, 0), m = $('#tb-menu');
  if (m) {
    m.querySelector('.dot').hidden = !tot;
    m.setAttribute('aria-label', tot ? `Menú, ${tot} pendiente${tot === 1 ? '' : 's'}` : 'Menú');
  }
};

/* ---------- barra inferior del celular ---------- */
const bar = document.createElement('nav');
bar.className = 'tabbar'; bar.id = 'tabbar'; bar.setAttribute('aria-label', 'Barra rápida');
let rolBar = '';
const marcar = () => {
  const h = $('#tb-home'); if (!h) return;
  if (E.current() === home()) h.setAttribute('aria-current', 'page'); else h.removeAttribute('aria-current');
  const a = $('#asis');
  $('#tb-asis').setAttribute('aria-pressed', a && !a.hidden ? 'true' : 'false');
  $('#tb-menu').setAttribute('aria-expanded', E.side && E.side.abierto() ? 'true' : 'false');
};
const pintarBar = () => {
  const op = E.rol() === 'operario';
  rolBar = E.rol();
  bar.innerHTML = `<a class="tb" id="tb-home" href="#${home()}">${op ? E.icon('planta', 22) : svg(IC.casa)}<span>${op ? 'Mi área' : 'Inicio'}</span></a>`
    + `<button type="button" class="tb" id="tb-buscar" aria-haspopup="dialog">${svg(IC.lupa)}<span>Buscar</span></button>`
    + `<button type="button" class="tb tb-new" id="tb-crear" aria-haspopup="dialog"><i>${svg(op ? IC.scan : IC.mas, 22, 2.3)}</i><span>${op ? 'Escanear' : 'Crear'}</span></button>`
    + `<button type="button" class="tb" id="tb-asis" aria-pressed="false">${E.bot(26)}<span>Jobbott</span></button>`
    + `<button type="button" class="tb" id="tb-menu" aria-controls="side" aria-expanded="false">${svg(IC.menu, 21, 1.8)}<span>Menú</span><i class="dot" hidden></i></button>`;
  marcar(); E.badges();
};
bar.addEventListener('click', e => {
  const b = e.target.closest('.tb'); if (!b) return;
  if (b.id !== 'tb-menu' && E.side.abierto()) E.side.close();
  if (b.id === 'tb-home') {
    if (E.current() === home()) { e.preventDefault(); scrollTo({ top: 0, behavior: E.quieto() ? 'auto' : 'smooth' }); }
  } else if (b.id === 'tb-buscar') E.buscar();
  else if (b.id === 'tb-crear') { if (E.rol() === 'operario') E.hacer('esc', 'planta'); else E.crear(); }
  else if (b.id === 'tb-asis') { const a = $('#asis'); if (a && !a.hidden) E.asis.close(); else E.asis.open(); }
  else if (b.id === 'tb-menu') { if (E.side.abierto()) E.side.close(true); else E.side.open(); }
});
document.body.insertBefore(bar, $('#toasts'));
pintarBar();

/* el menú lateral del celular también simula el día (arriba no cabe el botón) */
const sx = document.createElement('div');
sx.className = 'side-x';
sx.innerHTML = `<button type="button" class="btn" id="side-demo">${svg(IC.play, 18, 1.8)}<span class="bt">Simular un día</span></button>`;
$('#side').append(sx);
sx.querySelector('#side-demo').addEventListener('click', () => { E.side.close(); if (E.demoDia) E.demoDia(); });

/* estado de los botones: el asistente abierto o el menú desplegado; al cerrar el asistente el foco vuelve a su botón */
const asis = $('#asis');
new MutationObserver(() => {
  marcar();
  if (asis && asis.hidden && (document.activeElement === document.body || asis.contains(document.activeElement))) {
    const t = [$('#tb-asis'), $('#asis-fab')].find(visible); if (t) t.focus({ preventScroll: true });
  }
}).observe(asis || document.body, { attributes: true, attributeFilter: ['hidden'] });
new MutationObserver(marcar).observe($('#side'), { attributes: true, attributeFilter: ['class'] });
const hint0 = E.asisHint;
E.asisHint = () => { if (hint0) hint0(); const t = $('#tb-asis'); if (t) { t.classList.add('hint'); setTimeout(() => t.classList.remove('hint'), 4200); } };

/* la luz que sigue al puntero en el botón principal y en las tarjetas de módulo */
if (matchMedia('(hover: hover)').matches) document.addEventListener('pointermove', e => {
  const el = e.target.closest && e.target.closest('.btn.pri,.mod'); if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`); el.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`);
}, { passive: true });

/* con el teclado del celular abierto la barra se aparta para no tapar lo que se escribe */
const campo = el => el && (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|color|file)$/.test(el.type)));
document.addEventListener('focusin', e => document.body.classList.toggle('teclado', campo(e.target)));
document.addEventListener('focusout', () => setTimeout(() => { if (!campo(document.activeElement)) document.body.classList.remove('teclado'); }, 0));

/* ---------- primeros pasos: cinco cosas por rol, se marcan solas ---------- */
const PASOS = {
  tour: { t: 'Haz el recorrido', d: 'Un minuto para ver dónde está cada cosa.', b: 'Empezar', run: () => E.tour() },
  buscar: { t: 'Busca cualquier cosa', d: 'Un lote, un cliente o una tarea, desde una sola caja.', b: 'Buscar', run: () => E.buscar() },
  asis: { t: 'Pregúntale al asistente', d: 'Escríbele como a un compañero: “¿qué debo atender hoy?”.', b: 'Preguntar', run: () => E.asis.open() },
  demo: { t: 'Simula un día', d: 'Mira cómo una venta o un vale mueven los demás módulos.', b: 'Simular', run: () => E.demoDia() },
  gente: { t: 'Crea las cuentas de tu gente', d: 'Cada persona entra con su usuario, su contraseña y su rol.', b: 'Crear cuentas', run: () => E.acts['nb-gente']() },
  informe: { t: 'Mira el informe gerencial', d: 'Producción, ventas y dinero del mes en una página.', b: 'Ver informe', go: 'igerencial' },
  plan: { t: 'Planea una producción', d: 'Eliges la referencia y las curvas; el sistema calcula los insumos.', b: 'Planear', a: 'pl-new', m: 'produccion' },
  esc: { t: 'Registra un vale en planta', d: 'Así avanza la curva y se suma el destajo de cada persona.', b: 'Escanear', a: 'esc', m: 'planta' },
  compra: { t: 'Haz una compra', d: 'La compra sugerida repone lo que está bajo el mínimo.', b: 'Comprar', a: 'oc-sug', m: 'compras' },
  venta: { t: 'Factura una venta', d: 'El inventario baja y la cartera sube, sin hacer nada más.', b: 'Facturar', a: 'fv-new', m: 'ventas' },
  pt: { t: 'Mira la bodega por talla', d: 'Lo que hay listo para vender, talla por talla.', b: 'Ver bodega', go: 'inventario' },
  cobro: { t: 'Registra un cobro', d: 'Abona a una factura y la cartera baja sola.', b: 'Cobrar', go: 'cuadres' },
  gasto: { t: 'Registra un gasto', d: 'Sale de la caja y aparece en los informes.', b: 'Registrar', a: 'ga-new', m: 'gastos' },
  cierre: { t: 'Cierra la caja', d: 'Cuentas el efectivo y el sistema te muestra la diferencia.', b: 'Cerrar caja', a: 'cc-new', m: 'caja', ds: { caja: 'caja' } },
  nomina: { t: 'Liquida una quincena', d: 'El destajo de cada persona ya viene sumado.', b: 'Liquidar', a: 'no-new', m: 'nomina' },
  ifin: { t: 'Mira el informe financiero', d: 'Ganancia, balance y flujo de caja, al día.', b: 'Ver informe', go: 'ifinanciero' }
};
const POR_ROL = {
  gerente: ['tour', 'buscar', 'asis', 'demo', 'informe'],
  jefe: ['tour', 'plan', 'esc', 'compra', 'asis'],
  ventas: ['tour', 'venta', 'pt', 'cobro', 'asis'],
  admin: ['tour', 'gasto', 'cierre', 'nomina', 'ifin']
};
/* lo que marca cada paso: un movimiento guardado de verdad (no el simulador) o una visita */
const POR_MOV = [
  ['plan', (m, t) => m === 'produccion' && /^Planeación/.test(t)],
  ['esc', (m, t) => m === 'produccion' && / (inicia|terminó|terminado en) /.test(t)],
  ['compra', m => m === 'compras'],
  ['venta', m => m === 'ventas'],
  ['cobro', (m, t) => m === 'cuadres' && /^Recaudo/.test(t)],
  ['gasto', m => m === 'gastos'],
  ['cierre', (m, t) => m === 'caja' && /^Cierre/.test(t)],
  ['nomina', (m, t) => m === 'nomina' && !/^Empleado/.test(t)]
];
const POR_VISITA = { igerencial: 'informe', inventario: 'pt', ifinanciero: 'ifin' };
const emit0 = E.emit;
E.emit = (mod, txt, ...r) => {
  emit0(mod, txt, ...r);
  if (!E.silent && !E.demo && !E.calla) POR_MOV.forEach(([k, f]) => { if (f(mod, String(txt))) E.paso(k); });
};

const hechos = () => E.pref.pasos || {};
const pasosRol = () => { const l = POR_ROL[E.rol()] || null; return l && E.nube && E.nube.on ? l.map(x => (x === 'demo' ? 'gente' : x)) : l; };
let reciente = '';
const marca = (k, i, ok) => ok ? svg(IC.ok, 16, 2.6) : String(i + 1);
const texto = (k, ok) => `<b>${ok ? '<span class="sr">Hecho: </span>' : ''}${esc(PASOS[k].t)}</b><small>${esc(PASOS[k].d)}</small>`;
const boton = (k, ok) => `${ok ? 'Repetir' : esc(PASOS[k].b)}<span class="sr">: ${esc(PASOS[k].t)}</span>`;
const cabeza = (n, tot) => n === tot
  ? ['¡Listo! Ya conoces lo básico', 'Puedes ocultar esta tarjeta. La guía de cada módulo sigue en el botón Guía.']
  : ['Aprende el sistema haciendo', `Cinco cosas cortas. Cada una se marca sola cuando la haces${n ? `: llevas ${n} de ${tot}` : ''}.`];
const anillo = (n, tot) => `${(n / tot * 100).toFixed(1)} 100`;
E.pasosCard = () => {
  const ks = pasosRol(); if (!ks || E.pref.pasosOff) return '';
  const p = hechos(), n = ks.filter(k => p[k]).length, [h, d] = cabeza(n, ks.length);
  const html = `<section class="pasos${n === ks.length ? ' fin' : ''}" id="pasos" aria-labelledby="ps-t">
    <header class="ps-h"><span class="ps-ring" role="img" aria-label="${n} de ${ks.length} pasos hechos"><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="tr" cx="20" cy="20" r="16"/><circle class="pr" cx="20" cy="20" r="16" pathLength="100" style="stroke-dasharray:${anillo(n, ks.length)}${n ? '' : ';opacity:0'}"/></svg><b aria-hidden="true">${n}/${ks.length}</b></span>
      <div class="ps-t"><p class="eyebrow"><i class="led" aria-hidden="true"></i>Primeros pasos<span class="ps-rol"> · ${esc(E.ROLES[E.rol()].n)}</span></p><h3 id="ps-t">${h}</h3></div>
      <button type="button" class="btn sm ghost" data-act="pasos-off">Ocultar</button><p class="note ps-d">${d}</p></header>
    <ol class="ps-l">${ks.map((k, i) => `<li data-k="${k}" class="${p[k] ? 'ok' : ''}${reciente === k ? ' just' : ''}"><span class="ps-c" aria-hidden="true">${marca(k, i, p[k])}</span><div class="ps-x">${texto(k, p[k])}</div><button type="button" class="btn sm${p[k] ? ' ghost' : ' pri'}" data-act="paso" data-k="${k}">${boton(k, p[k])}</button></li>`).join('')}</ol></section>`;
  reciente = '';
  return html;
};
/* empresa nueva en la nube: lo que hay que llenar, en orden; cada paso se marca solo con los datos */
const CONFIG = [
  { k: 'nit', t: 'Datos de la empresa', d: 'NIT, IVA y prefijo de los vales.', b: 'Completar', ok: s => !!s.cfg.nit, run: () => { const c = $('#cfg'); if (c) c.click(); } },
  { k: 'areas', t: 'Áreas de la planta', d: 'Corte, guarnición, montaje… por donde pasa el zapato.', b: 'Crear área', ok: s => s.locs.length > 0, a: 'ar-ed', m: 'centros' },
  { k: 'destajo', t: 'Pagos al destajo', d: 'Lo que se paga por par en cada área.', b: 'Crear pago', ok: s => s.servicios.some(x => x.tipo === 'destajo'), a: 'srv-ed', m: 'productos', tab: ['prod', 'srv'] },
  { k: 'insumos', t: 'Insumos', d: 'Cuero, suelas, hilos, cajas… con su costo y mínimo.', b: 'Crear insumo', ok: s => s.mp.length > 0, a: 'mp-ed', m: 'productos', tab: ['prod', 'ins'] },
  { k: 'terceros', t: 'Proveedores y clientes', d: 'A quién le compras y a quién le vendes.', b: 'Crear', ok: s => s.terceros.some(t => t.tipo === 'proveedor') && s.terceros.some(t => t.tipo === 'cliente' && !/mostrador/i.test(t.nombre)), a: 'ter-ed', m: 'terceros', ds: s => ({ tipo: s.terceros.some(t => t.tipo === 'proveedor') ? 'cliente' : 'proveedor' }) },
  { k: 'linea', t: 'Línea de producción', d: 'Las áreas en orden y lo que se paga en cada una.', b: 'Crear línea', ok: s => s.lineas.length > 0, a: 'ln-ed', m: 'productos', tab: ['prod', 'ln'] },
  { k: 'refs', t: 'Referencias y plantillas', d: 'Cada modelo: precio, tallas, colores e insumos.', b: 'Crear referencia', ok: s => s.plantillas.length > 0, a: s => s.refs.length ? 'plt-ed' : 'ref-ed', m: 'productos', tab: ['prod', 'ref'] },
  { k: 'gente', t: 'Empleados', d: 'Quién trabaja y en qué área.', b: 'Agregar', ok: s => s.empleados.length > 1, a: 'em-ed', m: 'nomina' },
  { k: 'dinero', t: 'Dinero con que empiezas', d: 'Lo que hay hoy en la caja o en el banco.', b: 'Registrar', ok: s => s.movs.length > 0, a: 'mv-new', m: 'caja', ds: () => ({ tipo: 'ingreso', cta: 'caja' }) }
];
E.CONFIG = CONFIG;
E.configCard = () => {
  if (!(E.nube && E.nube.on) || E.rol() !== 'gerente' || E.pref.cfgOff) return '';
  const s = E.S, ok = CONFIG.map(c => { try { return !!c.ok(s); } catch (e) { return false; } }), n = ok.filter(Boolean).length;
  if (n === CONFIG.length) return '';
  const sig = ok.indexOf(false);
  return `<section class="pasos cfgc" id="configura" aria-labelledby="cf-t">
    <header class="ps-h"><span class="ps-ring" role="img" aria-label="${n} de ${CONFIG.length} listos"><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="tr" cx="20" cy="20" r="16"/><circle class="pr" cx="20" cy="20" r="16" pathLength="100" style="stroke-dasharray:${(n / CONFIG.length * 100).toFixed(1)} 100${n ? '' : ';opacity:0'}"/></svg><b aria-hidden="true">${n}/${CONFIG.length}</b></span>
      <div class="ps-t"><p class="eyebrow"><i class="led" aria-hidden="true"></i>Empresa nueva</p><h3 id="cf-t">Configura ${esc(s.cfg.empresa)}</h3></div>
      <span class="cfg-bts">${E.btn('arranque', 'Paso a paso', 'sm pri')}<button type="button" class="btn sm ghost" data-act="cfg-off">Ocultar</button></span><p class="note ps-d">Llena esto en orden y luego ya puedes comprar, producir y vender. Cada paso se marca solo. Con “Paso a paso” te explico cada uno con un ejemplo y puedes pegar listas de Excel.</p></header>
    <ol class="ps-l">${CONFIG.map((c, i) => `<li data-k="${c.k}" class="${ok[i] ? 'ok' : ''}"><span class="ps-c" aria-hidden="true">${ok[i] ? svg(IC.ok, 16, 2.6) : i + 1}</span><div class="ps-x"><b>${ok[i] ? '<span class="sr">Listo: </span>' : ''}${esc(c.t)}</b><small>${esc(c.d)}</small></div><button type="button" class="btn sm${i === sig ? '' : ' ghost'}" data-act="cfg-paso" data-k="${c.k}">${ok[i] ? 'Ver' : esc(c.b)}<span class="sr">: ${esc(c.t)}</span></button></li>`).join('')}</ol></section>`;
};
E.acts['cfg-paso'] = b => {
  const c = CONFIG.find(x => x.k === b.dataset.k); if (!c) return;
  const s = E.S, hecho = c.ok(s);
  if (c.run) return c.run();
  if (c.tab) E.ui[c.tab[0]] = c.tab[1];
  if (hecho) return E.go(c.m);
  E.hacer(typeof c.a === 'function' ? c.a(s) : c.a, c.m, c.ds ? c.ds(s) : {});
};
E.acts['cfg-off'] = () => { E.pref.cfgOff = 1; E.savePref(); E.refresh(); };
/* marca un paso y, si la tarjeta está a la vista, la actualiza sin quitarle el foco a nadie */
E.paso = k => {
  if (!PASOS[k]) return;
  const p = E.pref.pasos || (E.pref.pasos = {});
  if (p[k]) return;
  p[k] = 1; E.savePref(); reciente = k;
  const c = $('#pasos'), ks = pasosRol(); if (!c || !ks) return;
  const n = ks.filter(x => p[x]).length, [h, d] = cabeza(n, ks.length), li = c.querySelector(`li[data-k="${k}"]`);
  if (li) {
    li.classList.add('ok', 'just');
    li.querySelector('.ps-c').innerHTML = marca(k, 0, true);
    li.querySelector('.ps-x').innerHTML = texto(k, true);
    const b = li.querySelector('button'); b.classList.replace('pri', 'ghost'); b.innerHTML = boton(k, true);
    reciente = '';
  }
  const pr = c.querySelector('.pr'); pr.style.strokeDasharray = anillo(n, ks.length); pr.style.opacity = '';
  c.querySelector('.ps-ring').setAttribute('aria-label', `${n} de ${ks.length} pasos hechos`);
  c.querySelector('.ps-ring b').textContent = `${n}/${ks.length}`;
  c.querySelector('#ps-t').textContent = h; c.querySelector('.ps-d').textContent = d;
  c.classList.toggle('fin', n === ks.length);
};
E.acts.paso = b => {
  const x = PASOS[b.dataset.k]; if (!x) return;
  if (x.run) x.run(); else if (x.go) E.go(x.go); else E.hacer(x.a, x.m, x.ds);
};
E.acts['pasos-off'] = () => {
  E.pref.pasosOff = 1; E.savePref(); E.refresh();
  const v = $('#view'); if (v) v.focus({ preventScroll: true });
};
E.acts['pasos-on'] = () => {
  document.querySelectorAll('.ov').forEach(o => o.remove());
  delete E.pref.pasosOff; E.savePref();
  if (E.current() === 'inicio') E.refresh(); else E.go('inicio');
  setTimeout(() => { const c = $('#pasos'); if (c) c.scrollIntoView({ block: 'center', behavior: E.quieto() ? 'auto' : 'smooth' }); }, 120);
};

/* en cada cambio de pantalla: el rol pudo cambiar, los pendientes también; las visitas marcan pasos */
E.hooks.push(id => {
  if (rolBar !== E.rol()) pintarBar(); else { marcar(); E.badges(); }
  if (POR_VISITA[id] && !E.demo) E.paso(POR_VISITA[id]);
});
}
