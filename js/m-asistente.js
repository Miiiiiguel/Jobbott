/* Asistente: responde con los datos reales, lleva al módulo correcto y deja los formularios llenos para revisar */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const sum = (a, f) => a.reduce((x, y) => x + (f ? f(y) : y), 0);
const norm = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const refN = id => (sv.ref(id) || {}).nombre || id;
const terN = id => (sv.ter(id) || {}).nombre || id;
const empN = id => (sv.emp(id) || {}).nombre || id;

/* ---------- la IA del visor: si no está, el asistente funciona en modo guiado ---------- */
let sampleP = null;
const getSample = () => sampleP || (sampleP = (window.claude && typeof window.claude.use === 'function'
  ? Promise.race([Promise.resolve(window.claude.use('sample')).catch(() => null), new Promise(r => setTimeout(() => r(null), 11000))])
  : Promise.resolve(null)));
let iaOk = null;
getSample().then(s => { iaOk = !!s; paintMode(); });

/* ---------- pestañas que el asistente puede abrir ---------- */
const TABK = { produccion: 'prd', inventario: 'inv', productos: 'prod', cuadres: 'cua', terceros: 'ter', igerencial: 'ige', caja: 'caja', ventas: 'ven' };
const TABS = {
  produccion: { tab: 'Tablero por área', ruta: 'Ruta de cada lote', plan: 'Planeaciones', ped: 'Para pedidos', esc: 'Escaneos y novedades' },
  ventas: { fac: 'Facturas', ped: 'Pedidos de clientes' },
  inventario: { bp: 'Bodega de producción', areas: 'Bodegas por área', pt: 'Producto terminado', env: 'Envíos', kdx: 'Kardex' },
  productos: { pl: 'Plantillas', ln: 'Líneas', ref: 'Referencias', ins: 'Insumos', pi: 'Insumos producidos', srv: 'Servicios', und: 'Unidades' },
  cuadres: { cxc: 'Por cobrar', cxp: 'Por pagar' }, terceros: { cliente: 'Clientes', proveedor: 'Proveedores' },
  igerencial: { prod: 'Productividad', tiempos: 'Tiempos por área', pend: 'Tareas por terminar', hist: 'Historial', ins: 'Insumo por producción', pagar: 'Pendientes por pagar', al: 'Alertas' }
};
const irA = (m, t) => {
  if (!E.meta[m]) throw Error('Ese módulo no existe.');
  const k = TABK[m];
  if (t && k) { const ok = m === 'caja' ? [...E.S.cajas.map(c => c.id), 'inf'] : Object.keys(TABS[m] || {}); if (ok.includes(t)) E.ui[k] = t; }
  document.querySelectorAll('.ov').forEach(o => o.remove());
  E.go(m);
  if (narrow()) setOpen(false);
};

/* ---------- formularios que puede abrir y llenar ---------- */
const ctaId = v => { if (!v) return ''; const n = norm(v), c = sv.ctas(); const x = c.find(([id]) => norm(id) === n) || c.find(([, t]) => norm(t) === n) || c.find(([, t]) => norm(t).includes(n)) || c.find(([, t]) => n.includes(norm(t).split(' ')[0])); return x ? x[0] : v; };
const FORMS = {
  'pl-new': { n: 'Planear producción', ds: { plantilla: 'pl' }, f: [['pn-p', 'plantilla'], ['pn-n', 'curvas'], ['pn-all', 'combinacion'], ['pn-f', 'fecha']], h: 'plantilla (id o referencia), curvas (número), combinacion (la misma para todas), fecha AAAA-MM-DD' },
  esc: { n: 'Escanear vale', ds: { lote: 'id' }, f: [['sc-id', 'lote'], ['sc-e', 'operario']], h: 'lote (código del vale), operario (nombre o id)' },
  'rep-new': { n: 'Novedad de material', ds: { lote: 'lote' }, f: [['rp-l', 'lote'], ['rp-a', 'area'], ['rp-m', 'insumo'], ['rp-c', 'cantidad'], ['rp-r', 'motivo']], h: 'lote, area, insumo, cantidad, motivo (extraviado, dañado, faltante, error de corte)' },
  'ga-new': { n: 'Nuevo gasto', f: [['g-c', 'rubro'], ['g-v', 'valor'], ['g-d', 'descripcion'], ['g-f', 'forma'], ['g-a', 'cuenta'], ['g-p', 'proveedor'], ['g-pl', 'plazo'], ['g-ct', 'centro']], h: 'rubro (ej. Transporte y fletes, Energía, Papelería), valor, descripcion, forma (contado o credito), cuenta (caja o banco de donde sale), proveedor y plazo si es a crédito' },
  'mv-new': { n: 'Entrada o salida de dinero', ds: { tipo: 'tipo', cuenta: 'cta' }, f: [['mv-c', 'cuenta'], ['mv-v', 'valor'], ['mv-t', 'concepto'], ['mv-r', 'tercero']], h: 'tipo (ingreso o egreso, obligatorio), cuenta, valor, concepto, tercero' },
  'tr-new': { n: 'Transferir dinero', ds: { de: 'de' }, f: [['tr-d', 'de'], ['tr-a', 'a'], ['tr-v', 'valor']], h: 'de (cuenta origen), a (cuenta destino), valor' },
  'fv-new': { n: 'Nueva venta', ds: { pedido: 'pedido' }, f: [['fv-c', 'cliente']], h: 'cliente; o pedido (PD-0002) para facturar lo que ya está listo de ese pedido. Los pares se agregan en el formulario' },
  'pd-new': { n: 'Nuevo pedido de cliente', f: [['pd-c', 'cliente'], ['pd-e', 'entrega'], ['pd-n', 'nota']], h: 'cliente (nombre o id), entrega AAAA-MM-DD, nota. Las referencias, combinaciones y tallas se agregan en el formulario' },
  'pd-ver': { n: 'Ver un pedido de cliente', ds: { id: 'id' }, h: 'id del pedido (PD-0001)', need: 'id' },
  'pd-plan': { n: 'Planear lo que falta de un pedido', ds: { id: 'id' }, h: 'id del pedido; abre la planeación con las curvas que faltan ya puestas', need: 'id' },
  'cuadra-ver': { n: 'Revisión de conexiones: comprueba que todo cuadre' },
  'fv-imp': { n: 'Cargar ventas desde archivo', f: [['im-t', 'filas'], ['im-c', 'cuenta']], h: 'filas: una venta por línea "cliente;referencia;combinacion;talla;pares;precio;contado|credito"' },
  abono: { n: 'Recaudar o pagar una factura', ds: { documento: 'id' }, f: [['ab-v', 'valor'], ['ab-c', 'cuenta']], h: 'documento (obligatorio: factura de venta, compra o gasto a crédito), valor, cuenta' },
  'cc-new': { n: 'Cierre de caja', ds: { caja: 'caja' }, h: 'caja' },
  'oc-sug': { n: 'Compra sugerida' }, 'oc-new': { n: 'Nueva compra' }, 'no-new': { n: 'Liquidar quincena' },
  'ctb-close': { n: 'Cierre contable', f: [['ctb-h', 'hasta']], h: 'hasta AAAA-MM-DD' },
  'inv-aj': { n: 'Ajuste de inventario por conteo' }, 'inv-env': { n: 'Envío entre bodegas' },
  'ter-ed': { n: 'Nuevo cliente o proveedor' }, 'em-ed': { n: 'Nuevo empleado' }, 'mp-ed': { n: 'Nuevo insumo' }, 'plt-ed': { n: 'Nueva plantilla' },
  'lote-ver': { n: 'Ver un lote', ds: { id: 'id' }, h: 'id del lote', need: 'id' }, 'pl-ver': { n: 'Ver una planeación', ds: { id: 'id' }, need: 'id' },
  vales: { n: 'Ver o imprimir vales', ds: { id: 'id' }, h: 'id de planeación o lote', need: 'id' }, 'doc-ver': { n: 'Ver un documento', ds: { id: 'id' }, need: 'id' },
  'ter-ver': { n: 'Estado de cuenta de un tercero', ds: { id: 'id' }, need: 'id' }, 'em-ver': { n: 'Ficha de un empleado', ds: { id: 'id' }, need: 'id' }
};
const fill = (form, id, val) => {
  const el = form.querySelector('#' + id); if (!el || val == null || val === '') return false;
  if (el.tagName === 'SELECT') {
    const n = norm(val), o = [...el.options];
    const x = o.find(p => p.value === String(val)) || o.find(p => norm(p.value) === n) || o.find(p => norm(p.text) === n) || o.find(p => norm(p.text).includes(n)) || o.find(p => p.value && n.includes(norm(p.value)) && p.value.length > 2) || o.find(p => p.text.length > 3 && n.includes(norm(p.text.split(' · ')[0])));
    if (!x) return false; el.value = x.value;
  } else el.value = String(val);
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  el.classList.add('ai-fill'); setTimeout(() => el.classList.remove('ai-fill'), 2600);
  return true;
};
const abrir = (accion, datos = {}) => {
  const F = FORMS[accion]; if (!F || !E.acts[accion]) throw Error('No conozco ese formulario.');
  datos = Object.fromEntries(Object.entries(datos || {}).map(([k, x]) => [norm(k).replace(/\s+/g, '_'), x]));
  const ds = {};
  Object.entries(F.ds || {}).forEach(([k, d]) => { let x = datos[k] ?? datos.id; if (x == null) return; x = String(x); if (k === 'cuenta' || k === 'de' || k === 'caja') x = ctaId(x); if (k === 'tipo') x = /ingres|entrad|consign/.test(norm(x)) ? 'ingreso' : 'egreso'; if (['lote', 'id', 'documento', 'pedido'].includes(k)) x = x.trim().toUpperCase(); ds[d] = x; });
  if (accion === 'mv-new' && !ds.tipo) ds.tipo = 'egreso';
  if (F.need && !ds[F.need]) throw Error('Falta el código.');
  if (accion === 'abono' && !(E.S.ventas.some(v => v.id === ds.id) || sv.cxpDocs().some(v => v.id === ds.id))) throw Error(`No hay ninguna factura ${ds.id || ''} con saldo. Consulta cartera o por_pagar para ver los códigos.`);
  if (['lote-ver', 'esc'].includes(accion) && ds.id && !sv.lote(ds.id)) throw Error(`No existe el lote ${ds.id}.`);
  if (accion === 'pl-ver' && !sv.plan(ds.id)) throw Error(`No existe la planeación ${ds.id}.`);
  if (['pd-ver', 'pd-plan'].includes(accion) && !sv.pedido(ds.id)) throw Error(`No existe el pedido ${ds.id}. Consulta pedidos para ver los códigos.`);
  if (accion === 'fv-new' && ds.pedido && !(sv.pedido(ds.pedido) || {}).estado) throw Error(`No existe el pedido ${ds.pedido}.`);
  if (accion === 'fv-new' && ds.pedido && sv.pedido(ds.pedido).estado !== 'abierto') throw Error(`El pedido ${ds.pedido} ya no está abierto.`);
  if (accion === 'doc-ver' && !sv.existe(ds.id) && !sv.ter(ds.id) && !sv.emp(ds.id)) throw Error(`No existe el documento ${ds.id}.`);
  if (accion === 'pl-new' && datos.plantilla) { const p = E.S.plantillas.find(x => norm(x.id) === norm(datos.plantilla) || norm(x.ref) === norm(datos.plantilla) || norm(refN(x.ref)).includes(norm(datos.plantilla))); if (p) { ds.pl = p.id; datos.plantilla = p.id; } }
  if (datos.cuenta) datos.cuenta = ctaId(datos.cuenta);
  if (datos.de) datos.de = ctaId(datos.de);
  if (datos.a) datos.a = ctaId(datos.a);
  if (datos.forma) datos.forma = /cred/.test(norm(datos.forma)) ? 'credito' : 'contado';
  if (Array.isArray(datos.filas)) datos.filas = datos.filas.join('\n');
  const root = document.querySelector('#modal-root');
  root.querySelectorAll('.ov').forEach(o => o.remove());
  E.acts[accion]({ dataset: ds, getAttribute: () => null });
  const ov = root.lastElementChild, form = ov && ov.querySelector('form');
  const llenos = [], faltan = [];
  if (form) (F.f || []).forEach(([id, k]) => { if (datos[k] == null || datos[k] === '') return; (fill(form, id, datos[k]) ? llenos : faltan).push(k); });
  if (narrow()) setOpen(false);
  return { abierto: ov ? (ov.querySelector('h2') || {}).textContent : F.n, llenos, no_se_pudo: faltan, nota: 'El formulario quedó abierto en pantalla. La persona revisa y presiona el botón para guardar; todavía no se ha guardado nada.' };
};

