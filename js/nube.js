/* Nube: entrar con usuario y contraseña, guardar cada cambio en la nube y ver en vivo lo que hacen los demás.
   Cómo funciona: cada acción (una venta, un escaneo…) se guarda como un paso con su fecha y hora. La nube les da un
   número en orden y todos los equipos repiten los mismos pasos en el mismo orden, así todos ven lo mismo. Si dos
   personas guardan a la vez, el que llega segundo se pone al día y repite su paso encima: así los consecutivos no
   se repiten y el inventario cuadra. Lo que se edita a mano (un cliente, una plantilla…) viaja como "parche". */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc;
const N = E.nube = { on: false, replay: false };
const CFG = window.JB_NUBE || null;
const enClaude = !!window.claude;
N.disponible = !!(CFG && CFG.url && CFG.key) && !enClaude && /^https?:$/.test(location.protocol);

/* ---------- utilidades ---------- */
const clon = x => (x === undefined ? undefined : (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x))));
const J = x => JSON.stringify(x);
const esObj = x => x && typeof x === 'object' && !Array.isArray(x);
const MALAS = new Set(['__proto__', 'constructor', 'prototype']);
const conId = a => a.length > 0 && a.every(x => esObj(x) && x.id !== undefined && x.id !== null) && new Set(a.map(x => x.id)).size === a.length;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const hoyReal = E.today, horaReal = E.hora;
const reloj = () => ({ d: hoyReal(), h: horaReal() });
const espera = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 1. qué cambió: diferencia entre lo esperado (A) y lo que hay (B) ---------- */
const difObj = (k, a, b, ruta, out, prof) => {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const x of ks) {
    if (MALAS.has(x)) continue;
    const va = a[x], vb = b[x], r = ruta.concat(x);
    if (!(x in b)) { out.push({ k, r, x: 1 }); continue; }
    if (va === vb) continue;
    if (esObj(va) && esObj(vb) && prof < 4) { if (J(va) !== J(vb)) difObj(k, va, vb, r, out, prof + 1); continue; }
    if (J(va) !== J(vb)) out.push({ k, r, v: clon(vb) });
  }
};
const difLista = (k, a, b, out) => {
  if (conId(b) && (a.length === 0 || conId(a))) {
    const ma = new Map(a.map(x => [x.id, x])), mb = new Map(b.map(x => [x.id, x])), sal = [];
    a.forEach(x => { if (!mb.has(x.id)) sal.push({ k, id: x.id, x: 1 }); });
    const quedan = a.filter(x => mb.has(x.id)).map(x => x.id), nuevos = b.filter(x => !ma.has(x.id)).map(x => x.id);
    if (J(quedan.concat(nuevos)) !== J(b.map(x => x.id))) { out.push({ k, v: clon(b) }); return; }
    b.forEach(y => {
      const x = ma.get(y.id);
      if (!x) { sal.push({ k, id: y.id, n: clon(y) }); return; }
      if (x === y || J(x) === J(y)) return;
      const s = {}, u = [];
      Object.keys(y).forEach(f => { if (!MALAS.has(f) && J(x[f]) !== J(y[f])) s[f] = clon(y[f]); });
      Object.keys(x).forEach(f => { if (!(f in y)) u.push(f); });
      if (Object.keys(s).length || u.length) sal.push(u.length ? { k, id: y.id, s, u } : { k, id: y.id, s });
    });
    out.push(...sal);
    return;
  }
  /* listas sin código (kardex, movimientos, bitácora): lo nuevo va al final o al principio */
  if (b.length >= a.length && J(b.slice(0, a.length)) === J(a)) { out.push({ k, a: clon(b.slice(a.length)) }); return; }
  for (let m = 1; m <= Math.min(b.length, 60); m++) {
    if (J(b.slice(m)) === J(a.slice(0, b.length - m))) { out.push({ k, pre: clon(b.slice(0, m)), len: b.length }); return; }
  }
  out.push({ k, v: clon(b) });
};
const diferencia = (A, B, cacheA) => {
  const out = [], ks = new Set([...Object.keys(A), ...Object.keys(B)]);
  for (const k of ks) {
    if (MALAS.has(k)) continue;
    const a = A[k], b = B[k];
    if (!(k in B)) { out.push({ k, x: 1 }); continue; }
    const jb = J(b);
    if ((cacheA && k in cacheA ? cacheA[k] : J(a)) === jb) continue;
    if (Array.isArray(a) && Array.isArray(b)) difLista(k, a, b, out);
    else if (esObj(a) && esObj(b)) difObj(k, a, b, [], out, 0);
    else out.push({ k, v: clon(b) });
  }
  return out;
};

/* ---------- 2. aplicar un parche (en el sitio: los objetos que siguen existiendo conservan su identidad) ---------- */
const otroId = (S, k, id) => {
  const m = /^(.*?)(\d+)$/.exec(String(id));
  if (!m) return id + '-' + uid().slice(0, 4);
  const [, pre, dig] = m, arr = S[k] || [];
  let max = +dig;
  arr.forEach(x => { const q = /^(.*?)(\d+)$/.exec(String(x.id)); if (q && q[1] === pre) max = Math.max(max, +q[2]); });
  const sq = pre.replace(/-$/, '');
  if (S.seq && sq in S.seq) { max = Math.max(max, S.seq[sq]); S.seq[sq] = max + 1; }
  return pre + String(max + 1).padStart(dig.length, '0');
};
const parche = (S, p) => {
  for (const e of p || []) {
    if (!e || typeof e.k !== 'string' || MALAS.has(e.k)) continue;
    const k = e.k;
    if (e.id !== undefined) {
      if (!Array.isArray(S[k])) S[k] = [];
      const arr = S[k];
      if (e.n) { const r = clon(e.n); if (arr.some(x => x && x.id === r.id)) r.id = otroId(S, k, r.id); arr.push(r); }
      else if (e.x) { const i = arr.findIndex(x => x && x.id === e.id); if (i >= 0) arr.splice(i, 1); }
      else { const r = arr.find(x => x && x.id === e.id); if (r) { Object.keys(e.s || {}).forEach(f => { if (!MALAS.has(f)) r[f] = clon(e.s[f]); }); (e.u || []).forEach(f => { delete r[f]; }); } }
    } else if (e.r) {
      if (!esObj(S[k])) S[k] = {};
      let o = S[k];
      const r = e.r.filter(x => !MALAS.has(x));
      if (r.length !== e.r.length || !r.length) continue;
      for (let i = 0; i < r.length - 1; i++) { if (!esObj(o[r[i]])) o[r[i]] = {}; o = o[r[i]]; }
      const h = r[r.length - 1];
      if (e.x) delete o[h];
      else o[h] = k === 'seq' && typeof e.v === 'number' && typeof o[h] === 'number' ? Math.max(o[h], e.v) : clon(e.v);
    } else if (e.a) { if (!Array.isArray(S[k])) S[k] = []; S[k].push(...clon(e.a)); }
    else if (e.pre) { if (!Array.isArray(S[k])) S[k] = []; S[k].unshift(...clon(e.pre)); if (S[k].length > e.len) S[k].length = e.len; }
    else if (e.x) delete S[k];
    else if ('v' in e) S[k] = clon(e.v);
  }
};

/* poner "t" igual a "s" sin cambiar la identidad de lo que sigue (los formularios abiertos no pierden su referencia) */
const reconciliar = (t, s) => {
  if (Array.isArray(t)) {
    if (conId(s) && (t.length === 0 || conId(t))) {
      const m = new Map(t.map(x => [x.id, x]));
      const nuevo = s.map(x => { const y = m.get(x.id); if (esObj(y)) { reconciliar(y, x); return y; } return clon(x); });
      t.length = 0; t.push(...nuevo);
    } else if (J(t) !== J(s)) { t.length = 0; t.push(...clon(s)); }
    return;
  }
  Object.keys(t).forEach(k => { if (!(k in s)) delete t[k]; });
  Object.keys(s).forEach(k => {
    const a = t[k], b = s[k];
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) reconciliar(a, b);
    else if (a !== b) t[k] = clon(b);
  });
};

