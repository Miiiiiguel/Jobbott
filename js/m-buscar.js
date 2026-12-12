/* Buscador: Ctrl K (o la tecla /) abre una sola caja para ir a un módulo, hacer una tarea o encontrar
   un lote, un documento, un cliente, un empleado, una referencia, un insumo o una palabra del oficio. */
{
const E = ERP, esc = E.esc, sv = E.sv;
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const can = m => !E.puede || E.puede(m);
const tileOf = m => `<span class="tile g-${E.meta[m].g}" aria-hidden="true">${E.icon(m, 17)}</span>`;
const LUPA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4"/></svg>';

/* tareas: abren su formulario dentro de su módulo, para que al guardar se vea el resultado */
const ACC = [
  { a: 'pl-new', t: 'Planear producción', m: 'produccion', k: 'curvas vales lotes producir nueva planeacion' },
  { a: 'esc', t: 'Escanear un vale', m: 'planta', k: 'qr codigo escaneo operario area' },
  { a: 'rep-new', t: 'Reportar novedad de material', m: 'produccion', k: 'perdido danado faltante reponer' },
  { a: 'pd-new', t: 'Nuevo pedido de cliente', m: 'ventas', k: 'pedido cliente encargo orden curvas entrega despacho' },
  { a: 'ct-abrir', t: 'Catálogo vivo con disponibilidad por talla', m: 'ventas', k: 'catalogo disponible tallas colores vender stock zapatos fotos' },
  { a: 'wa-disp', t: 'Disponibilidad por WhatsApp', m: 'ventas', k: 'whatsapp disponible tallas catalogo stock vendedores' },
  { a: 'tv-abrir', t: 'Pantalla de planta para el televisor', m: 'produccion', k: 'tv televisor pantalla grande en vivo tablero meta' },
  { a: 'wa-resumen', t: 'Resumen del día por WhatsApp', m: 'cuadres', k: 'whatsapp wasap mensaje celular dueno resumen reporte' },
  { a: 'fv-new', t: 'Nueva venta', m: 'ventas', k: 'factura vender facturar cliente' },
  { a: 'vale-ven', t: 'Vender por vale (escanear el QR del lote)', m: 'ventas', k: 'vale qr lote escanear codigo vender par unidad trazabilidad' },
  { a: 'fv-imp', t: 'Cargar ventas desde archivo', m: 'ventas', k: 'importar excel csv' },
  { a: 'oc-sug', t: 'Compra sugerida', m: 'compras', k: 'lo que falta deficit insumos comprar' },
  { a: 'oc-new', t: 'Nueva compra', m: 'compras', k: 'proveedor factura insumos comprar' },
  { a: 'ga-new', t: 'Registrar un gasto', m: 'gastos', k: 'arriendo energia flete transporte servicios' },
  { a: 'mv-new', t: 'Entrada de dinero', m: 'caja', ds: { tipo: 'ingreso' }, k: 'ingreso recibir plata' },
  { a: 'mv-new', t: 'Salida de dinero', m: 'caja', ds: { tipo: 'egreso' }, k: 'egreso pagar retiro plata' },
  { a: 'arranque', t: 'Paso a paso para cargar los datos de la empresa', m: 'productos', k: 'empezar configurar empresa nueva cargar datos iniciar asistente arranque' },
  { a: 'ar-pegar', t: 'Pegar una lista desde Excel (clientes, insumos, empleados)', m: 'terceros', k: 'importar excel pegar lista masivo clientes proveedores insumos empleados' },
  { a: 'ar-inv', t: 'Inventario de hoy (conteo de todo de una vez)', m: 'inventario', k: 'inventario inicial conteo fisico existencias bodega' },
  { a: 'ar-recorrido', t: 'Recorrido por la fábrica, módulo por módulo', m: 'inicio', k: 'recorrido tour ayuda como funciona aprender' },
  { a: 'tr-new', t: 'Pasar dinero entre cuentas', m: 'caja', k: 'transferir traslado banco consignar entregar efectivo aceptar recibir' },
  { a: 'cc-new', t: 'Cierre de caja', m: 'caja', k: 'contar efectivo arqueo cuadrar' },
  { go: 'cuadres', t: 'Cobrar o pagar una factura', m: 'cuadres', k: 'abono cartera recaudo deuda credito' },
  { a: 'no-new', t: 'Liquidar quincena', m: 'nomina', k: 'pagar nomina destajo salario' },
  { a: 'inv-aj', t: 'Ajustar inventario por conteo', m: 'inventario', k: 'conteo fisico corregir existencias' },
  { a: 'inv-env', t: 'Enviar material entre bodegas', m: 'inventario', k: 'traslado area bodega' },
  { a: 'ter-ed', t: 'Nuevo cliente o proveedor', m: 'terceros', k: 'tercero crear nit' },
  { a: 'em-ed', t: 'Nuevo empleado', m: 'nomina', k: 'operario contratar trabajador' },
  { a: 'mp-ed', t: 'Nuevo insumo', m: 'productos', k: 'material materia prima' },
  { a: 'plt-ed', t: 'Nueva plantilla de producción', m: 'productos', k: 'receta referencia modelo' },
  { a: 'ctb-close', t: 'Cierre contable', m: 'ifinanciero', k: 'periodo utilidad patrimonio cerrar mes' },
  { a: 'cuadra-ver', t: 'Revisar que todo cuadre', m: 'inicio', k: 'verificar conexiones descuadre kardex cartera revision cuadra' },
  { a: 'vd-lista', t: 'Ver los videos con voz', m: 'inicio', k: 'video videos tutorial aprender capacitacion explicacion voz curso ensenar presentar' },
  { a: 'vd-todo', t: 'Presentar Jobbott con voz, todo seguido', m: 'inicio', k: 'video videos presentacion presentar solo voz automatico todo seguido' }
];

/* abre un formulario o un visor como si se hubiera tocado su botón; si hay que cambiar de módulo, espera a que cargue */
const act = (a, m, ds = {}) => {
  const open = () => {
    const b = document.createElement('button');
    Object.entries(ds).forEach(([k, v]) => { b.dataset[k] = v; });
    try { E.acts[a](b); } catch (err) { console.error(err); }
  };
  if (m && E.current() !== m) { addEventListener('hashchange', () => setTimeout(open, 30), { once: true }); E.go(m); } else open();
};
const irTab = (m, k, v, extra) => { E.ui[k] = v; if (extra) Object.assign(E.ui, extra); E.go(m); };

/* todo lo que se puede encontrar, ya filtrado por lo que este rol puede ver */
const catalogo = () => {
  const S = E.S, L = [];
  const refN = r => (sv.ref(r) || {}).nombre || r;
  Object.keys(E.meta).filter(can).forEach(m => L.push({ g: 'Módulos', t: E.meta[m].t, d: E.meta[m].d, k: `${m} ${E.meta[m].s || ''}`, ic: tileOf(m), go: 'Ir', run: () => E.go(m) }));
  ACC.filter(x => can(x.m) && (x.go || E.acts[x.a])).forEach(x => L.push({ g: 'Tareas', t: x.t, d: `En ${E.short(x.m)}`, k: x.k, ic: tileOf(x.m), go: 'Abrir', run: () => x.go ? E.go(x.go) : act(x.a, x.m, x.ds) }));
  if (can('produccion')) {
    S.lotes.slice().sort((a, b) => (a.fin ? 1 : 0) - (b.fin ? 1 : 0)).forEach(l => {
      const st = sv.estadoLote(l);
      L.push({ g: 'Lotes', id: l.id, t: `${l.id} · ${refN(l.ref)}`, d: `${l.comb} · ${l.pares} pares · ${st.fin ? 'en bodega' : `${st.loc.n}, ${st.txt.toLowerCase()}`}`, k: `${l.ref} ${l.plan}`, ic: tileOf('produccion'), go: 'Ver', run: () => act('lote-ver', null, { id: l.id }) });
    });
    S.planes.forEach(p => L.push({ g: 'Planeaciones', id: p.id, t: `${p.id} · ${refN(p.ref)}`, d: `${p.combs.length} ${p.combs.length === 1 ? 'curva' : 'curvas'} · ${E.int(p.pares)} pares · ${E.fdate(p.f)}`, k: `${p.ref} ${p.combs.join(' ')}`, ic: tileOf('produccion'), go: 'Ver', run: () => act('pl-ver', null, { id: p.id }) }));
  }
  if (can('ventas') && sv.pedidoEstado) { const cov = sv.cobertura(); S.pedidos.slice().reverse().forEach(p => { const t = sv.ter(p.cli) || {}; L.push({ g: 'Pedidos', id: p.id, t: `${p.id} · pedido de ${t.nombre || p.cli}`, d: `${E.int(p.pares)} pares · entrega ${E.fdate(p.entrega)} · ${sv.pedidoEstado(p, cov[p.id]).t.toLowerCase()}`, k: `pedido cliente ${p.suc || ''} ${[...new Set(p.items.map(i => i.ref + ' ' + refN(i.ref)))].join(' ')}`, ic: tileOf('ventas'), go: 'Ver', run: () => act('pd-ver', null, { id: p.id }) }); }); }
  if (can('ventas') || can('cuadres')) S.ventas.forEach(v => { const t = sv.ter(v.cli) || {}; L.push({ g: 'Documentos', id: v.id, t: `${v.id} · venta a ${t.nombre || v.cli}`, d: `${E.money(v.total)}${v.saldo > 0 ? ` · debe ${E.money(v.saldo)}` : ' · pagada'} · ${E.fdate(v.f)}`, k: 'factura venta', ic: tileOf('ventas'), go: 'Ver', run: () => act('doc-ver', null, { id: v.id }) }); });
  if (can('compras') || can('cuadres')) S.compras.forEach(c => { const t = sv.ter(c.prov) || {}; L.push({ g: 'Documentos', id: c.id, t: `${c.id} · compra a ${t.nombre || c.prov}`, d: `${E.money(c.total)}${c.saldo > 0 ? ` · se debe ${E.money(c.saldo)}` : ' · pagada'} · ${E.fdate(c.f)}`, k: 'factura compra', ic: tileOf('compras'), go: 'Ver', run: () => act('doc-ver', null, { id: c.id }) }); });
  if (can('terceros')) S.terceros.forEach(t => L.push({ g: 'Clientes y proveedores', id: t.id, t: t.nombre, d: `${t.tipo === 'cliente' ? 'Cliente' : 'Proveedor'} · ${t.ciudad || ''}${t.nit ? ' · NIT ' + t.nit : ''}`, k: `${t.tipo} ${(t.sucs || []).map(x => x.n).join(' ')}`, ic: tileOf('terceros'), go: 'Estado de cuenta', run: () => act('ter-ver', null, { id: t.id }) }));
  if (can('nomina')) S.empleados.filter(e => e.activo !== false).forEach(e => L.push({ g: 'Empleados', id: e.id, t: e.nombre, d: `${e.cargo} · ${(sv.loc(e.loc) || {}).n || ''} · ${e.pago === 'fijo' ? 'salario fijo' : 'al destajo'}`, k: 'operario empleado', ic: tileOf('nomina'), go: 'Ficha', run: () => act('em-ver', null, { id: e.id }) }));
  if (can('productos')) S.refs.forEach(r => { const p = sv.plRef(r.id); L.push({ g: 'Referencias', id: r.id, t: `${r.id} · ${r.nombre}`, d: `${E.money(r.precio)} el par${p ? ' · con plantilla' : ' · sin plantilla todavía'}`, k: 'referencia modelo zapato', ic: tileOf('productos'), go: p ? 'Plantilla' : 'Ver', run: () => p ? act('plt-ver', null, { id: p.id }) : irTab('productos', 'prod', 'ref') }); });
  if (can('inventario')) S.mp.forEach(m => L.push({ g: 'Insumos', id: m.id, t: m.nombre, d: `${m.id} · ${E.num(sv.stockTot(m.id))} ${String(m.und || '').toLowerCase()} en bodegas`, k: 'insumo material', ic: tileOf('inventario'), go: 'Kardex', run: () => irTab('inventario', 'inv', 'kdx', { kq: m.nombre, kb: '' }) }));
  Object.values(E.GLOS || {}).forEach(([t, d]) => L.push({ g: 'Palabras del oficio', t, d, k: 'glosario que es', ic: `<span class="tile g-inf" aria-hidden="true">${E.icon('ayuda', 17)}</span>`, go: 'Leer', run: () => E.modal({ title: t, body: `<p style="margin:0">${esc(d)}</p>`, ok: 'Entendido', onOk: () => {} }) }));
  return L;
};

/* qué tan bien coincide: 0 código exacto, 1 empieza igual, 2 empieza una palabra, 3 está dentro, 4 todas las palabras en algún lado */
const puntaje = (it, nq, toks) => {
  const t = norm(it.t), id = norm(it.id);
  if (id && id === nq) return 0;
  if (t.startsWith(nq) || (id && id.startsWith(nq))) return 1;
  if (t.includes(' ' + nq)) return 2;
  if (t.includes(nq)) return 3;
  const h = norm(`${it.t} ${it.id || ''} ${it.d} ${it.k || ''}`);
  return toks.every(x => h.includes(x)) ? 4 : -1;
};
const ORDEN = ['Recientes', 'Módulos', 'Tareas', 'Clientes y proveedores', 'Pedidos', 'Empleados', 'Referencias', 'Insumos', 'Lotes', 'Planeaciones', 'Documentos', 'Palabras del oficio'];
const TOPE = { Módulos: 5, Tareas: 5, 'Palabras del oficio': 3 };

/* marca en el título lo que coincide (el texto sin tildes tiene las mismas posiciones) */
const marcar = (s, toks) => {
  const n = norm(s), r = [];
  toks.forEach(x => { const i = n.indexOf(x); if (i >= 0) r.push([i, i + x.length]); });
  if (!r.length || n.length !== s.length) return esc(s);
  r.sort((a, b) => a[0] - b[0]);
  const m = [];
  r.forEach(x => { const u = m[m.length - 1]; if (u && x[0] <= u[1]) u[1] = Math.max(u[1], x[1]); else m.push(x.slice()); });
  let o = '', p = 0;
  m.forEach(([a, b]) => { o += esc(s.slice(p, a)) + '<mark>' + esc(s.slice(a, b)) + '</mark>'; p = b; });
  return o + esc(s.slice(p));
};

let ov = null, inp = null, box = null, live = null, list = [], sel = 0, prev = null;
const asis = q => ({ g: 'Asistente', t: q ? `Preguntarle a Jobbott: «${q}»` : 'Abrir a Jobbott, el asistente', d: 'Responde con los datos de la fábrica, te lleva al lugar y llena formularios', ic: `<span class="tile ai" aria-hidden="true">${E.icon('ia', 17)}</span>`, go: q ? 'Preguntar' : 'Abrir', run: () => { if (!E.asis) return; if (q) E.asis.ask(q); else E.asis.open(); } });

const grupos = q => {
  const nq = norm(q).trim(), toks = nq.split(/\s+/).filter(Boolean), all = catalogo();
  if (!nq) {
    const cur = E.current(), rec = (E.pref.recent || []).filter(m => m !== cur && E.meta[m] && can(m)).slice(0, 4);
    const out = [];
    if (rec.length) out.push({ g: 'Recientes', items: rec.map(m => ({ ...all.find(x => x.g === 'Módulos' && x.t === E.meta[m].t), g: 'Recientes' })) });
    out.push({ g: 'Tareas', items: all.filter(x => x.g === 'Tareas').slice(0, 6) });
    out.push({ g: 'Módulos', items: all.filter(x => x.g === 'Módulos') });
    out.push({ g: 'Asistente', items: [asis('')] });
    return { out, toks };
  }
  const by = {};
  all.forEach(it => {
    if (it.id && nq.length < 2 && !['Módulos', 'Tareas'].includes(it.g)) return;
    const s = puntaje(it, nq, toks); if (s < 0) return;
    (by[it.g] = by[it.g] || []).push({ ...it, s });
  });
  const cod = (q.trim().toUpperCase().match(E.RXDOC || /$^/) || [])[0];
  if (cod && sv.existe(cod) && !all.some(x => x.id === cod)) (by.Documentos = by.Documentos || []).unshift({ g: 'Documentos', id: cod, t: `${cod} · abrir el documento`, d: 'Con su hilo: de dónde viene y qué generó', ic: tileOf('archivos'), go: 'Ver', run: () => act('doc-ver', null, { id: cod }), s: 0 });
  const out = Object.entries(by).map(([g, items]) => {
    items.sort((a, b) => a.s - b.s);
    return { g, items: items.slice(0, TOPE[g] || 5), best: items[0].s };
  }).sort((a, b) => a.best - b.best || ORDEN.indexOf(a.g) - ORDEN.indexOf(b.g));
  out.push({ g: 'Asistente', items: [asis(q.trim())] });
  return { out, toks };
};

const pintarSel = scroll => {
  box.querySelectorAll('.cmd-o').forEach(o => o.setAttribute('aria-selected', String(+o.dataset.i === sel)));
  const o = box.querySelector(`#cmd-o-${sel}`);
  if (o) { inp.setAttribute('aria-activedescendant', o.id); if (scroll) o.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant');
};
const pintar = () => {
  const q = inp.value, { out, toks } = grupos(q);
  list = out.flatMap(g => g.items); sel = 0;
  let i = 0;
  box.innerHTML = out.map((g, gi) => `<div role="group" aria-labelledby="cmd-g-${gi}"><p class="cmd-g" id="cmd-g-${gi}">${esc(g.g)}</p>${g.items.map(it => {
    const n = i++;
    return `<div class="cmd-o" role="option" id="cmd-o-${n}" data-i="${n}" aria-selected="false">${it.ic}<span class="ct"><b>${marcar(it.t, toks)}</b>${it.d ? `<small>${esc(it.d)}</small>` : ''}</span><span class="go" aria-hidden="true">${esc(it.go || 'Abrir')} ↵</span></div>`;
  }).join('')}</div>`).join('');
  const hay = list.length - 1;
  live.textContent = q.trim() ? (hay ? `${hay} ${hay === 1 ? 'resultado' : 'resultados'}` : 'Sin resultados; puedes preguntarle al asistente') : '';
  box.scrollTop = 0;
  pintarSel(false);
};
const cerrar = volver => {
  if (!ov) return;
  ov.remove(); ov = null; list = [];
  if (volver && prev && document.contains(prev)) prev.focus();
};
/* después de ir a un módulo el foco queda en el contenido, no perdido en la página */
const correr = it => {
  if (!it) return;
  cerrar(false); it.run();
  setTimeout(() => { if (document.activeElement === document.body && !document.querySelector('.ov')) { const v = document.querySelector('#view'); if (v) v.focus({ preventScroll: true }); } }, 150);
};

E.buscar = (q0 = '') => {
  if (ov) { inp.focus(); return; }
  if (E.paso) E.paso('buscar');
  prev = document.activeElement;
  ov = document.createElement('div');
  ov.className = 'cmd-ov';
  ov.innerHTML = `<div class="cmd" role="dialog" aria-modal="true" aria-label="Buscar en todo el sistema">
    <div class="cmd-in">${LUPA}<input type="text" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-autocomplete="list" aria-label="Buscar" autocomplete="off" spellcheck="false" placeholder="Un módulo, un lote, un cliente, una tarea…"><button type="button" class="x" data-x aria-label="Cerrar el buscador">×</button></div>
    <div class="cmd-list" id="cmd-list" role="listbox" aria-label="Resultados"></div>
    <div class="cmd-f" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd>moverse</span><span><kbd>Enter</kbd>abrir</span><span><kbd>Esc</kbd>cerrar</span></div><p class="sr" aria-live="polite"></p>
  </div>`;
  document.body.append(ov);
  inp = ov.querySelector('input'); box = ov.querySelector('.cmd-list'); live = ov.querySelector('.sr');
  inp.value = q0;
  pintar();
  inp.focus();
  inp.addEventListener('input', pintar);
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; pintarSel(true); }
    } else if (e.key === 'Enter') { e.preventDefault(); correr(list[sel]); }
  });
  ov.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(true); }
    else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === inp ? ov.querySelector('[data-x]') : inp).focus(); }
  });
  box.addEventListener('mousemove', e => { const o = e.target.closest('.cmd-o'); if (o && +o.dataset.i !== sel) { sel = +o.dataset.i; pintarSel(false); } });
  box.addEventListener('click', e => { const o = e.target.closest('.cmd-o'); if (o) correr(list[+o.dataset.i]); });
  ov.addEventListener('mousedown', e => { if (e.target === ov) cerrar(true); });
  ov.querySelector('[data-x]').addEventListener('click', () => cerrar(true));
};