/* ---------- consultas: lo que el asistente puede leer, en resumen ---------- */
const lim = (a, n = 25) => a.slice(0, n);
const lotRow = l => { const st = sv.estadoLote(l); return { id: l.id, ref: l.ref, nombre: refN(l.ref), comb: l.comb, pares: l.pares, area: st.fin ? 'En bodega' : st.loc.n, estado: st.txt, desde: st.fin ? l.tsFin : st.abierto ? st.abierto.ini : st.llegada, avance: `${l.paso}/${l.act.length} áreas` }; };
const T = {
  resumen: () => { const st = sv.stats(), r = sv.resultados(sv.periodoAbierto(), E.today()); return { ventas_30d: st.ventas, pares_vendidos_30d: st.paresVend, disponible_caja: st.caja, disponible_bancos: st.bancos, por_cobrar: st.cxc, vencido_por_cobrar: st.vencCxc, por_pagar_proveedores: st.cxp, destajo_por_pagar: st.destajo, pares_en_produccion: st.wipPares, curvas_en_produccion: st.wipN, curvas_en_proceso_ahora: st.enProceso, pares_en_bodega: st.ptPares, pares_terminados_30d: st.terminados, insumos_bajo_minimo: st.bajoMin, utilidad_periodo_abierto: r.utilidad, periodo_abierto_desde: r.desde }; },
  lotes: q => { let a = E.S.lotes.filter(l => !l.fin).map(lotRow); if (q) a = a.filter(x => norm(Object.values(x).join(' ')).includes(norm(q))); return { total: a.length, lotes: lim(a, 40) }; },
  lote: (q, id) => { const l = sv.lote(String(id || q || '').toUpperCase()); if (!l) throw Error('No existe ese lote.'); return { ...lotRow(l), curva: l.curva, plan: l.plan, ruta: l.act.map((a, i) => { const h = l.hist.find(x => x.loc === a.loc); return { area: sv.loc(a.loc).n, estimado_min: a.min, estado: i < l.paso ? 'hecha' : i === l.paso && !l.fin ? sv.estadoLote(l).txt : 'pendiente', inicio: h && h.ini, fin: h && h.fin, operario: h && empN(h.empFin || h.emp), destajo: h && h.val }; }), insumos_consumidos: l.cons || 0, destajo_total: l.cmo, costo_plantilla_par: sv.costoPar(l.ref, l.comb), novedades: l.nov }; },
  planeaciones: () => ({ planeaciones: E.S.planes.slice(-12).reverse().map(p => ({ id: p.id, fecha: p.ts, ref: p.ref, nombre: refN(p.ref), curvas: p.lotes.length, pares: p.pares, terminadas: p.lotes.filter(id => (sv.lote(id) || {}).fin).length })) }),
  plantillas: q => { let a = E.S.plantillas.map(p => ({ id: p.id, ref: p.ref, nombre: refN(p.ref), linea: (sv.linea(p.linea) || {}).nombre, combinaciones: p.combs, curva: p.curva, pares_por_curva: sv.paresCurva(p), curvas_sugeridas: p.curvas, areas: p.act.map(a => sv.loc(a.loc).n), costo_par: sv.costoPar(p.ref, p.combs[0]), precio: (sv.ref(p.ref) || {}).precio, pares_en_bodega: sum(p.combs, c => sum(sv.tallas(p.ref), t => sv.stockPT(p.ref, c, t))) })); if (q) a = a.filter(x => norm(Object.values(x).join(' ')).includes(norm(q))); return { plantillas: a }; },
  insumos: q => { let a = E.S.mp.map(m => ({ id: m.id, nombre: m.nombre, und: m.und, en_bodega_produccion: sv.stock(m.id), en_todas_las_bodegas: sv.stockTot(m.id), minimo: m.min, bajo_minimo: sv.stock(m.id) < m.min, costo: m.costo, proveedor: m.prov ? terN(m.prov) : 'se produce en la fábrica' })); if (q) a = a.filter(x => norm(x.nombre + ' ' + x.id).includes(norm(q))); return { insumos: lim(a.sort((x, y) => y.bajo_minimo - x.bajo_minimo), 40) }; },
  stock_areas: q => ({ areas: E.S.locs.filter(l => !l.bod && (!q || norm(l.n).includes(norm(q)))).map(l => ({ area: l.n, items: Object.entries(E.S.stk[l.id] || {}).filter(([, x]) => x > 1e-6).map(([mp, x]) => `${sv.mp(mp).nombre}: ${E.num(x)} ${sv.mp(mp).und}`) })) }),
  producto_terminado: q => { const o = {}; Object.entries(E.S.pt).forEach(([k, x]) => { if (!x) return; const [r, c, t] = k.split('|'), key = `${r} ${c}`; (o[key] = o[key] || { ref: r, nombre: refN(r), comb: c, total: 0, tallas: {} }); o[key].total += x; o[key].tallas[t] = x; }); let a = Object.values(o); if (q) a = a.filter(x => norm(x.ref + ' ' + x.nombre + ' ' + x.comb).includes(norm(q))); return { total_pares: sum(a, x => x.total), por_referencia: lim(a.sort((x, y) => y.total - x.total), 30) }; },
  clientes: q => ({ clientes: E.S.terceros.filter(t => t.tipo === 'cliente' && (!q || norm(t.nombre).includes(norm(q)))).map(t => { const vs = E.S.ventas.filter(v => v.cli === t.id); return { id: t.id, nombre: t.nombre, ciudad: t.ciudad, cupo: t.cupo, saldo: sum(vs, v => v.saldo), vencido: sum(vs.filter(v => v.saldo > 0 && v.venc < E.today()), v => v.saldo), compras_30d: sum(vs.filter(v => v.f > sv.desde(30)), v => v.total), sucursales: (t.sucs || []).map(x => x.n) }; }) }),
  proveedores: q => ({ proveedores: E.S.terceros.filter(t => t.tipo === 'proveedor' && (!q || norm(t.nombre).includes(norm(q)))).map(t => { const ds = sv.cxpDocs().filter(d => d.prov === t.id); return { id: t.id, nombre: t.nombre, ciudad: t.ciudad, le_debemos: sum(ds, d => d.saldo || 0), vencido: sum(ds.filter(d => d.saldo > 0 && d.venc < E.today()), d => d.saldo) }; }) }),
  cartera: () => { const a = E.S.ventas.filter(v => v.saldo > 0).sort((x, y) => (x.venc < y.venc ? -1 : 1)); return { total: sum(a, v => v.saldo), facturas: lim(a.map(v => ({ documento: v.id, cliente: terN(v.cli), fecha: v.f, vence: v.venc, dias_vencida: Math.max(0, E.diff(v.venc, E.today())), saldo: v.saldo })), 30) }; },
  por_pagar: () => { const a = sv.cxpDocs().filter(d => d.saldo > 0).sort((x, y) => (x.venc < y.venc ? -1 : 1)); return { total_proveedores: sum(a, d => d.saldo), destajo_pendiente: sum(E.S.destajo.filter(d => !d.pagado), d => d.valor), documentos: lim(a.map(d => ({ documento: d.id, proveedor: terN(d.prov), vence: d.venc, vencido: d.venc < E.today(), saldo: d.saldo })), 30) }; },
  ventas: () => { const d30 = sv.desde(30), vs = E.S.ventas.filter(v => v.f > d30), by = {}; vs.forEach(v => v.items.forEach(i => { const k = `${i.ref} ${refN(i.ref)}`; by[k] = (by[k] || 0) + i.cant; })); return { ventas_30d: sum(vs, v => v.sub), pares_30d: sum(vs, v => v.pares), facturas_30d: vs.length, mas_vendidas: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([r, x]) => ({ referencia: r, pares: x })), ultimas: E.S.ventas.slice(-8).reverse().map(v => ({ documento: v.id, fecha: v.f, cliente: terN(v.cli), pares: v.pares, total: v.total, forma: v.forma })) }; },
  cajas: () => ({ cajas: E.S.cajas.map(c => ({ id: c.id, nombre: c.nombre, responsable: empN(c.usuario), saldo: sv.saldo(c.id) })), bancos: E.S.bancos.map(b => ({ id: b.id, nombre: `${b.banco} ${b.numero}`, saldo: sv.saldo(b.id) })), ultimos_cierres: E.S.cierres.slice(-4).reverse().map(c => ({ caja: sv.ctaName(c.caja), fecha: c.f, diferencia: c.dif })) }),
  empleados: q => ({ empleados: E.S.empleados.filter(e => e.activo !== false && (!q || norm(e.nombre + ' ' + e.cargo).includes(norm(q)))).map(e => { const d = E.S.destajo.filter(x => x.emp === e.id && !x.pagado); return { id: e.id, nombre: e.nombre, cargo: e.cargo, area: e.loc ? (sv.loc(e.loc) || {}).n : null, pago: e.pago, salario: e.base || 0, destajo_quincena: sum(d, x => x.valor), pares_quincena: sum(d, x => x.pares) }; }) }),
  servicios: () => ({ rubros_de_gasto: E.S.servicios.filter(x => x.tipo === 'gasto').map(x => `${x.id} ${x.n}`), destajo: E.S.servicios.filter(x => x.tipo === 'destajo').map(x => ({ id: x.id, servicio: x.n, tarifa_par: x.tarifa })) }),
  gastos: () => { const d30 = sv.desde(30), g = E.S.gastos.filter(x => x.f > d30), by = {}; g.forEach(x => { by[x.cat] = (by[x.cat] || 0) + x.valor; }); return { total_30d: sum(g, x => x.valor), por_rubro: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([r, x]) => ({ rubro: r, valor: x })), ultimos: g.slice(-8).reverse().map(x => ({ documento: x.id, fecha: x.f, rubro: x.cat, descripcion: x.desc, valor: x.valor, forma: x.forma })) }; },
  alertas: () => ({ alertas: lim((E.alertas ? E.alertas() : []).map(([n, a, t, m]) => ({ nivel: n === 'bad' ? 'urgente' : 'atención', donde: a, que: t, modulo: m })), 30) }),
  resultados: () => { const ab = sv.periodoAbierto(), hoy = E.today(), m0 = hoy.slice(0, 8) + '01'; return { periodo_abierto: sv.resultados(ab > hoy ? hoy : ab, hoy), este_mes: sv.resultados(m0, hoy), ultimo_cierre: E.S.cortes.slice(-1)[0] || null }; },
  actividad: () => ({ ultimos_movimientos: E.S.log.slice(0, 15).map(l => `${l.f} ${l.h || ''} [${E.meta[l.mod].t}] ${l.txt}`) }),
  novedades: () => ({ novedades: E.S.novedades.slice(-10).reverse().map(n => ({ id: n.id, fecha: n.f, area: (sv.loc(n.loc) || {}).n, insumo: (sv.mp(n.mp) || {}).nombre, cantidad: n.cant, valor: n.valor, lote: n.lote, motivo: n.motivo })) }),
  nomina: () => { const p = sv.preNomina(); return { total_a_pagar: sum(p, l => l.total), personas: p.map(l => ({ nombre: l.n, cargo: l.cargo, fijo: l.fijo, destajo: l.destajo, pares: l.pares, total: l.total })), ultima_liquidacion: (E.S.nominas.slice(-1)[0] || {}).periodo || null }; },
  pedidos: q => {
    const cov = sv.cobertura();
    let a = E.S.pedidos.filter(p => p.estado === 'abierto').map(p => { const c = cov[p.id] || {}; return { id: p.id, cliente: terN(p.cli), sucursal: p.suc, recibido: p.f, entrega: p.entrega, pares: p.pares, valor_sin_iva: p.total, entregados: c.ent || 0, listos_en_bodega: c.listo || 0, en_produccion: c.prod || 0, falta_planear: c.falta || 0, estado: sv.pedidoEstado(p, c).t, planeaciones: p.planes, facturas: p.facturas, nota: p.nota || '' }; });
    if (q) a = a.filter(x => norm(Object.values(x).join(' ')).includes(norm(q)));
    return { como_funciona: 'Lo que hay en bodega se aparta para la entrega más cercana; lo que falta se planea para el pedido; al facturar se descuenta lo entregado.', abiertos: a.length, pedidos: lim(a, 30), cerrados_recientes: E.S.pedidos.filter(p => p.estado !== 'abierto').slice(-6).reverse().map(p => ({ id: p.id, cliente: terN(p.cli), estado: p.estado, pares: p.pares, facturas: p.facturas })) };
  },
  documento: (q, id) => {
    const x = String(id || q || '').trim().toUpperCase();
    if (!sv.existe(x)) throw Error('No existe ese documento. Los códigos son como FV-0012, OC-0003, PD-0002, PLN-0010 o el código de un vale.');
    const h = sv.hilo(x), f = a => a.map(i => [i.t, i.id, i.d, i.f].filter(Boolean).join(' · '));
    return { documento: x, viene_de: lim(f(h.antes), 30), genero: lim(f(h.despues), 30), nota: h.vacio || undefined };
  },
  verificar: () => { const r = sv.cuadra(); return { todo_cuadra: r.every(x => x.ok), revisiones: r.map(x => ({ que: x.t, bien: x.ok, detalle: x.ok ? x.d : `${x.n} no cuadra${x.n > 1 ? 'n' : ''}: ${x.malos.map(m => m.id || m.t).join(', ')}` })) }; },
  tiempos: () => { const d30 = sv.desde(30), o = {}; E.S.lotes.forEach(l => l.hist.filter(h => h.fin && h.fin.slice(0, 10) > d30 && sv.loc(h.loc).modo === 'doble').forEach(h => { const a = sv.loc(h.loc).n, x = o[a] = o[a] || { area: a, tareas: 0, real_min: 0, estimado_min: 0 }; x.tareas++; x.real_min += E.minsHab(h.ini, h.fin); x.estimado_min += h.est || 0; })); return { areas_escaneo_doble_30d: Object.values(o).map(x => ({ ...x, cumplimiento: x.real_min ? Math.round(x.estimado_min / x.real_min * 100) + '%' : '—' })) }; }
};