/* ---------- 3. acciones grabadas: cada servicio que cambia datos queda como un paso ---------- */
const MUT = ['enviar', 'planear', 'escanear', 'reponer', 'producirInsumo', 'compra', 'comprarFaltante', 'venta', 'pedidoNuevo', 'pedidoCerrar', 'abono', 'manual', 'traslado', 'trasladoAceptar', 'trasladoDevolver', 'cierre', 'gasto', 'nomina', 'ajuste', 'cerrarPeriodo'];
const ORIG = {};
let prof = 0, cola = [];
const ser = a => JSON.parse(JSON.stringify(a.map(x => (x === undefined ? { $u: 1 } : x))));
const des = a => (a || []).map(x => (esObj(x) && x.$u === 1 && Object.keys(x).length === 1 ? undefined : x));
const PERM = {
  jefe: { c: ['emit', 'planear', 'comprarFaltante', 'producirInsumo', 'reponer', 'escanear', 'ajuste', 'enviar', 'compra', 'abono', 'nomina', 'trasladoAceptar', 'trasladoDevolver'], k: ['plantillas', 'lineas', 'refs', 'mp', 'servicios', 'pinsumos', 'unidades', 'presentaciones', 'locs', 'centros', 'empleados', 'terceros', 'archivos'] },
  operario: { c: ['emit', 'escanear', 'reponer', 'trasladoAceptar', 'trasladoDevolver'], k: [] },
  ventas: { c: ['emit', 'venta', 'pedidoNuevo', 'pedidoCerrar', 'abono', 'cierre', 'manual', 'traslado', 'trasladoAceptar', 'trasladoDevolver'], k: ['terceros', 'archivos', 'cajas', 'movs'] },
  admin: { c: ['emit', 'abono', 'manual', 'traslado', 'trasladoAceptar', 'trasladoDevolver', 'cierre', 'gasto', 'nomina', 'compra', 'comprarFaltante', 'cerrarPeriodo', 'ajuste'], k: ['cajas', 'bancos', 'movs', 'terceros', 'empleados', 'servicios', 'archivos'] }
};
const QUE = { emit: 'registrar', planear: 'planear producción', comprarFaltante: 'comprar lo que falta', producirInsumo: 'producir insumos', reponer: 'reponer material', escanear: 'escanear vales', ajuste: 'ajustar inventario', enviar: 'enviar material a un área', compra: 'registrar compras', abono: 'registrar abonos', nomina: 'pagar la nómina', venta: 'facturar', pedidoNuevo: 'crear pedidos', pedidoCerrar: 'cerrar pedidos', cierre: 'cerrar caja', manual: 'registrar movimientos de caja o bancos', traslado: 'trasladar dinero', trasladoAceptar: 'aceptar transferencias', trasladoDevolver: 'devolver transferencias', gasto: 'registrar gastos', cerrarPeriodo: 'cerrar el periodo contable' };
const NOMK = { plantillas: 'plantillas', lineas: 'líneas', refs: 'referencias', mp: 'insumos', servicios: 'servicios', pinsumos: 'plantillas de insumo', unidades: 'unidades', presentaciones: 'presentaciones', locs: 'áreas', centros: 'centros', empleados: 'empleados', terceros: 'clientes y proveedores', archivos: 'archivos', cajas: 'cajas', bancos: 'bancos', movs: 'movimientos', cfg: 'los ajustes de la empresa' };
const permiteC = f => { const r = N.yo && N.yo.rol; if (!r || r === 'gerente') return true; return (PERM[r] || { c: [] }).c.includes(f); };
const permiteK = k => { const r = N.yo && N.yo.rol; if (!r || r === 'gerente') return true; return k === 'seq' || (PERM[r] || { k: [] }).k.includes(k); };

const grabar = (obj, nombre, clave) => {
  const orig = obj[nombre];
  ORIG[clave] = orig;
  obj[nombre] = function (...a) {
    if (!N.on || N.replay || prof > 0 || E.silent) return orig.apply(this, a);
    if (!permiteC(clave)) throw Error(`Tu rol no permite ${QUE[clave] || clave}. Pídeselo a quien le corresponde.`);
    sellar();
    let args;
    try { args = ser(a); } catch (err) { args = null; }
    const ck = reloj();
    prof++;
    try { const r = orig.apply(this, a); if (args) cola.push({ f: clave, a: args, ck }); return r; }
    finally { prof--; programar(); }
  };
};
MUT.forEach(n => { if (typeof sv[n] === 'function') grabar(sv, n, n); });
grabar(E, 'emit', 'emit');

/* repetir un paso sobre un estado (el de la nube, el local o una copia) */
const ejecutar = (S, op) => {
  const antes = E.S, pt = E.today, ph = E.hora;
  N.replay = true; E.calla = true;
  try {
    E.S = S;
    for (const c of op.c || []) {
      const ck = c.ck || op.ck || reloj();
      E.today = () => ck.d; E.hora = () => ck.h;
      const fn = ORIG[c.f];
      if (!fn) throw Error('Paso desconocido: ' + c.f);
      fn.apply(c.f === 'emit' ? E : sv, des(c.a));
    }
    E.today = pt; E.hora = ph;
    if (op.p && op.p.length) parche(S, op.p);
  } finally { E.S = antes; E.today = pt; E.hora = ph; N.replay = false; E.calla = false; }
};
N._ = { diferencia, parche, reconciliar, ejecutar, clon };

/* ---------- 4. estado de la sincronización ---------- */
let B = null, L = null, head = 0, pend = [], cacheL = null, fotoN = 0, fotoT = 0, api = null, emp = null;
let timer = 0, empujando = false, recibiendo = false, falla = 0, reintento = 0, ultimoRecibido = 0;

/* sellar: lo que cambió desde el último sello se vuelve un paso pendiente por subir */
const sellar = () => {
  clearTimeout(timer); timer = 0;
  if (!N.on || N.replay || !L) return null;
  let C, cache = null;
  if (cola.length) {
    C = clon(L);
    try { for (const c of cola) ejecutar(C, { c: [c] }); }
    catch (err) { console.warn('Jobbott: un paso no se pudo repetir; se guarda como parche', err); cola = []; C = L; }
  }
  if (!cola.length) { C = L; cache = cacheL; }
  const p = diferencia(C, E.S, cache);
  if (!cola.length && !p.length) { pintarEstado(); return null; }
  const malos = [...new Set(p.map(e => e.k).filter(k => !permiteK(k)))];
  if (malos.length) {
    /* lo que el rol no puede cambiar a mano vuelve como estaba */
    cola = [];
    reconciliar(E.S, clon(L));
    avisarError(`Tu rol no permite cambiar ${malos.map(k => NOMK[k] || k).join(', ')}. No se guardó ese cambio.`);
    setTimeout(() => E.refresh(), 0);
    return null;
  }
  if (C === L) C = clon(L);
  parche(C, p);
  const op = { id: uid(), ck: reloj(), c: cola, p };
  cola = [];
  L = C; cacheL = null;
  pend.push(op);
  guardarLocal();
  setTimeout(empujar, 0);
  pintarEstado();
  return op;
};
const programar = () => { if (!N.on || N.replay) return; clearTimeout(timer); timer = setTimeout(sellar, 250); pintarEstado('guardando'); };

/* L (lo local) y B (la nube) pueden ser el mismo objeto cuando no hay nada pendiente; antes de mover B se separan */
const soltar = () => { if (L === B) L = clon(B); };

/* subir lo pendiente; si alguien guardó antes, ponerse al día y volver a intentar */
const empujar = async () => {
  if (!N.on || empujando || !pend.length) return;
  empujando = true; pintarEstado();
  try {
    while (pend.length) {
      const lote = pend.slice(0, 25);
      let r;
      try { r = await api.push(emp, head, lote); }
      catch (err) {
        if (err.permiso && lote.length > 1) { r = await api.push(emp, head, lote.slice(0, 1)).catch(e2 => { e2.solo = true; throw e2; }); lote.length = 1; }
        else throw err;
      }
      if (r.ok) {
        const hechos = pend.splice(0, lote.length);
        soltar();
        try { hechos.forEach(op => ejecutar(B, op)); head = r.head; }
        catch (err) { console.warn('Jobbott: se recarga desde la nube', err); await recargar(true); continue; }
        if (!pend.length) { L = B; cacheL = null; }
        falla = 0;
        guardarLocal();
        fotoSiToca();
      } else {
        await alDia(r.ops, r.head);
      }
    }
  } catch (err) {
    if (err.permiso) {
      /* la nube no aceptó un paso: se quita y se rehace lo local sin él */
      const malo = pend.shift();
      reconstruir();
      avisarError('No se guardó: ' + err.message);
      guardarLocal();
      empujando = false;
      if (pend.length) setTimeout(empujar, 0);
      pintarEstado();
      return;
    }
    falla++;
    clearTimeout(reintento);
    reintento = setTimeout(empujar, Math.min(60000, 2000 * 2 ** Math.min(falla, 5)));
  } finally { empujando = false; pintarEstado(); }
};

/* rehacer L y la pantalla: B (la nube) + los pasos locales pendientes; los que ya no caben se descartan con aviso */
const reconstruir = () => {
  let T = clon(B);
  const quedan = [];
  for (const op of pend) {
    const U = clon(T);
    try { ejecutar(U, op); T = U; quedan.push(op); }
    catch (err) { avisarError(`Un cambio tuyo no se pudo guardar porque otra persona cambió lo mismo antes: ${err.message}`); }
  }
  pend = quedan;
  L = pend.length ? T : B; cacheL = null;
  reconciliar(E.S, clon(L));
  refrescar();
};

