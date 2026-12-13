/* Arranque de una empresa nueva: paso a paso para cargar los datos (con listas pegadas desde Excel e inventario de hoy)
   y el recorrido por la fábrica, módulo por módulo */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const $ = s => document.querySelector(s);
const nube = () => !!(E.nube && E.nube.on);
const chips = (xs, vacio) => xs.length
  ? `<ul class="ar-chips">${xs.slice(0, 12).map(x => `<li>${esc(x)}</li>`).join('')}${xs.length > 12 ? `<li class="mas">y ${xs.length - 12} más</li>` : ''}</ul>`
  : `<p class="note ar-nada">${vacio || 'Todavía no hay ninguno.'}</p>`;

/* ---------- los pasos, en orden: qué es, un ejemplo, lo que ya hay y con qué botón se agrega ---------- */
const PASOS = [
  { k: 'nit', t: 'Datos de la empresa', que: 'El NIT, el IVA que cobras y las letras que salen en cada vale.', ej: 'NIT 900.123.456-7 · IVA 19 % · prefijo JBT',
    tiene: s => [`Nombre: ${s.cfg.empresa}`, s.cfg.nit ? `NIT ${s.cfg.nit}` : 'Falta el NIT', `IVA ${s.cfg.iva} %`, `Prefijo de vales: ${s.cfg.prefijo}`],
    bts: () => [['ar-cfg', 'Completar datos']] },
  { k: 'areas', t: 'Áreas de la planta', que: 'Los puestos por donde pasa el zapato. Cada área tiene su bodega de material y ahí se escanea el vale.', ej: 'Corte → Guarnición → Montaje → Soladura → Terminado',
    tiene: s => s.locs.map(l => l.n), bts: () => [['ar-ed', 'Agregar área']], mod: 'centros' },
  { k: 'destajo', t: 'Pagos al destajo', que: 'Lo que le pagas a un operario por cada par en cada área. Cuando escanea el fin del vale, se le suma solo.', ej: 'Corte $1.200 por par · Montaje $2.500 por par',
    tiene: s => s.servicios.filter(x => x.tipo === 'destajo').map(x => `${x.n} · ${money(x.tarifa)} por par`), bts: () => [['srv-ed', 'Agregar pago', { tipo: 'destajo' }]], mod: 'productos', tab: ['prod', 'srv'] },
  { k: 'insumos', t: 'Insumos', que: 'Todo lo que usas para hacer el zapato: sintético, cuero, forro, suelas, hilos, cajas. Con su unidad, su costo y el mínimo que debes tener.', ej: 'Sintético negro · Metro · $18.000 · mínimo 50',
    tiene: s => s.mp.map(m => m.nombre), bts: () => [['mp-ed', 'Agregar insumo'], ['ar-pegar', 'Pegar lista de Excel', { tipo: 'mp' }]], mod: 'productos', tab: ['prod', 'ins'] },
  { k: 'terceros', t: 'Proveedores y clientes', que: 'Proveedores: a quién le compras. Clientes: a quién le vendes, como almacenes o distribuidores. “Venta en mostrador” ya viene creado.', ej: 'Proveedor: Suelas del Valle · Cliente: Almacén La Moda',
    tiene: s => s.terceros.map(t => `${t.tipo === 'cliente' ? 'Cliente' : 'Proveedor'}: ${t.nombre}`),
    bts: () => [['ter-ed', 'Agregar proveedor', { tipo: 'proveedor' }], ['ter-ed', 'Agregar cliente', { tipo: 'cliente' }], ['ar-pegar', 'Pegar lista de Excel', { tipo: 'ter' }]], mod: 'terceros' },
  { k: 'linea', t: 'Línea de producción', que: 'Una familia de zapatos (tenis, botas, sandalias) con sus áreas en orden, lo que se paga en cada una y los insumos que llevan todos.', ej: 'Línea Tenis: Corte → Guarnición → Montaje → Terminado',
    tiene: s => s.lineas.map(l => `${l.nombre} · ${(l.areas || []).length} áreas`), bts: () => [['ln-ed', 'Crear línea']], mod: 'productos', tab: ['prod', 'ln'] },
  { k: 'refs', t: 'Referencias y plantillas', que: 'Cada modelo con su precio, y su plantilla: tallas, colores y la receta de insumos por área. Con eso el sistema calcula el material y el costo de cada par.', ej: 'TN010 Tenis Urbano · $95.000 · tallas 35 a 40 · negro y blanco',
    tiene: s => s.refs.map(r => `${r.id} ${r.nombre}${s.plantillas.some(p => p.ref === r.id) ? '' : ' (le falta la plantilla)'}`),
    bts: s => [['ref-ed', 'Crear referencia'], ...(s.refs.some(r => !s.plantillas.some(p => p.ref === r.id)) ? [['plt-ed', 'Crear plantilla']] : [])], mod: 'productos', tab: ['prod', 'ref'] },
  { k: 'gente', t: 'Empleados', que: 'Quién trabaja, en qué área y cómo se le paga: fijo (salario mensual) o al destajo (por par).', ej: 'Pedro Gómez · Montador · Montaje · destajo',
    tiene: s => s.empleados.map(e => `${e.nombre} · ${e.cargo}`), bts: () => [['em-ed', 'Agregar empleado'], ['ar-pegar', 'Pegar lista de Excel', { tipo: 'emp' }]], mod: 'nomina' },
  { k: 'dinero', t: 'Dinero con que empiezas', que: 'Lo que hay hoy en cada caja y en el banco. Así las cuentas arrancan claras. Cada persona que maneja efectivo puede tener su propia caja.', ej: 'Caja general $500.000 · Bancolombia $3.000.000',
    tiene: s => [...s.cajas.map(c => `${c.nombre}: ${money(sv.saldo(c.id))}`), ...s.bancos.map(b => `${b.banco} ${b.numero}: ${money(sv.saldo(b.id))}`)],
    bts: () => [['mv-new', 'Entrada a Caja general', { tipo: 'ingreso', cta: 'caja' }], ['bc-ed', 'Agregar cuenta de banco'], ['cj-ed', 'Agregar otra caja']], mod: 'caja' },
  { k: 'inventario', opc: 1, t: 'Inventario de hoy', que: 'El material y los pares que ya tienes en bodega, para empezar con tu inventario real. Si arrancas en cero, sáltalo.', ej: 'Sintético negro: 120 metros · Tenis Urbano negro talla 38: 12 pares',
    ok: s => s.kardex.length > 0, tiene: s => [...Object.entries(s.stk.BP || {}).filter(([, q]) => q > 0).map(([m, q]) => `${(sv.mp(m) || {}).nombre || m}: ${E.num(q)}`), ...(Object.values(s.pt).some(q => q > 0) ? [`${E.int(Object.values(s.pt).reduce((a, q) => a + q, 0))} pares terminados`] : [])],
    bts: () => [['ar-inv', 'Contar lo que hay']], mod: 'inventario', vacio: 'La bodega está en cero.' },
  { k: 'cuentas', opc: 1, nube: 1, t: 'Cuentas para tu equipo', que: 'Cada persona entra con su usuario y contraseña y ve solo lo de su trabajo. Únela a su nombre de empleado: así escanea a su nombre y acepta el dinero que le envían.', ej: 'María · Ventas · Caja mostrador   |   Juan · Jefe de producción   |   Pedro · Operario',
    ok: () => (E.nube.miembros ? E.nube.miembros() : []).length > 1, tiene: () => (E.nube.miembros ? E.nube.miembros() : []).map(m => `${m.nombre} · ${(E.ROLES[m.rol] || {}).n || m.rol}`),
    bts: () => [['nb-persona', 'Crear cuenta'], ['nb-gente', 'Ver todas las cuentas']], vacio: 'Solo está tu cuenta.' }
];
const lista = () => PASOS.filter(p => !p.nube || nube());
const okDe = (p, s) => { try { if (p.ok) return !!p.ok(s); const c = (E.CONFIG || []).find(x => x.k === p.k); return c ? !!c.ok(s) : false; } catch (e) { return false; } };