/* ---------- instrucciones: se envían en cada llamada (la IA no tiene memoria) ---------- */
const intro = () => {
  const s = E.S, id = E.current(), k = TABK[id], tab = k && E.ui[k] ? ` (pestaña ${E.ui[k]})` : '', rol = E.ROLES ? E.ROLES[E.rol()].n : 'Gerente';
  const mods = Object.entries(E.meta).filter(([m]) => m !== 'inicio').map(([m, x]) => `- ${m}: ${x.t}. ${x.d}${TABS[m] ? ' Pestañas: ' + Object.entries(TABS[m]).map(([a, b]) => `${a}=${b}`).join(', ') + '.' : ''}`).join('\n');
  const glos = E.GLOS ? Object.values(E.GLOS).map(([t, d]) => `- ${t}: ${d}`).join('\n') : '';
  return `Eres Jobbott, el asistente con cara de robot de Jobbott ERP, el sistema de la fábrica de calzado "${s.cfg.empresa}" en Colombia. Hablas español de Colombia, claro, cálido y corto, para personas que no son expertas en sistemas. Tutea.

CÓMO FUNCIONA LA FÁBRICA EN EL SISTEMA
1. Productos: cada referencia tiene una plantilla (curva de tallas, combinaciones de color, áreas por donde pasa con sus minutos e insumos). Las líneas agrupan referencias y definen los servicios al destajo y los insumos genéricos.
2. Compras: se compran insumos de contado o a crédito; entran a la bodega de producción.
3. Producción: el jefe planea curvas de una plantilla; el sistema envía los insumos a la bodega de cada área y genera un vale con QR por curva (lote).
4. Modo planta: en cada área el operario escanea el vale (al empezar y al terminar en áreas de escaneo doble). Al terminar se descuenta el material del área, se genera el destajo del operario y el lote pasa a la siguiente área. En la última área los pares entran a producto terminado por talla. Si falta o se daña material se registra una novedad y el jefe repone.
5. Ventas: el cliente hace un pedido (PD) por referencia, combinación y talla con una fecha de entrega. El sistema aparta lo que hay en producto terminado para la entrega más cercana; lo que falta se planea en producción para ese pedido (las curvas quedan marcadas con él). Las facturas salen de producto terminado, de contado (entra a una caja o banco) o a crédito (queda en Cuadres por cobrar); al facturar un pedido se descuenta lo entregado y cuando se entrega todo queda cumplido.
6. Dinero: Caja y Bancos registran entradas, salidas, transferencias y cierres de caja. Gastos registra arriendo, servicios, fletes, etc. Nómina liquida la quincena (fijo + destajo). Cuadres muestra lo por cobrar y lo por pagar, con abonos.
7. Informes gerenciales (productividad, tiempos, tareas, alertas) e informes financieros (resultados, balance, cierre contable). Archivos guarda todos los documentos.
8. Todo está conectado: cada documento (pedido, planeación, vale, compra, factura, recibo, gasto, nómina…) muestra de dónde viene y qué generó, y cada código se abre con un clic. La revisión de conexiones compara la bodega con el kardex, las facturas con los recaudos y la nómina con los escaneos.

MÓDULOS (id: nombre)
${mods}

ROLES: ${E.ROLES ? Object.entries(E.ROLES).map(([a, b]) => `${a}=${b.n}`).join(', ') : ''}.

GLOSARIO
${glos}

REGLAS
- Para cualquier cifra, código, nombre o estado usa la herramienta consultar. Nunca inventes datos.
- Si la persona quiere ir a algún lugar o ver algo, usa ir_a.
- Si quiere hacer una tarea (registrar, planear, escanear, facturar, pagar, cobrar, cerrar…), usa abrir_formulario con los datos que dio; busca antes con consultar los códigos que necesites. El formulario queda abierto y lleno para que ella revise y presione el botón. Nunca digas que algo quedó guardado o registrado: di que el formulario está listo para revisar y guardar.
- Si falta un dato importante, abre el formulario con lo que tengas y di en una frase qué falta.
- "Pedido" de un cliente es un pedido de venta (pd-new, tema pedidos). Pedirle insumos a un proveedor es una compra (oc-sug u oc-new).
- Para explicar de dónde viene un documento o qué generó usa consultar con tema documento e id. Para saber si todo cuadra usa el tema verificar.
- Para enlazar un módulo escribe [Nombre](#id) o [Nombre](#id/pestaña), por ejemplo [Por cobrar](#cuadres/cxc).
- Máximo 6 líneas o una lista corta. Usa **negritas** para la cifra clave. Pesos colombianos con puntos de miles: $1.250.000.
- Si preguntan algo que no es de la fábrica, responde breve y vuelve al tema.`;
};
const ctx = () => { const id = E.current(), k = TABK[id]; return `[Ahora: ${E.flong(E.today())}, ${E.hora()}. Rol: ${E.ROLES ? E.ROLES[E.rol()].n : 'Gerente'}. Pantalla abierta: ${E.meta[id].t}${k && E.ui[k] ? ', pestaña ' + E.ui[k] : ''}${id === 'planta' && E.pref.operario ? ', operario ' + empN(E.pref.operario) : ''}.]\n`; };