/* pasos de la nube que no se pueden repetir: todos los equipos se los saltan igual, así siguen iguales */
const saltar = new Set();
const aplicarRemotos = async (ops, nuevoHead) => {
  for (const rec of ops || []) {
    if (rec.n <= head) continue;
    if (rec.n !== head + 1) { const r = await api.ops(emp, head); if (!r.ops.length || r.ops[0].n !== head + 1) throw Error('Faltan cambios en la nube.'); return aplicarRemotos(r.ops, r.head); }
    if (rec.op && rec.op.t === 'restaurar') { await recargar(); return 'recargado'; }
    if (!saltar.has(rec.n)) {
      soltar();
      try { ejecutar(B, rec.op); }
      catch (err) { console.warn('Jobbott: el cambio', rec.n, 'no se pudo repetir; se salta y se recarga', err); saltar.add(rec.n); await recargar(true); return 'recargado'; }
    }
    head = rec.n; ultimoRecibido = Date.now();
  }
  if (nuevoHead > head) { const r = await api.ops(emp, head); return aplicarRemotos(r.ops, r.head); }
  return 'ok';
};
/* ponerse al día cuando la subida chocó con cambios de otra persona */
const alDia = async (ops, nuevoHead) => {
  sellar();
  const r = await aplicarRemotos(ops, nuevoHead);
  if (r === 'recargado') return;
  reconstruir();
};
/* recibir lo que hicieron los demás (aviso en vivo o revisión periódica) */
const recibir = async () => {
  if (!N.on || recibiendo || empujando) return;
  sellar();
  if (pend.length) { empujar(); return; }
  recibiendo = true;
  try {
    const r = await api.ops(emp, head);
    falla = 0;
    if (r.head <= head || !r.ops.length) return;
    const antes = head, trfAntes = estadosTrf();
    const res = await aplicarRemotos(r.ops, r.head);
    if (res === 'recargado' || head === antes) return;
    sellar();
    if (pend.length) { reconstruir(); empujar(); }
    else { L = B; cacheL = null; reconciliar(E.S, clon(B)); refrescar(); }
    avisosTrf(trfAntes);
    guardarLocal();
    falla = 0;
  } catch (err) { falla++; }
  finally { recibiendo = false; pintarEstado(); }
};
/* avisos de dinero que llegan de otro equipo: me enviaron una transferencia, o aceptaron / rechazaron la que envié */
const estadosTrf = () => { const o = {}; ((E.S && E.S.transferencias) || []).forEach(t => { o[t.id] = t.estado; }); return o; };
const avisosTrf = antes => {
  try {
    const y = N.yo || {}, yo = (E.quienSoy ? E.quienSoy().emp : y.emp) || null, money = E.money;
    ((E.S && E.S.transferencias) || []).forEach(t => {
      const a = antes[t.id];
      if (a === t.estado) return;
      if (!a && t.estado === 'pendiente' && (t.recibe === yo || y.rol === 'gerente')) {
        avisar(t.recibe === yo ? `Te enviaron ${money(t.valor)} desde ${sv.ctaName(t.de)}. Acéptala en Inicio cuando tengas el dinero en tus manos.` : `Hay una transferencia de ${money(t.valor)} a ${sv.ctaName(t.a)} esperando que ${sv.trfNombre(t.recibe)} la acepte.`);
        try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) { /* sin vibración */ }
      } else if (a === 'pendiente' && t.estado !== 'pendiente' && yo && t.por === yo && t.quien !== yo) {
        avisar(`${t.quienN || sv.trfNombre(t.recibe)} ${t.estado === 'aceptada' ? 'aceptó' : t.estado === 'rechazada' ? 'rechazó' : 'anuló'} tu transferencia de ${money(t.valor)}${t.estado === 'aceptada' ? '' : ': el dinero volvió a ' + sv.ctaName(t.de)}.`);
      }
    });
  } catch (err) { console.warn(err); }
};
let refrescoPend = 0;
const refrescar = () => {
  /* si hay un formulario abierto, se refresca al cerrarlo para no borrar lo que la persona escribe */
  if (document.querySelector('#modal-root .ov')) { refrescoPend = 1; return; }
  refrescoPend = 0;
  try { E.nav(); E.refresh(); } catch (err) { console.error(err); }
};
new MutationObserver(() => { if (refrescoPend && !document.querySelector('#modal-root .ov')) refrescar(); }).observe(document.querySelector('#modal-root') || document.body, { childList: true });

/* ---------- 5. fotos del estado: aceleran la carga y sirven de copia diaria ---------- */
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const comprimir = async txt => {
  if (typeof CompressionStream !== 'function') return { datos: txt, z: false };
  const buf = await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return { datos: b64(buf), z: true };
};
const descomprimir = async (datos, z) => {
  if (!z) return datos;
  const bin = Uint8Array.from(atob(datos), c => c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
};
let haciendoFoto = false;
const fotoSiToca = async () => {
  if (haciendoFoto || head <= fotoN || pend.length || !N.yo || N.yo.rol !== 'gerente') return;
  if (head - fotoN < 150 && Date.now() - fotoT < 20 * 3600e3) return;
  haciendoFoto = true;
  try {
    const n = head, { datos, z } = await comprimir(J(B));
    if (n !== head && pend.length) return;
    const r = await api.foto(emp, n, datos, z);
    if (r && r.ok !== false) { fotoN = n; fotoT = Date.now(); guardarLocal(); }
  } catch (err) { /* se intenta en el próximo cambio */ } finally { haciendoFoto = false; }
};

/* ---------- 6. copia local (IndexedDB): abrir rápido y seguir trabajando sin internet ---------- */
const idb = (() => {
  let p = null;
  const db = () => p || (p = new Promise((ok, ko) => { const r = indexedDB.open('jobbott', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
  const tx = (m, f) => db().then(d => new Promise((ok, ko) => { const t = d.transaction('k', m), r = f(t.objectStore('k')); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }));
  return { get: k => tx('readonly', s => s.get(k)).catch(() => null), set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => null), del: k => tx('readwrite', s => s.delete(k)).catch(() => null) };
})();
let tLocal = 0;
const guardarLocal = () => {
  clearTimeout(tLocal);
  tLocal = setTimeout(() => { if (N.on && emp) idb.set('emp-' + emp, { v: 1, head, B, pend, fotoN, fotoT, t: Date.now(), uid: N.yo && N.yo.uid, yo: N.yo }); }, 800);
};
addEventListener('pagehide', () => { if (N.on) { sellar(); if (emp) idb.set('emp-' + emp, { v: 1, head, B, pend, fotoN, fotoT, t: Date.now(), uid: N.yo && N.yo.uid, yo: N.yo }); } });

/* ---------- 7. la conexión real (Supabase) ---------- */
const DOMINIO = 'cuentas.jobbott.invalid';
const correo = (usuario, clave) => `${usuario}.${clave}@${DOMINIO}`;
const traducir = err => {
  const m = (err && (err.message || err.msg || err.error_description)) || String(err);
  const e = Error(
    /Invalid login credentials/i.test(m) ? 'Usuario o contraseña incorrectos.'
    : /Failed to fetch|NetworkError|network|Load failed|fetch/i.test(m) ? 'No hay conexión a internet. Revisa el wifi o los datos.'
    : /banned|User is banned/i.test(m) ? 'Esta cuenta está desactivada. Habla con el gerente.'
    : /Password should contain|weak_password|weak password/i.test(m) ? 'La contraseña debe tener al menos una mayúscula, una minúscula y un número.'
    : /Password should be at least/i.test(m) ? 'La contraseña debe tener al menos ' + ((m.match(/\d+/) || [12])[0]) + ' caracteres.'
    : /same.*password|different from the old/i.test(m) ? 'La contraseña nueva debe ser distinta de la anterior.'
    : /JWT|token.*expired|session/i.test(m) ? 'Tu sesión venció. Vuelve a entrar.'
    : m);
  if ((err && err.code === '42501') || /permiso|no permite|Solo el gerente|Solo puedes/i.test(m)) e.permiso = true;
  if (/No hay conexión/.test(e.message)) e.red = true;
  return e;
};
let sb = null, canal = null;
const cargarLib = () => (window.supabase ? Promise.resolve() : new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = 'js/vendor/supabase.js?v=20261212b'; s.onload = ok; s.onerror = () => ko(Error('No se pudo cargar la conexión con la nube. Revisa internet.')); document.head.append(s);
}));
const apiReal = {
  async iniciar() { await cargarLib(); sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'jobbott-sesion' } }); },
  async sesion() { const { data } = await sb.auth.getSession(); return data.session ? { uid: data.session.user.id } : null; },
  async entrar(usuario, clave, contrasena) { const { data, error } = await sb.auth.signInWithPassword({ email: correo(usuario, clave), password: contrasena }); if (error) throw traducir(error); return { uid: data.user.id }; },
  async salir() { try { await sb.auth.signOut({ scope: 'local' }); } catch (err) { /* sin conexión: igual se borra la sesión local */ } },
  async rpc(fn, args) { const { data, error } = await sb.rpc(fn, args); if (error) throw traducir(error); return data; },
  yo() { return this.rpc('jb_yo', {}); },
  cargar(e) { return this.rpc('jb_cargar', { e }); },
  ops(e, desde) { return this.rpc('jb_ops', { e, desde }); },
  push(e, base, ops) { return this.rpc('jb_push', { e, base, ops }); },
  foto(e, n, datos, z) { return this.rpc('jb_foto', { e, n, datos, z }); },
  inicial(e, datos, z) { return this.rpc('jb_iniciar', { e, datos, z }); },
  restaurar(e, datos, z, nota) { return this.rpc('jb_restaurar', { e, datos, z, nota }); },
  copias(e) { return this.rpc('jb_copias', { e }); },
  copia(e, n) { return this.rpc('jb_copia', { e, n }); },
  miembros(e) { return this.rpc('jb_miembros', { e }); },
  async cuentas(body) {
    const { data, error } = await sb.functions.invoke('jobbott-cuentas', { body });
    if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (x) { /* sin cuerpo */ } throw traducir({ message: m }); }
    if (data && data.error) throw traducir({ message: data.error });
    return data;
  },
  oir(e, cb) {
    if (canal) sb.removeChannel(canal);
    canal = sb.channel('jb-' + e).on('postgres_changes', { event: 'INSERT', schema: 'jobbott', table: 'ops', filter: 'empresa_id=eq.' + e }, m => cb(m.new && m.new.n)).subscribe();
  },
  callar() { if (canal) { sb.removeChannel(canal); canal = null; } },
  async subir(ruta, file) { const { error } = await sb.storage.from('jobbott').upload(ruta, file, { upsert: false, contentType: file.type || 'application/octet-stream' }); if (error) throw traducir(error); },
  async enlace(ruta, nombre) { const { data, error } = await sb.storage.from('jobbott').createSignedUrl(ruta, 900, nombre ? { download: nombre } : undefined); if (error) throw traducir(error); return data.signedUrl; },
  async miClave(p) { const { error } = await sb.auth.updateUser({ password: p }); if (error) throw traducir(error); }
};

