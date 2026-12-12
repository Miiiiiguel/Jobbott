/* Servicios: aquí vive cada conexión entre módulos. La interfaz, el simulador y los datos de ejemplo usan estas mismas funciones. */
{
const E = ERP, money = ERP.money;
const sv = E.sv = {};
const S = () => E.S;
const r3 = x => +(+x).toFixed(3);
const sum = (a, f) => a.reduce((t, x) => t + (f ? f(x) : x), 0);

const next = k => { const s = S(); s.seq[k] = (s.seq[k] || 0) + 1; return `${k}-${String(s.seq[k]).padStart(4, '0')}`; };
sv.next = next;
const by = (k, id) => S()[k].find(x => x.id === id);
sv.mp = id => by('mp', id);
sv.ref = id => by('refs', id);
sv.ter = id => by('terceros', id);
sv.emp = id => by('empleados', id);
sv.centro = id => by('centros', id);
sv.loc = id => by('locs', id);
sv.linea = id => by('lineas', id);
sv.pl = id => by('plantillas', id);
sv.plRef = ref => S().plantillas.find(p => p.ref === ref);
sv.serv = id => by('servicios', id);
sv.lote = id => by('lotes', id);
sv.plan = id => by('planes', id);
sv.pares = cur => sum(Object.values(cur), x => +x || 0);
sv.tallas = ref => { const p = sv.plRef(ref); return p ? Object.keys(p.curva).map(Number).sort((a, b) => a - b) : []; };
sv.combs = ref => (sv.plRef(ref) || {}).combs || [];

/* ---------- cuentas: una caja por usuario y las cuentas bancarias ---------- */
sv.isCaja = id => S().cajas.some(c => c.id === id);
sv.ctaMod = c => sv.isCaja(c) ? 'caja' : 'bancos';
sv.ctas = () => [...S().cajas.map(c => [c.id, c.nombre]), ...S().bancos.map(b => [b.id, `${b.banco} ${b.numero}`])];
sv.ctaName = id => (sv.ctas().find(c => c[0] === id) || [id, id])[1];
sv.saldo = id => S().movs.reduce((a, m) => m.cta === id ? a + (m.tipo === 'ingreso' ? m.v : -m.v) : a, 0);
const needFunds = (cta, v) => { if (sv.saldo(cta) < v) throw Error(`Saldo insuficiente en ${sv.ctaName(cta)}: hay ${money(sv.saldo(cta))}. Registra primero la entrada de dinero en Caja (o en Bancos), o elige otra cuenta${S().movs.length ? '' : ' o pago a crédito'}.`); };
sv.mov = (cta, tipo, v, c, doc, mod, f) => { S().movs.push({ f: f || E.today(), cta, tipo, v: Math.round(v), c, doc, mod }); };
sv.kdx = (item, nombre, tipo, cant, und, doc, f, saldo, bod) => S().kardex.push({ f: f || E.today(), item, nombre, tipo, cant: r3(cant), und, doc, saldo: r3(saldo), bod });
sv.arch = (tipo, doc, mod, f, desc) => S().archivos.push({ id: next('AR'), f: f || E.today(), tipo, doc, mod, desc, auto: true });

/* ---------- bodegas: la de producción recibe las compras y envía a la bodega de cada área ---------- */
sv.bodLoc = loc => (sv.loc(loc) || {}).bod || loc;
sv.bod = id => id === 'BP' ? 'Bodega de producción' : id === 'PT' ? 'Producto terminado' : sv.loc(id) ? `Bodega ${sv.loc(id).n}` : id;
sv.bodegas = () => ['BP', ...S().locs.filter(l => !l.bod).map(l => l.id)];
sv.stock = (mp, bod = 'BP') => (S().stk[bod] || {})[mp] || 0;
sv.stockTot = mp => sum(Object.values(S().stk), b => b[mp] || 0);
const addStk = (bod, mp, q) => { const s = S(); s.stk[bod] = s.stk[bod] || {}; s.stk[bod][mp] = r3((s.stk[bod][mp] || 0) + q); return s.stk[bod][mp]; };
sv.addStk = addStk;
sv.ptKey = (r, c, t) => `${r}|${c}|${t}`;
sv.stockPT = (r, c, t) => S().pt[sv.ptKey(r, c, t)] || 0;

sv.enviar = ({ de = 'BP', a, items, doc, motivo, f, quiet }) => {
  f = f || E.today();
  if (!a || de === a) throw Error('Elige una bodega de destino distinta al origen.');
  items = items.filter(i => i.mp && +i.cant > 0).map(i => ({ mp: i.mp, cant: r3(+i.cant) }));
  if (!items.length) throw Error('Indica al menos un insumo con cantidad.');
  for (const i of items) { const ex = sv.stock(i.mp, de); if (ex < i.cant - 1e-9) { const m = sv.mp(i.mp); throw Error(`${sv.bod(de)} solo tiene ${E.num(ex)} ${m.und} de ${m.nombre}.`); } }
  const id = next('EN');
  items.forEach(i => { const m = sv.mp(i.mp); sv.kdx(m.id, m.nombre, 'salida', i.cant, m.und, id, f, addStk(de, i.mp, -i.cant), de); sv.kdx(m.id, m.nombre, 'entrada', i.cant, m.und, id, f, addStk(a, i.mp, i.cant), a); });
  S().envios.push({ id, f, de, a, items, doc: doc || null, motivo: motivo || 'Envío' });
  if (!quiet) E.emit('inventario', `Envío ${id}: ${items.length} insumo${items.length > 1 ? 's' : ''} de ${sv.bod(de)} a ${sv.bod(a)}`, ['produccion', 'centros'], f);
  return id;
};

/* ---------- plantillas: la receta de una curva sale de la línea más la plantilla ---------- */
sv.recetaCurva = (pl, comb) => {
  const p = typeof pl === 'string' ? sv.pl(pl) : pl, ln = sv.linea(p.linea), areas = new Set(p.act.map(a => a.loc)), out = {};
  const add = (mp, loc, cant) => { if (!areas.has(loc) || !(+cant > 0) || !sv.mp(mp)) return; const k = mp + '@' + loc; out[k] = r3((out[k] || 0) + +cant); };
  ((ln || {}).gen || []).forEach(g => add(g.mp, g.loc, g.cant));
  p.gen.forEach(g => add(g.mp, g.loc, g.cant));
  p.esp.filter(e => e.comb === comb).forEach(e => add(e.mp, e.loc, e.cant));
  return Object.entries(out).map(([k, cant]) => { const [mp, loc] = k.split('@'); return { mp, loc, cant }; });
};
sv.serviciosArea = (pl, loc) => { const p = typeof pl === 'string' ? sv.pl(pl) : pl, ln = sv.linea(p.linea); return ((ln || {}).serv || []).filter(x => x.loc === loc).map(x => sv.serv(x.s)).filter(Boolean); };
sv.paresCurva = p => sv.pares(p.curva);
sv.moPar = pl => { const p = typeof pl === 'string' ? sv.pl(pl) : pl; return sum(p.act, a => sum(sv.serviciosArea(p, a.loc), x => x.tarifa || 0)); };
sv.costoCurva = (p, comb) => sum(sv.recetaCurva(p, comb), r => r.cant * (sv.mp(r.mp).costo || 0));
sv.costoPar = (ref, comb) => { const p = sv.plRef(ref); if (!p) return 0; return Math.round(sv.costoCurva(p, comb || p.combs[0]) / (sv.paresCurva(p) || 1) + sv.moPar(p)); };
sv.minCurva = p => sum(p.act, a => +a.min || 0);

/* lo que pide una planeación frente a lo que hay en la bodega de producción */
sv.requerido = (pl, combs) => {
  const p = typeof pl === 'string' ? sv.pl(pl) : pl, acc = {};
  combs.forEach(c => sv.recetaCurva(p, c).forEach(r => { const x = acc[r.mp] = acc[r.mp] || { mp: r.mp, req: 0, locs: [] }; x.req = r3(x.req + r.cant); if (!x.locs.includes(r.loc)) x.locs.push(r.loc); }));
  return Object.values(acc).map(x => {
    const m = sv.mp(x.mp), ex = sv.stock(x.mp), falta = Math.max(0, x.req - ex), lote = m.lote || 1;
    return { ...x, n: m.nombre, und: m.und, ex, ok: ex >= x.req - 1e-9, sobra: r3(ex - x.req), comprar: falta > 1e-9 ? r3(Math.ceil(falta / lote - 1e-9) * lote) : 0, costo: x.req * m.costo, prov: m.prov, pi: S().pinsumos.find(p => p.mp === x.mp) };
  }).sort((a, b) => a.ok - b.ok || a.n.localeCompare(b.n));
};

const consecutivo = ts => {
  const s = S(); s.seq.lote = (s.seq.lote || 0) + 1;
  const [f, h] = ts.split(' ');
  return `${s.cfg.prefijo || 'JBT'}${f.slice(2, 4)}${f.slice(5, 7)}${f.slice(8, 10)}${h.replace(':', '')}#${s.seq.lote}`;
};
sv.planear = ({ pl, combs, ts, jefe, pedido }) => {
  const s = S(), p = sv.pl(pl), pd = pedido ? sv.pedido(pedido) : null;
  if (!p) throw Error('Elige la plantilla que vas a mandar a producir.');
  if (pedido && (!pd || pd.estado !== 'abierto')) throw Error(`El pedido ${pedido} no está abierto.`);
  combs = (combs || []).filter(Boolean);
  if (!combs.length) throw Error('Indica al menos una curva.');
  if (combs.some(c => !p.combs.includes(c))) throw Error('Hay una combinación que no está configurada en la plantilla.');
  ts = ts || E.now();
  const f = ts.slice(0, 10), req = sv.requerido(p, combs), falta = req.filter(x => !x.ok);
  if (falta.length) throw Error('Insumos en déficit: ' + falta.map(x => `${x.n} (faltan ${E.num(x.req - x.ex)} ${x.und})`).join(', ') + '. Usa «Comprar lo que falta».');
  const id = next('PLN'), pares = sv.paresCurva(p);
  const lotes = combs.map(comb => {
    const rec = sv.recetaCurva(p, comb);
    const l = { id: consecutivo(ts), plan: id, pl: p.id, ref: p.ref, comb, curva: { ...p.curva }, pares, act: p.act.map(a => ({ loc: a.loc, min: +a.min || 0 })), req: rec, paso: 0, hist: [], nov: [], f, ts, cmp: Math.round(sum(rec, r => r.cant * sv.mp(r.mp).costo)), cmo: 0, fin: null, pedido: pd ? pd.id : null };
    s.lotes.push(l); return l;
  });
  const porBod = {};
  lotes.forEach(l => l.req.forEach(r => { const b = sv.bodLoc(r.loc); if (b === 'BP') return; const o = porBod[b] = porBod[b] || {}; o[r.mp] = r3((o[r.mp] || 0) + r.cant); }));
  const envios = Object.entries(porBod).map(([b, it]) => sv.enviar({ a: b, items: Object.entries(it).map(([mp, cant]) => ({ mp, cant })), doc: id, motivo: 'Planeación ' + id, f, quiet: true }));
  /* las compras hechas para cubrir esta plantilla quedan amarradas a la planeación que las usó */
  const compras = s.compras.filter(c => c.origen === 'planeacion' && c.pl === p.id && !c.plan && c.f <= f);
  compras.forEach(c => { c.plan = id; });
  s.planes.push({ id, f, ts, pl: p.id, ref: p.ref, combs, lotes: lotes.map(l => l.id), envios, cmp: sum(lotes, l => l.cmp), pares: pares * combs.length, jefe: jefe || null, pedido: pd ? pd.id : null, compras: compras.map(c => c.id) });
  if (pd) pd.planes.push(id);
  sv.arch('Vales de producción', id, 'produccion', f, `${p.ref} · ${combs.length} curvas · ${pares * combs.length} pares · vales ${lotes[0].id} a #${s.seq.lote}${pd ? ' · pedido ' + pd.id : ''}`);
  E.emit('produccion', `Planeación ${id}: ${combs.length} curva${combs.length > 1 ? 's' : ''} de ${p.ref} (${pares * combs.length} pares)${pd ? ' para el pedido ' + pd.id + ' de ' + sv.ter(pd.cli).nombre : ''}. Insumos enviados a ${envios.length} áreas`, ['productos', 'inventario', 'centros', pd ? 'ventas' : '', 'archivos'], f);
  return id;
};

/* ---------- escaneo del vale en cada área ---------- */
sv.estadoLote = l => {
  if (l.paso >= l.act.length) return { fin: true, txt: 'Terminado' };
  const a = l.act[l.paso], h = l.hist[l.hist.length - 1], abierto = h && h.loc === a.loc && !h.fin ? h : null;
  return { a, loc: sv.loc(a.loc), abierto, llegada: abierto ? abierto.lleg : (h && h.fin) || l.ts, txt: abierto ? 'En proceso' : 'En espera' };
};
sv.escanear = (id, { emp, ts } = {}) => {
  const s = S(), l = sv.lote(String(id || '').trim().toUpperCase());
  if (!l) throw Error('No hay ningún vale con ese código.');
  const st = sv.estadoLote(l);
  if (st.fin) throw Error(`El lote ${l.id} ya está terminado y en bodega.`);
  const e = sv.emp(emp);
  if (!e) throw Error('Elige el operario que escanea.');
  ts = ts || E.now();
  if (ts < (st.abierto ? st.abierto.ini : st.llegada)) throw Error('La hora del escaneo es anterior a la llegada del lote a esta área.');
  const f = ts.slice(0, 10), loc = st.loc, r = sv.ref(l.ref);
  if (loc.modo === 'doble' && !st.abierto) {
    l.hist.push({ loc: loc.id, lleg: st.llegada, ini: ts, fin: null, emp: e.id });
    E.emit('produccion', `${l.id} inicia ${loc.n} · ${e.nombre}`, ['centros'], f);
    return 'inicio';
  }
  const bod = sv.bodLoc(loc.id), cons = l.req.filter(x => x.loc === loc.id);
  for (const c of cons) { const ex = sv.stock(c.mp, bod), m = sv.mp(c.mp); if (ex < c.cant - 1e-9) throw Error(`${sv.bod(bod)} no tiene ${E.num(c.cant)} ${m.und} de ${m.nombre} (hay ${E.num(ex)}). Repón el insumo con una novedad.`); }
  cons.forEach(c => { const m = sv.mp(c.mp); l.cons = (l.cons || 0) + Math.round(c.cant * m.costo); sv.kdx(m.id, m.nombre, 'salida', c.cant, m.und, l.id, f, addStk(bod, c.mp, -c.cant), bod); });
  let val = 0;
  sv.serviciosArea(l.pl, loc.id).forEach(x => { const v = Math.round(l.pares * (x.tarifa || 0)); if (!v) return; val += v; s.destajo.push({ id: next('DS'), f, emp: e.id, lote: l.id, loc: loc.id, serv: x.id, pares: l.pares, valor: v, pagado: false }); });
  l.cmo += val;
  const h = st.abierto || { loc: loc.id, lleg: st.llegada, ini: ts, emp: e.id };
  Object.assign(h, { fin: ts, empFin: e.id, val, est: st.a.min });
  if (!st.abierto) l.hist.push(h);
  l.paso++;
  const fx = ['centros', cons.length ? 'inventario' : '', val ? 'nomina' : ''];
  if (l.paso >= l.act.length) {
    l.fin = f; l.tsFin = ts;
    /* entra a bodega a costo estándar; la diferencia con lo real va al estado de resultados */
    l.std = Math.round(sv.costoPar(l.ref, l.comb) * l.pares); l.var = Math.round((l.cons || 0) + l.cmo - l.std);
    Object.entries(l.curva).forEach(([t, q]) => { const k = sv.ptKey(l.ref, l.comb, t); s.pt[k] = (s.pt[k] || 0) + q; sv.kdx(k, `${r.nombre} ${l.comb} T${t}`, 'entrada', q, 'par', l.id, f, s.pt[k], 'PT'); });
    E.emit('produccion', `${l.id} terminado en ${loc.n}: ${l.pares} pares de ${r.nombre} ${l.comb} entran a bodega`, fx.concat('inventario', 'igerencial', 'ventas'), f);
    return 'terminado';
  }
  E.emit('produccion', `${l.id} terminó ${loc.n}${val ? ', destajo ' + money(val) + ' para ' + e.nombre : ''}. Sigue ${sv.loc(l.act[l.paso].loc).n}`, fx, f);
  return 'fin';
};

/* novedad: material perdido o dañado; el jefe de producción repone solo insumos autorizados */
sv.autorizado = (loc, mp) => S().lineas.some(ln => ln.aut.some(a => a.loc === loc && a.mp === mp));
sv.reponer = ({ loc, mp, cant, lote, motivo, f }) => {
  f = f || E.today();
  const L = sv.loc(loc), m = sv.mp(mp);
  if (!L || !m) throw Error('Elige el área y el insumo.');
  if (!sv.autorizado(loc, mp)) throw Error(`${m.nombre} no está autorizado para ${L.n}. Se autoriza en la línea de producción.`);
  if (sv.bodLoc(loc) === 'BP') throw Error(`${L.n} trabaja directo con la bodega de producción.`);
  if (!(+cant > 0)) throw Error('Escribe la cantidad a reponer.');
  const bod = sv.bodLoc(loc), valor = Math.round(+cant * m.costo);
  const id = sv.enviar({ a: bod, items: [{ mp, cant }], doc: lote || null, motivo: motivo || 'Reposición', f, quiet: true });
  /* lo que se perdió o dañó sale de la bodega del área: lo que llega solo repone */
  sv.kdx(m.id, m.nombre, 'salida', +cant, m.und, id, f, addStk(bod, mp, -cant), bod);
  const l = lote && sv.lote(lote), txt = `${motivo || 'Reposición'}: ${E.num(+cant)} ${m.und} de ${m.nombre} en ${L.n}`;
  if (l) { l.nov.push({ f, h: E.silent ? '' : E.hora(), txt, env: id }); l.cons = (l.cons || 0) + valor; }
  S().novedades.push({ id, f, loc, mp, cant: +cant, valor, lote: lote || null, motivo: motivo || 'Reposición' });
  E.emit('produccion', `Novedad${l ? ' en ' + l.id : ''}: ${txt}. Repuesto con ${id}`, ['inventario', 'centros'], f);
  return id;
};

/* plantillas de insumos producidos: la fábrica fabrica su propio insumo */
sv.producirInsumo = (id, veces = 1, f) => {
  f = f || E.today();
  const s = S(), p = s.pinsumos.find(x => x.id === id);
  if (!p) throw Error('Plantilla de insumo no encontrada.');
  veces = Math.max(1, Math.round(+veces || 1));
  const need = p.ins.map(i => ({ mp: i.mp, cant: r3(i.cant * veces) }));
  for (const i of need) { const m = sv.mp(i.mp); if (sv.stock(i.mp) < i.cant - 1e-9) throw Error(`Falta ${m.nombre}: hay ${E.num(sv.stock(i.mp))} ${m.und} en la bodega de producción y se necesitan ${E.num(i.cant)}.`); }
  const doc = next('IP'); let costo = 0;
  need.forEach(i => { const m = sv.mp(i.mp); costo += i.cant * m.costo; sv.kdx(m.id, m.nombre, 'salida', i.cant, m.und, doc, f, addStk('BP', i.mp, -i.cant), 'BP'); });
  const out = sv.mp(p.mp), q = r3(p.cant * veces), tot = sv.stockTot(out.id);
  out.costo = Math.round((Math.max(0, tot) * out.costo + costo) / (Math.max(0, tot) + q));
  sv.kdx(out.id, out.nombre, 'entrada', q, out.und, doc, f, addStk('BP', out.id, q), 'BP');
  s.producidos.push({ id: doc, f, pi: p.id, veces, q, costo: Math.round(costo) });
  sv.arch('Producción de insumo', doc, 'productos', f, `${E.num(q)} ${out.und} de ${out.nombre} en ${(sv.loc(p.loc) || {}).n || ''}`);
  E.emit('productos', `${doc}: se produjeron ${E.num(q)} ${out.und} de ${out.nombre}`, ['inventario', 'produccion', 'archivos'], f);
  return doc;
};

/* ---------- compras ---------- */
sv.compra = ({ prov, items, forma, cta, plazo = 30, f, origen, pl }) => {
  f = f || E.today();
  const s = S(), p = sv.ter(prov);
  if (!p) throw Error('Elige un proveedor.');
  items = items.filter(i => i.mp && +i.cant > 0).map(i => ({ mp: i.mp, cant: r3(+i.cant), costo: Math.round(+i.costo) }));
  if (!items.length) throw Error('Agrega al menos un insumo con cantidad.');
  if (items.some(i => !(i.costo > 0))) throw Error('Cada insumo necesita su costo unitario.');
  const total = Math.round(sum(items, i => i.cant * i.costo));
  if (forma === 'contado') needFunds(cta, total);
  const id = next('OC');
  items.forEach(i => {
    const m = sv.mp(i.mp), tot = Math.max(0, sv.stockTot(m.id));
    m.costo = Math.round((tot * m.costo + i.cant * i.costo) / (tot + i.cant)); /* costo promedio ponderado */
    if (!m.prov && !s.pinsumos.some(x => x.mp === m.id)) m.prov = prov; /* aprende el proveedor habitual */
    sv.kdx(m.id, m.nombre, 'entrada', i.cant, m.und, id, f, addStk('BP', m.id, i.cant), 'BP');
  });
  s.compras.push({ id, f, prov, items, total, forma, cta: forma === 'contado' ? cta : null, saldo: forma === 'credito' ? total : 0, venc: E.addDays(f, forma === 'credito' ? +plazo : 0), origen: origen || null, pl: pl || null, plan: null });
  if (forma === 'contado') sv.mov(cta, 'egreso', total, `Compra ${id} · ${p.nombre}`, id, 'compras', f);
  sv.arch('Orden de compra', id, 'compras', f, `${p.nombre} · ${money(total)}${origen === 'planeacion' ? ' · faltante de planeación' : ''}`);
  E.emit('compras', `${id} a ${p.nombre} por ${money(total)}${origen === 'planeacion' ? ', para cubrir una planeación' : ''}`, ['inventario', forma === 'credito' ? 'cuadres' : sv.ctaMod(cta), 'terceros', origen ? 'produccion' : '', 'archivos'], f);
  return id;
};
sv.sugerida = () => S().mp.filter(m => m.prov && sv.stock(m.id) < m.min * 1.15).map(m => ({ mp: m.id, cant: r3(Math.ceil((m.min * 2 - sv.stock(m.id)) / (m.lote || 1)) * (m.lote || 1)), costo: m.costo, prov: m.prov }));
sv.comprarFaltante = (req, f, pl) => {
  const falta = req.filter(x => x.comprar > 0);
  if (!falta.length) throw Error('No falta ningún insumo.');
  const hechos = falta.filter(x => !x.prov);
  if (hechos.length) throw Error(`${hechos.map(x => x.n).join(', ')} se produce en la fábrica: usa el botón Producir.`);
  const g = {};
  falta.forEach(x => { (g[x.prov] = g[x.prov] || []).push({ mp: x.mp, cant: x.comprar, costo: sv.mp(x.mp).costo }); });
  return Object.entries(g).map(([p, items]) => sv.compra({ prov: p, items, forma: 'credito', plazo: 30, f, origen: 'planeacion', pl }));
};

/* ---------- ventas ---------- */
/* crédito del cliente: cupo, lo que debe, lo comprometido en pedidos abiertos sin facturar y este valor nuevo */
sv.credito = (cli, valor = 0, excepto) => {
  const s = S(), t = sv.ter(cli) || {}, iva = 1 + s.cfg.iva / 100;
  const deuda = s.ventas.filter(x => x.cli === cli).reduce((a, x) => a + x.saldo, 0);
  const ped = s.pedidos.filter(p => p.cli === cli && p.estado === 'abierto' && p.id !== excepto).reduce((a, p) => a + p.items.reduce((b, i) => b + Math.max(0, i.cant - (i.ent || 0)) * i.precio, 0) * iva, 0);
  const cupo = t.cupo || 0, usa = deuda + ped + valor, libre = cupo - usa;
  const venc = s.ventas.filter(x => x.cli === cli && x.saldo > 0 && x.venc < E.today()).reduce((a, x) => a + x.saldo, 0);
  const m = E.mshort;
  if (!cupo) return { k: 'warn', cupo, deuda, ped, libre, venc, t: 'Cliente de contado', d: `${t.nombre || 'Este cliente'} no tiene cupo de crédito: este pedido se factura de contado o con abono.` };
  const det = `Cupo ${m(cupo)} · debe ${m(deuda)}${ped ? ` · otros pedidos ${m(ped)}` : ''}${valor ? ` · este pedido ${m(valor)} con IVA` : ''}`;
  if (libre < 0) return { k: 'bad', cupo, deuda, ped, libre, venc, t: `Supera el cupo en ${m(-libre)}`, d: `${det}. Pide un abono antes de fabricar o factúralo de contado.` };
  if (venc > 0) return { k: 'warn', cupo, deuda, ped, libre, venc, t: `Alcanza, pero tiene ${m(venc)} vencido`, d: `${det} · quedan ${m(libre)}. Conviene cobrar lo vencido antes de despachar.` };
  if (libre < cupo * 0.15) return { k: 'warn', cupo, deuda, ped, libre, venc, t: `Alcanza justo: quedan ${m(libre)}`, d: det + '.' };
  return { k: 'ok', cupo, deuda, ped, libre, venc, t: `Crédito al día: quedan ${m(libre)}`, d: det + '.' };
};
/* trazabilidad por vale: lo que se vendió de cada lote y lo que de él sigue en bodega, por talla */
sv.vendidoLote = id => { const o = {}; S().ventas.forEach(v => v.items.forEach(i => { if (i.lote === id) o[i.talla] = (o[i.talla] || 0) + i.cant; })); return o; };
sv.dispLote = x => {
  const l = typeof x === 'string' ? sv.lote(x) : x; if (!l || !l.fin) return {};
  const v = sv.vendidoLote(l.id), o = {};
  Object.entries(l.curva).forEach(([t, q]) => { o[t] = Math.max(0, Math.min(q - (v[t] || 0), S().pt[sv.ptKey(l.ref, l.comb, t)] || 0)); });
  return o;
};
sv.venta = ({ cli, suc, items, forma, cta, plazo = 30, f, origen, pedido }) => {
  f = f || E.today();
  const s = S(), c = sv.ter(cli), pd = pedido ? sv.pedido(pedido) : null;
  if (!c) throw Error('Elige un cliente.');
  if (pedido && (!pd || pd.estado !== 'abierto')) throw Error(`El pedido ${pedido} no está abierto.`);
  if (pd && pd.cli !== cli) throw Error(`El pedido ${pd.id} es de ${sv.ter(pd.cli).nombre}: factúralo a ese cliente.`);
  items = items.filter(i => +i.cant > 0).map(i => ({ ref: i.ref, comb: i.comb, talla: +i.talla, cant: Math.round(+i.cant), precio: Math.round(+i.precio), ...(i.lote ? { lote: String(i.lote) } : {}) }));
  if (!items.length) throw Error('Escribe al menos un par en la curva de tallas.');
  /* pares vendidos con su vale: deben salir de ese lote, ya terminado, y no pasar de lo que de él queda */
  const porLote = {};
  items.filter(i => i.lote).forEach(i => { const k = i.lote + '|' + i.talla; porLote[k] = (porLote[k] || 0) + i.cant; });
  for (const k in porLote) {
    const [lid, t] = k.split('|'), l = sv.lote(lid);
    if (!l) throw Error(`No hay ningún vale con el código ${lid}.`);
    if (!l.fin) throw Error(`El lote ${lid} todavía está en producción: aún no hay pares en bodega.`);
    if (items.some(i => i.lote === lid && (i.ref !== l.ref || i.comb !== l.comb))) throw Error(`El lote ${lid} es de ${l.ref} ${l.comb}.`);
    const q = sv.dispLote(l)[t] || 0;
    if (porLote[k] > q) throw Error(`Del lote ${lid} quedan ${q} pares de talla ${t}, pides ${porLote[k]}.`);
  }
  if (items.some(i => !sv.ref(i.ref))) throw Error('Hay una referencia que no existe.');
  const need = {};
  items.forEach(i => { const k = sv.ptKey(i.ref, i.comb, i.talla); need[k] = (need[k] || 0) + i.cant; });
  for (const k in need) { const have = s.pt[k] || 0; if (need[k] > have) { const [r, col, t] = k.split('|'); throw Error(`Sin existencias suficientes: ${sv.ref(r).nombre} ${col} talla ${t}. Hay ${have}, pides ${need[k]}.`); } }
  const sub = Math.round(sum(items, i => i.cant * i.precio)), iva = Math.round(sub * s.cfg.iva / 100), total = sub + iva;
  if (forma === 'credito') {
    if (!c.cupo) throw Error(`${c.nombre} no tiene cupo de crédito. Véndele de contado.`);
    const deuda = sum(s.ventas.filter(v => v.cli === cli), v => v.saldo);
    if (deuda + total > c.cupo) throw Error(`Supera el cupo de ${c.nombre}: debe ${money(deuda)} de un cupo de ${money(c.cupo)}.`);
  }
  const id = next('FV'), cc = {};
  let costo = 0;
  items.forEach(i => {
    const k = sv.ptKey(i.ref, i.comb, i.talla), r = sv.ref(i.ref), ck = i.ref + i.comb;
    s.pt[k] -= i.cant;
    costo += i.cant * (cc[ck] = cc[ck] || sv.costoPar(i.ref, i.comb));
    sv.kdx(k, `${r.nombre} ${i.comb} T${i.talla}`, 'salida', i.cant, 'par', id, f, s.pt[k], 'PT');
  });
  const pares = sum(items, i => i.cant);
  s.ventas.push({ id, f, cli, suc: suc || null, items, sub, iva, total, forma, cta: forma === 'contado' ? cta : null, saldo: forma === 'credito' ? total : 0, venc: E.addDays(f, forma === 'credito' ? +plazo : 0), costo: Math.round(costo), pares, origen: origen || null, pedido: pd ? pd.id : null });
  if (pd) entregar(pd, items, id, f);
  if (forma === 'contado') sv.mov(cta, 'ingreso', total, `Venta ${id} · ${c.nombre}`, id, 'ventas', f);
  sv.arch('Factura de venta', id, 'ventas', f, `${c.nombre}${suc ? ' · ' + suc : ''} · ${pares} pares · ${money(total)}`);
  E.emit('ventas', `${id} a ${c.nombre}: ${pares} pares por ${money(total)}${origen === 'archivo' ? ' (cargada desde archivo)' : ''}${pd ? ` · despacho del pedido ${pd.id}${pd.estado === 'cumplido' ? ', que queda cumplido' : ''}` : ''}`, ['inventario', forma === 'credito' ? 'cuadres' : sv.ctaMod(cta), 'terceros', 'ifinanciero', 'archivos'], f);
  return id;
};

/* ---------- pedidos de clientes: lo prometido, lo que ya hay, lo que se está produciendo y lo despachado ---------- */
sv.pedido = id => by('pedidos', id);
const juntar = items => {
  const o = {};
  items.forEach(i => { const k = sv.ptKey(i.ref, i.comb, +i.talla), x = o[k] = o[k] || { ref: i.ref, comb: i.comb, talla: +i.talla, cant: 0, precio: 0 }; x.cant += Math.round(+i.cant || 0); if (+i.precio > 0) x.precio = Math.round(+i.precio); });
  return Object.values(o).filter(i => i.cant > 0);
};
sv.pedidoNuevo = ({ cli, suc, entrega, items, nota, f }) => {
  f = f || E.today();
  const s = S(), c = sv.ter(cli);
  if (!c || c.tipo !== 'cliente') throw Error('Elige el cliente que hace el pedido.');
  if (!entrega) throw Error('Escribe la fecha de entrega que se le prometió al cliente.');
  if (entrega < f) throw Error('La entrega no puede ser antes de la fecha del pedido.');
  items = juntar(items || []);
  if (!items.length) throw Error('Escribe al menos un par en la curva de tallas.');
  for (const i of items) {
    const r = sv.ref(i.ref);
    if (!r || !sv.plRef(i.ref)) throw Error(`La referencia ${i.ref} no tiene plantilla de producción.`);
    if (!sv.combs(i.ref).includes(i.comb)) throw Error(`${i.ref} no tiene la combinación ${i.comb}.`);
    if (!sv.tallas(i.ref).includes(i.talla)) throw Error(`${i.ref} no maneja la talla ${i.talla}.`);
    if (!(i.precio > 0)) i.precio = r.precio;
  }
  const id = next('PD'), pares = sum(items, i => i.cant), total = Math.round(sum(items, i => i.cant * i.precio));
  s.pedidos.push({ id, f, cli: c.id, suc: suc || null, entrega, items: items.map(i => ({ ...i, ent: 0 })), nota: String(nota || '').trim(), estado: 'abierto', planes: [], facturas: [], pares, total, fin: null });
  sv.arch('Pedido de cliente', id, 'ventas', f, `${c.nombre}${suc ? ' · ' + suc : ''} · ${pares} pares · entrega ${E.fdate(entrega)}`);
  E.emit('ventas', `Pedido ${id} de ${c.nombre}: ${pares} pares para entregar el ${E.fdate(entrega)}`, ['produccion', 'inventario', 'terceros', 'archivos'], f);
  return id;
};
/* al facturar un pedido se descuenta lo pendiente de cada talla; cuando no queda nada, queda cumplido */
const entregar = (pd, items, fv, f) => {
  items.forEach(i => { let q = i.cant; pd.items.filter(x => x.ref === i.ref && x.comb === i.comb && x.talla === i.talla).forEach(x => { const d = Math.min(q, x.cant - x.ent); if (d > 0) { x.ent += d; q -= d; } }); });
  pd.facturas.push(fv);
  if (pd.items.every(x => x.ent >= x.cant)) { pd.estado = 'cumplido'; pd.fin = f; }
};
/* de cada pedido abierto: lo entregado, lo listo en bodega, lo que se produce para él y lo que falta planear.
   Los pares de la bodega se apartan primero para el pedido que se entrega antes. */
sv.cobertura = () => {
  const s = S(), disp = { ...s.pt }, out = {};
  s.pedidos.filter(p => p.estado === 'abierto').sort((a, b) => a.entrega.localeCompare(b.entrega) || a.id.localeCompare(b.id)).forEach(p => {
    const wip = {};
    s.lotes.filter(l => l.pedido === p.id && !l.fin).forEach(l => Object.entries(l.curva).forEach(([t, q]) => { const k = sv.ptKey(l.ref, l.comb, t); wip[k] = (wip[k] || 0) + q; }));
    const items = p.items.map(i => {
      const k = sv.ptKey(i.ref, i.comb, i.talla), pend = Math.max(0, i.cant - i.ent);
      const listo = Math.min(pend, Math.max(0, disp[k] || 0)); disp[k] = (disp[k] || 0) - listo;
      const prod = Math.min(pend - listo, Math.max(0, wip[k] || 0)); wip[k] = (wip[k] || 0) - prod;
      return { ...i, k, pend, listo, prod, falta: pend - listo - prod };
    });
    const t = k => sum(items, i => i[k]);
    out[p.id] = { items, pares: t('cant'), ent: t('ent'), pend: t('pend'), listo: t('listo'), prod: t('prod'), falta: t('falta') };
  });
  return out;
};
/* pares de la bodega apartados para pedidos (para avisar al vender de mostrador) */
sv.apartado = excepto => { const o = {}; Object.entries(sv.cobertura()).forEach(([id, c]) => { if (id !== excepto) c.items.forEach(i => { if (i.listo) o[i.k] = (o[i.k] || 0) + i.listo; }); }); return o; };
sv.pedidoEstado = (p, c) => {
  if (p.estado === 'cumplido') return { t: 'Cumplido', c: 'ok', k: 'cumplido' };
  if (p.estado === 'cerrado') return { t: 'Cerrado con entrega parcial', c: '', k: 'cerrado' };
  if (p.estado === 'anulado') return { t: 'Anulado', c: '', k: 'anulado' };
  c = c || sv.cobertura()[p.id];
  if (c.listo >= c.pend) return { t: 'Listo para despachar', c: 'ok', k: 'listo' };
  if (p.entrega < E.today()) return { t: 'Entrega vencida', c: 'bad', k: 'vencido' };
  if (c.falta > 0) return { t: c.prod || c.listo ? 'Falta planear una parte' : 'Sin planear', c: 'warn', k: 'planear' };
  return { t: 'En producción', c: '', k: 'produccion' };
};
/* lo que falta de un pedido, en curvas: por referencia, las curvas de cada combinación que cubren todas sus tallas */
sv.pedidoCurvas = id => {
  const c = sv.cobertura()[id], g = {};
  if (!c) return [];
  c.items.filter(i => i.falta > 0).forEach(i => { const r = g[i.ref] = g[i.ref] || {}, x = r[i.comb] = r[i.comb] || {}; x[i.talla] = (x[i.talla] || 0) + i.falta; });
  return Object.entries(g).map(([ref, cs]) => {
    const p = sv.plRef(ref), combs = [];
    let faltan = 0;
    Object.entries(cs).forEach(([comb, ts]) => {
      const n = Math.min(30, Math.max(1, ...Object.entries(ts).map(([t, q]) => Math.ceil(q / Math.max(1, p.curva[t] || 0)))));
      faltan += sum(Object.values(ts));
      for (let k = 0; k < n; k++) combs.push(comb);
    });
    const pares = combs.length * sv.paresCurva(p);
    return { ref, pl: p.id, combs, faltan, pares, sobran: Math.max(0, pares - faltan) };
  });
};
sv.pedidoCerrar = (id, f) => {
  f = f || E.today();
  const p = sv.pedido(id);
  if (!p || p.estado !== 'abierto') throw Error('Ese pedido ya no está abierto.');
  const ent = sum(p.items, i => i.ent), libres = S().lotes.filter(l => l.pedido === id && !l.fin).length;
  p.estado = ent ? 'cerrado' : 'anulado'; p.fin = f;
  E.emit('ventas', `Pedido ${id} ${ent ? `cerrado con ${ent} de ${p.pares} pares entregados` : 'anulado'}${libres ? `. Sus ${libres} curvas en producción siguen y quedan para la venta` : ''}`, ['produccion', 'terceros'], f);
};

/* ---------- cartera ---------- */
sv.abono = (doc, valor, cta, f) => {
  f = f || E.today();
  const s = S(), v = s.ventas.find(x => x.id === doc), d = v || s.compras.find(x => x.id === doc) || s.gastos.find(x => x.id === doc && x.forma === 'credito');
  if (!d) throw Error('Documento no encontrado.');
  valor = Math.round(+valor);
  if (!(valor > 0)) throw Error('Escribe un valor mayor que cero.');
  if (valor > d.saldo) throw Error(`El saldo pendiente es ${money(d.saldo)}.`);
  const ter = sv.ter(v ? d.cli : d.prov);
  if (!v) needFunds(cta, valor);
  d.saldo -= valor;
  const id = next(v ? 'RC' : 'CE');
  s.abonos.push({ id, f, doc, ter: ter.id, valor, cta, tipo: v ? 'cxc' : 'cxp' });
  sv.mov(cta, v ? 'ingreso' : 'egreso', valor, `${v ? 'Recaudo' : 'Pago'} ${doc} · ${ter.nombre}`, id, 'cuadres', f);
  sv.arch(v ? 'Recibo de caja' : 'Comprobante de egreso', id, 'cuadres', f, `${ter.nombre} · ${money(valor)}`);
  E.emit('cuadres', `${v ? 'Recaudo' : 'Pago'} ${id} de ${money(valor)} ${v ? 'de' : 'a'} ${ter.nombre} por ${doc}`, [sv.ctaMod(cta), v ? 'ventas' : /^GA-/.test(doc) ? 'gastos' : 'compras', 'terceros', 'archivos'], f);
  return id;
};

/* ---------- caja y bancos ---------- */
sv.manual = ({ cta, tipo, valor, concepto, ter, f }) => {
  f = f || E.today(); valor = Math.round(+valor);
  if (!(valor > 0)) throw Error('Escribe un valor mayor que cero.');
  if (!concepto) throw Error('Escribe el concepto.');
  if (tipo === 'egreso') needFunds(cta, valor);
  const id = next(tipo === 'ingreso' ? 'CI' : 'EG'), mod = sv.ctaMod(cta), t = ter && sv.ter(ter);
  sv.mov(cta, tipo, valor, concepto + (t ? ' · ' + t.nombre : ''), id, mod, f);
  sv.arch(tipo === 'ingreso' ? 'Comprobante de ingreso' : 'Comprobante de egreso', id, mod, f, `${concepto} · ${money(valor)}`);
  E.emit(mod, `${id} ${tipo === 'ingreso' ? 'entrada' : 'salida'} en ${sv.ctaName(cta)}: ${concepto} por ${money(valor)}`, ['ifinanciero', t ? 'terceros' : '', 'archivos'], f);
  return id;
};
/* transferencias a la caja de otra persona: el dinero sale ya del origen y queda "en camino"
   hasta que la persona a cargo de la caja de destino lo acepta en su equipo; si lo rechaza, vuelve */
sv.transferencias = () => S().transferencias || [];
sv.trf = id => sv.transferencias().find(t => t.id === id);
sv.trfRecibe = a => { const c = S().cajas.find(x => x.id === a); return c ? c.usuario || '' : null; };
sv.trfPendientes = () => sv.transferencias().filter(t => t.estado === 'pendiente');
sv.trfNombre = e => (e && (sv.emp(e) || {}).nombre) || 'la persona a cargo';
sv.traslado = ({ de, a, valor, f, por, nombre }) => {
  f = f || E.today(); valor = Math.round(+valor);
  if (de === a) throw Error('El origen y el destino deben ser distintos.');
  if (!(valor > 0)) throw Error('Escribe un valor mayor que cero.');
  if (!sv.ctas().some(c => c[0] === de) || !sv.ctas().some(c => c[0] === a)) throw Error('Elige de dónde sale y a dónde entra el dinero.');
  needFunds(de, valor);
  const id = next('TR');
  /* quien registra la transferencia desde la app dice quién es (por); si la caja de destino es de otra persona, queda por aceptar */
  const recibe = por === undefined ? null : sv.trfRecibe(a);
  if (recibe && recibe !== (por || '')) {
    if (!S().transferencias) S().transferencias = [];
    S().transferencias.push({ id, f, h: E.silent ? '12:00' : E.hora(), de, a, valor, por: por || null, porN: nombre || '', recibe, estado: 'pendiente' });
    sv.mov(de, 'egreso', valor, `Transferencia por aceptar a ${sv.ctaName(a)}`, id, sv.ctaMod(de), f);
    sv.arch('Nota de transferencia', id, sv.ctaMod(de), f, `${sv.ctaName(de)} → ${sv.ctaName(a)} · ${money(valor)} · espera que ${sv.trfNombre(recibe)} la acepte`);
    E.emit(sv.ctaMod(de), `Transferencia ${id} de ${money(valor)} a ${sv.ctaName(a)}: espera que ${sv.trfNombre(recibe)} la acepte`, [sv.ctaMod(a), 'archivos'], f);
    return id;
  }
  sv.mov(de, 'egreso', valor, `Transferencia a ${sv.ctaName(a)}`, id, sv.ctaMod(de), f);
  sv.mov(a, 'ingreso', valor, `Transferencia desde ${sv.ctaName(de)}`, id, sv.ctaMod(a), f);
  sv.arch('Nota de transferencia', id, sv.ctaMod(de), f, `${sv.ctaName(de)} → ${sv.ctaName(a)} · ${money(valor)}`);
  E.emit(sv.ctaMod(de), `Transferencia ${id} de ${money(valor)}: ${sv.ctaName(de)} → ${sv.ctaName(a)}`, [sv.ctaMod(a), 'archivos'], f);
  return id;
};
const trfAbierta = id => {
  const t = sv.trf(id);
  if (!t) throw Error('No encontré esa transferencia.');
  if (t.estado !== 'pendiente') throw Error(`La transferencia ${id} ya fue ${t.estado}.`);
  return t;
};
/* quien: el empleado de la cuenta que acepta ('' cuando el gerente la acepta en nombre de la otra persona) */
sv.trasladoAceptar = ({ id, quien = '', nombre = '' }) => {
  const t = trfAbierta(id);
  if (quien && quien !== t.recibe) throw Error(`Esta transferencia la acepta ${sv.trfNombre(t.recibe)}, desde su cuenta.`);
  const f = E.today();
  Object.assign(t, { estado: 'aceptada', fin: f, hfin: E.silent ? '12:00' : E.hora(), quien: quien || null, quienN: nombre || '' });
  sv.mov(t.a, 'ingreso', t.valor, `Transferencia desde ${sv.ctaName(t.de)}`, id, sv.ctaMod(t.a), f);
  E.emit(sv.ctaMod(t.a), `${nombre || sv.trfNombre(t.recibe)} aceptó la transferencia ${id}: entraron ${money(t.valor)} a ${sv.ctaName(t.a)}`, [sv.ctaMod(t.de), 'archivos'], f);
};
/* como: 'rechazo' (la persona que la recibe no la acepta) o 'anulo' (quien la envió la cancela); el dinero vuelve al origen */
sv.trasladoDevolver = ({ id, quien = '', nombre = '', como = 'rechazo', motivo = '' }) => {
  const t = trfAbierta(id), anula = como === 'anulo';
  if (quien && quien !== (anula ? t.por : t.recibe)) throw Error(anula ? 'Solo quien envió la transferencia puede anularla.' : `Solo ${sv.trfNombre(t.recibe)} puede rechazar esta transferencia.`);
  const f = E.today();
  Object.assign(t, { estado: anula ? 'anulada' : 'rechazada', fin: f, hfin: E.silent ? '12:00' : E.hora(), quien: quien || null, quienN: nombre || '', motivo: String(motivo || '').slice(0, 140) });
  sv.mov(t.de, 'ingreso', t.valor, `${anula ? 'Anulada' : 'Rechazada'} la transferencia a ${sv.ctaName(t.a)}${t.motivo ? ': ' + t.motivo : ''}`, id, sv.ctaMod(t.de), f);
  E.emit(sv.ctaMod(t.de), `Transferencia ${id} ${anula ? 'anulada' : 'rechazada por ' + (nombre || sv.trfNombre(t.recibe))}: volvieron ${money(t.valor)} a ${sv.ctaName(t.de)}`, [sv.ctaMod(t.a), 'archivos'], f);
};
sv.cierre = ({ caja = 'caja', contado, f }) => {
  f = f || E.today();
  const sis = sv.saldo(caja), dif = Math.round(+contado - sis), id = next('CC');
  S().cierres.push({ id, f, h: E.silent ? '17:30' : E.hora(), caja, sis, contado: Math.round(+contado), dif });
  if (dif) sv.mov(caja, dif > 0 ? 'ingreso' : 'egreso', Math.abs(dif), `${dif > 0 ? 'Sobrante' : 'Faltante'} en arqueo ${id}`, id, 'caja', f);
  sv.arch('Acta de cierre de caja', id, 'caja', f, `${sv.ctaName(caja)} · sistema ${money(sis)} · contado ${money(contado)}`);
  E.emit('caja', `Cierre ${id} de ${sv.ctaName(caja)}: ${dif ? (dif > 0 ? 'sobrante ' : 'faltante ') + money(Math.abs(dif)) : 'cuadra exacto'}`, ['ifinanciero', 'archivos'], f);
};

/* ---------- gastos: los rubros son los servicios de tipo gasto de Productos ---------- */
sv.gasto = ({ serv, desc, valor, cta, centro, forma = 'contado', prov, plazo = 30, f }) => {
  f = f || E.today(); valor = Math.round(+valor);
  const sx = sv.serv(serv), credito = forma === 'credito', p = prov && sv.ter(prov);
  if (!sx) throw Error('Elige el servicio o rubro.');
  if (!desc) throw Error('Describe el gasto.');
  if (!(valor > 0)) throw Error('Escribe el valor del gasto.');
  if (credito && !p) throw Error('Un gasto a crédito necesita el tercero al que se le debe.');
  if (!credito) needFunds(cta, valor);
  const id = next('GA');
  S().gastos.push({ id, f, serv: sx.id, cat: sx.n, desc, valor, forma, cta: credito ? null : cta, prov: p ? p.id : null, saldo: credito ? valor : 0, total: valor, venc: E.addDays(f, credito ? +plazo : 0), centro: centro || null });
  if (!credito) sv.mov(cta, 'egreso', valor, `${sx.n}: ${desc}`, id, 'gastos', f);
  sv.arch('Soporte de gasto', id, 'gastos', f, `${sx.id} ${sx.n} · ${desc} · ${money(valor)}${credito ? ' a crédito' : ''}`);
  E.emit('gastos', `${id} ${desc} por ${money(valor)}${credito ? ', a crédito con ' + p.nombre : ''}`, [credito ? 'cuadres' : sv.ctaMod(cta), credito ? 'terceros' : '', centro ? 'centros' : '', 'ifinanciero', 'archivos'], f);
  return id;
};

/* documentos por pagar: compras y gastos a crédito */
sv.cxpDocs = () => [...S().compras, ...S().gastos.filter(g => g.forma === 'credito')];

/* ---------- nómina ---------- */
sv.preNomina = () => S().empleados.filter(e => e.activo !== false).map(e => {
  const des = S().destajo.filter(d => d.emp === e.id && !d.pagado);
  const destajo = sum(des, d => d.valor), pares = sum(des, d => d.pares), fijo = e.pago === 'fijo' ? Math.round(e.base / 2) : 0;
  return { emp: e.id, n: e.nombre, cargo: e.cargo, fijo, destajo, pares, total: fijo + destajo };
}).filter(l => l.total > 0);
sv.nomina = ({ periodo, cta, f }) => {
  f = f || E.today();
  const lin = sv.preNomina(), total = sum(lin, l => l.total);
  if (!total) throw Error('No hay valores por liquidar.');
  needFunds(cta, total);
  const id = next('NO');
  const quienes = new Set(lin.map(l => l.emp));
  S().destajo.forEach(d => { if (!d.pagado && quienes.has(d.emp)) d.pagado = id; });
  S().nominas.push({ id, f, periodo, lin, total, cta });
  sv.mov(cta, 'egreso', total, `Nómina ${periodo}`, id, 'nomina', f);
  sv.arch('Desprendibles de nómina', id, 'nomina', f, `${periodo} · ${lin.length} personas · ${money(total)}`);
  E.emit('nomina', `${id} ${periodo}: ${lin.length} personas por ${money(total)}`, [sv.ctaMod(cta), 'produccion', 'ifinanciero', 'archivos'], f);
};

/* ---------- inventario: ajuste por conteo físico en cualquier bodega ---------- */
sv.ajuste = (key, nuevo, motivo, f) => {
  f = f || E.today(); nuevo = +nuevo;
  if (!(nuevo >= 0)) throw Error('El conteo debe ser cero o más.');
  const s = S(), pt = key.includes('|');
  let antes, nombre, und, bod, item;
  if (pt) { const [r, c, t] = key.split('|'); antes = s.pt[key] || 0; nombre = `${sv.ref(r).nombre} ${c} T${t}`; und = 'par'; bod = 'PT'; item = key; }
  else { const [b, mp] = key.split(':'), m = sv.mp(mp); antes = sv.stock(mp, b); nombre = m.nombre; und = m.und; bod = b; item = mp; }
  const d = r3(nuevo - antes);
  if (!d) throw Error('El conteo coincide con el sistema.');
  if (pt) s.pt[key] = nuevo; else addStk(bod, item, d);
  const id = next('AJ');
  sv.kdx(item, nombre, d > 0 ? 'entrada' : 'salida', Math.abs(d), und, id, f, nuevo, bod);
  sv.arch('Acta de ajuste de inventario', id, 'inventario', f, `${sv.bod(bod)} · ${nombre}: ${d > 0 ? '+' : ''}${E.num(d)} ${und}${motivo ? ' · ' + motivo : ''}`);
  E.emit('inventario', `Ajuste ${id} en ${sv.bod(bod)}: ${nombre} ${d > 0 ? '+' : ''}${E.num(d)} ${und}`, ['ifinanciero', 'archivos'], f);
};

/* ---------- contabilidad: resultados de un periodo y cierre ---------- */
sv.resultados = (desde, hasta) => {
  const s = S(), en = x => x.f >= desde && x.f <= hasta;
  const vs = s.ventas.filter(en), ingresos = sum(vs, v => v.sub), costos = sum(vs, v => v.costo);
  const gs = s.gastos.filter(en), gastos = sum(gs, g => g.valor), nomAdm = sum(s.nominas.filter(en), n => sum(n.lin, l => l.fijo));
  const otrosIng = sum(s.movs.filter(m => en(m) && m.tipo === 'ingreso' && /^(CI|CC)-/.test(m.doc)), m => m.v);
  const otrosEgr = sum(s.movs.filter(m => en(m) && m.tipo === 'egreso' && /^(EG|CC)-/.test(m.doc)), m => m.v) + sum(s.novedades.filter(n => en(n) && !n.lote), n => n.valor || 0);
  const varProd = sum(s.lotes.filter(l => l.fin && en({ f: l.fin })), l => l.var || 0);
  const bruta = ingresos - costos - varProd, utilidad = bruta - gastos - nomAdm + otrosIng - otrosEgr;
  return { desde, hasta, ingresos, costos, varProd, bruta, gastos, nomAdm, otrosIng, otrosEgr, utilidad, iva: sum(vs, v => v.iva), pares: sum(vs, v => v.pares) };
};
sv.periodoAbierto = () => { const s = S(), last = s.cortes[s.cortes.length - 1]; return last ? E.addDays(last.hasta, 1) : s.cfg.inicio; };
sv.cerrarPeriodo = ({ hasta, f }) => {
  f = f || E.today();
  const s = S(), desde = sv.periodoAbierto();
  if (!hasta || hasta < desde) throw Error(`El periodo ya está cerrado hasta el ${E.fdate(E.addDays(desde, -1))}. Elige una fecha de corte posterior.`);
  if (hasta > E.today()) throw Error('La fecha de corte no puede ser futura.');
  const id = next('CTB'), r = sv.resultados(desde, hasta);
  s.cortes.push({ id, f, ...r });
  sv.arch('Cierre contable', id, 'ifinanciero', f, `${E.fdate(desde)} a ${E.fdate(hasta)} · utilidad ${money(r.utilidad)} al patrimonio`);
  E.emit('ifinanciero', `Cierre contable ${id} al ${E.fdate(hasta)}: utilidad de ${money(r.utilidad)} pasa al patrimonio`, ['archivos'], f);
  return id;
};

/* ---------- trazabilidad: cada documento sabe de dónde viene y qué generó ---------- */
const COL = { FV: 'ventas', OC: 'compras', RC: 'abonos', CE: 'abonos', GA: 'gastos', NO: 'nominas', CC: 'cierres', CTB: 'cortes', EN: 'envios', IP: 'producidos', DS: 'destajo', PD: 'pedidos', PLN: 'planes' };
sv.doc = id => { const m = /^([A-Z]+)-\d+$/.exec(id || ''), k = m && COL[m[1]]; return k ? by(k, id) : null; };
sv.existe = id => !!(id && id !== 'SI' && (sv.doc(id) || sv.lote(id) || S().archivos.some(a => a.doc === id) || S().movs.some(m => m.doc === id) || S().kardex.some(k => k.doc === id)));
const H = (id, t, d, f, mod, x = {}) => ({ id, t, d, f, mod, ...x });
const terH = tid => { const t = sv.ter(tid); return t ? H(t.id, t.tipo === 'cliente' ? 'Cliente' : 'Proveedor', t.nombre, null, 'terceros', { act: 'ter-ver' }) : null; };
const ctaH = (cta, t) => cta ? H(null, t, sv.ctaName(cta), null, sv.ctaMod(cta), { go: sv.ctaMod(cta) }) : null;
const irH = (t, d, m, tk, tv) => H(null, t, d, null, m, { ir: [m, tk || '', tv || ''] });
const loteH = (l, t) => { const st = sv.estadoLote(l); return H(l.id, t || 'Lote', `${l.ref} · ${l.comb.split('-').slice(0, 2).join('-')} · ${st.fin ? 'en bodega' : st.loc.n}`, l.f, 'produccion'); };
const planH = (p, t) => H(p.id, t || 'Planeación', `${p.ref} · ${p.lotes.length} curva${p.lotes.length > 1 ? 's' : ''} · ${p.pares} pares`, p.f, 'produccion');
const ventaH = (v, t) => H(v.id, t || 'Factura', `${v.pares} pares · ${money(v.total)}`, v.f, 'ventas');
const compraH = (c, t) => H(c.id, t || 'Compra', `${(sv.ter(c.prov) || {}).nombre || ''} · ${money(c.total)}`, c.f, 'compras');
const gastoH = (g, t) => H(g.id, t || 'Gasto', `${g.desc} · ${money(g.valor)}`, g.f, 'gastos');
const abonoH = a => H(a.id, a.tipo === 'cxc' ? 'Recaudo' : 'Pago', `${money(a.valor)} · ${sv.ctaName(a.cta)}`, a.f, 'cuadres');
const pedidoH = (p, t) => H(p.id, t || 'Pedido', `${(sv.ter(p.cli) || {}).nombre || ''} · ${p.pares} pares`, p.f, 'ventas');
const envioH = e => H(e.id, 'Envío', `${sv.bod(e.de)} → ${sv.bod(e.a)}`, e.f, 'inventario');
const nominaH = n => H(n.id, 'Nómina', `${n.periodo} · ${money(n.total)}`, n.f, 'nomina');
const bodTab = b => b === 'BP' ? 'bp' : b === 'PT' ? 'pt' : 'areas';
sv.hilo = id => {
  const s = S(), A = [], D = [], x = sv.doc(id), l = !x && sv.lote(id), pre = (/^([A-Z]+)-/.exec(id || '') || [])[1];
  const abonos = doc => s.abonos.filter(a => a.doc === doc).map(abonoH);
  if (l) {
    const p = sv.plan(l.plan), pd = l.pedido && sv.pedido(l.pedido);
    if (pd) A.push(pedidoH(pd, 'Para el pedido'));
    if (p) A.push(planH(p));
    const envs = p ? p.envios.map(e => by('envios', e)).filter(e => e && l.act.some(a => sv.bodLoc(a.loc) === e.a)) : [];
    if (envs.length) A.push(irH('Insumos a las áreas', `${envs.length} envío${envs.length > 1 ? 's' : ''} desde la bodega de producción`, 'inventario', 'inv', 'env'));
    const des = {};
    s.destajo.filter(d => d.lote === l.id).forEach(d => { des[d.emp] = (des[d.emp] || 0) + d.valor; });
    Object.entries(des).forEach(([e, v]) => D.push(H(e, 'Destajo', `${(sv.emp(e) || {}).nombre || e} · ${money(v)}`, null, 'nomina', { act: 'em-ver' })));
    l.nov.forEach(n => D.push(H(n.env, 'Novedad', n.txt, n.f, 'produccion')));
    [...new Set(s.destajo.filter(d => d.lote === l.id && d.pagado).map(d => d.pagado))].map(n => by('nominas', n)).filter(Boolean).forEach(n => D.push(nominaH(n)));
    if (l.fin) D.push(irH('Producto terminado', `${l.pares} pares entraron el ${E.fdate(l.fin)}`, 'inventario', 'inv', 'pt'));
    if (pd) pd.facturas.map(v => by('ventas', v)).filter(Boolean).forEach(v => D.push(ventaH(v, 'Factura del pedido')));
  } else if (x && pre === 'PLN') {
    const pd = x.pedido && sv.pedido(x.pedido);
    if (pd) A.push(pedidoH(pd, 'Para el pedido'));
    if (sv.pl(x.pl)) A.push(H(x.pl, 'Plantilla', `${x.ref} · ${(sv.ref(x.ref) || {}).nombre || ''}`, null, 'productos', { act: 'plt-ver' }));
    (x.compras || []).map(c => by('compras', c)).filter(Boolean).forEach(c => A.push(compraH(c, 'Compra para cubrirla')));
    x.lotes.map(sv.lote).filter(Boolean).forEach(z => D.push(loteH(z)));
    x.envios.map(e => by('envios', e)).filter(Boolean).forEach(e => D.push(envioH(e)));
  } else if (x && pre === 'PD') {
    A.push(terH(x.cli));
    x.planes.map(sv.plan).filter(Boolean).forEach(p => D.push(planH(p)));
    s.lotes.filter(z => z.pedido === x.id).forEach(z => D.push(loteH(z)));
    x.facturas.map(v => by('ventas', v)).filter(Boolean).forEach(v => { D.push(ventaH(v)); D.push(...abonos(v.id)); });
  } else if (x && pre === 'FV') {
    if (x.pedido && sv.pedido(x.pedido)) A.push(pedidoH(sv.pedido(x.pedido)));
    A.push(terH(x.cli));
    D.push(irH('Producto terminado', `salieron ${x.pares} pares`, 'inventario', 'inv', 'pt'));
    D.push(x.forma === 'contado' ? ctaH(x.cta, 'Entró a') : irH('Por cobrar', x.saldo > 0 ? `debe ${money(x.saldo)}` : 'pagada completa', 'cuadres', 'cua', 'cxc'));
    D.push(...abonos(x.id));
  } else if (x && pre === 'OC') {
    A.push(terH(x.prov));
    if (x.plan && sv.plan(x.plan)) A.push(planH(sv.plan(x.plan), 'Para la planeación'));
    D.push(irH('Bodega de producción', `entraron ${x.items.length} insumo${x.items.length > 1 ? 's' : ''}`, 'inventario', 'inv', 'bp'));
    D.push(x.forma === 'contado' ? ctaH(x.cta, 'Salió de') : irH('Por pagar', x.saldo > 0 ? `se debe ${money(x.saldo)}` : 'pagada completa', 'cuadres', 'cua', 'cxp'));
    D.push(...abonos(x.id));
  } else if (x && (pre === 'RC' || pre === 'CE')) {
    const d = sv.doc(x.doc);
    if (d) A.push(/^FV/.test(d.id) ? ventaH(d) : /^OC/.test(d.id) ? compraH(d) : gastoH(d));
    A.push(terH(x.ter));
    D.push(ctaH(x.cta, pre === 'RC' ? 'Entró a' : 'Salió de'));
  } else if (x && pre === 'GA') {
    A.push(irH('Rubro', `${x.serv} ${x.cat}`, 'productos', 'prod', 'srv'));
    if (x.prov) A.push(terH(x.prov));
    if (x.centro && sv.centro(x.centro)) A.push(H(null, 'Centro', sv.centro(x.centro).nombre, null, 'centros', { go: 'centros' }));
    D.push(x.forma === 'credito' ? irH('Por pagar', x.saldo > 0 ? `se debe ${money(x.saldo)}` : 'pagado completo', 'cuadres', 'cua', 'cxp') : ctaH(x.cta, 'Salió de'));
    D.push(...abonos(x.id));
    D.push(irH('Estado de resultados', 'resta como gasto del periodo', 'ifinanciero'));
  } else if (x && pre === 'NO') {
    const pl = {};
    s.destajo.filter(d => d.pagado === x.id).forEach(d => { pl[d.lote] = (pl[d.lote] || 0) + d.valor; });
    Object.entries(pl).forEach(([lid, v]) => { const z = sv.lote(lid); if (z) A.push(H(z.id, 'Lote', `${z.ref} · destajo ${money(v)}`, z.f, 'produccion')); });
    D.push(ctaH(x.cta, 'Salió de'));
  } else if (x && pre === 'EN') {
    const nv = s.novedades.find(n => n.id === x.id), p = x.doc && sv.plan(x.doc), z = x.doc && sv.lote(x.doc);
    if (p) A.push(planH(p)); if (z) A.push(loteH(z));
    if (nv) A.push(irH('Novedad', `${nv.motivo} · ${(sv.loc(nv.loc) || {}).n || ''}`, 'produccion', 'prd', 'esc'));
    A.push(irH(sv.bod(x.de), 'de aquí salió el material', 'inventario', 'inv', bodTab(x.de)));
    D.push(irH(sv.bod(x.a), `llegaron ${x.items.length} insumo${x.items.length > 1 ? 's' : ''}`, 'inventario', 'inv', bodTab(x.a)));
  } else if (x && pre === 'IP') {
    const pi = s.pinsumos.find(q => q.id === x.pi), out = pi && sv.mp(pi.mp);
    if (pi) A.push(irH('Plantilla de insumo', out ? out.nombre : pi.id, 'productos', 'prod', 'pi'));
    A.push(irH('Bodega de producción', 'salieron los insumos para fabricarlo', 'inventario', 'inv', 'bp'));
    D.push(irH('Bodega de producción', `entraron ${E.num(x.q)} ${out ? out.und : ''} de ${out ? out.nombre : 'insumo'}`, 'inventario', 'inv', 'bp'));
  } else if (x && pre === 'CC') {
    A.push(ctaH(x.caja, 'Caja contada'));
    if (x.dif) { D.push(ctaH(x.caja, x.dif > 0 ? 'Sobrante a' : 'Faltante de')); D.push(irH('Estado de resultados', x.dif > 0 ? 'cuenta como otro ingreso' : 'cuenta como otro egreso', 'ifinanciero')); }
  } else if (x && pre === 'CTB') {
    A.push(irH('Resultados del periodo', `del ${E.fdate(x.desde)} al ${E.fdate(x.hasta)}`, 'ifinanciero'));
    D.push(irH('Patrimonio', `utilidad de ${money(x.utilidad)}`, 'ifinanciero'));
  } else if (x && pre === 'DS') {
    const z = sv.lote(x.lote);
    if (z) A.push(loteH(z));
    A.push(H(x.emp, 'Operario', (sv.emp(x.emp) || {}).nombre || x.emp, null, 'nomina', { act: 'em-ver' }));
    D.push(x.pagado && by('nominas', x.pagado) ? nominaH(by('nominas', x.pagado)) : irH('Nómina', `${money(x.valor)} por liquidar`, 'nomina'));
  } else {
    const ms = s.movs.filter(m => m.doc === id), ks = s.kardex.filter(k => k.doc === id);
    if (pre === 'AJ') A.push(H(null, 'Conteo físico', 'no coincidía con el sistema', null, 'inventario'));
    ms.filter(m => m.tipo === 'egreso').forEach(m => (pre === 'TR' ? A : D).push(ctaH(m.cta, 'Salió de')));
    ms.filter(m => m.tipo === 'ingreso').forEach(m => D.push(ctaH(m.cta, 'Entró a')));
    if (ks.length) { const b = ks[ks.length - 1].bod; D.push(irH(sv.bod(b), `${ks.length} movimiento${ks.length > 1 ? 's' : ''} en el kardex`, 'inventario', 'inv', 'kdx')); }
    if (pre === 'CI' || pre === 'EG' || pre === 'TR') D.push(irH('Estado de resultados', pre === 'TR' ? 'no cambia la utilidad: solo mueve el dinero' : pre === 'CI' ? 'otro ingreso' : 'otro egreso', 'ifinanciero'));
  }
  const uniq = a => { const v = new Set(); return a.filter(Boolean).filter(h => { const k = (h.id || '') + '|' + h.t + '|' + h.d; if (v.has(k)) return false; v.add(k); return true; }); };
  const vacio = x && pre === 'CC' && !x.dif ? 'Cuadró exacto: no hubo ajuste' : x && pre === 'PD' && x.estado !== 'abierto' && !x.facturas.length ? 'Se cerró sin despachos' : '';
  return { antes: uniq(A), despues: uniq(D), vacio };
};

/* ---------- todo cuadra: cada conexión se compara con su contraparte ---------- */
sv.cuadra = () => {
  const s = S(), R = [], near = (a, b, e = .5) => Math.abs((a || 0) - (b || 0)) <= e;
  const chk = (t, mod, malos, ok) => R.push({ t, mod, ok: !malos.length, n: malos.length, malos: malos.slice(0, 6), d: ok });
  const last = {};
  s.kardex.forEach(k => { last[k.bod + '>' + k.item] = k.saldo; });
  const mi = [];
  Object.entries(s.stk).forEach(([b, o]) => Object.entries(o).forEach(([mp, q]) => { if (!near(last[b + '>' + mp] ?? 0, q, .002)) mi.push({ t: `${sv.bod(b)}: ${(sv.mp(mp) || {}).nombre || mp}` }); }));
  chk('Las existencias de insumos son iguales al kardex', 'inventario', mi, `${E.int(sum(Object.values(s.stk), o => Object.keys(o).length))} saldos en ${Object.keys(s.stk).length} bodegas`);
  const mt = Object.entries(s.pt).filter(([k, q]) => !near(last['PT>' + k] ?? 0, q, 0)).map(([k]) => { const [r, c, t] = k.split('|'); return { t: `${r} ${c} talla ${t}` }; });
  chk('Los pares en bodega son iguales al kardex', 'inventario', mt, `${E.int(sum(Object.values(s.pt)))} pares en ${Object.keys(s.pt).length} tallas`);
  const pag = {}, mv = {};
  s.abonos.forEach(a => { pag[a.doc] = (pag[a.doc] || 0) + a.valor; });
  s.movs.forEach(m => { mv[m.doc] = (mv[m.doc] || 0) + m.v; });
  const okDoc = d => d.forma === 'credito' ? near(d.total - (pag[d.id] || 0), d.saldo) : !d.saldo && near(mv[d.id], d.total);
  chk('Cada factura de venta cuadra con sus recaudos', 'cuadres', s.ventas.filter(v => !okDoc(v)).map(v => ({ id: v.id })), `${E.int(s.ventas.length)} facturas: lo facturado menos lo recaudado es su saldo`);
  const cxp = [...s.compras, ...s.gastos];
  chk('Cada compra y gasto cuadra con sus pagos', 'cuadres', cxp.filter(d => !okDoc(d)).map(d => ({ id: d.id })), `${E.int(cxp.length)} documentos de contado y a crédito`);
  chk('Cada recaudo y pago movió su caja o banco', 'bancos', s.abonos.filter(a => !near(mv[a.id], a.valor)).map(a => ({ id: a.id })), `${E.int(s.abonos.length)} recibos y comprobantes`);
  const ds = {}, dp = {};
  s.destajo.forEach(d => { ds[d.lote] = (ds[d.lote] || 0) + d.valor; if (d.pagado) dp[d.pagado] = (dp[d.pagado] || 0) + d.valor; });
  chk('El destajo de cada lote es la suma de sus escaneos', 'produccion', s.lotes.filter(l => !near(l.cmo, ds[l.id] || 0)).map(l => ({ id: l.id })), `${E.int(s.lotes.length)} lotes y ${E.int(s.destajo.length)} tareas al destajo`);
  chk('Cada nómina pagó justo el destajo escaneado', 'nomina', s.nominas.filter(n => !near(sum(n.lin, x => x.destajo), dp[n.id] || 0) || !near(mv[n.id], n.total)).map(n => ({ id: n.id })), `${E.int(s.nominas.length)} liquidaciones`);
  const ids = new Set(s.lotes.map(l => l.id)), kin = {};
  s.kardex.forEach(k => { if (k.bod === 'PT' && k.tipo === 'entrada' && ids.has(k.doc)) kin[k.doc] = (kin[k.doc] || 0) + k.cant; });
  const fin = s.lotes.filter(l => l.fin);
  chk('Cada lote terminado entró completo a la bodega', 'produccion', fin.filter(l => !near(kin[l.id] || 0, l.pares, 0)).map(l => ({ id: l.id })), `${E.int(fin.length)} lotes terminados`);
  chk('Lo entregado de cada pedido está facturado', 'ventas', s.pedidos.filter(p => {
    const fac = {};
    p.facturas.map(v => by('ventas', v)).filter(Boolean).forEach(v => v.items.forEach(i => { const k = sv.ptKey(i.ref, i.comb, i.talla); fac[k] = (fac[k] || 0) + i.cant; }));
    return p.items.some(i => i.ent > (fac[sv.ptKey(i.ref, i.comb, i.talla)] || 0));
  }).map(p => ({ id: p.id })), `${E.int(s.pedidos.length)} pedidos`);
  const arch = new Set(s.archivos.map(a => a.doc)), docs = [s.ventas, s.compras, s.abonos, s.gastos, s.nominas, s.planes, s.cierres, s.cortes, s.producidos, s.pedidos].flat().map(d => d.id);
  chk('Cada documento tiene su soporte en Archivos', 'archivos', docs.filter(d => !arch.has(d)).map(id => ({ id })), `${E.int(docs.length)} documentos`);
  chk('Cada movimiento de dinero tiene su documento', 'caja', s.movs.filter(m => m.doc !== 'SI' && !arch.has(m.doc)).map(m => ({ t: `${m.c} (${money(m.v)})` })), `${E.int(s.movs.length)} movimientos de caja y bancos`);
  return R;
};

/* ---------- indicadores compartidos (panel, mapa, informes) ---------- */
sv.desde = dias => E.addDays(E.today(), -dias);
/* ¿alcanza para la quincena? lo que hay hoy, lo que entra y lo que sale hasta el próximo pago de nómina */
/* promesa de entrega: cuándo puede estar listo lo que falta producir, según el ritmo real de la planta y la cola que ya tiene */
sv.promesa = (porProducir, excepto) => {
  const s = S(), hoy = E.today(), d21 = sv.desde(21);
  const fin = s.lotes.filter(l => l.fin && l.fin > d21 && l.fin < hoy), por = {};
  fin.forEach(l => { por[l.fin] = (por[l.fin] || 0) + l.pares; });
  const dias = Object.keys(por).length, ritmo = dias ? sum(fin, l => l.pares) / dias : 24;
  const lead = fin.length ? Math.max(1, Math.round(sum(fin, l => E.diff(l.f, l.fin)) / fin.length)) : 4;
  const cola = Math.round(sum(s.lotes.filter(l => !l.fin), l => l.pares * (1 - l.paso / l.act.length)));
  const cov = sv.cobertura(), otros = sum(s.pedidos.filter(p => p.estado === 'abierto' && p.id !== excepto), p => (cov[p.id] || {}).falta || 0);
  if (!(porProducir > 0)) return { fecha: hoy, habiles: 0, ritmo, lead, cola: cola + otros, bodega: true };
  /* lo que va delante en la planta, más lo nuevo, al ritmo normal; nunca menos de lo que tarda una curva en recorrer las áreas; más un día para empacar y despachar */
  let n = Math.max(lead, Math.ceil((cola + otros + porProducir) / Math.max(1, ritmo))) + 1, f = hoy;
  const habiles = n;
  while (n > 0) { f = E.addDays(f, 1); if (E.dow(f) !== 0) n--; }
  return { fecha: f, habiles, ritmo, lead, cola: cola + otros, bodega: false };
};
sv.quincena = () => {
  const s = S(), hoy = E.today(), d = +hoy.slice(8), y = +hoy.slice(0, 4), mo = +hoy.slice(5, 7);
  const ult = new Date(y, mo, 0).getDate(), pago = hoy.slice(0, 8) + (d <= 15 ? '15' : String(ult).padStart(2, '0'));
  const ini = hoy.slice(0, 8) + (d <= 15 ? '01' : '16');
  const dias = Math.max(0, Math.round((Date.parse(pago) - Date.parse(hoy)) / 864e5));
  const dinero = sum(s.cajas, c => sv.saldo(c.id)) + sum(s.bancos, b => sv.saldo(b.id));
  const cob = s.ventas.filter(v => v.saldo > 0 && v.venc >= hoy && v.venc <= pago), venc = s.ventas.filter(v => v.saldo > 0 && v.venc < hoy);
  const pag = sv.cxpDocs().filter(x => x.saldo > 0 && x.venc <= pago);
  const desPend = sum(s.destajo.filter(x => !x.pagado), x => x.valor);
  const d14 = sv.desde(14), ritmo = sum(s.destajo.filter(x => x.f > d14), x => x.valor) / 14, desEst = Math.round(ritmo * dias);
  const fijoPagado = s.nominas.some(n => n.f >= ini && n.f <= hoy && n.lin.some(l => l.fijo > 0));
  const fijos = fijoPagado ? 0 : Math.round(sum(s.empleados.filter(e => e.pago === 'fijo'), e => (e.base || 0) / 2));
  const gEst = Math.round(sum(s.gastos.filter(g => g.f > sv.desde(30) && g.forma !== 'credito'), g => g.valor) / 30 * dias);
  const lineas = [
    { k: 'din', t: 'Hoy en cajas y bancos', v: dinero, ir: ['bancos'] },
    { k: 'cob', t: `Cobros que vencen hasta el ${E.fdate(pago)}`, d: `${cob.length} factura${cob.length === 1 ? '' : 's'}`, v: sum(cob, x => x.saldo), ir: ['cuadres', 'cua', 'cxc'] },
    { k: 'pag', t: 'Pagos a proveedores por vencer o vencidos', d: `${pag.length} documento${pag.length === 1 ? '' : 's'}`, v: -sum(pag, x => x.saldo), ir: ['cuadres', 'cua', 'cxp'] },
    { k: 'des', t: 'Destajo por liquidar', d: desEst ? `${E.mshort(desPend)} ya escaneado + ${E.mshort(desEst)} que se gana hasta el pago` : 'ya escaneado', v: -(desPend + desEst), ir: ['nomina'] },
    { k: 'fij', t: 'Salarios fijos de la quincena', d: fijoPagado ? 'ya se pagaron' : 'media quincena', v: -fijos, ir: ['nomina'] },
    { k: 'gas', t: 'Gastos de contado de estos días', d: `promedio de los últimos 30 días × ${dias} día${dias === 1 ? '' : 's'}`, v: -gEst, ir: ['gastos'] }
  ];
  const saldo = sum(lineas, l => l.v), vencido = sum(venc, x => x.saldo);
  return { hoy, pago, dias, lineas, saldo, vencido, nVenc: venc.length, ok: saldo >= 0 };
};
sv.stats = () => {
  const s = S(), d30 = sv.desde(30), ventas30 = s.ventas.filter(v => v.f > d30), cp = {};
  const costo = (r, c) => cp[r + c] ?? (cp[r + c] = sv.costoPar(r, c));
  const activos = s.lotes.filter(l => !l.fin), term = s.lotes.filter(l => l.fin && l.fin > d30);
  return {
    ventas: sum(ventas30, v => v.sub), paresVend: sum(ventas30, v => v.pares), costoVentas: sum(ventas30, v => v.costo), nVentas: ventas30.length,
    compras: sum(s.compras.filter(c => c.f > d30), c => c.total), gastos: sum(s.gastos.filter(g => g.f > d30), g => g.valor),
    cxc: sum(s.ventas, v => v.saldo), cxp: sum(s.compras, c => c.saldo) + sum(s.gastos, g => g.saldo || 0),
    vencCxc: sum(s.ventas.filter(v => v.saldo > 0 && v.venc < E.today()), v => v.saldo),
    caja: sum(s.cajas, c => sv.saldo(c.id)), bancos: sum(s.bancos, b => sv.saldo(b.id)), transito: sum(sv.trfPendientes(), t => t.valor),
    ptPares: sum(Object.values(s.pt)), ptValor: sum(Object.entries(s.pt), ([k, q]) => { const [r, c] = k.split('|'); return q * costo(r, c); }),
    mpValor: sum(Object.values(s.stk), b => sum(Object.entries(b), ([mp, q]) => q * ((sv.mp(mp) || {}).costo || 0))),
    wipPares: sum(activos, l => l.pares), wipN: activos.length, wipValor: sum(activos, l => (l.cons || 0) + l.cmo), iva: sum(s.ventas, v => v.iva),
    enProceso: activos.filter(l => sv.estadoLote(l).abierto).length,
    terminados: sum(term, l => l.pares), curvasTerm: term.length,
    destajo: sum(s.destajo.filter(d => !d.pagado), d => d.valor),
    bajoMin: s.mp.filter(m => sv.stock(m.id) < m.min).length, docs: s.archivos.length,
    planes30: s.planes.filter(p => p.f > d30).length
  };
};
}