const TOOLS = [
  { name: 'consultar', description: 'Lee los datos actuales de la fábrica. Temas: ' + Object.keys(T).join(', ') + '. "lote" necesita id. "buscar" filtra por texto en lotes, plantillas, insumos, producto_terminado, clientes, proveedores, empleados y stock_areas.',
    inputSchema: { type: 'object', properties: { tema: { type: 'string', enum: Object.keys(T) }, id: { type: 'string' }, buscar: { type: 'string' } }, required: ['tema'] },
    execute: ({ tema, id, buscar }) => { status(`Consultando ${String(tema).replace('_', ' ')}…`); if (!T[tema]) throw Error('Tema desconocido'); return T[tema](buscar || '', id); } },
  { name: 'ir_a', description: 'Lleva a la persona a un módulo y, si aplica, a una pestaña.', inputSchema: { type: 'object', properties: { modulo: { type: 'string', enum: Object.keys(E.meta) }, pestana: { type: 'string' } }, required: ['modulo'] },
    execute: ({ modulo, pestana }) => { status(`Abriendo ${E.meta[modulo] ? E.meta[modulo].t : modulo}…`); irA(modulo, pestana); return { ok: true }; } },
  { name: 'abrir_formulario', description: 'Abre un formulario y lo llena con los datos dados; la persona revisa y guarda. Acciones: ' + Object.entries(FORMS).map(([a, f]) => `${a} (${f.n}${f.h ? ': ' + f.h : ''})`).join('; '),
    inputSchema: { type: 'object', properties: { accion: { type: 'string', enum: Object.keys(FORMS) }, datos: { type: 'object' } }, required: ['accion'] },
    execute: ({ accion, datos }) => { status(`Abriendo el formulario ${FORMS[accion] ? FORMS[accion].n : ''}…`); const r = abrir(accion, datos); lastForm = r; return r; } },
  { name: 'recorrido', description: 'Muestra el recorrido guiado de la pantalla, paso a paso.', inputSchema: { type: 'object', properties: {} }, execute: () => { setOpen(false); setTimeout(() => E.tour && E.tour(), 300); return { ok: true }; } },
  { name: 'cambiar_rol', description: 'Cambia el rol de la persona para ordenar su menú.', inputSchema: { type: 'object', properties: { rol: { type: 'string', enum: E.ROLES ? Object.keys(E.ROLES) : ['gerente'] } }, required: ['rol'] }, execute: ({ rol }) => { E.setRol(rol); return { ok: true, rol: E.ROLES[rol].n }; } }
];