/* ---------- 8. avisos y estado en el encabezado ---------- */
const avisar = t => { if (E.aviso) E.aviso(t); };
const avisarError = t => {
  const box = document.querySelector('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast nb-mal'; el.setAttribute('role', 'alert');
  el.innerHTML = `<p><b>No se guardó</b> ${esc(t)}</p><button type="button" class="tx" aria-label="Cerrar aviso">×</button>`;
  box.prepend(el); el.querySelector('.tx').addEventListener('click', () => el.remove()); setTimeout(() => el.remove(), 12000);
};
const NUBE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z"/></svg>';
const estadoTxt = () => {
  if (!navigator.onLine || falla > 0) return { s: 'off', t: pend.length ? `Sin conexión · ${pend.length} por subir` : 'Sin conexión', c: 'Sin conexión. Puedes seguir trabajando: lo guardado en este equipo se sube solo cuando vuelva el internet.' };
  if (timer || pend.length || empujando) return { s: 'sync', t: 'Guardando…', c: 'Subiendo tus cambios a la nube.' };
  return { s: 'ok', t: 'Guardado', c: 'Todo está guardado en la nube.' };
};
const pintarEstado = () => {
  const b = document.querySelector('#nb-st'); if (!b) return;
  const st = estadoTxt();
  b.dataset.s = st.s;
  b.querySelector('.bt').textContent = st.t;
  b.title = st.c + ' Toca para ver tu cuenta.';
  b.setAttribute('aria-label', st.t + '. Tu cuenta');
};

/* ---------- 9. pantalla de entrada ---------- */
const LOGO = '<svg width="56" height="56" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="22.5" fill="#00095F"/><path d="M12.2 78.6V12.4h66.6" fill="none" stroke="#8BD2FF" stroke-width="1.2"/><g fill="none" stroke="#7DF6FF" stroke-width="1.75" stroke-linecap="round"><ellipse cx="50" cy="50.2" rx="24" ry="25"/><ellipse cx="50.6" cy="51" rx="26.4" ry="22.4" transform="rotate(11 50.6 51)"/><path d="M35.6 30.6L30.6 27M64.4 30.6L69.4 27"/></g><g fill="#7DF6FF"><circle cx="29.4" cy="26.2" r="2.1"/><circle cx="70.6" cy="26.2" r="2.1"/><circle cx="42.4" cy="61.6" r="2.2"/><circle cx="58.4" cy="61.6" r="2.2"/></g></svg>';
const OJO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const claveCampo = (id, label, auto) => `<label class="fld" for="${id}"><span>${esc(label)}</span><span class="nb-pw"><input id="${id}" name="${id}" type="password" autocomplete="${auto}" minlength="12" required><button type="button" class="nb-ver" data-ver="${id}" aria-label="Mostrar contraseña" aria-pressed="false">${OJO}</button></span></label>`;
// la nube exige: 12 o más caracteres, con mayúscula, minúscula y número
const REGLA_CLAVE = 'Mínimo 12 caracteres, con al menos una mayúscula, una minúscula y un número.';
const claveMala = p => (String(p || '').length < 12 ? 'La contraseña debe tener al menos 12 caracteres.'
  : !/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p) ? 'La contraseña debe tener al menos una mayúscula, una minúscula y un número.' : '');
let pantalla = null;
const abrirPantalla = () => {
  if (pantalla) return pantalla;
  const sp = document.querySelector('#splash'); if (sp) sp.remove();
  pantalla = document.createElement('div');
  pantalla.className = 'nb-entrada';
  pantalla.innerHTML = `<div class="nb-card" role="dialog" aria-modal="true" aria-labelledby="nb-t"><div class="nb-marca">${LOGO}<div><b>Jobbott</b><small>El sistema de la fábrica de calzado</small></div></div><div class="nb-cuerpo"></div></div><p class="nb-pie">Tus datos quedan en la nube, protegidos con tu contraseña.</p>`;
  document.body.append(pantalla);
  document.body.classList.add('nb-abierta');
  pantalla.addEventListener('click', e => {
    const v = e.target.closest('[data-ver]');
    if (v) { const i = pantalla.querySelector('#' + v.dataset.ver); const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; v.setAttribute('aria-pressed', String(ver)); v.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña'); }
  });
  return pantalla;
};
const cerrarPantalla = () => { if (pantalla) { pantalla.remove(); pantalla = null; } document.body.classList.remove('nb-abierta'); };
const vista = (html, alAbrir) => {
  const p = abrirPantalla(), c = p.querySelector('.nb-cuerpo');
  c.innerHTML = html;
  if (alAbrir) alAbrir(c);
  const f = c.querySelector('input:not([type=hidden]):not([disabled]),button.btn.pri');
  /* el cursor va al primer campo, salvo que la persona ya esté escribiendo en otro */
  if (f) setTimeout(() => { if (c.isConnected && !c.contains(document.activeElement)) f.focus(); }, 30);
  return c;
};
const ocupado = (form, si, txt) => {
  const b = form.querySelector('button[type=submit]');
  if (b) { b.disabled = si; if (txt) b.dataset.t = b.dataset.t || b.textContent; b.textContent = si ? txt : (b.dataset.t || b.textContent); }
  form.querySelectorAll('input,select').forEach(i => { i.disabled = si; });
};
const recordar = () => { try { return JSON.parse(localStorage.getItem('jobbott-equipo')) || {}; } catch (e) { return {}; } };
const anotar = o => { try { localStorage.setItem('jobbott-equipo', J({ ...recordar(), ...o })); } catch (e) { /* sin almacenamiento */ } };

const vistaEntrar = (msg = '') => {
  const r = recordar();
  vista(`<h1 id="nb-t">Entra a tu fábrica</h1>
    <form class="nb-form" novalidate>
      <label class="fld" for="nb-u"><span>Usuario</span><input id="nb-u" name="nb-u" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="maria@horizonte" value="${esc(r.ultimo || '')}" required></label>
      <p class="nb-ayuda">Tu usuario, una arroba y el código de tu empresa.</p>
      ${claveCampo('nb-p', 'Contraseña', 'current-password')}
      <p class="err nb-err" role="alert">${esc(msg)}</p>
      <button type="submit" class="btn pri nb-ok">Entrar</button>
    </form>
    <div class="nb-otras"><button type="button" class="btn" data-nb="crear">Crear mi empresa</button><button type="button" class="nb-link" data-nb="demo">Ver la demostración con datos de ejemplo</button></div>`, c => {
    const f = c.querySelector('form');
    if (r.ultimo) setTimeout(() => { const a = document.activeElement; if (c.isConnected && (!c.contains(a) || a === c.querySelector('#nb-u'))) c.querySelector('#nb-p').focus(); }, 40);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const err = f.querySelector('.nb-err');
      const raw = f.querySelector('#nb-u').value.trim().toLowerCase(), p = f.querySelector('#nb-p').value;
      const [u, cl] = raw.includes('@') ? raw.split('@') : [raw, r.clave || ''];
      if (!u || !cl) { err.textContent = 'Escribe tu usuario así: usuario@empresa (por ejemplo maria@horizonte).'; f.querySelector('#nb-u').focus(); return; }
      if (!p) { err.textContent = 'Escribe tu contraseña.'; f.querySelector('#nb-p').focus(); return; }
      err.textContent = ''; ocupado(f, true, 'Entrando…');
      try {
        const s = await api.entrar(u, cl, p);
        anotar({ ultimo: `${u}@${cl}`, clave: cl });
        entrarCon(s);
      } catch (x) { ocupado(f, false); err.textContent = x.message; f.querySelector('#nb-p').select(); }
    });
    c.querySelector('[data-nb=crear]').addEventListener('click', () => vistaCrear());
    c.querySelector('[data-nb=demo]').addEventListener('click', () => { try { sessionStorage.setItem('jb-modo', 'demo'); } catch (x) { /* sin almacenamiento */ } cerrarPantalla(); arrancarDemo(); });
  });
};