/* ---------- la ventana del paso a paso: se queda abierta mientras llenas cada formulario ---------- */
let abierto = null;
const pintar = () => {
  if (!abierto || !abierto.el.isConnected) { abierto = null; return; }
  const s = E.S, ps = lista(), i = Math.max(0, Math.min(E.ui.arr || 0, ps.length)), body = abierto.el.querySelector('.body'), sub = abierto.el.querySelector('button[type=submit]');
  const hechos = ps.filter(p => okDe(p, s)).length, req = ps.filter(p => !p.opc), reqOk = req.filter(p => okDe(p, s)).length;
  const barra = `<div class="ar-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${ps.length}" aria-valuenow="${hechos}" aria-label="${hechos} de ${ps.length} pasos listos"><i style="width:${(hechos / ps.length * 100).toFixed(1)}%"></i></div>`;
  const mapa = `<ol class="ar-mapa">${ps.map((p, j) => `<li><button type="button" class="${okDe(p, s) ? 'ok' : ''}${j === i ? ' on' : ''}" data-ar-ir="${j}" aria-label="Paso ${j + 1}: ${esc(p.t)}${okDe(p, s) ? ', listo' : ''}"${j === i ? ' aria-current="step"' : ''}>${okDe(p, s) ? '✓' : j + 1}</button></li>`).join('')}</ol>`;
  if (i === ps.length) {
    body.innerHTML = barra + mapa + `<div class="ar-fin"><h3>${reqOk === req.length ? '¡Listo! Ya puedes trabajar' : `Llevas ${reqOk} de ${req.length} pasos necesarios`}</h3>
      <p class="note">${reqOk === req.length ? 'Ya puedes planear producción, comprar, vender y llevar el dinero. Todo lo que cargaste se puede cambiar cuando quieras.' : 'Los que faltan están marcados con su número. Puedes volver a este paso a paso desde la tarjeta “Configura” del inicio o desde Ayuda.'}</p>
      <ul class="ar-res">${ps.map(p => `<li class="${okDe(p, s) ? 'ok' : ''}"><b>${okDe(p, s) ? '✓' : '·'}</b>${esc(p.t)}${p.opc ? ' <small>(opcional)</small>' : ''}</li>`).join('')}</ul>
      <div class="ar-bts">${E.btn('ar-recorrido', 'Ver el recorrido por la fábrica', 'pri')}</div></div>`;
    sub.textContent = 'Terminar';
  } else {
    const p = ps[i], ok = okDe(p, s), tiene = p.tiene(s), bts = p.bts(s);
    body.innerHTML = barra + mapa + `<div class="ar-paso"><p class="eyebrow">Paso ${i + 1} de ${ps.length}${p.opc ? ' · opcional' : ''}${ok ? ' · <span class="ar-ok">listo</span>' : ''}</p><h3>${esc(p.t)}</h3>
      <p class="ar-que">${esc(p.que)}</p><p class="ar-ej"><span>Ejemplo</span>${esc(p.ej)}</p>
      <h4>Lo que ya tienes${tiene.length ? ` (${tiene.length})` : ''}</h4>${chips(tiene, p.vacio)}
      ${E.S.cfg && abierto.estructura && tiene.length && p.k !== 'nit' && p.k !== 'dinero' && p.k !== 'cuentas' && p.k !== 'inventario' ? '<p class="note">Vienen de ejemplo: cámbialos por los tuyos desde su módulo, o déjalos si te sirven.</p>' : ''}
      <div class="ar-bts">${bts.map(([a, l, ds], j) => `<button type="button" class="btn${j === 0 && !ok ? ' pri' : ''}" data-act="${a}"${Object.entries(ds || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}>${esc(l)}</button>`).join('')}${p.mod && E.puede(p.mod) ? `<button type="button" class="btn ghost" data-ar-ver="${i}">Ver en ${esc(E.short(p.mod))}</button>` : ''}</div></div>`;
    sub.textContent = i === ps.length - 1 ? 'Terminar los pasos' : ok || p.opc ? 'Siguiente' : 'Siguiente (lo hago después)';
  }
  const back = abierto.el.querySelector('.ar-atras'); if (back) back.hidden = i === 0;
};
E.acts.arranque = b => {
  if (abierto && abierto.el.isConnected) { pintar(); return; }
  const s = E.S, ps = lista();
  if (b && b.dataset && b.dataset.paso) E.ui.arr = Math.max(0, ps.findIndex(p => p.k === b.dataset.paso));
  else if (E.ui.arr == null) { const j = ps.findIndex(p => !p.opc && !okDe(p, s)); E.ui.arr = j < 0 ? ps.length : j; }
  if (nube() && E.nube.miembros && E.nube.cargarMiembros) E.nube.cargarMiembros();
  const m = E.modal({
    title: 'Paso a paso: carga tus datos', ok: 'Siguiente', wide: true, guard: false, body: '',
    onOk: () => { const n = lista().length; if ((E.ui.arr || 0) < n) { E.ui.arr = (E.ui.arr || 0) + 1; pintar(); m.el.querySelector('.dlg').scrollTop = 0; m.el.querySelector('.body').scrollTop = 0; return false; } E.ui.arr = null; }
  });
  abierto = { el: m.el, estructura: s.lineas.length > 0 && s.refs.length > 0 && !s.movs.length };
  const foot = m.el.querySelector('footer');
  foot.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ar-atras">Atrás</button>');
  foot.querySelector('.ar-atras').addEventListener('click', () => { E.ui.arr = Math.max(0, (E.ui.arr || 0) - 1); pintar(); });
  m.el.addEventListener('click', e => {
    const ir = e.target.closest('[data-ar-ir]'); if (ir) { E.ui.arr = +ir.dataset.arIr; pintar(); return; }
    const ver = e.target.closest('[data-ar-ver]');
    if (ver) { const p = lista()[+ver.dataset.arVer]; if (p.tab) E.ui[p.tab[0]] = p.tab[1]; m.close(); E.go(p.mod); }
  });
  pintar();
};
/* al guardar un formulario encima, la ventana se actualiza sola (y el paso queda marcado) */
E.hooks.push(() => { if (abierto) setTimeout(pintar, 0); });
E.arrPintar = () => { if (abierto) setTimeout(pintar, 0); };
E.acts['ar-cfg'] = () => { const c = $('#cfg'); if (c) c.click(); };

/* ---------- pegar listas desde Excel: clientes y proveedores, insumos, empleados ---------- */
const TIPOS = {
  ter: { t: 'Pegar clientes o proveedores', cols: ['Nombre o razón social', 'NIT o cédula', 'Ciudad', 'Teléfono'], ej: 'Almacén La Moda\t900.111.222-3\tCali\t3001234567' },
  mp: { t: 'Pegar insumos', cols: ['Nombre', 'Unidad (Metro, Par, Unidad…)', 'Costo unitario', 'Mínimo'], ej: 'Sintético negro\tMetro\t18000\t50' },
  emp: { t: 'Pegar empleados', cols: ['Nombre completo', 'Cargo', 'Área', 'Salario mensual (vacío = destajo)'], ej: 'Pedro Gómez\tMontador\tMontaje\t' }
};
const num = x => { const t = String(x || '').replace(/[$\s]/g, ''); if (!t) return 0; const n = +(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const filas = txt => {
  const ls = String(txt || '').replace(/\r/g, '').split('\n').map(l => l.trim() ? l : '').filter(Boolean);
  const sep = ls.some(l => l.includes('\t')) ? '\t' : ls.some(l => l.includes(';')) ? ';' : ',';
  let rs = ls.map(l => l.split(sep).map(x => x.trim()));
  if (rs.length && /^(nombre|razon|razón|insumo|empleado|cliente|proveedor)/i.test(rs[0][0] || '')) rs = rs.slice(1);
  return rs.filter(r => r[0]);
};
/* el área escrita como la tenga la persona: “montaje” encuentra Montado, “guarnicion” encuentra Guarnición */
const area = txt => {
  const k = norm(txt), ls = E.S.locs; if (!k) return null;
  return ls.find(l => norm(l.n) === k) || ls.find(l => norm(l.n).startsWith(k) || k.startsWith(norm(l.n)))
    || (k.length >= 5 ? ls.find(l => norm(l.n).slice(0, 5) === k.slice(0, 5)) : null) || null;
};
const leer = (tipo, txt, extra) => {
  const s = E.S, vistos = new Set(), out = [];
  const ya = tipo === 'ter' ? s.terceros.map(t => norm(t.nombre)) : tipo === 'mp' ? s.mp.map(m => norm(m.nombre)) : s.empleados.map(e => norm(e.nombre));
  filas(txt).forEach(r => {
    const n = r[0], k = norm(n); let nota = '';
    if (ya.includes(k)) nota = 'ya existe';
    else if (vistos.has(k)) nota = 'repetido';
    vistos.add(k);
    if (tipo === 'ter') out.push({ n, nota, d: { tipo: extra, nombre: n, nit: r[1] || '', ciudad: r[2] || '', tel: r[3] || '', cupo: 0, sucs: [] } });
    if (tipo === 'mp') {
      const u = (s.unidades.find(x => norm(x) === norm(r[1])) || s.unidades.find(x => r[1] && norm(x).startsWith(norm(r[1]).slice(0, 3)))) || (r[1] ? r[1].charAt(0).toUpperCase() + r[1].slice(1) : 'Unidad');
      out.push({ n, nota, d: { nombre: n, und: u, costo: num(r[2]), min: num(r[3]), lote: 1, prov: null } });
    }
    if (tipo === 'emp') {
      const loc = area(r[2]), base = num(r[3]);
      if (r[2] && !loc && !nota) nota = `no encontré el área “${r[2]}”: queda en Administración`;
      out.push({ n, nota, d: { nombre: n, cargo: r[1] || 'Operario', loc: loc ? loc.id : null, pago: base ? 'fijo' : 'destajo', base, activo: true } });
    }
  });
  return out;
};
E.acts['ar-pegar'] = b => {
  const tipo = (b && b.dataset.tipo) || 'ter', T = TIPOS[tipo];
  E.modal({
    title: T.t, ok: 'Agregar', wide: true,
    body: `<p class="note" style="margin-top:0">En Excel selecciona las filas, cópialas (Ctrl+C) y pégalas aquí (Ctrl+V). Las columnas, en este orden:</p>
      <ol class="ar-cols">${T.cols.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      ${tipo === 'ter' ? E.fld('ap-t', 'Son', E.sel('ap-t', [['cliente', 'Clientes'], ['proveedor', 'Proveedores']], 'cliente')) : ''}
      ${E.fld('ap-x', 'Pega aquí', `<textarea id="ap-x" rows="7" placeholder="${esc(T.ej.replace(/\t/g, '   '))}" spellcheck="false"></textarea>`)}
      <div id="ap-v" aria-live="polite"></div>`,
    onOpen: f => {
      const d = () => {
        const r = leer(tipo, E.v(f, 'ap-x'), E.v(f, 'ap-t') || 'cliente'), nuevos = r.filter(x => !/^(ya existe|repetido)$/.test(x.nota));
        f.querySelector('#ap-v').innerHTML = r.length ? `<p class="note"><b>${nuevos.length}</b> para agregar${r.length - nuevos.length ? ` · ${r.length - nuevos.length} se saltan` : ''}.</p>`
          + E.table([{ h: 'Nombre', f: x => esc(x.n) }, ...(tipo === 'mp' ? [{ h: 'Unidad', f: x => esc(x.d.und) }, { h: 'Costo', n: 1, f: x => money(x.d.costo) }, { h: 'Mínimo', n: 1, f: x => E.num(x.d.min) }] : tipo === 'emp' ? [{ h: 'Cargo', f: x => esc(x.d.cargo) }, { h: 'Pago', f: x => x.d.pago === 'fijo' ? money(x.d.base) + ' al mes' : 'Destajo' }] : [{ h: 'NIT', f: x => esc(x.d.nit) }, { h: 'Ciudad', f: x => esc(x.d.ciudad) }]), { h: '', f: x => x.nota ? `<span class="tag ${/^(ya existe|repetido)$/.test(x.nota) ? '' : 'warn'}">${esc(x.nota)}</span>` : '<span class="tag ok">nuevo</span>' }], r.slice(0, 50), { cls: '' })
          : '<p class="note">Aquí vas a ver lo que entendí antes de guardar.</p>';
      };
      f.addEventListener('input', d); f.addEventListener('change', d); d();
    },
    onOk: f => {
      const s = E.S, r = leer(tipo, E.v(f, 'ap-x'), E.v(f, 'ap-t') || 'cliente').filter(x => !/^(ya existe|repetido)$/.test(x.nota));
      if (!r.length) throw Error('No hay filas nuevas para agregar. Pega las filas copiadas de Excel.');
      r.forEach(({ d }) => {
        if (tipo === 'ter') { d.id = E.nid(s.terceros, d.tipo === 'cliente' ? 'C' : 'P'); s.terceros.push(d); }
        if (tipo === 'mp') { if (!s.unidades.includes(d.und)) s.unidades.push(d.und); d.id = E.nid(s.mp, 'I'); s.mp.push(d); }
        if (tipo === 'emp') { d.id = E.nid(s.empleados, 'E'); s.empleados.push(d); }
      });
      const q = r.length, que = tipo === 'ter' ? `${q} ${(E.v(f, 'ap-t') || 'cliente') === 'cliente' ? 'cliente' : 'proveedor'}${q > 1 ? (E.v(f, 'ap-t') === 'proveedor' ? 'es' : 's') : ''}` : tipo === 'mp' ? `${q} insumo${q > 1 ? 's' : ''}` : `${q} empleado${q > 1 ? 's' : ''}`;
      E.emit(tipo === 'ter' ? 'terceros' : tipo === 'mp' ? 'productos' : 'nomina', `Se agregaron ${que} desde una lista`, tipo === 'mp' ? ['inventario', 'compras'] : tipo === 'emp' ? ['centros'] : ['ventas', 'compras']);
    }
  });
};

/* ---------- inventario de hoy: el conteo de todo de una vez ---------- */
E.acts['ar-inv'] = () => {
  const s = E.S, pls = s.plantillas;
  if (!s.mp.length && !pls.length) return E.falta('Inventario de hoy', 'Primero crea los insumos (y las referencias con su plantilla, si tienes pares terminados).', [['mp-ed', 'Nuevo insumo'], ['ar-pegar', 'Pegar lista de insumos', ' data-tipo="mp"']]);
  const fila = m => `<tr><td>${esc(m.nombre)}</td><td class="n"><input type="number" min="0" step="0.01" inputmode="decimal" data-mp="${esc(m.id)}" value="${sv.stock(m.id, 'BP') || ''}" aria-label="${esc(m.nombre)} en ${esc(m.und)}"></td><td>${esc(m.und)}</td></tr>`;
  const pt = pls.map(p => { const r = sv.ref(p.ref) || {}, ts = sv.tallas(p.ref); return p.combs.map(c => `<div class="ar-pt"><p><b>${esc(r.id || p.ref)} ${esc(r.nombre || '')}</b> ${E.comb ? E.comb(c, 1) : esc(c)}</p><div class="curva">${ts.map(t => `<label>${esc(t)}<input type="number" min="0" step="1" inputmode="numeric" data-pt="${esc(sv.ptKey(p.ref, c, t))}" value="${s.pt[sv.ptKey(p.ref, c, t)] || ''}" aria-label="Talla ${esc(t)}"></label>`).join('')}</div></div>`).join(''); }).join('');
  E.modal({
    title: 'Inventario de hoy', ok: 'Guardar inventario', wide: true,
    body: `<p class="note" style="margin-top:0">Escribe lo que hay contado hoy. Lo que dejes vacío queda en cero. Queda registrado en el kardex como inventario inicial.</p>
      ${s.mp.length ? `<h4 class="ar-h4">Material en la bodega de producción</h4><div class="tw"><table class="t ar-inv"><thead><tr><th>Insumo</th><th class="n">Cantidad</th><th>Unidad</th></tr></thead><tbody>${s.mp.map(fila).join('')}</tbody></table></div>` : ''}
      ${pt ? `<h4 class="ar-h4">Pares terminados en bodega</h4>${pt}` : ''}`,
    onOk: f => {
      const cambios = [];
      f.querySelectorAll('[data-mp]').forEach(i => { const v = +i.value || 0; if (v !== (sv.stock(i.dataset.mp, 'BP') || 0)) cambios.push(['BP:' + i.dataset.mp, v]); });
      f.querySelectorAll('[data-pt]').forEach(i => { const v = Math.round(+i.value || 0); if (v !== (E.S.pt[i.dataset.pt] || 0)) cambios.push([i.dataset.pt, v]); });
      if (!cambios.length) throw Error('No cambiaste ninguna cantidad.');
      cambios.forEach(([k, v]) => sv.ajuste(k, v, 'Inventario inicial'));
      if (E.aviso) E.aviso(`Inventario guardado: ${cambios.length} ${cambios.length === 1 ? 'cantidad' : 'cantidades'}.`);
    }
  });
};

/* ---------- recorrido por la fábrica: módulo por módulo, el botón con que se trabaja cada día ---------- */
const RECORRIDO = [
  { go: 'inicio', el: '.hero, #configura', t: 'Empieza aquí cada día', x: 'El inicio te dice qué está pendiente hoy y te deja pedir cosas escribiendo, como a un compañero. Arriba aparece lo que te toca: dinero por aceptar, curvas demoradas, cobros vencidos.' },
  { go: 'productos', el: '.mhead .acts', t: 'Lo que fabricas', x: 'En Productos están las referencias, sus plantillas (tallas, colores e insumos), las líneas y los pagos al destajo. Es la base de todo: si cambias un costo aquí, cambia en todo el sistema.' },
  { go: 'compras', el: '.mhead .acts', t: 'Compra el material', x: '“Compra sugerida” mira lo que vas a producir y lo que tienes, y te dice qué comprar y a quién. Al recibir la compra, el material entra a la bodega de producción.' },
  { go: 'produccion', el: '.mhead .acts', t: 'Planea la producción', x: 'Con “Planear producción” escoges la referencia, los colores y cuántas curvas. El sistema reparte el material a cada área e imprime un vale con código QR por cada curva.' },
  { go: 'planta', el: '#pl-scan, .pl-hero', t: 'Los operarios escanean el vale', x: 'En cada área, el operario escanea el vale al empezar y al terminar. Así se sabe dónde va cada curva, cuánto se demora y cuánto ganó cada uno al destajo.' },
  { go: 'inventario', el: '.mhead .acts', t: 'Bodegas e inventario', x: 'Aquí ves el material de cada bodega y los pares terminados por talla. Si algo se daña o se pierde, se repone desde aquí y queda en el kardex.' },
  { go: 'ventas', el: '.mhead .acts', t: 'Vende', x: '“Nueva venta” factura por referencia y talla. “Vender por vale” escanea el vale del lote y descuenta par por par: así sabes de qué lote salió cada zapato. Los pedidos de clientes van a producción.' },
  { go: 'caja', el: '.mhead .acts', t: 'El dinero del día', x: 'Cada persona tiene su caja. Las entradas y salidas quedan con su soporte. Si le pasas dinero a otra persona, entra a su caja cuando ella lo acepta en su celular. Al final del día, el cierre de caja cuenta billetes y monedas.' },
  { go: 'gastos', el: '.mhead .acts', t: 'Gastos', x: 'Arriendo, energía, fletes… Si es de contado, sale de una caja o banco y no deja registrarlo si no alcanza la plata. Si es a crédito, queda por pagar en Cuadres.' },
  { go: 'cuadres', el: '.mhead .acts, .kpis', t: 'Cobrar y pagar', x: 'Lo que te deben los clientes y lo que debes a proveedores, con su vencimiento. Cada abono mueve la caja o el banco.' },
  { go: 'nomina', el: '.mhead .acts', t: 'Nómina', x: 'Cada quincena, “Liquidar” suma el destajo que ganó cada operario escaneando y el salario de los fijos. Sale de la caja o del banco que escojas.' },
  { go: 'ifinanciero', el: '.kpis', t: '¿Cómo va el negocio?', x: 'Informes con la utilidad, el balance y el flujo de caja, calculados solos con todo lo anterior. En Informe gerencial ves costos por referencia y rendimiento por área.' },
  { go: 'inicio', el: () => nube() ? '#nb-st, #cfg' : '#help', t: 'Tu equipo y la ayuda', x: () => nube() ? 'Con el botón de la nube creas las cuentas de tu equipo y bajas copias de seguridad. Con el engranaje cambias los datos de la empresa. Y siempre tienes Ayuda: videos con voz, la guía de cada módulo y este recorrido.' : 'En Ayuda tienes videos con voz, la guía de cada módulo y este recorrido para repetirlo cuando quieras.' }
];
E.acts['ar-recorrido'] = () => {
  document.querySelectorAll('#modal-root .ov').forEach(o => o.remove()); abierto = null;
  const pasos = RECORRIDO.filter(p => E.puede(p.go));
  if (E.recorrer) E.recorrer(pasos);
};
}
/* empresa nueva en la nube: la primera vez que el gerente la abre en este equipo, el paso a paso sale solo */
{
const E = ERP;
E.hooks.push(id => {
  if (id !== 'inicio' || !(E.nube && E.nube.on && E.nube.yo) || E.rol() !== 'gerente' || E.pref.arrOff) return;
  const emp = E.nube.yo.empresa, vistos = E.pref.arrVisto || (E.pref.arrVisto = {});
  if (vistos[emp] || !E.configCard || !E.configCard()) return;
  vistos[emp] = 1; E.pref.tour = 1; E.savePref();
  setTimeout(() => { if (!document.querySelector('#modal-root .ov, .tour') && E.current() === 'inicio') E.acts.arranque(); }, 650);
});
}