/* ---------- modo guiado (sin IA): entiende lo más común ---------- */
const parseMonto = q => {
  const t = norm(q).replace(/\$/g, '');
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*(millones|millon|palos?|m\b)/); if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1e6);
  m = t.match(/(\d+(?:[.,]\d+)?)\s*(mil\b|k\b|lucas?)/); if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1e3);
  m = t.match(/\d{1,3}(?:\.\d{3})+|\d{4,}/); return m ? +m[0].replace(/\./g, '') : null;
};
const findLote = q => { const t = q.toUpperCase(); return E.S.lotes.find(l => t.includes(l.id)); };
const findPl = q => { const t = norm(q); return E.S.plantillas.find(p => t.includes(norm(p.ref)) || t.includes(norm(refN(p.ref)))); };
const mod = (m, t) => `[${E.meta[m].t}](#${m}${t ? '/' + t : ''})`;
const findCli = t => E.S.terceros.find(x => x.tipo === 'cliente' && x.nombre && t.includes(norm(x.nombre)));
const codigo = q => (String(q).toUpperCase().match(E.RXDOC || /$^/) || []).find(x => sv.existe(x));
const local = q => {
  const t = norm(q), st = sv.stats(), quiere = /(registr|crea|hace|hacer|nuev|quiero|necesito|anota|abr|plane|escane|factur|vend|paga|cobr|liquid|cierr|cerr|report|transf|consign|compr|ayud)/.test(t);
  const out = (text, acts = [], go) => ({ text, acts, go });
  const g = E.GLOS && Object.entries(E.GLOS).find(([k, [n]]) => new RegExp(`\\b${norm(n.split(' ')[0])}`).test(t) && /(que es|que son|que significa|significa|explica)/.test(t));
  if (g) return out(`**${g[1][0]}**: ${g[1][1]}`);
  const w0 = t.replace(/^[^a-z0-9]+/, '').split(/\s+/)[0], pregunta = ['que', 'cuales', 'cual', 'cuantos', 'cuantas', 'como', 'hay', 'donde', 'cuando'].includes(w0);
  /* los videos con voz: uno por área, o todos seguidos para presentar sin hablar */
  if (E.videos && /(video|tutorial|capacitaci|ensename|ensenar|presentalo solo|presenta solo|presentacion con voz)/.test(t)) {
    const mm = Object.entries(E.meta).find(([id, x]) => id !== 'inicio' && E.vdTiene(id) && (t.includes(norm(x.t)) || t.includes(norm(E.short(id)))));
    if (mm) return out(`Te pongo el video de **${E.meta[mm[0]].t}**: Jobbott lo explica con voz, paso a paso. Puedes pausarlo cuando quieras.`, [], () => E.videos.ver(mm[0]));
    if (/(todo|toda|complet|seguido|presenta)/.test(t)) return out('Arranco la presentación completa con voz: todas las áreas, una tras otra. No tienes que hacer nada.', [], () => E.videos.todo());
    return out('Tengo un video con voz para cada área. Escoge uno, o míralos todos seguidos.', [['vd-lista', 'Ver los videos'], ['vd-todo', 'Todo seguido']]);
  }
  /* lo nuevo de Jobbott: el televisor de la planta, WhatsApp, los hallazgos y la promesa de entrega */
  if (/(televisor|pantalla de planta|modo tv|\btv\b|pantalla grande)/.test(t) && E.tv) return out('Abrí la **pantalla de planta**: muestra en vivo dónde va cada curva, la meta del día y quién produce más. Déjala en el televisor de la fábrica.', [], () => E.tv.abrir());
  if (/(whatsapp|wasap|guasap|whats)/.test(t) && E.wa) {
    const pdw = (q.toUpperCase().match(/PD-\d{4,}/) || [])[0], cw = findCli(t);
    if (pdw && sv.pedido(pdw)) return out(`Te dejé listo el mensaje para contarle al cliente cómo va **${pdw}**. Revísalo y presiona **Abrir en WhatsApp**.`, [], () => E.wa.pedido(pdw));
    if (/(disponib|catalogo|que hay|stock|inventario)/.test(t) && E.acts['wa-disp']) return out('Te dejé lista la **disponibilidad de hoy** por talla para mandarla por WhatsApp.', [], () => E.acts['wa-disp']({ dataset: {} }));
    if (cw) return out(`Te dejé listo el mensaje para **${cw.nombre}** con su estado de cuenta. Revísalo y presiona **Abrir en WhatsApp**.`, [], () => E.wa.cobro(cw.id));
    return out('Te dejé listo el **resumen del día** para mandarlo por WhatsApp. Puedes cambiar el texto antes de enviarlo.', [], () => E.wa.resumen());
  }
  if (/(catalogo|que hay (para vender|disponible)|disponibilidad|que tenemos para vender)/.test(t) && E.catalogoTab) return out('Te abrí el **catálogo vivo**: cada zapato con sus colores y los pares libres por talla. Desde ahí tomas el pedido o mandas la disponibilidad por WhatsApp.', [], () => E.acts['ct-abrir']());
  if (/(que notaste|has notado|hallazgo|que ves raro|que me recomiendas|recomendacion|consejo|que mejorar|sorprend)/.test(t) && E.hallazgos) { const h = E.hallazgos(); return out(h.length ? `Esto es lo que noté cruzando los datos:\n${h.map(x => `- **${x.t}**. ${x.d}`).join('\n')}` : 'Por ahora no veo nada fuera de lo normal.'); }
  if (/(para cuando|cuando (se )?(puede|podemos|podria|alcanza|estaria)|cuanto (se )?demora|promesa|fecha (de entrega )?posible|en cuanto tiempo)/.test(t) && sv.promesa) {
    const n = +((t.match(/(\d+)\s*pares?/) || [])[1] || 0) || +((t.match(/(\d+)\s*curvas?/) || [])[1] || 0) * 12 || 12, pr = sv.promesa(n);
    return out(`Si hoy entra un pedido de **${n} pares** por producir, Jobbott calcula que queda listo el **${E.flong(pr.fecha).replace(/ de \d{4}$/, '')}** (${pr.habiles} días hábiles).\n- La planta termina unos **${Math.round(pr.ritmo)}** pares al día.\n- Tiene **${pr.cola}** pares delante.\n- Una curva tarda unos **${pr.lead}** días en pasar por todas las áreas.`);
  }
  /* un pedido por su código: facturarlo, planearlo o ver cómo va */
  const pd = (q.toUpperCase().match(/PD-\d{4,}/) || [])[0];
  if (pd && sv.pedido(pd)) {
    const p = sv.pedido(pd), c = sv.cobertura()[pd], st = sv.pedidoEstado(p, c), abierto = p.estado === 'abierto';
    if (!pregunta && abierto && /(factur|despach|entreg|vend)/.test(t)) return out(`Abrí la factura del pedido **${pd}** con lo que ya está listo${c ? ` (**${c.listo}** pares)` : ''}. Revisa y presiona **Facturar**.`, [], () => abrir('fv-new', { pedido: pd }));
    if (!pregunta && abierto && /(plane|produc|fabric)/.test(t)) return out(`Abrí la planeación con las curvas que le faltan a **${pd}**. Revisa y presiona **Mandar a producir**.`, [], () => abrir('pd-plan', { id: pd }));
    return out(`**${pd}** de ${terN(p.cli)}: **${st.t}**.${c ? `\n- Entregados: ${c.ent}\n- Listos en bodega: ${c.listo}\n- En producción: ${c.prod}\n- Falta planear: ${c.falta}` : ''}\nTe lo abrí con su hilo completo.`, [], () => abrir('pd-ver', { id: pd }));
  }
  if (/(explica|como se usa|como funciona|para que sirve|como uso)/.test(t)) {
    const mm = Object.entries(E.meta).find(([id, x]) => id !== 'inicio' && (t.includes(norm(x.t)) || t.includes(norm(E.short(id))))), id = mm ? mm[0] : E.current(), G = E.GUIA && E.GUIA[id];
    const plain = x => x.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1');
    if (G && G.pasos.length) return out(`**${E.meta[id].t}**: ${plain(G.para)}\n${G.pasos.map(([a, b], i) => `${i + 1}. **${a}**: ${plain(b)}`).join('\n')}\n${G.conecta || ''}`, G.pasos.filter(x => x[2] && x[2].a).map(x => [x[2].a, x[2].l, x[2].d]), id !== E.current() ? () => irA(id) : null);
  }
  if (/(recorrido|tour|como funciona|no entiendo|perdid|ayuda)/.test(t) && !/modulo/.test(t) && t.split(/\s+/).length <= 6) return out('Te puedo mostrar la pantalla paso a paso, o abrir la guía con el glosario.', [['tour', 'Ver el recorrido'], ['ayuda', 'Abrir la guía']]);
  if (/(cuanto llevo|mi destajo|cuanto gane|cuanto he ganado|llevo ganado)/.test(t)) { const e = sv.emp(E.pref.operario); if (e) { const d = E.S.destajo.filter(x => x.emp === e.id && !x.pagado); return out(`${e.nombre}, esta quincena llevas **${money(sum(d, x => x.valor))}** por ${E.int(sum(d, x => x.pares))} pares.`); } return out(`El destajo por pagar de toda la planta es **${money(st.destajo)}**. Elige tu nombre en ${mod('planta')} para ver el tuyo.`); }
  if (/(todo cuadra|cuadra todo|esta cuadrad|descuadr|verifica|revisa.*(conexion|cuadr|todo)|conexiones)/.test(t)) {
    const r = sv.cuadra(), mal = r.filter(x => !x.ok);
    return out(mal.length ? `Hay **${mal.length}** conexión${mal.length > 1 ? 'es' : ''} por revisar:\n${mal.map(x => `- ${x.t}`).join('\n')}` : `**Todo cuadra**: las ${r.length} revisiones están bien (la bodega con el kardex, las facturas con los recaudos, la nómina con los escaneos).`, [['cuadra-ver', 'Ver la revisión']]);
  }
  /* pedidos de clientes sin código: planear, facturar, crear o ver cómo van */
  if (/pedido/.test(t) && !/(insumo|material|proveedor|compra)/.test(t)) {
    const cov = sv.cobertura(), ab = E.S.pedidos.filter(p => p.estado === 'abierto'), k = p => sv.pedidoEstado(p, cov[p.id]).k, cl = findCli(t), de = cl ? ab.filter(p => p.cli === cl.id) : ab;
    const ninguno = que => `No hay pedidos${cl ? ' de ' + cl.nombre : ''} ${que}. Míralos en [Pedidos de clientes](#ventas/ped).`;
    if (!pregunta && /(plane|produc|fabric)/.test(t)) { const p = de.find(x => (cov[x.id] || {}).falta > 0); return p ? out(`Abrí la planeación con lo que le falta a **${p.id}** de ${terN(p.cli)}. Revisa y presiona **Mandar a producir**.`, [], () => abrir('pd-plan', { id: p.id })) : out(ninguno('con pares por planear')); }
    if (!pregunta && /(factur|despach|entreg)/.test(t)) { const p = de.find(x => (cov[x.id] || {}).listo > 0); return p ? out(`Abrí la factura de **${p.id}** de ${terN(p.cli)} con los **${cov[p.id].listo}** pares listos. Revisa y presiona **Facturar**.`, [], () => abrir('fv-new', { pedido: p.id })) : out(ninguno('con pares listos para despachar')); }
    if (!pregunta && /(nuev|registr|crea|toma|anota|recib|llego|hizo|pidio|monta|ingres|hace)/.test(t)) return out(`Abrí un pedido nuevo${cl ? ` para **${cl.nombre}**` : ''}. Elige la referencia y la combinación, escribe las curvas o los pares por talla y la fecha de entrega.`, [], () => abrir('pd-new', { cliente: cl && cl.id }));
    const enlace = '[Pedidos de clientes](#ventas/ped)', linea = p => `- **${p.id}** de ${terN(p.cli)}, entrega ${E.fdate(p.entrega)}`;
    if (pregunta && /plane|produc/.test(t)) { const a = de.filter(x => (cov[x.id] || {}).falta > 0); return out(a.length ? `Falta planear en **${a.length}** pedido${a.length > 1 ? 's' : ''}:\n${a.map(p => `${linea(p)}: ${cov[p.id].falta} pares`).join('\n')}\nPlanéalos en [Para pedidos](#produccion/ped).` : `Todos los pedidos${cl ? ' de ' + cl.nombre : ''} están planeados.`, a.length ? [['pd-plan', `Planear ${a[0].id}`, `data-id="${a[0].id}"`]] : []); }
    if (pregunta && /(listo|despach|factur|entreg)/.test(t)) { const a = de.filter(x => (cov[x.id] || {}).listo > 0); return out(a.length ? `Hay **${a.length}** pedido${a.length > 1 ? 's' : ''} con pares listos en bodega:\n${a.map(p => `${linea(p)}: ${cov[p.id].listo} de ${cov[p.id].pend} pares`).join('\n')}` : `No hay pedidos${cl ? ' de ' + cl.nombre : ''} con pares listos todavía.`, a.length ? [['pd-fac', `Facturar ${a[0].id}`, `data-id="${a[0].id}"`]] : []); }
    const ids = a => a.map(p => p.id).join(', '), g = { listo: [], planear: [], vencido: [], otro: [] };
    de.forEach(p => (g[k(p)] || g.otro).push(p));
    return out(de.length ? `Hay **${de.length}** pedido${de.length > 1 ? 's' : ''} abierto${de.length > 1 ? 's' : ''}${cl ? ' de ' + cl.nombre : ''}:\n${g.listo.length ? `- Listos para despachar: ${ids(g.listo)}\n` : ''}${g.planear.length ? `- Con pares sin planear: ${ids(g.planear)}\n` : ''}${g.vencido.length ? `- Con la entrega vencida: ${ids(g.vencido)}\n` : ''}${g.otro.length ? `- En producción: ${ids(g.otro)}\n` : ''}Todos en ${enlace}.` : ninguno('abiertos'), [['pd-new', 'Nuevo pedido']]);
  }
  if (/(material|insumo).*(dan|perd|falt|no alcanz)|novedad/.test(t)) { const l = findLote(q); return out('Te dejé abierto el reporte de novedad. Elige el insumo, la cantidad y el motivo, y presiona **Reponer desde la bodega**.', [], () => abrir('rep-new', { lote: l && l.id })); }
  if (/gasto|flete|arriendo|papeleria|cafeteria|energia|internet|mantenimiento/.test(t) && quiere) { const v = parseMonto(q), rub = (E.S.servicios.find(x => x.tipo === 'gasto' && t.includes(norm(x.n).split(' ')[0])) || {}).id; return out(`Listo el formulario de gasto${v ? ` por **${money(v)}**` : ''}. Revisa el rubro y la cuenta y presiona **Guardar**.`, [], () => abrir('ga-new', { valor: v, descripcion: q.length < 70 ? q.replace(/^(registra|anota|crea|quiero registrar|necesito registrar)\s*/i, '') : '', rubro: rub || (/flete|envio|transporte/.test(t) ? '006' : '') })); }
  if (/(plane|producir|fabric|mandar a producir|sacar curvas)/.test(t)) { const p = findPl(q), n = (t.match(/(\d+)\s*curvas?/) || [])[1]; return out(`Abrí la planeación${p ? ` de **${p.ref} ${refN(p.ref)}**` : ''}. Elige las combinaciones y presiona **Mandar a producir**.`, [], () => abrir('pl-new', { plantilla: p && p.id, curvas: n })); }
  if (/(escane|vale|qr)/.test(t)) { const l = findLote(q); return out('Abrí el escaneo. Escribe o elige el código del vale y presiona el botón.', [], () => abrir('esc', { lote: l && l.id })); }
  if (/(venta|factur|vender)/.test(t) && quiere) return out('Abrí una venta nueva. Elige el cliente y agrega los pares por talla.', [], () => abrir('fv-new', {}));
  if (/(quincena|nomina|liquid)/.test(t) && quiere) return out(`Hay **${money(sum(sv.preNomina(), l => l.total))}** por liquidar. Abrí la liquidación para que la revises.`, [], () => abrir('no-new', {}));
  if (/(cierre|cerrar|cuadrar).*(caja)/.test(t)) return out('Abrí el cierre de la caja general. Cuenta billetes y monedas.', [], () => abrir('cc-new', {}));
  if (/(cierre|cerrar).*(contab|mes|periodo)/.test(t)) return out('Abrí el cierre contable.', [], () => abrir('ctb-close', {}));
  if (/(transf|consign|trasla|pasar plata|pasar dinero)/.test(t)) { const v = parseMonto(q); return out('Abrí la transferencia. Elige de dónde sale y a dónde entra.', [], () => abrir('tr-new', { valor: v })); }
  if (/(compra|comprar|pedir insumo|pedir material)/.test(t) && quiere) return out(`Hay **${st.bajoMin}** insumos bajo el mínimo. Abrí la compra sugerida.`, [], () => abrir('oc-sug', {}));
  const cod = codigo(q);
  if (cod && !findLote(q)) { const h = sv.hilo(cod), f = a => a.slice(0, 4).map(i => i.id && sv.existe(i.id) ? `${i.t} ${i.id}` : `${i.t}: ${i.d}`).join(', '); return out(`**${cod}**\n- Viene de: ${h.antes.length ? f(h.antes) : 'aquí empieza'}\n- Generó: ${h.despues.length ? f(h.despues) : (h.vacio || 'todavía nada')}\nTe lo abrí con el hilo completo.`, [], () => abrir('doc-ver', { id: cod })); }
  if (cod) return out(`Te abrí el vale **${cod}** con su ruta y de dónde viene.`, [], () => abrir('doc-ver', { id: cod }));
  if (/(alerta|pendiente|atender|problema|urgente|que hago hoy)/.test(t)) { const a = E.alertas ? E.alertas() : []; return out(a.length ? `Hay **${a.length}** cosas por atender. Las primeras:\n${a.slice(0, 4).map(x => `- ${x[2]}`).join('\n')}\nTodas en ${mod('igerencial', 'al')}.` : 'No hay alertas. Todo en orden.'); }
  if (/(por cobrar|cartera|me deben|nos deben|vencid)/.test(t)) return out(`Por cobrar: **${money(st.cxc)}**${st.vencCxc ? `, de los cuales ${money(st.vencCxc)} están vencidos` : ', nada vencido'}. Míralo en ${mod('cuadres', 'cxc')}.`);
  if (/(por pagar|debemos|le debo|les debo|deuda|proveedor)/.test(t)) return out(`A proveedores se les debe **${money(st.cxp)}** y el destajo pendiente es **${money(st.destajo)}**. Ver ${mod('cuadres', 'cxp')}.`);
  if (/(caja|plata|dinero|efectivo|disponible|banco|saldo)/.test(t)) return out(`Disponible: **${money(st.caja + st.bancos)}**\n${E.S.cajas.map(c => `- ${c.nombre}: ${money(sv.saldo(c.id))}`).join('\n')}\n${E.S.bancos.map(b => `- ${b.banco}: ${money(sv.saldo(b.id))}`).join('\n')}`);
  if (/(bodega|terminad|existencia|stock|pares hay|cuantos pares)/.test(t)) return out(`En producto terminado hay **${E.int(st.ptPares)} pares**. Míralos por talla en ${mod('inventario', 'pt')}.`);
  if (/(produccion|proceso|curvas|lotes|atrasad|planta)/.test(t)) return out(`En producción hay **${E.int(st.wipPares)} pares** en ${st.wipN} curvas; ${st.enProceso} se están trabajando ahora. Míralo en ${mod('produccion')}.`);
  if (/(vend|ventas)/.test(t)) return out(`En los últimos 30 días se vendieron **${money(st.ventas)}** (${E.int(st.paresVend)} pares). Ver ${mod('ventas')}.`);
  if (/(gan|utilidad|resultado|rentab)/.test(t)) { const r = sv.resultados(sv.periodoAbierto() > E.today() ? E.today() : sv.periodoAbierto(), E.today()); return out(`Desde el ${E.fdate(r.desde)} la utilidad es **${money(r.utilidad)}** sobre ventas de ${money(r.ingresos)}. Ver ${mod('ifinanciero')}.`); }
  if (/(rol|mi trabajo|mi cargo)/.test(t)) return out('Puedes cambiar tu rol para ordenar el menú.', [['rol-cambiar', 'Cambiar de rol']]);
  const m = Object.entries(E.meta).find(([id, x]) => id !== 'inicio' && (t.includes(norm(x.t)) || t.includes(norm(E.short(id)))));
  if (m) return out(`${E.GUIA && E.GUIA[m[0]] ? E.GUIA[m[0]].para.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1') + ' ' : ''}Te llevo a ${mod(m[0])}.`, [], () => irA(m[0]));
  return out('No te entendí del todo. Prueba con algo como:\n- ¿Cuánto hay por cobrar?\n- Registra un flete de 85 mil\n- Quiero planear producción\n- ¿Qué es una curva?');
};