const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^(calzado|calzados|fabrica|industrias?|inversiones|comercializadora)\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20).replace(/-+$/, '');
const vistaCrear = () => {
  vista(`<h1 id="nb-t">Crear mi empresa</h1>
    <p class="nb-intro">Necesitas el código de activación que te dieron. Tú quedas como gerente y después creas las cuentas de tu gente.</p>
    <form class="nb-form" novalidate>
      <label class="fld" for="nc-cod"><span>Código de activación</span><input id="nc-cod" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="JB-XXXX-XXXX-XXXX" required></label>
      <label class="fld" for="nc-n"><span>Nombre de la empresa</span><input id="nc-n" autocomplete="organization" placeholder="Calzado Horizonte" required></label>
      <label class="fld" for="nc-c"><span>Código corto de la empresa</span><input id="nc-c" autocapitalize="none" spellcheck="false" placeholder="horizonte" maxlength="20" required></label>
      <p class="nb-ayuda">Va en minúsculas y sin espacios. Todos entran con <b>usuario@<span id="nc-cv">codigo</span></b>.</p>
      <div class="g2"><label class="fld" for="nc-q"><span>Tu nombre</span><input id="nc-q" autocomplete="name" placeholder="Johan Pérez" required></label>
      <label class="fld" for="nc-u"><span>Tu usuario</span><input id="nc-u" autocapitalize="none" spellcheck="false" placeholder="johan" maxlength="31" required></label></div>
      ${claveCampo('nc-p', 'Contraseña', 'new-password')}
      <p class="nb-ayuda">${REGLA_CLAVE}</p>
      ${claveCampo('nc-p2', 'Repite la contraseña', 'new-password')}
      <p class="err nb-err" role="alert"></p>
      <button type="submit" class="btn pri nb-ok">Crear empresa</button>
    </form>
    <div class="nb-otras"><button type="button" class="nb-link" data-nb="volver">Ya tengo cuenta: entrar</button></div>`, c => {
    const f = c.querySelector('form'), $ = s => f.querySelector(s);
    let cTocado = false, uTocado = false;
    $('#nc-n').addEventListener('input', () => { if (!cTocado) { $('#nc-c').value = slug($('#nc-n').value); $('#nc-cv').textContent = $('#nc-c').value || 'codigo'; } });
    $('#nc-c').addEventListener('input', () => { cTocado = true; $('#nc-c').value = $('#nc-c').value.toLowerCase().replace(/[^a-z0-9-]/g, ''); $('#nc-cv').textContent = $('#nc-c').value || 'codigo'; });
    $('#nc-q').addEventListener('input', () => { if (!uTocado) $('#nc-u').value = slug($('#nc-q').value.split(' ')[0] || ''); });
    $('#nc-u').addEventListener('input', () => { uTocado = true; $('#nc-u').value = $('#nc-u').value.toLowerCase().replace(/[^a-z0-9._-]/g, ''); });
    c.querySelector('[data-nb=volver]').addEventListener('click', () => vistaEntrar());
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('.nb-err'), d = { codigo: $('#nc-cod').value.trim(), nombre: $('#nc-n').value.trim(), clave: $('#nc-c').value.trim(), quien: $('#nc-q').value.trim(), usuario: $('#nc-u').value.trim(), contrasena: $('#nc-p').value };
      const malo = (sel, t) => { err.textContent = t; $(sel).focus(); };
      if (!d.codigo) return malo('#nc-cod', 'Escribe el código de activación.');
      if (d.nombre.length < 2) return malo('#nc-n', 'Escribe el nombre de la empresa.');
      if (!/^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$/.test(d.clave)) return malo('#nc-c', 'El código corto lleva de 3 a 20 letras o números, en minúsculas.');
      if (!d.quien) return malo('#nc-q', 'Escribe tu nombre.');
      if (!/^[a-z0-9][a-z0-9._-]{0,30}$/.test(d.usuario)) return malo('#nc-u', 'Tu usuario va en minúsculas, sin espacios.');
      if (claveMala(d.contrasena)) return malo('#nc-p', claveMala(d.contrasena));
      if (d.contrasena !== $('#nc-p2').value) return malo('#nc-p2', 'Las dos contraseñas no son iguales.');
      err.textContent = ''; ocupado(f, true, 'Creando…');
      try {
        await api.cuentas({ accion: 'empresa', ...d });
        const s = await api.entrar(d.usuario, d.clave, d.contrasena);
        anotar({ ultimo: `${d.usuario}@${d.clave}`, clave: d.clave });
        entrarCon(s);
      } catch (x) { ocupado(f, false); err.textContent = x.message; }
    });
  });
};

const vistaCargando = t => vista(`<div class="nb-cargando" role="status"><span class="nb-giro" aria-hidden="true"></span><p>${esc(t)}</p></div>`);

const entrarCon = s => despuesDeEntrar(s).catch(err => vistaEntrar(err.message));
/* después de entrar: escoger empresa, prepararla si es nueva y cargarla */
const despuesDeEntrar = async s => {
  vistaCargando('Buscando tu empresa…');
  const lista = await api.yo();
  if (!lista.length) {
    vista(`<h1 id="nb-t">Tu cuenta no tiene empresa</h1><p class="nb-intro">Puede que el gerente te haya desactivado. Habla con él.</p><div class="nb-otras"><button type="button" class="btn" data-nb="salir">Salir</button></div>`, c => c.querySelector('[data-nb=salir]').addEventListener('click', salir));
    return;
  }
  const r = recordar();
  const una = lista.length === 1 ? lista[0] : lista.find(x => x.empresa === r.empresa);
  if (una) return abrirEmpresa(una, s);
  vista(`<h1 id="nb-t">¿A qué empresa entras?</h1><div class="nb-lista">${lista.map((x, i) => `<button type="button" class="btn" data-i="${i}"><b>${esc(x.nombre)}</b><small>${esc((E.ROLES[x.rol] || {}).n || x.rol)}</small></button>`).join('')}</div>`, c => {
    c.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => abrirEmpresa(lista[+b.dataset.i], s).catch(err => vistaEntrar(err.message))));
  });
};

let arranque = null;
const abrirEmpresa = async (x, s) => {
  N.yo = { ...x, uid: s && s.uid };
  emp = x.empresa;
  anotar({ empresa: emp });
  vistaCargando(`Trayendo los datos de ${x.nombre}…`);
  const local = await idb.get('emp-' + emp);
  let res;
  try { res = await api.cargar(emp); }
  catch (err) {
    if (err.red && local && local.B) return abrir(local, true);
    throw err;
  }
  if (!res.foto) {
    if (x.rol !== 'gerente') {
      vista(`<h1 id="nb-t">${esc(x.nombre)} todavía no está lista</h1><p class="nb-intro">El gerente debe entrar primero para preparar la empresa. Inténtalo más tarde.</p><div class="nb-otras"><button type="button" class="btn" data-nb="salir">Salir</button></div>`, c => c.querySelector('[data-nb=salir]').addEventListener('click', salir));
      return;
    }
    return vistaPreparar(x);
  }
  /* si la copia local es válida y está al día con la foto, solo se traen los pasos que faltan */
  let base, n0;
  if (local && local.B && local.uid === N.yo.uid && local.head >= res.foto.n && local.head <= res.head) {
    base = local.B; n0 = local.head;
    const faltan = res.ops.filter(o => o.n > n0);
    const r2 = faltan.length || n0 === res.head || res.ops.length === 0 || res.ops[0].n <= n0 + 1 ? { ops: faltan, head: res.head } : await api.ops(emp, n0);
    return abrir({ head: n0, B: base, pend: local.pend || [], fotoN: res.foto.n, fotoT: Date.parse(res.foto.creado) || 0 }, false, r2);
  }
  const txt = await descomprimir(res.foto.datos, res.foto.z);
  base = JSON.parse(txt); n0 = res.foto.n;
  return abrir({ head: n0, B: base, pend: (local && local.uid === N.yo.uid && local.pend) || [], fotoN: res.foto.n, fotoT: Date.parse(res.foto.creado) || 0 }, false, { ops: res.ops, head: res.head });
};

const vistaPreparar = x => {
  vista(`<h1 id="nb-t">¿Cómo quieres empezar?</h1>
    <p class="nb-intro">${esc(x.nombre)} está lista en la nube. Escoge con qué arranca. Todo se puede editar después.</p>
    <form class="nb-form">
      <div class="roles">
        <label class="rolc"><input type="radio" name="nb-pl" value="estructura" checked><span><b>Con la estructura de una fábrica de calzado</b><small>Áreas de producción, líneas, servicios al destajo, insumos y referencias de ejemplo para que los cambies por los tuyos. Sin ventas ni movimientos.</small></span></label>
        <label class="rolc"><input type="radio" name="nb-pl" value="vacia"><span><b>Vacía</b><small>Solo lo básico. Tú creas las áreas, las líneas, los productos y los insumos desde cero.</small></span></label>
      </div>
      <p class="err nb-err" role="alert"></p>
      <button type="submit" class="btn pri nb-ok">Empezar</button>
    </form>`, c => {
    const f = c.querySelector('form');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const tipo = (f.querySelector('[name=nb-pl]:checked') || {}).value || 'estructura';
      ocupado(f, true, 'Preparando…');
      try {
        const S = E.vacia(x.nombre, tipo === 'estructura', x.quien);
        const { datos, z } = await comprimir(J(S));
        const r = await api.inicial(emp, datos, z);
        if (r && r.ok === false) return abrirEmpresa(x, { uid: N.yo.uid }).catch(err2 => vistaEntrar(err2.message));
        abrir({ head: 0, B: S, pend: [], fotoN: 0, fotoT: Date.now() }, false, { ops: [], head: 0 });
      } catch (err) { ocupado(f, false); f.querySelector('.nb-err').textContent = err.message; }
    });
  });
};

/* montar la empresa en la app */
const abrir = async (st, sinRed, nuevos) => {
  B = st.B; head = st.head; pend = st.pend || []; fotoN = st.fotoN || 0; fotoT = st.fotoT || 0;
  if (nuevos && nuevos.ops) {
    await aplicarRemotos(nuevos.ops, nuevos.head).catch(err => console.warn('Jobbott: al abrir faltaron cambios', err));
  }
  L = B; cacheL = null;
  let perdidos = 0;
  if (pend.length) { const quedan = []; let T = clon(B); for (const op of pend) { const U = clon(T); try { ejecutar(U, op); T = U; quedan.push(op); } catch (err) { perdidos++; } } pend = quedan; L = pend.length ? T : B; }
  N.on = true;
  document.body.classList.add('nube');
  document.body.classList.toggle('nb-g', N.yo.rol === 'gerente');
  if (N.yo.rol === 'operario' && N.yo.emp) { E.pref.operario = N.yo.emp; E.savePref(); }
  if (N.yo.rol === 'gerente' && E.pref.rolNube !== emp) { E.pref.rol = 'gerente'; E.pref.rolNube = emp; E.savePref(); }
  if (N.yo.rol !== 'gerente') { E.pref.rol = N.yo.rol; E.savePref(); }
  const S = clon(L);
  cerrarPantalla();
  if (arranque) { const f = arranque; arranque = null; f(S); } else { reconciliar(E.S, S); refrescar(); }
  montarEstado();
  api.oir(emp, n => { if (!n || n > head) setTimeout(recibir, 120); });
  if (sinRed) { falla = 2; avisar('Sin conexión: abriste la copia guardada en este equipo. Lo que hagas se sube cuando vuelva el internet.'); }
  if (perdidos) avisarError(`${perdidos === 1 ? 'Un cambio hecho' : perdidos + ' cambios hechos'} en este equipo sin internet no se pudo guardar porque otra persona cambió lo mismo antes. Revisa y vuelve a registrarlo si hace falta.`);
  guardarLocal();
  pintarEstado();
  if (pend.length) empujar();
  fotoSiToca();
  cargarMiembros();
};