/* atajos: Ctrl K o Cmd K desde cualquier lugar; la tecla / cuando no se está escribiendo */
const escribiendo = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    if (document.querySelector('.ov,.tour,.sheet-ov')) return;
    e.preventDefault();
    if (ov) cerrar(true); else E.buscar();
  } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !ov && !escribiendo(e.target) && !document.querySelector('.ov,.tour,.sheet-ov')) {
    e.preventDefault(); E.buscar();
  }
});

/* ---------- para otros archivos: las tareas del rol y la hoja "Crear" del celular ---------- */
E.hacer = act;
E.tareas = () => ACC.filter(x => can(x.m) && (x.go || E.acts[x.a]));
let hoja = null;
E.crear = () => {
  if (hoja) return;
  const prev = document.activeElement, ts = E.tareas().slice(0, 9);
  hoja = document.createElement('div');
  hoja.className = 'sheet-ov';
  hoja.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><span class="sheet-h" aria-hidden="true"></span>
    <header><div><p class="eyebrow"><i class="led" aria-hidden="true"></i>Crear</p><h2 id="sh-t">¿Qué quieres hacer?</h2></div><button type="button" class="x" data-x aria-label="Cerrar">×</button></header>
    <div class="sheet-g">${ts.map((x, i) => `<button type="button" class="sheet-b" data-i="${i}">${tileOf(x.m)}<span><b>${esc(x.t)}</b><small>${esc(E.short(x.m))}</small></span></button>`).join('')}</div>
    <button type="button" class="sheet-more" data-more>${LUPA}Buscar otra cosa</button></div>`;
  document.body.append(hoja);
  const cerrarH = volver => { if (!hoja) return; hoja.remove(); hoja = null; document.removeEventListener('keydown', key); if (volver && prev && document.contains(prev)) prev.focus(); };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarH(true); }
    else if (e.key === 'Tab') {
      const f = [...hoja.querySelectorAll('button')], i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  document.addEventListener('keydown', key);
  hoja.addEventListener('mousedown', e => { if (e.target === hoja) cerrarH(true); });
  hoja.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) return cerrarH(true);
    if (e.target.closest('[data-more]')) { cerrarH(false); return E.buscar(); }
    const b = e.target.closest('.sheet-b'); if (!b) return;
    const x = ts[+b.dataset.i]; cerrarH(false);
    if (x.go) E.go(x.go); else act(x.a, x.m, x.ds);
  });
  setTimeout(() => { const f = hoja && hoja.querySelector('.sheet-b'); if (f) f.focus(); }, 60);
};
}