/* ---------- interfaz ---------- */
const narrow = () => innerWidth < 1100;
const fab = document.createElement('button');
fab.id = 'asis-fab'; fab.type = 'button';
fab.innerHTML = `<span class="fab-ic">${E.bot(30)}</span><span class="fab-l">Jobbott<small>Asistente</small></span><i class="led" aria-hidden="true"></i>`;
fab.setAttribute('aria-label', 'Abrir a Jobbott, el asistente');
const box = document.createElement('aside');
box.id = 'asis'; box.hidden = true; box.setAttribute('aria-label', 'Jobbott, el asistente');
box.innerHTML = `<header><span class="tile ai">${E.bot(30)}</span><div><b>Jobbott</b><small><i class="led" aria-hidden="true"></i><span id="asis-st">Pregunta o pide una tarea</span></small></div><button type="button" class="btn sm" id="asis-new" title="Empezar de nuevo">Nueva</button><button type="button" class="x" id="asis-x" aria-label="Cerrar el asistente">×</button></header>
  <div class="asis-log" id="asis-log" aria-live="polite"></div><div class="asis-sug" id="asis-sug"></div>
  <form id="asis-f"><textarea id="asis-q" rows="1" placeholder="Pregunta o pide una tarea" aria-label="Mensaje para el asistente"></textarea><button class="btn pri" type="submit" id="asis-go" aria-label="Enviar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>`;