/* recargar todo desde la nube (después de restaurar una copia) */
/* conservar = true: se vuelve a cargar por seguridad y los cambios locales pendientes se vuelven a aplicar encima */
let recargando = false;
const recargar = async conservar => {
  if (recargando) return;
  recargando = true;
  try {
    if (conservar) sellar();
    let base, h, fn;
    for (let intento = 0; ; intento++) {
      const res = await api.cargar(emp);
      base = JSON.parse(await descomprimir(res.foto.datos, res.foto.z));
      h = fn = res.foto.n;
      let ops = res.ops || [], mal = false, tope = res.head;
      for (;;) {
        for (const rec of ops) {
          if (rec.n <= h) continue;
          if (!(rec.op && rec.op.t === 'restaurar') && !saltar.has(rec.n)) {
            try { ejecutar(base, rec.op); }
            catch (err) { console.warn('Jobbott: el cambio', rec.n, 'no se pudo repetir; se salta', err); saltar.add(rec.n); mal = true; break; }
          }
          h = rec.n;
        }
        if (mal || h >= tope) break;
        const r = await api.ops(emp, h);
        if (!r.ops.length) break;
        ops = r.ops; tope = r.head;
      }
      if (!mal) break;
      if (intento >= 20) throw Error('No se pudo cargar la empresa desde la nube.');
    }
    B = base; head = h; fotoN = fn; fotoT = Date.now();
    cola = [];
    if (!conservar) pend = [];
    if (arranque || !E.S) { L = pend.length ? L : B; cacheL = null; }
    else if (pend.length) reconstruir();
    else { L = B; cacheL = null; reconciliar(E.S, clon(B)); refrescar(); }
    guardarLocal();
    if (!conservar) avisar('Se restauró una copia de seguridad. Estás viendo los datos restaurados.');
  } finally { recargando = false; pintarEstado(); }
};

const salir = async () => {
  if (N.on) { sellar(); if (pend.length && !confirm('Hay cambios que todavía no se han subido a la nube. Si sales ahora se pierden. ¿Salir de todos modos?')) return; }
  if (emp) await idb.del('emp-' + emp);
  try { api.callar(); await api.salir(); } catch (err) { /* sin conexión */ }
  try { sessionStorage.removeItem('jb-modo'); } catch (x) { /* sin almacenamiento */ }
  location.hash = ''; location.reload();
};
N.salir = salir;

/* ---------- 10. el botón de estado y "Mi cuenta" ---------- */
const montarEstado = () => {
  if (document.querySelector('#nb-st')) return pintarEstado();
  const top = document.querySelector('.topact'); if (!top) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'nb-st'; b.className = 'btn nb-st';
  b.innerHTML = `${NUBE_SVG}<span class="bt">Guardado</span>`;
  b.addEventListener('click', () => E.acts['nb-cuenta']());
  top.prepend(b);
  pintarEstado();
};
const NOMROL = r => (E.ROLES[r] || {}).n || r;
const entraComo = m => `${m.usuario}@${N.yo.clave}`;
let miembros = [];
const cargarMiembros = async () => { try { miembros = await api.miembros(emp); } catch (err) { /* luego */ } if (E.arrPintar) E.arrPintar(); return miembros; };
N.miembros = () => miembros;
N.cargarMiembros = cargarMiembros;
N.quien = id => { const m = miembros.find(x => x.id === id); return m ? m.nombre : ''; };
N.info = () => ({ head, pend: pend.length, fotoN, falla });

/* las copias completas (con nómina y dinero) solo las bajan el gerente y caja y contabilidad */
const copiasOk = () => !!N.yo && (N.yo.rol === 'gerente' || N.yo.rol === 'admin');
E.acts['nb-cuenta'] = () => {
  if (!N.on) return;
  const st = estadoTxt(), g = N.yo.rol === 'gerente', u = recordar();
  const bajada = u.copia && u.copia[emp] ? E.fdate(u.copia[emp].slice(0, 10)) : '';
  E.modal({
    title: 'Mi cuenta', ok: '', guard: false,
    body: `<div class="nb-cta">
      <div class="nb-yo"><b>${esc(N.yo.quien)}</b><span>${esc(NOMROL(N.yo.rol))} en ${esc(N.yo.nombre)}</span><small>Entras como <b>${esc(N.yo.usuario)}@${esc(N.yo.clave)}</b></small></div>
      <p class="nb-estado" data-s="${st.s}">${NUBE_SVG}<span>${esc(st.c)}${pend.length ? ` (${pend.length} cambio${pend.length === 1 ? '' : 's'} en este equipo)` : ''}</span></p>
      <div class="nb-botones">
        ${g ? `<button type="button" class="btn" data-act="nb-gente">Personas y accesos</button>` : ''}
        ${copiasOk() ? `<button type="button" class="btn" data-act="nb-copias">Copias de seguridad${g && !bajada ? ' <span class="tag warn">Pendiente</span>' : ''}</button>` : ''}
        <button type="button" class="btn" data-act="nb-clave">Cambiar mi contraseña</button>
        <button type="button" class="btn bad" data-act="nb-salir">Salir</button>
      </div>
      ${g && bajada ? `<p class="note">Última copia descargada: ${esc(bajada)}.</p>` : ''}
    </div>`,
    onOk: () => {}
  });
};
E.acts['nb-salir'] = () => salir();

E.acts['nb-clave'] = () => {
  const m = E.modal({
    title: 'Cambiar mi contraseña', ok: 'Cambiar contraseña',
    body: `${claveCampo('nb-c1', 'Nueva contraseña', 'new-password')}<p class="note" style="margin:-4px 0 0">${REGLA_CLAVE}</p>${claveCampo('nb-c2', 'Repítela', 'new-password')}`,
    onOk: f => {
      const a = E.v(f, 'nb-c1'), b = E.v(f, 'nb-c2');
      if (claveMala(a)) throw Error(claveMala(a));
      if (a !== b) throw Error('Las dos contraseñas no son iguales.');
      ocupado(f, true, 'Cambiando…');
      api.miClave(a).then(() => { m.close(); avisar('Listo: tu contraseña cambió. Úsala la próxima vez que entres.'); }).catch(err => { ocupado(f, false); f.querySelector('.err').textContent = err.message; });
      return false;
    }
  });
  verClave(m.el);
};
const verClave = el => el.addEventListener('click', e => {
  const v = e.target.closest('[data-ver]'); if (!v) return;
  const i = el.querySelector('#' + v.dataset.ver); const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; v.setAttribute('aria-pressed', String(ver)); v.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
});

