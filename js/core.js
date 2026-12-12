/* Núcleo: utilidades, estado, enrutador, componentes de interfaz y bus de conexiones */
{
const E = window.ERP = { mods: {}, acts: {}, ui: {}, silent: false, S: null };
const $ = (s, r = document) => r.querySelector(s);
E.$ = $;

/* ---------- formato ---------- */
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
E.esc = s => String(s ?? '').replace(/[&<>"']/g, c => MAP[c]);
const nf0 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
E.money = n => (n < 0 ? '−$' : '$') + nf0.format(Math.abs(Math.round(n || 0)));
E.mshort = n => {
  const a = Math.abs(n || 0), s = n < 0 ? '−$' : '$';
  if (a >= 1e6) return s + nf1.format(a / 1e6) + ' M';
  if (a >= 1e3) return s + nf0.format(a / 1e3) + ' mil';
  return s + nf0.format(a);
};
E.num = n => nf2.format(n || 0);
E.int = n => nf0.format(n || 0);
const pad = n => String(n).padStart(2, '0');
const fmtD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
E.parse = parse;
E.today = () => fmtD(new Date());
E.addDays = (f, n) => { const d = parse(f); d.setDate(d.getDate() + n); return fmtD(d); };
E.diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
E.fdate = f => { if (!f) return ''; const d = parse(f); return `${d.getDate()} ${MES[d.getMonth()]}`; };
E.flong = f => { const d = parse(f); return `${DIA[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]} de ${d.getFullYear()}`; };
E.dow = f => parse(f).getDay();
E.hora = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/* marcas de tiempo de los escaneos: 'AAAA-MM-DD HH:MM' */
E.now = () => `${E.today()} ${E.hora()}`;
E.tsAt = (f, min) => `${f} ${pad(Math.floor(min / 60))}:${pad(Math.round(min % 60))}`;
const pts = t => { const [f, h = '00:00'] = t.split(' '), [H, M] = h.split(':').map(Number), d = parse(f); d.setHours(H, M); return d; };
E.mins = (a, b) => Math.round((pts(b) - pts(a)) / 6e4);
/* minutos de jornada (7:00 a 17:30, lunes a sábado): lo que queda abierto de noche no cuenta como trabajo */
const J0 = 7 * 60, J1 = 17 * 60 + 30, hm = t => { const [H, M] = (t || '00:00').split(':').map(Number); return H * 60 + M; };
E.minsHab = (a, b) => {
  if (!a || !b || b <= a) return 0;
  const [fa, ha] = a.split(' '), [fb, hb] = b.split(' ');
  if (fa === fb) return hm(hb) - hm(ha);
  let m = Math.max(0, J1 - Math.max(hm(ha), J0)) + Math.max(0, Math.min(hm(hb), J1) - J0);
  for (let d = E.addDays(fa, 1); d < fb; d = E.addDays(d, 1)) if (parse(d).getDay() !== 0) m += J1 - J0;
  return m;
};
E.fts = t => t ? `${E.fdate(t.slice(0, 10))} ${t.slice(11)}` : '';
E.fdur = m => { m = Math.max(0, Math.round(m || 0)); const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60; return [d ? d + ' d' : '', h ? h + ' h' : '', mm || (!d && !h) ? mm + ' min' : ''].filter(Boolean).join(' '); };
/* combinación de colores de un zapato, con muestras */
const HEX = { NEGRO: '#1d1b1a', AZULREY: '#2348b5', BLANCO: '#f5f3ee', GRIS: '#8d9096', CAFE: '#6b4226', MIEL: '#c98a3e', ROJO: '#b3261e', BEIGE: '#d8c3a0', VERDE: '#3c6e47', ROSA: '#e9a0b4' };
E.hex = c => HEX[String(c).toUpperCase().replace(/\s/g, '')] || '#a3b1c9';
E.comb = (c, small) => `<span class="comb${small ? ' sm' : ''}" title="${E.esc(c)}">${String(c).split('-').map(x => `<i style="background:${E.hex(x)}"></i>`).join('')}<span>${E.esc(c)}</span></span>`;

/* ---------- catálogo de módulos ---------- */
E.groups = [
  { id: 'op', n: 'Operación', mods: ['produccion', 'inventario', 'productos', 'centros'] },
  { id: 'com', n: 'Comercial', mods: ['ventas', 'compras', 'terceros'] },
  { id: 'fin', n: 'Finanzas', mods: ['caja', 'bancos', 'cuadres', 'gastos'] },
  { id: 'per', n: 'Personal', mods: ['nomina'] },
  { id: 'inf', n: 'Informes y archivo', mods: ['igerencial', 'ifinanciero', 'archivos'] }
];
E.meta = {
  inicio: { t: 'Panel de la fábrica', s: 'Panel', g: 'inf', d: 'Todo el sistema en una vista.' },
  produccion: { t: 'Producción', g: 'op', d: 'Planeación por curvas, vales con QR y escaneo en cada área.' },
  inventario: { t: 'Inventario', g: 'op', d: 'Bodega de producción, bodegas por área, producto terminado y kardex.' },
  productos: { t: 'Productos', g: 'op', d: 'Líneas, plantillas de producción, referencias, insumos y servicios.' },
  centros: { t: 'Centros productivos', s: 'Centros', g: 'op', d: 'Cada sede y sus áreas de producción, con su carga.' },
  ventas: { t: 'Ventas', g: 'com', d: 'Pedidos de clientes y facturas por referencia, combinación y talla.' },
  compras: { t: 'Compras', g: 'com', d: 'Compras de insumos de contado o a crédito, cartera y abonos.' },
  terceros: { t: 'Clientes y proveedores', s: 'Terceros', g: 'com', d: 'Fichas con sucursales, cupos y estados de cuenta.' },
  caja: { t: 'Caja', g: 'fin', d: 'Una caja por usuario: entradas, salidas, transferencias y cierre.' },
  bancos: { t: 'Bancos', g: 'fin', d: 'Cuentas, consignaciones, retiros y traslados.' },
  cuadres: { t: 'Cuadres', g: 'fin', d: 'Cuentas por cobrar, por pagar y abonos.' },
  gastos: { t: 'Gastos', g: 'fin', d: 'Arriendo, servicios, transporte y mantenimiento.' },
  nomina: { t: 'Nómina', g: 'per', d: 'Salario fijo y destajo por cada servicio escaneado.' },
  igerencial: { t: 'Informes gerenciales', s: 'Inf. gerenciales', g: 'inf', d: 'Productividad, tiempos por área, tareas e insumo por producción.' },
  ifinanciero: { t: 'Informes financieros', s: 'Inf. financieros', g: 'inf', d: 'Estado de resultados, balance, de la utilidad al patrimonio y cierre.' },
  archivos: { t: 'Archivos', g: 'inf', d: 'Documentos generados, vales, fotos y videos de referencias.' },
  planta: { t: 'Modo planta', s: 'Modo planta', g: 'op', d: 'La pantalla del operario: escanear el vale de su área y ver lo que lleva ganado.' }
};
E.groups[0].mods.unshift('planta');
/* qué módulo alimenta a cuál: es la base del mapa y de los chips "Conectado con" */
E.edges = [
  ['terceros', 'compras'], ['compras', 'inventario'], ['compras', 'cuadres'], ['compras', 'bancos'],
  ['productos', 'produccion'], ['inventario', 'produccion'], ['centros', 'produccion'], ['produccion', 'inventario'],
  ['produccion', 'nomina'], ['produccion', 'compras'], ['inventario', 'ventas'], ['terceros', 'ventas'],
  ['ventas', 'cuadres'], ['ventas', 'caja'], ['cuadres', 'caja'], ['cuadres', 'bancos'], ['caja', 'bancos'],
  ['gastos', 'caja'], ['gastos', 'bancos'], ['nomina', 'bancos'], ['productos', 'inventario'],
  ['produccion', 'igerencial'], ['ventas', 'igerencial'], ['bancos', 'ifinanciero'], ['ventas', 'ifinanciero'],
  ['gastos', 'ifinanciero'], ['ventas', 'archivos'], ['compras', 'archivos'], ['produccion', 'archivos'],
  ['planta', 'produccion'], ['planta', 'nomina'], ['ventas', 'produccion']
];
E.links = id => {
  const s = new Set();
  E.edges.forEach(([a, b]) => { if (a === id) s.add(b); if (b === id) s.add(a); });
  if (id !== 'archivos') s.add('archivos');
  return [...s];
};

/* ---------- iconos propios, todos con el mismo trazo ---------- */
const IC = {
  inicio: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  pedidos: 'M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 14l2 2 4-4',
  planta: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 20h1M20 14v1M6.5 6.5h1M16.5 6.5h1M6.5 16.5h1',
  ayuda: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17.2v.1',
  ia: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z',
  produccion: 'M2 18h20M3 18c0-5 1-9 2.5-11h4c0 2.5 1.8 4 4.5 4.6l5 1.2c2 .5 3 1.8 3 3.2v2M7 7v4M10 9.5l-1.5 2',
  inventario: 'M3 21h18M4 21V12h7v9M13 21v-6h7v6M7.5 12V5h7v7',
  productos: 'M3 8l9-4 9 4v9l-9 4-9-4zM3 8l9 4 9-4M12 12v9M7.5 6l9 4',
  centros: 'M3 21V11l5 3v-3l5 3V7h3l.8-3h1.4l.8 3v14zM3 21h18M7 17h2M12 17h2',
  ventas: 'M3 12V4h8l10 10-8 8zM7.5 8a.5.5 0 1 0 0-.01',
  compras: 'M3 4h2.2l2.3 11h11l2-8H6.3M9 20.5a1 1 0 1 0 0-.01M18 20.5a1 1 0 1 0 0-.01',
  terceros: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.4a3.5 3.5 0 0 1 0 6.6M18.5 14.4c2 .7 3.5 2.8 3.5 5.6',
  caja: 'M4 4h16v14H4zM7 18v2.5M17 18v2.5M12 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 8V6.5M16.5 11H15',
  bancos: 'M3 9.5L12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18',
  cuadres: 'M12 4v16M7 20h10M4 8h16M4 8l-2.5 6a2.5 2.5 0 0 0 5 0zM20 8l-2.5 6a2.5 2.5 0 0 0 5 0z',
  gastos: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  nomina: 'M3 7h18v12H3zM5 7l1.5-3h11L19 7M16 13h2M3 11h18',
  igerencial: 'M4 20V11M10 20V5M16 20v-6M2 20.5h20',
  ifinanciero: 'M3 17l6-6 4 4 8-8M15 7h6v6M3 21h18',
  archivos: 'M3 6h6l2 2h10v11H3zM3 10h18'
};
E.icon = (id, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[id] || IC.inicio}"/></svg>`;
E.iconPath = id => IC[id] || IC.inicio;
/* ---------- marca Jobbott: el robot de líneas neón sobre azul marino ---------- */
const BOT = `<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><ellipse cx="50" cy="50.2" rx="24" ry="25"/><ellipse cx="50.6" cy="51" rx="26.4" ry="22.4" transform="rotate(11 50.6 51)"/><path d="M35.6 30.6L30.6 27M64.4 30.6L69.4 27"/></g><g fill="currentColor"><circle cx="29.4" cy="26.2" r="2.1"/><circle cx="70.6" cy="26.2" r="2.1"/><circle class="bot-eye" cx="42.4" cy="61.6" r="2.2"/><circle class="bot-eye" cx="58.4" cy="61.6" r="2.2"/></g>`;
/* el logo completo (cuadro azul, escuadra y robot) o solo la cara del robot para avatares */
E.logo = (s = 40, cls = '') => `<svg class="jb-logo ${cls}" width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="22.5" fill="#00095F"/><path class="jb-brk" d="M12.2 78.6V12.4h66.6" fill="none" stroke="#8BD2FF" stroke-width="1.2"/><g style="color:#7DF6FF">${BOT}</g></svg>`;
E.bot = (s = 24, cls = '') => `<svg class="jb-bot ${cls}" width="${s}" height="${s}" viewBox="18 18 64 64" aria-hidden="true">${BOT}</svg>`;
E.MARCA = 'Jobbott';
E.tile = (id, s = 44) => `<span class="tile g-${(E.meta[id] || E.meta[{ pedidos: 'ventas' }[id]] || { g: 'op' }).g}" style="width:${s}px;height:${s}px">${E.icon(id, Math.round(s * .52))}</span>`;
E.short = id => E.meta[id].s || E.meta[id].t;
E.chip = id => `<button type="button" class="chip g-${E.meta[id].g}" data-go="${id}">${E.icon(id, 14)}${E.esc(E.short(id))}</button>`;

/* ---------- componentes ---------- */
E.kpis = arr => `<div class="kpis">${arr.map(k => `<div class="kpi ${k.c || ''}"><span class="kl">${E.esc(k.l)}</span><b class="kv">${k.v}</b>${k.s ? `<span class="ks">${k.s}</span>` : ''}</div>`).join('')}</div>`;
E.table = (cols, rows, o = {}) => rows.length
  ? `<div class="scroll"><table class="t ${o.cls ?? 'stack'}"><thead><tr>${cols.map(c => `<th class="${c.n ? 'n' : ''}">${E.esc(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${c.n ? 'n' : ''}" data-l="${E.esc(c.h)}">${c.f ? c.f(r) : E.esc(r[c.k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : `<div class="empty">${E.esc(o.empty || 'Todavía no hay registros.')}</div>`;
E.bar = (p, c = '') => `<span class="bar ${c}"><i style="width:${Math.max(0, Math.min(100, p || 0)).toFixed(1)}%"></i></span>`;
E.hbars = (rows, c = '') => {
  if (!rows.length) return '<div class="empty">Sin datos en el periodo.</div>';
  const max = Math.max(...rows.map(r => r.v), 1);
  return `<div class="hb">${rows.map(r => `<span title="${E.esc(r.l)}">${E.esc(r.l)}</span>${E.bar(r.v / max * 100, r.c || c)}<b>${r.t}</b>`).join('')}</div>`;
};
E.tabs = (key, list, def) => {
  const cur = E.ui[key] || def;
  return [`<div class="tabs" role="tablist">${list.map(([id, l]) => `<button type="button" role="tab" aria-selected="${id === cur}" data-tabk="${key}" data-tab="${id}">${E.esc(l)}</button>`).join('')}</div>`, cur];
};
E.head = (id, acts = '') => `<div class="mhead"><div class="mt">${E.tile(id, 48)}<div><p class="md">${E.esc(E.meta[id].d)}</p><p class="ml"><span>Conectado con</span>${E.links(id).map(E.chip).join('')}</p></div></div><div class="acts">${acts}</div></div>${E.guia ? E.guia(id) : ''}`;
E.btn = (act, label, cls = '', data = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${data}>${E.esc(label)}</button>`;

/* formularios */
E.fld = (id, label, input, cls = '') => `<label class="fld ${cls}" for="${id}"><span>${E.esc(label)}</span>${input}</label>`;
E.inp = (id, attrs = '') => `<input id="${id}" name="${id}" ${attrs}>`;
E.sel = (id, opts, val, attrs = '') => `<select id="${id}" name="${id}" ${attrs}>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${E.esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${E.esc(t)}</option>`; }).join('')}</select>`;
E.v = (form, id) => (form.querySelector('#' + id) || {}).value;
E.nv = (form, id) => +(E.v(form, id) || 0);

/* modal propio: el visor no permite alert ni confirm */
E.modal = ({ title, body, ok = 'Guardar', wide, onOk, onOpen, guard = true }) => {
  const w = document.createElement('div'), prev = $('#modal-root').lastElementChild, prevT = prev && prev.querySelector('.dlg') ? prev.querySelector('.dlg').getAttribute('aria-label') : '';
  w.className = 'ov' + (prevT ? ' sobre' : '');
  w.innerHTML = `<div class="dlg ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${E.esc(title)}"><header>${prevT ? `<button type="button" class="dback" data-x aria-label="Volver a ${E.esc(prevT)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>` : ''}<h2>${prevT ? `<small class="dprev">${E.esc(prevT)}</small>` : ''}${E.esc(title)}</h2><button type="button" class="x" data-x aria-label="Cerrar">×</button></header><form novalidate><div class="body">${body}</div><p class="err" role="alert"></p><footer><button type="button" class="btn" data-x>${ok ? 'Cancelar' : 'Cerrar'}</button>${ok ? `<button class="btn pri" type="submit">${E.esc(ok)}</button>` : ''}</footer></form></div>`;
  $('#modal-root').append(w);
  const form = w.querySelector('form');
  /* si la persona escribió algo, cerrar pide confirmación: así no se pierde un formulario a medias */
  let dirty = false;
  const marca = e => { if (guard && e.isTrusted) dirty = true; };
  form.addEventListener('input', marca); form.addEventListener('change', marca);
  const intentar = () => {
    if (!dirty) return close();
    let g = w.querySelector('.guard');
    if (!g) {
      g = document.createElement('div'); g.className = 'guard'; g.setAttribute('role', 'alert');
      g.innerHTML = '<p><b>¿Cerrar sin guardar?</b> Lo que escribiste en este formulario se pierde.</p><div><button type="button" class="btn sm" data-g="seguir">Seguir editando</button><button type="button" class="btn sm bad" data-g="cerrar">Cerrar sin guardar</button></div>';
      w.querySelector('.dlg').append(g);
      g.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'cerrar') close(); else { g.remove(); const f = form.querySelector('input:not([type=hidden]),select,textarea'); if (f) f.focus(); } });
    }
    g.querySelector('[data-g=seguir]').focus();
  };
  const onKey = e => { if (e.key === 'Escape' && w.isConnected && w === $('#modal-root').lastElementChild) { e.preventDefault(); intentar(); } };
  const close = () => { w.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  w.addEventListener('mousedown', e => { if (e.target === w) intentar(); });
  w.addEventListener('click', e => { if (e.target.closest('[data-x]')) intentar(); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    try { if (onOk && onOk(form) === false) return; close(); E.refresh(); }
    catch (err) { form.querySelector('.err').textContent = err.message; errEnvio = err.message; }
  });
  /* el error de guardar se quita apenas la persona corrige algo */
  let errEnvio = '';
  const limpiar = () => { const e = form.querySelector(':scope > .err'); if (errEnvio && e && e.textContent === errEnvio) e.textContent = ''; errEnvio = ''; };
  form.addEventListener('input', limpiar); form.addEventListener('change', limpiar);
  if (onOpen) onOpen(form, w);
  setTimeout(() => { if (!w.isConnected || w.contains(document.activeElement) && document.activeElement !== w) return; const f = form.querySelector('input:not([type=hidden]),select,textarea') || w.querySelector('[data-x]'); if (f) f.focus(); }, 40);
  return { el: w, form, close };
};
/* lector de QR con la cámara del equipo (si el navegador lo permite); devuelve con qué apagarla */
E.hayCamaraQR = () => 'BarcodeDetector' in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
E.leerQR = async (box, alLeer) => {
  let stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  const vid = document.createElement('video'); vid.srcObject = stream; vid.playsInline = true; vid.muted = true; await vid.play();
  box.innerHTML = ''; box.append(vid);
  const det = new BarcodeDetector({ formats: ['qr_code'] }), parar = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const loop = async () => { if (!stream || !box.isConnected) return parar(); try { const r = await det.detect(vid); if (r[0]) { parar(); alLeer(r[0].rawValue); return; } } catch (e) { /* sigue intentando */ } requestAnimationFrame(loop); };
  loop();
  return parar;
};
/* código nuevo que no choca con uno que ya exista */
E.nid = (lista, pref, pad = 2) => { const cod = n => pref + String(n).padStart(pad, '0'); let n = lista.length + 1; while (lista.some(x => x.id === cod(n))) n++; return cod(n); };
/* cuando falta algo para poder hacer una acción (empresa recién creada): explica qué crear primero, con el botón para hacerlo */
const MOD_ACT = { 'ar-ed': 'centros', 'ct-ed': 'centros', 'ln-ed': 'productos', 'ref-ed': 'productos', 'plt-ed': 'productos', 'mp-ed': 'productos', 'pi-ed': 'productos', 'srv-ed': 'productos', 'ter-ed': 'terceros', 'em-ed': 'nomina' };
E.falta = (title, msg, pasos = []) => {
  /* solo se ofrece el botón si el rol de la persona puede hacer ese paso */
  const puede = act => { const m = act.startsWith('go:') ? act.slice(3) : MOD_ACT[act]; return !m || !E.puede || E.puede(m); };
  const si = pasos.filter(([act]) => puede(act)), no = pasos.length && !si.length;
  return E.modal({
    title, ok: '',
    body: `<p class="md" style="margin:0">${msg}</p>${no ? '<p class="note" style="margin:10px 0 0">Tu rol no tiene acceso a esa parte: pídeselo al gerente o al jefe de producción.</p>' : ''}${si.length ? `<div class="acts" style="margin-top:14px">${si.map(([act, label, extra = ''], i) => `<button type="button" class="btn ${i ? '' : 'pri'}" ${act.startsWith('go:') ? `data-go="${act.slice(3)}"` : `data-act="${act}" data-x`} ${extra}>${E.esc(label)}</button>`).join('')}</div>` : ''}`
  });
};
/* lo que hay que configurar, en orden, para producir y vender; muestra el siguiente paso si falta alguno */
const PASOS_PROD = [
  ['locs', 'Áreas de la planta', 'corte, guarnición, montaje…', 'ar-ed', 'Nueva área'],
  ['lineas', 'Línea de producción', 'las áreas por donde pasa el zapato, en orden', 'ln-ed', 'Nueva línea'],
  ['refs', 'Referencia', 'el modelo de zapato con su precio', 'ref-ed', 'Nueva referencia'],
  ['plantillas', 'Plantilla de producción', 'curva de tallas, colores e insumos de la referencia', 'plt-ed', 'Nueva plantilla']];
E.faltaProd = (title, para, hasta = 4) => {
  const s = E.S, pasos = PASOS_PROD.slice(0, hasta), i = pasos.findIndex(p => !(s[p[0]] || []).length);
  if (i < 0) return false;
  const lista = pasos.map((p, k) => `<li class="${k < i ? 'ok' : k === i ? 'ya' : ''}"><b>${p[1]}</b><span>${k < i ? 'Listo' : p[2]}</span></li>`).join('');
  E.falta(title, `${para}, primero falta un paso: <b>${pasos[i][1].toLowerCase()}</b>.</p><ol class="pasosf">${lista}</ol><p class="note" style="margin:0">Cada paso toma un minuto. Al terminar uno, vuelve aquí y sigue con el siguiente.`, [[pasos[i][3], pasos[i][4]]]);
  return true;
};
E.confirm = (title, msg, okLabel, fn) =>E.modal({ title, body: `<p style="margin:0">${msg}</p>`, ok: okLabel, onOk: () => { fn(); } });

/* ---------- bus de conexiones ---------- */
E.emit = (mod, txt, fx = [], f) => {
  const S = E.S;
  fx = [...new Set(fx)].filter(x => x !== mod && E.meta[x]);
  S.log.unshift({ f: f || E.today(), h: E.silent ? '' : E.hora(), mod, txt, fx });
  if (S.log.length > 400) S.log.length = 400;
  if (!E.silent && !E.calla) { E.save(); toast(mod, txt, fx); setTimeout(() => E.pulse(mod, fx), 80); }
};
/* aviso de lo que pasó: se va solo a los 5 s, se queda mientras el puntero o el foco estén encima */
function toast(mod, txt, fx) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<p>${E.chip(mod)} ${E.ligar ? E.ligar(E.esc(txt)) : E.esc(txt)}</p><div><small>Actualizó</small>${fx.map(E.chip).join('')}</div><button type="button" class="tx" aria-label="Cerrar aviso">×</button>`;
  const box = $('#toasts');
  box.prepend(el);
  while (box.children.length > 3) box.lastChild.remove();
  let t = 0;
  const arm = () => { clearTimeout(t); t = setTimeout(() => el.remove(), 5000); }, hold = () => clearTimeout(t);
  el.addEventListener('mouseenter', hold); el.addEventListener('mouseleave', arm);
  el.addEventListener('focusin', hold); el.addEventListener('focusout', arm);
  el.querySelector('.tx').addEventListener('click', () => el.remove());
  arm();
}
E.pulse = (mod, fx) => {
  [mod, ...fx].forEach((id, i) => {
    const a = document.querySelector(`.ni[data-id="${id}"]`);
    if (!a) return;
    setTimeout(() => { a.classList.add('ping'); setTimeout(() => a.classList.remove('ping'), 1400); }, i * 140);
  });
  if (E.mapPulse) E.mapPulse(mod, fx);
};

/* ---------- persistencia en este navegador ---------- */
const KEY = 'aurora-erp-calzado-v4';
E.save = () => { try { localStorage.setItem(KEY, JSON.stringify(E.S)); } catch (e) { /* sin almacenamiento: sigue en memoria */ } };
E.load = () => { try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
E.reset = () => { E.S = E.seed(); E.save(); E.refresh(); };

/* ---------- enrutador por #modulo ---------- */
E.current = () => { const h = location.hash.slice(1); return E.meta[h] ? h : 'inicio'; };
E.go = id => { if (location.hash.slice(1) !== id) location.hash = id; else E.refresh(); };
E.refresh = () => {
  if (!E.S) return; /* todavía en la entrada: no hay empresa que pintar */
  const id = E.current(), m = E.meta[id], v = $('#view');
  document.querySelectorAll('.ni').forEach(a => { if (a.dataset.id === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#ttl').textContent = m.t;
  $('#sub').textContent = `${E.S.cfg.empresa} · ${E.flong(E.today())}`;
  const eye = $('#eye');
  if (eye) {
    const all = E.groups.flatMap(g => g.mods), g = E.groups.find(x => x.mods.includes(id)), i = all.indexOf(id);
    eye.innerHTML = `<i class="led" aria-hidden="true"></i>${g ? `${E.esc(g.n)} · ${String(i + 1).padStart(2, '0')}/${all.length}` : 'Panel general · en línea'}`;
  }
  $('#emp').textContent = E.S.cfg.empresa;
  v.className = 'view v-' + id;
  if (E.ro) { E.ro.disconnect(); E.ro = null; }
  E.mapPulse = null;
  try { E.mods[id] ? E.mods[id](v) : (v.innerHTML = '<div class="empty">Módulo en preparación.</div>'); }
  catch (err) { v.innerHTML = `<div class="empty">No se pudo mostrar este módulo: ${E.esc(err.message)}</div>`; console.error(err); }
  E.hooks.forEach(f => { try { f(id); } catch (err) { console.error(err); } });
};
/* lo que otros archivos quieren hacer cada vez que se pinta un módulo (contadores del menú, barra inferior…) */
E.hooks = [];
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
E.quieto = quieto;
let lastId = null;
addEventListener('hashchange', () => {
  const id = E.current();
  if (E.pref) { E.pref.recent = [id, ...(E.pref.recent || []).filter(x => x !== id)].slice(0, 5); E.savePref(); }
  document.querySelectorAll('.ov').forEach(o => o.remove());
  const pintar = () => { E.refresh(); if (id !== lastId) { window.scrollTo(0, 0); lastId = id; } };
  if (document.startViewTransition && !quieto() && id !== lastId && document.visibilityState === 'visible') { const vt = document.startViewTransition(pintar); vt.ready.catch(() => {}); } else pintar();
  closeSide();
});

/* preferencias de esta persona: rol, recorrido visto, guías ocultas (no se borran al reiniciar los datos) */
const PKEY = 'aurora-erp-pref-v1';
E.pref = (() => { try { return JSON.parse(localStorage.getItem(PKEY)) || {}; } catch (e) { return {}; } })();
E.savePref = () => { try { localStorage.setItem(PKEY, JSON.stringify(E.pref)); } catch (e) { /* sin almacenamiento */ } };
/* apariencia: automática (la del equipo), clara u oscura */
const SUN = 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', MOON = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z';
E.dark = () => E.pref.theme === 'dark' || (E.pref.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
E.applyTheme = () => {
  const r = document.documentElement, t = E.pref.theme;
  if (t === 'light' || t === 'dark') r.dataset.theme = t; else delete r.dataset.theme;
  const b = $('#theme'); if (!b) return;
  const d = E.dark();
  b.setAttribute('aria-label', d ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  b.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d ? SUN : MOON}"/></svg>`;
};
E.applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => E.applyTheme());
E.nav = () => {
  const ok = E.rolMods ? E.rolMods() : null, all = !ok || E.ui.navAll;
  const top = E.rolNav ? E.rolNav() : '';
  $('#nav').innerHTML = top + `<a class="ni" data-id="inicio" href="#inicio">${E.tile('inicio', 28)}Panel</a>` + E.groups.map(g => { const ms = g.mods.filter(id => all || ok.includes(id)); return ms.length ? `<div class="ng"><p>${E.esc(g.n)}</p>${ms.map(id => `<a class="ni" data-id="${id}" href="#${id}">${E.tile(id, 28)}${E.esc(E.short(id))}</a>`).join('')}</div>` : ''; }).join('')
    + (ok && ok.length < 17 ? `<button type="button" class="ni more" id="nav-all">${all ? 'Ver solo mis módulos' : 'Ver todos los módulos'}</button>` : '');
  const b = $('#nav-all'); if (b) b.addEventListener('click', () => { E.ui.navAll = !E.ui.navAll; E.nav(); E.refresh(); });
  if (E.badges) E.badges();
};
const side = $('#side'), scrim = $('#scrim');
let sideDe = null;
function closeSide(volver) {
  if (!side.classList.contains('open')) return;
  side.classList.remove('open'); scrim.classList.remove('on'); $('#menu').setAttribute('aria-expanded', 'false');
  if (volver === true && sideDe && document.contains(sideDe)) sideDe.focus();
}
const openSide = () => {
  sideDe = document.activeElement;
  side.classList.add('open'); scrim.classList.add('on'); $('#menu').setAttribute('aria-expanded', 'true');
  setTimeout(() => { const a = side.querySelector('.ni[aria-current=page]') || side.querySelector('.ni'); if (a) a.focus(); }, 80);
};
E.side = { open: openSide, close: closeSide, abierto: () => side.classList.contains('open') };
$('#menu').setAttribute('aria-expanded', 'false');
$('#menu').addEventListener('click', openSide);
scrim.addEventListener('click', () => closeSide(true));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('open') && !document.querySelector('.ov,.cmd-ov,.tour,.sheet-ov')) closeSide(true); });