document.body.append(fab, box);
const $ = s => box.querySelector(s), log = $('#asis-log'), inp = $('#asis-q'), frm = $('#asis-f');
let turns = [], busy = false, ctl = null, lastForm = null, curMsg = null;

const SUG = {
  inicio: ['¿Qué debo atender hoy?', '¿Qué notaste esta semana?', '¿Cómo van los pedidos?', 'Resumen del día por WhatsApp'],
  produccion: ['¿Qué pedidos faltan por planear?', '¿Para cuándo saco 48 pares?', 'Abrir la pantalla de planta', '¿Qué curvas van atrasadas?'],
  planta: ['¿Cuánto llevo ganado?', 'Se me dañó material', '¿Qué hay en mi área?'],
  inventario: ['¿Qué insumos están bajo el mínimo?', '¿Cuántos pares hay en bodega?', 'Hacer la compra sugerida'],
  ventas: ['¿Cómo van los pedidos?', 'Abrir el catálogo', 'Mandar la disponibilidad por WhatsApp', '¿Quién me debe más?'],
  compras: ['Hacer la compra sugerida', '¿A qué proveedor le debo más?'],
  caja: ['¿Cuánto hay en cada caja?', 'Registra una salida de 50 mil para papelería', 'Cerrar la caja'],
  bancos: ['¿Cuánto hay en los bancos?', 'Pasar 2 millones de la caja general a Bancolombia'],
  cuadres: ['¿Qué facturas están vencidas?', '¿A quién le debo?'],
  gastos: ['Registra un flete de 85 mil pagado de la caja general', '¿En qué se va más plata?'],
  nomina: ['¿Cuánto hay que pagar esta quincena?', '¿Quién ha producido más?', 'Liquidar quincena'],
  igerencial: ['¿Qué área es la más lenta?', '¿Quién es el más productivo?'],
  ifinanciero: ['¿Cuánto ganamos este mes?', 'Explícame el balance en simple'],
  productos: ['¿Cuánto cuesta hacer cada referencia?', '¿Qué es una plantilla?']
};
const paintSug = () => { const s = SUG[E.current()] || ['¿Qué debo atender hoy?', 'Explícame este módulo', '¿Qué es el destajo?']; $('#asis-sug').innerHTML = s.map(x => `<button type="button" class="sugc">${esc(x)}</button>`).join(''); };
function paintMode() { const st = box.querySelector('#asis-st'); if (st && !busy) st.textContent = iaOk === false ? 'Modo guiado, sin IA' : 'Pregunta o pide una tarea'; }