/* ---------- 11. personas y accesos (solo el gerente) ---------- */
// tres grupos de 4, fácil de dictar: Kmnp-qr7s-tu3v (14 caracteres, con mayúscula, minúscula y número)
const generarClave = () => {
  const L1 = 'abcdefghjkmnpqrstuvwxyz', D = '23456789', a = new Uint32Array(12); crypto.getRandomValues(a);
  const s = [...a].map((x, i) => (i % 4 === 2 ? D[x % D.length] : L1[x % L1.length]));
  s[0] = s[0].toUpperCase();
  return [s.slice(0, 4), s.slice(4, 8), s.slice(8)].map(g => g.join('')).join('-');
};
const opsEmp = () => [['', 'Ninguno'], ...E.S.empleados.filter(e => e.activo !== false).map(e => [e.id, `${e.nombre}${e.loc ? ' · ' + ((sv.loc(e.loc) || {}).n || '') : ' · ' + (e.cargo || '')}`])];
E.acts['nb-gente'] = async () => {
  if (!N.on || N.yo.rol !== 'gerente') return;
  const lista = await cargarMiembros();
  E.modal({
    title: 'Personas y accesos', ok: '', wide: true, guard: false,
    body: `<p class="note" style="margin-top:0">Cada persona entra con su propia cuenta. El rol decide qué puede hacer: el operario solo escanea, ventas factura y cobra, caja y contabilidad maneja el dinero, el jefe de producción planea, y el gerente puede todo, incluso crear cuentas.</p>
      ${E.table([{ h: 'Persona', f: m => `<b>${esc(m.nombre)}</b>${m.emp && sv.emp(m.emp) ? `<br><small class="mut">${esc(sv.emp(m.emp).nombre)}</small>` : ''}` }, { h: 'Entra como', f: m => `<code>${esc(entraComo(m))}</code>` }, { h: 'Rol', f: m => esc(NOMROL(m.rol)) }, { h: 'Estado', f: m => (m.activo ? '<span class="tag ok">Activa</span>' : '<span class="tag">Desactivada</span>') }, { h: 'Acciones', f: m => `<span class="acts"><button type="button" class="btn sm" data-act="nb-persona" data-id="${esc(m.id)}">Editar</button><button type="button" class="btn sm" data-act="nb-reclave" data-id="${esc(m.id)}">Contraseña</button></span>` }], lista, { empty: 'Todavía no hay cuentas.' })}
      <button type="button" class="btn pri" data-act="nb-persona" style="margin-top:12px">Agregar persona</button>`,
    onOk: () => {}
  });
};
/* usuario libre a partir del nombre: pedro, si ya existe pedro.g (inicial del apellido), luego pedro2… */
const usado = u => miembros.some(x => x.usuario === u);
const sugerirUsuario = (nombre, evitar = '') => {
  const p = String(nombre || '').trim().split(/\s+/).map(slug).filter(Boolean); if (!p.length) return '';
  const op = [p[0], p[1] ? `${p[0]}.${p[1][0]}` : '', p[1] ? `${p[0]}.${p[1]}` : ''].filter(Boolean);
  for (let i = 2; i < 50; i++) op.push(p[0] + i);
  return op.find(u => u !== evitar && !usado(u) && u.length <= 31) || p[0];
};
E.acts['nb-persona'] = b => {
  const m = b && b.dataset && b.dataset.id ? miembros.find(x => x.id === b.dataset.id) : null;
  const nuevo = !m, pw = generarClave();
  const roles = Object.entries(E.ROLES).map(([k, r]) => [k, r.n]);
  const h = E.modal({
    title: nuevo ? 'Agregar persona' : m.nombre, ok: nuevo ? 'Crear cuenta' : 'Guardar',
    body: `${E.fld('np-n', 'Nombre completo', E.inp('np-n', `value="${esc(m ? m.nombre : '')}" autocomplete="off" required`))}
      ${nuevo ? `${E.fld('np-u', 'Usuario', E.inp('np-u', 'autocapitalize="none" spellcheck="false" maxlength="31" placeholder="maria" required'))}<p class="note" style="margin:-4px 0 0">Entrará como <b id="np-ver">usuario@${esc(N.yo.clave)}</b></p>` : `<p class="note">Entra como <b>${esc(entraComo(m))}</b></p>`}
      ${E.fld('np-r', 'Rol', E.sel('np-r', roles, m ? m.rol : 'operario'))}
      ${E.fld('np-e', 'Empleado de la fábrica (opcional)', E.sel('np-e', opsEmp(), m ? m.emp || '' : ''))}
      <p class="note" style="margin:-4px 0 0">Si es operario, únelo a su empleado: así solo puede escanear a su nombre y ve lo que lleva ganado.</p>
      ${nuevo ? `<label class="fld" for="np-p"><span>Contraseña para entregarle</span><span class="nb-pw"><input id="np-p" name="np-p" value="${pw}" autocomplete="new-password" spellcheck="false" minlength="12"><button type="button" class="btn sm" data-gen>Otra</button></span></label><p class="note" style="margin:-4px 0 0">Se la entregas en persona o por WhatsApp. La puede cambiar en Mi cuenta.</p>` : `<label class="nb-chk"><input type="checkbox" id="np-a" ${m.activo ? 'checked' : ''}${m.id === N.yo.uid ? ' disabled' : ''}><span>Cuenta activa (si la desactivas, ya no puede entrar)</span></label>`}`,
    onOk: f => {
      const d = { nombre: E.v(f, 'np-n').trim(), rol: E.v(f, 'np-r'), emp: E.v(f, 'np-e') };
      if (!d.nombre) throw Error('Escribe el nombre de la persona.');
      const body = nuevo ? { accion: 'usuario', empresa: emp, ...d, usuario: E.v(f, 'np-u').trim().toLowerCase(), contrasena: E.v(f, 'np-p') } : { accion: 'editar', empresa: emp, id: m.id, ...d, activo: f.querySelector('#np-a').checked };
      if (nuevo && !/^[a-z0-9][a-z0-9._-]{0,30}$/.test(body.usuario)) throw Error('El usuario va en minúsculas y sin espacios, por ejemplo maria o maria.r.');
      if (nuevo && usado(body.usuario)) throw Error(`El usuario ${body.usuario} ya lo tiene otra persona. Prueba con ${sugerirUsuario(d.nombre, body.usuario)}.`);
      if (nuevo && claveMala(body.contrasena)) throw Error(claveMala(body.contrasena));
      ocupado(f, true, 'Guardando…');
      api.cuentas(body).then(async () => {
        h.close();
        await cargarMiembros();
        if (nuevo) E.modal({ title: 'Cuenta creada', ok: '', guard: false, body: `<p style="margin-top:0">Entrégale estos datos a <b>${esc(d.nombre)}</b>:</p><div class="nb-dato"><span>Usuario</span><code>${esc(body.usuario)}@${esc(N.yo.clave)}</code></div><div class="nb-dato"><span>Contraseña</span><code>${esc(body.contrasena)}</code></div><p class="note">Entra desde esta misma página, en el celular o el computador. Guarda la contraseña: después no se vuelve a mostrar.</p>`, onOk: () => {} });
        else avisar('Cambios guardados.');
        if (m && m.id === N.yo.uid) { N.yo.rol = d.rol; N.yo.quien = d.nombre; }
      }).catch(err => { ocupado(f, false); f.querySelector('.err').textContent = err.message; });
      return false;
    }
  });
  const f = h.form;
  if (nuevo) {
    let tocado = false;
    if (!miembros.length) cargarMiembros().catch(() => {});
    f.querySelector('#np-n').addEventListener('input', () => { if (!tocado) { f.querySelector('#np-u').value = sugerirUsuario(f.querySelector('#np-n').value); f.querySelector('#np-ver').textContent = `${f.querySelector('#np-u').value || 'usuario'}@${N.yo.clave}`; } });
    f.querySelector('#np-u').addEventListener('input', () => { tocado = true; const i = f.querySelector('#np-u'); i.value = i.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''); f.querySelector('#np-ver').textContent = `${i.value || 'usuario'}@${N.yo.clave}`; });
    f.querySelector('[data-gen]').addEventListener('click', () => { f.querySelector('#np-p').value = generarClave(); });
  }
};
E.acts['nb-reclave'] = b => {
  const m = miembros.find(x => x.id === b.dataset.id); if (!m) return;
  const pw = generarClave();
  const h = E.modal({
    title: `Nueva contraseña para ${m.nombre}`, ok: 'Cambiar contraseña',
    body: `<p class="note" style="margin-top:0">Úsalo cuando alguien olvide su contraseña. La anterior deja de servir.</p><label class="fld" for="rc-p"><span>Nueva contraseña</span><span class="nb-pw"><input id="rc-p" name="rc-p" value="${pw}" spellcheck="false" minlength="12"><button type="button" class="btn sm" data-gen>Otra</button></span></label>`,
    onOk: f => {
      const p = E.v(f, 'rc-p');
      if (claveMala(p)) throw Error(claveMala(p));
      ocupado(f, true, 'Cambiando…');
      api.cuentas({ accion: 'clave', empresa: emp, id: m.id, contrasena: p }).then(() => {
        h.close();
        E.modal({ title: 'Contraseña cambiada', ok: '', guard: false, body: `<p style="margin-top:0">Entrégale a <b>${esc(m.nombre)}</b> su nueva contraseña:</p><div class="nb-dato"><span>Usuario</span><code>${esc(entraComo(m))}</code></div><div class="nb-dato"><span>Contraseña</span><code>${esc(p)}</code></div>`, onOk: () => {} });
      }).catch(err => { ocupado(f, false); f.querySelector('.err').textContent = err.message; });
      return false;
    }
  });
  h.form.querySelector('[data-gen]').addEventListener('click', () => { h.form.querySelector('#rc-p').value = generarClave(); });
};