/* clics delegados: navegación, pestañas y acciones de los módulos */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); document.querySelectorAll('.ov').forEach(o => o.remove()); E.go(g.dataset.go); return; }
  const t = e.target.closest('[data-tab]');
  if (t) {
    const k = t.dataset.tabk, lista = t.closest('.tabs'), antes = lista && lista.querySelector('[aria-selected=true]');
    const de = antes && antes !== t ? { x: antes.offsetLeft, w: antes.offsetWidth } : null;
    E.ui[k] = t.dataset.tab; E.refresh();
    if (de) deslizar(k, de);
    return;
  }
  const a = e.target.closest('[data-act]');
  if (a && E.acts[a.dataset.act]) { e.preventDefault(); try { E.acts[a.dataset.act](a); } catch (err) { console.error(err); try { E.falta('No se pudo abrir', 'Esta ventana no se pudo abrir. Recarga la página e inténtalo otra vez; si sigue pasando, cuéntale a Jobbott qué estabas haciendo.'); } catch (e2) { /* nada más que hacer */ } } return; }
  /* toda la fila abre su detalle, como el botón Ver de la fila */
  const tr = e.target.closest('table.t tbody tr');
  if (tr && !e.target.closest('a,button,input,select,textarea,label,summary') && !String(getSelection() || '')) {
    const ver = [...tr.querySelectorAll('button[data-act]')].find(b => /-ver$/.test(b.dataset.act));
    if (ver) ver.click();
  }
});
/* la pastilla de la pestaña viaja de la anterior a la nueva (como un control segmentado) */
function deslizar(k, de) {
  if (quieto()) return;
  const sel = document.querySelector(`.tabs [data-tabk="${k}"][aria-selected=true]`), lista = sel && sel.closest('.tabs');
  if (!lista) return;
  const a = { x: sel.offsetLeft, w: sel.offsetWidth };
  if (Math.abs(a.x - de.x) < 2) return;
  const ind = document.createElement('i');
  ind.className = 'tab-ind'; ind.setAttribute('aria-hidden', 'true');
  lista.classList.add('sliding'); lista.prepend(ind);
  void sel.offsetWidth;
  lista.classList.remove('sliding'); lista.classList.add('slid');
  const an = ind.animate([{ transform: `translateX(${de.x}px)`, width: de.w + 'px' }, { transform: `translateX(${a.x}px)`, width: a.w + 'px' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
  const fin = () => { lista.classList.remove('slid'); setTimeout(() => ind.remove(), 240); };
  an.onfinish = fin; an.oncancel = fin;
}
}