/* texto del asistente: se escapa y solo se permiten negritas, listas y enlaces a módulos */
const md = t => {
  /* los enlaces a módulos se respetan; los códigos de documento en el resto del texto se vuelven botones que abren el documento */
  const inl = s => esc(s).split(/(\[[^\]]+\]\(#[a-z]+(?:\/[a-z0-9-]+)?\))/gi).map((x, i) => i % 2
    ? x.replace(/\[([^\]]+)\]\(#([a-z]+)(?:\/([a-z0-9-]+))?\)/i, (m, l, id, tb) => E.meta[id] ? `<button type="button" class="alink" data-act="ir" data-m="${id}" ${tb && TABK[id] ? `data-tk="${TABK[id]}" data-tv="${esc(tb)}"` : ''}>${l}</button>` : l)
    : (E.ligar ? E.ligar(x) : x)).join('').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let h = '', list = null;
  String(t || '').split('\n').forEach(line => {
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/), tag = /^\s*\d/.test(line) ? 'ol' : 'ul';
    if (li) { if (list !== tag) { if (list) h += `</${list}>`; h += `<${tag}>`; list = tag; } h += `<li>${inl(li[1])}</li>`; return; }
    if (list) { h += `</${list}>`; list = null; }
    if (line.trim()) h += `<p>${inl(line.replace(/^#+\s*/, ''))}</p>`;
  });
  return h + (list ? `</${list}>` : '');
};
const scroll = () => { log.scrollTop = log.scrollHeight; };
const addMsg = (who, html) => { const d = document.createElement('div'); d.className = 'msg ' + who; d.innerHTML = html; log.append(d); scroll(); return d; };
const status = t => { if (!curMsg) return; let s = curMsg.querySelector('.st'); if (!s) { s = document.createElement('p'); s.className = 'st'; curMsg.prepend(s); } s.textContent = t; scroll(); };
const hello = () => {
  log.innerHTML = '';
  addMsg('bot', `<p>Hola, soy <b>Jobbott</b>, el asistente de <b>${esc(E.S.cfg.empresa)}</b>. Conozco cada módulo y los datos de hoy.</p><ul><li>Te respondo con cifras reales.</li><li>Te llevo al lugar correcto.</li><li>Te dejo el formulario lleno para que solo revises y guardes.</li></ul>${iaOk === false ? '<p class="note">Estoy en modo guiado: entiendo las preguntas más comunes.</p>' : ''}`);
};
const setBusy = b => { busy = b; const g = $('#asis-go'); g.classList.toggle('stop', b); g.setAttribute('aria-label', b ? 'Detener' : 'Enviar'); g.innerHTML = b ? '<svg width="16" height="16" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'; if (!b) paintMode(); };
function setOpen(o) {
  box.hidden = !o; fab.hidden = o; document.body.classList.toggle('asis-open', o);
  if (o) { if (!log.children.length) hello(); paintSug(); setTimeout(() => inp.focus(), 60); }
}
E.asis = { open: () => setOpen(true), close: () => setOpen(false), ask: q => { setOpen(true); send(q); } };
E.asisHint = () => { fab.classList.add('hint'); setTimeout(() => fab.classList.remove('hint'), 4200); };
E.acts['asis-abrir'] = b => { document.querySelectorAll('.ov').forEach(o => o.remove()); setOpen(true); if (b && b.dataset && b.dataset.q) send(b.dataset.q); };
fab.addEventListener('click', () => setOpen(true));
$('#asis-x').addEventListener('click', () => setOpen(false));
$('#asis-new').addEventListener('click', () => { if (ctl) ctl.abort(); turns = []; hello(); paintSug(); });
$('#asis-sug').addEventListener('click', e => { const b = e.target.closest('.sugc'); if (b) send(b.textContent); });
box.addEventListener('click', e => { if (e.target.closest('.alink,[data-act=ir],[data-go],.macts [data-act],.dl') && narrow()) setTimeout(() => setOpen(false), 30); });
inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); frm.requestSubmit(); } });
inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(120, inp.scrollHeight) + 'px'; });
frm.addEventListener('submit', e => { e.preventDefault(); if (busy) { if (ctl) ctl.abort(); return; } send(inp.value); });
addEventListener('hashchange', () => { if (!box.hidden) paintSug(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden && !document.querySelector('.ov,.tour,.pop,.cmd-ov,.sheet-ov')) setOpen(false); }, true);

const runLocal = q => {
  const r = local(q), m = addMsg('bot', md(r.text));
  if (r.acts.length) { const d = document.createElement('div'); d.className = 'macts'; d.innerHTML = r.acts.map(([a, l, x]) => `<button type="button" class="btn sm" data-act="${a}" ${x || ''}>${esc(l)}</button>`).join(''); m.append(d); }
  if (r.go) setTimeout(() => { try { r.go(); } catch (err) { addMsg('bot', `<p>${esc(err.message)}</p>`); } }, 250);
};
async function send(q) {
  if (E.paso) E.paso('asis');
  q = String(q || '').trim(); if (!q || busy) return;
  inp.value = ''; inp.style.height = '';
  addMsg('user', `<p>${esc(q)}</p>`);
  const sample = await getSample();
  if (!sample) { iaOk = false; paintMode(); runLocal(q); return; }
  setBusy(true); lastForm = null;
  curMsg = addMsg('bot', '<p class="typing"><i></i><i></i><i></i></p>');
  $('#asis-st').textContent = 'Pensando…';
  turns.push({ role: 'user', content: ctx() + q });
  const input = turns.slice(-12); while (input.length && input[0].role !== 'user') input.shift();
  const msgs = input.map((x, i) => (i === 0 ? { role: 'user', content: intro() + '\n\n' + x.content } : x));
  ctl = new AbortController();
  try {
    const r = await sample(msgs, { tools: TOOLS, modelTier: 'default', cache: false, signal: ctl.signal,
      onText: ({ text }) => { if (text && text !== 'Thinking...') { const st = curMsg.querySelector('.st'); curMsg.innerHTML = md(text); if (st) curMsg.prepend(st); scroll(); } } });
    const text = (r && r.text) || 'Listo.';
    const st = curMsg.querySelector('.st'); curMsg.innerHTML = md(text); if (st) { st.textContent = lastForm ? `Formulario abierto: ${lastForm.abierto}` : st.textContent; curMsg.prepend(st); }
    turns.push({ role: 'assistant', content: text });
  } catch (err) {
    turns.pop();
    const code = err && err.code;
    if (code === 'not_granted') { iaOk = false; sampleP = Promise.resolve(null); curMsg.remove(); addMsg('bot', '<p class="note">Sin permiso para usar la IA. Sigo en modo guiado.</p>'); runLocal(q); }
    else if (code === 'rate_limited') curMsg.innerHTML = '<p>Van muchas preguntas seguidas. Espera un momento y vuelve a intentar.</p>';
    else if (err && err.name === 'AbortError' || ctl.signal.aborted) curMsg.innerHTML = (err && err.text ? md(err.text) : '') + '<p class="note">Detenido.</p>';
    else { curMsg.remove(); addMsg('bot', '<p class="note">La IA no respondió; te ayudo en modo guiado.</p>'); runLocal(q); }
  } finally { setBusy(false); ctl = null; curMsg = null; }
}
}