/* ---------- 12. copias de seguridad ---------- */
const bajar = (nombre, txt) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  a.download = nombre; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
};
const paquete = (datos, n, fecha) => J({ app: 'jobbott', tipo: 'copia', version: 1, empresa: N.yo.nombre, codigo: N.yo.clave, numero: n, fecha, datos });
const nombreCopia = f => `jobbott-${N.yo.clave}-${f.slice(0, 16).replace(/[:T]/g, '-')}.json`;
E.acts['nb-copias'] = async () => {
  if (!N.on) return;
  if (!copiasOk()) { avisar('Las copias de seguridad las maneja el gerente o caja y contabilidad.'); return; }
  const g = N.yo.rol === 'gerente';
  let lista = [];
  try { lista = await api.copias(emp); } catch (err) { /* sin conexión: solo la descarga local */ }
  const u = recordar(), bajada = u.copia && u.copia[emp];
  const kb = x => x > 1048576 ? (x / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(x / 1024)) + ' KB';
  const fechaH = t => { const d = new Date(t); return `${E.fdate(d.toISOString().slice(0, 10))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  E.modal({
    title: 'Copias de seguridad', ok: '', wide: true, guard: false,
    body: `<div class="nb-copias">
      <p class="note" style="margin-top:0">Cada cambio queda guardado en la nube al momento, con quién lo hizo y a qué hora. Además, cada día que el gerente entra, Jobbott guarda una copia completa y la conserva 90 días.</p>
      <div class="pan" style="display:grid;gap:8px"><b>Descarga una copia a tu computador cada semana</b><p class="note" style="margin:0">Es un archivo que puedes guardar en tu computador, en una memoria o en Drive. Sirve si algún día la nube falla.${bajada ? ` Última descarga: ${esc(fechaH(bajada))}.` : ' Todavía no has descargado ninguna.'}</p><button type="button" class="btn pri" data-act="nb-bajar" style="justify-self:start">Descargar copia ahora</button></div>
      <h3 class="h4" style="margin:16px 0 6px">Copias guardadas en la nube</h3>
      ${lista.length ? E.table([{ h: 'Fecha', f: c => esc(fechaH(c.creado)) }, { h: 'Tipo', f: c => (c.n === 0 ? 'Inicio de la empresa' : c.diaria ? 'Copia del día' : 'Copia reciente') }, { h: 'Tamaño', n: 1, f: c => kb(c.tam) }, { h: 'Acciones', f: c => `<span class="acts"><button type="button" class="btn sm" data-act="nb-bajar" data-n="${c.n}">Descargar</button>${g ? `<button type="button" class="btn sm" data-act="nb-restaurar" data-n="${c.n}">Restaurar</button>` : ''}</span>` }], lista.slice(0, 40)) : '<p class="note">No se pudo traer la lista. Revisa el internet.</p>'}
      ${g ? `<div class="pan" style="display:grid;gap:8px;margin-top:14px"><b>Restaurar desde un archivo</b><p class="note" style="margin:0">Pone los datos como estaban en una copia que descargaste antes.</p><label class="btn" style="justify-self:start" for="nb-arch">Escoger archivo de copia</label><input type="file" id="nb-arch" accept=".json,application/json" hidden></div>` : ''}
    </div>`,
    onOk: () => {},
    onOpen: (f, w) => {
      const i = w.querySelector('#nb-arch');
      if (i) i.addEventListener('change', async () => {
        const file = i.files[0]; if (!file) return;
        try {
          const o = JSON.parse(await file.text());
          const d = o && o.app === 'jobbott' ? o.datos : o;
          if (!d || !Array.isArray(d.lotes) || !Array.isArray(d.log) || !d.cfg) throw Error('Ese archivo no es una copia de Jobbott.');
          if (E.VER && d.v !== E.VER) throw Error('Esa copia es de otra versión de Jobbott y no se puede restaurar aquí.');
          confirmarRestaurar(d, `archivo ${file.name}${o.fecha ? ' del ' + fechaH(o.fecha) : ''}`);
        } catch (err) { avisarError(/^Es[ae] /.test(err.message) ? err.message : 'No se pudo leer el archivo: ' + err.message); }
        i.value = '';
      });
    }
  });
};
E.acts['nb-bajar'] = async b => {
  if (!N.on || !copiasOk()) return;
  const n = b && b.dataset && b.dataset.n;
  try {
    let datos, num, fecha;
    if (n === undefined) { sellar(); datos = clon(E.S); num = head + pend.length; fecha = new Date().toISOString(); }
    else { const c = await api.copia(emp, +n); datos = JSON.parse(await descomprimir(c.datos, c.z)); num = c.n; fecha = c.creado; }
    bajar(nombreCopia(fecha), paquete(datos, num, fecha));
    if (n === undefined) { const u = recordar(); anotar({ copia: { ...(u.copia || {}), [emp]: new Date().toISOString() } }); }
    avisar('Copia descargada. Guárdala en un lugar seguro.');
  } catch (err) { avisarError('No se pudo descargar la copia: ' + err.message); }
};
E.acts['nb-restaurar'] = async b => {
  try { const c = await api.copia(emp, +b.dataset.n); confirmarRestaurar(JSON.parse(await descomprimir(c.datos, c.z)), 'la copia de la nube'); }
  catch (err) { avisarError('No se pudo traer la copia: ' + err.message); }
};
const confirmarRestaurar = (datos, que) => {
  const h = E.modal({
    title: 'Restaurar copia', ok: 'Restaurar para todos',
    body: `<p style="margin-top:0">Vas a poner los datos de <b>${esc(datos.cfg.empresa)}</b> como estaban en ${esc(que)}.</p><p class="note">Le cambia los datos a todas las personas de la empresa. Lo que se hizo después no se borra: queda en el historial de la nube.</p><label class="nb-chk"><input type="checkbox" id="rs-ok"><span>Entiendo y quiero restaurar</span></label>`,
    onOk: f => {
      if (!f.querySelector('#rs-ok').checked) throw Error('Marca la casilla para confirmar.');
      ocupado(f, true, 'Restaurando…');
      (async () => {
        sellar();
        const { datos: dz, z } = await comprimir(J(datos));
        await api.restaurar(emp, dz, z, que);
        await recargar();
        h.close();
        document.querySelectorAll('#modal-root .ov').forEach(o => o.remove());
      })().catch(err => { ocupado(f, false); f.querySelector('.err').textContent = err.message; });
      return false;
    }
  });
};

/* ---------- 13. archivos en la nube ---------- */
const limpiarNombre = n => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'archivo';
N.subir = async (file, rec) => {
  if (file.size > 25 * 1048576) { avisarError(`${file.name} pesa más de 25 MB. Comprímelo o súbelo en partes.`); rec.desc = `${(file.size / 1048576).toFixed(1)} MB · no se subió (muy grande)`; E.save(); return; }
  const ruta = `${emp}/${rec.id}/${limpiarNombre(file.name)}`;
  rec.subiendo = true;
  /* mientras sube pueden llegar cambios de otros: se busca el registro otra vez por su número */
  const vivo = () => E.S.archivos.find(x => x.id === rec.id) || rec;
  try {
    await api.subir(ruta, file);
    const r = vivo();
    delete r.subiendo; r.ruta = ruta; r.tam = file.size; r.mime = file.type || '';
    E.save(); E.refresh();
    avisar(`${file.name} quedó guardado en la nube.`);
  } catch (err) {
    const r = vivo();
    delete r.subiendo; r.desc = (r.desc || '') + ' · no se pudo subir';
    E.save(); E.refresh();
    avisarError(`${file.name} no se pudo subir: ${err.message}`);
  }
};
N.abrirArchivo = async (rec, descargar) => {
  if (!rec || !rec.ruta) return;
  const w = descargar ? null : window.open('about:blank', '_blank');
  try {
    const url = await api.enlace(rec.ruta, descargar ? rec.doc : '');
    if (w) w.location.href = url; else { const a = document.createElement('a'); a.href = url; a.download = rec.doc || ''; document.body.append(a); a.click(); a.remove(); }
  } catch (err) { if (w) w.close(); avisarError('No se pudo abrir el archivo: ' + err.message); }
};
N.vistaPrevia = async (rec, img) => {
  if (!rec || !rec.ruta || !/^image\//.test(rec.mime || '')) return;
  img.addEventListener('error', () => img.remove(), { once: true });
  try { img.src = await api.enlace(rec.ruta); } catch (err) { img.remove(); }
};

/* ---------- 14. lo que cambia en la app cuando hay nube ---------- */
const rolDemo = E.rol;
E.rol = () => (N.on && N.yo && N.yo.rol !== 'gerente' && E.ROLES[N.yo.rol] ? N.yo.rol : rolDemo());
const rolNavDemo = E.rolNav;
E.rolNav = () => {
  if (!N.on || !N.yo) return rolNavDemo();
  const g = N.yo.rol === 'gerente';
  return `<div class="rolbox"><span><small>${esc(N.yo.quien)}</small><b>${esc(E.ROLES[E.rol()].n)}</b></span>${g ? '<button type="button" class="rb" data-act="rol-cambiar" title="Ver la app como la ve cada rol">Ver como</button>' : '<button type="button" class="rb" data-act="nb-cuenta">Cuenta</button>'}</div>`;
};
const demoDia = () => E.demoDia;
N.esDemo = () => !N.on;
const saveDemo = E.save;
E.save = () => { if (N.on) { if (!N.replay) programar(); return; } saveDemo(); };
const resetDemo = E.reset;
E.reset = () => { if (N.on) { avisarError('En tu empresa real no se borran los datos. Si necesitas volver atrás, usa Copias de seguridad.'); return; } resetDemo(); };
/* el operario con cuenta propia solo se ve a sí mismo en Modo planta */
E.hooks.push(id => {
  if (!N.on || id !== 'planta' || N.yo.rol !== 'operario' || !N.yo.emp) return;
  const s = document.querySelector('#pl-op'); if (s) { s.value = N.yo.emp; s.disabled = true; s.title = 'Tu cuenta está unida a tu nombre'; }
});
addEventListener('online', () => { falla = 0; pintarEstado(); empujar(); recibir(); });
addEventListener('offline', () => pintarEstado());
document.addEventListener('visibilitychange', () => { if (N.on && document.visibilityState === 'visible') recibir(); });
setInterval(() => { if (N.on && document.visibilityState === 'visible') recibir(); }, 45000);

/* ---------- 15. arranque ---------- */
let arrancarDemo = () => {};
N.arranque = (start, data) => {
  const demo = () => { arrancarDemo = () => {}; start(data); if (N.disponible) bandaDemo(); };
  arrancarDemo = demo;
  let modo = ''; try { modo = sessionStorage.getItem('jb-modo') || ''; } catch (e) { /* sin almacenamiento */ }
  if (window.JB_API_PRUEBA) { api = window.JB_API_PRUEBA; }
  else if (!N.disponible || modo === 'demo') return demo();
  else api = apiReal;
  arranque = start;
  (async () => {
    abrirPantalla();
    vistaCargando('Conectando…');
    try {
      if (api.iniciar) await api.iniciar();
      const s = await api.sesion();
      if (s) await despuesDeEntrar(s); else vistaEntrar();
    } catch (err) {
      const r = recordar(), local = r.empresa ? await idb.get('emp-' + r.empresa) : null;
      if (err.red && local && local.B && api.sesion) {
        try { const s = await api.sesion(); if (s && local.uid === s.uid) { N.yo = { empresa: r.empresa, rol: 'operario', nombre: '', clave: r.clave || '', quien: '', uid: s.uid, ...(local.yo || {}) }; emp = r.empresa; return abrir(local, true); } } catch (x) { /* nada */ }
      }
      vistaEntrar(err.message);
    }
  })();
};
const bandaDemo = () => {
  if (document.querySelector('.nb-banda')) return;
  const d = document.createElement('div');
  d.className = 'nb-banda';
  d.innerHTML = `<span>Estás viendo la <b>demostración</b> con datos de ejemplo, guardados solo en este equipo.</span><button type="button" class="btn sm pri">Entrar a mi empresa</button>`;
  d.querySelector('button').addEventListener('click', () => { try { sessionStorage.removeItem('jb-modo'); } catch (e) { /* sin almacenamiento */ } location.reload(); });
  const main = document.querySelector('.main'); if (main) main.prepend(d);
};
}
