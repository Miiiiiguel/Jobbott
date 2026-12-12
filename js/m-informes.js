/* Informes gerenciales y financieros, con gráficas dibujadas a tamaño real */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const draws = new WeakMap();
E.chart = (el, fn) => {
  if (!E.ro) E.ro = new ResizeObserver(ents => ents.forEach(en => { const f = draws.get(en.target); if (f) f(); }));
  draws.set(el, fn); E.ro.observe(el); fn();
};
const niceMax = v => { const p = 10 ** Math.floor(Math.log10(v)), r = v / p; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p; };
/* columnas dobles por día: a en el color principal, b en el de apoyo */
E.colChart = (fig, data, o) => {
  const svg = fig.querySelector('svg');
  E.chart(fig, () => {
    const W = fig.clientWidth, H = fig.clientHeight, m = { l: W < 520 ? 44 : 64, r: 6, t: 12, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = data.length, bw = iw / n, two = data.some(d => d.b != null);
    const max = niceMax(Math.max(1, ...data.map(d => Math.max(d.a, d.b || 0))));
    const y = v => m.t + ih - v / max * ih;
    let h = '';
    for (let i = 0; i <= 4; i++) { const v = max * i / 4; h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text class="ax" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${esc(o.fmt(v))}</text>`; }
    const step = Math.ceil(n / Math.max(2, Math.floor(iw / (W < 520 ? 60 : 52))));
    data.forEach((d, i) => {
      const x0 = m.l + i * bw, g = Math.max(.5, bw * .14), gap = two && bw > 10 ? 2 : 0, w = Math.max(1, two ? (bw - g * 2 - gap) / 2 : bw - g * 2);
      h += `<rect x="${x0 + g}" y="${y(d.a)}" width="${w}" height="${Math.max(0, m.t + ih - y(d.a))}" fill="${o.ca}" rx="2"><title>${esc(d.x)}${o.na ? ' · ' + esc(o.na) : ''}: ${esc(o.fmt(d.a))}</title></rect>`;
      if (two) h += `<rect x="${x0 + g + w + gap}" y="${y(d.b)}" width="${w}" height="${Math.max(0, m.t + ih - y(d.b))}" fill="${o.cb}" rx="2"><title>${esc(d.x)}${o.nb ? ' · ' + esc(o.nb) : ''}: ${esc(o.fmt(d.b))}</title></rect>`;
      if (i % step === 0) h += `<text class="ax" x="${x0 + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(d.lbl)}</text>`;
    });
    svg.innerHTML = h;
  });
};
const days = n => Array.from({ length: n }, (_, i) => E.addDays(E.today(), i - n + 1));
const lg = arr => `<div class="lg">${arr.map(([c, l]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>`;
const sum = (a, f) => a.reduce((x, y) => x + (f ? f(y) : y), 0);
const avg = (a, f) => a.length ? sum(a, f) / a.length : 0;
const empN = id => (sv.emp(id) || {}).nombre || '';
const lk = (act, id, txt) => `<button type="button" class="lk" data-act="${act}" data-id="${esc(id)}">${esc(txt || id)}</button>`;
const pct = x => isFinite(x) && x ? Math.round(x * 100) + '%' : '—';
const top = (o, f, n = 6) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([l, x]) => ({ l, v: x, t: f(x) }));
const tareas = desde => E.S.lotes.flatMap(l => l.hist.filter(h => h.fin && h.fin.slice(0, 10) > desde).map(h => ({ l, h, loc: sv.loc(h.loc), dur: E.minsHab(h.ini, h.fin), esp: E.minsHab(h.lleg, h.ini) })));

/* alertas que cruzan módulos */
const alertas = () => {
  const s = E.S, hoy = E.today(), al = [];
  s.mp.filter(m => sv.stock(m.id) < m.min).forEach(m => al.push(['bad', 'Bodega de producción', `${m.nombre}: quedan ${E.num(sv.stock(m.id))} ${m.und}, mínimo ${E.num(m.min)}`, 'inventario']));
  s.plantillas.forEach(p => p.combs.forEach(c => { const z = sv.tallas(p.ref).filter(t => !sv.stockPT(p.ref, c, t)), wip = s.lotes.some(l => !l.fin && l.ref === p.ref && l.comb === c); if (z.length >= 3 && !wip) al.push(['warn', 'Producto terminado', `${p.ref} ${c} agotado en ${z.length} tallas (${z.join(', ')}) y sin curvas en producción`, 'produccion']); }));
  s.lotes.filter(l => !l.fin).forEach(l => { const st = sv.estadoLote(l), m = E.minsHab(st.abierto ? st.abierto.ini : st.llegada, E.now()); if (st.abierto && m > Math.max(60, st.a.min * 2)) al.push(['warn', 'Producción', `${l.id} lleva ${E.fdur(m)} de jornada en ${st.loc.n}; lo estimado era ${E.fdur(st.a.min)}`, 'produccion']); else if (!st.abierto && m > 630 * 2) al.push(['warn', 'Producción', `${l.id} espera hace ${E.fdur(m)} en ${st.loc.n}`, 'produccion']); });
  s.ventas.filter(x => x.saldo > 0 && E.diff(x.venc, hoy) > 15).forEach(x => al.push(['bad', 'Cartera', `${x.id} de ${sv.ter(x.cli).nombre} vencida hace ${E.diff(x.venc, hoy)} días`, 'cuadres']));
  sv.cxpDocs().filter(x => x.saldo > 0 && x.venc < hoy).forEach(x => al.push(['warn', 'Por pagar', `${x.id} a ${sv.ter(x.prov).nombre} venció el ${E.fdate(x.venc)} (${money(x.saldo)})`, 'cuadres']));
  s.cierres.filter(c => c.dif < 0 && c.f > sv.desde(7)).forEach(c => al.push(['bad', 'Caja', `${sv.ctaName(c.caja)} cerró con faltante de ${money(-c.dif)} el ${E.fdate(c.f)}`, 'caja']));
  /* pedidos: la entrega se acerca y no está todo listo */
  const cov = sv.cobertura();
  s.pedidos.filter(p => p.estado === 'abierto').forEach(p => {
    const c = cov[p.id], d = E.diff(hoy, p.entrega), cli = (sv.ter(p.cli) || {}).nombre || p.cli;
    if (d < 0 && c.listo < c.pend) al.push(['bad', 'Pedidos', `${p.id} de ${cli} debía entregarse el ${E.fdate(p.entrega)}: faltan ${c.pend - c.listo} pares`, 'ventas']);
    else if (d <= 5 && c.falta > 0) al.push(['warn', 'Pedidos', `${p.id} de ${cli} se entrega ${d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`} y tiene ${c.falta} pares sin planear`, 'produccion']);
  });
  /* material de las áreas: lo que piden los lotes que vienen en camino frente a lo que hay en la bodega de cada área */
  const need = {};
  s.lotes.filter(l => !l.fin).forEach(l => l.req.forEach(r => { const i = l.act.findIndex(a => a.loc === r.loc), b = sv.bodLoc(r.loc); if (i < l.paso || b === 'BP') return; const k = b + '|' + r.mp; need[k] = (need[k] || 0) + r.cant; }));
  Object.entries(need).forEach(([k, q]) => { const [b, mp] = k.split('|'), ex = sv.stock(mp, b), m = sv.mp(mp); if (m && ex < q - .005) al.push(['warn', 'Bodegas de área', `${sv.bod(b)}: los lotes en camino necesitan ${E.num(q)} ${m.und} de ${m.nombre} y hay ${E.num(ex)}`, 'produccion']); });
  return al;
};
E.alertas = alertas;

/* ================= GERENCIALES ================= */
E.mods.igerencial = v => {
  const s = E.S, st = sv.stats(), d30 = sv.desde(30), dd = days(30), hoy = E.today();
  const term = dd.map(f => ({ x: E.fdate(f), lbl: E.fdate(f), a: sum(s.lotes.filter(l => l.fin === f), l => l.pares), b: sum(s.ventas.filter(x => x.f === f), x => x.pares) }));
  const finL = s.lotes.filter(l => l.fin && l.fin > d30), lead = avg(finL, l => E.mins(l.ts, l.tsFin)) / 1440;
  const diasInv = st.paresVend ? st.ptPares / (st.paresVend / 30) : 0;
  const T = tareas(d30), dob = T.filter(t => t.loc.modo === 'doble'), cumpl = sum(dob, t => t.h.est || 0) / sum(dob, t => Math.max(1, t.dur));
  const activos = s.lotes.filter(l => !l.fin), al = alertas();
  const byRef = {}, byArea = {};
  s.ventas.filter(x => x.f > d30).forEach(x => x.items.forEach(i => { const k = `${i.ref} ${i.comb.split('-').slice(0, 2).join('-')}`; byRef[k] = (byRef[k] || 0) + i.cant; }));
  activos.forEach(l => { const n = sv.estadoLote(l).loc.n; byArea[n] = (byArea[n] || 0) + l.pares; });
  const [tabs, cur] = E.tabs('ige', [['prod', 'Productividad por empleado'], ['tiempos', 'Tiempos por área'], ['pend', 'Tareas por terminar'], ['hist', 'Historial de tareas'], ['ins', 'Insumo por producción'], ['pagar', 'Pendientes por pagar'], ['al', `Alertas (${al.length})`]], 'prod');
  let body = '';
  if (cur === 'prod') {
    const by = {};
    T.forEach(t => { const e = t.h.empFin || t.h.emp, o = by[e] = by[e] || { e, n: 0, pares: 0, real: 0, est: 0, val: 0, areas: new Set() }; o.n++; o.pares += t.l.pares; o.val += t.h.val || 0; o.areas.add(t.loc.n); if (t.loc.modo === 'doble') { o.real += Math.max(1, t.dur); o.est += t.h.est || 0; } });
    const rows = Object.values(by).sort((a, b) => b.pares - a.pares);
    body = `<div class="row" style="margin-top:0"><div class="pan"><h3>Pares procesados, 30 días</h3>${E.hbars(rows.slice(0, 8).map(r => ({ l: empN(r.e), v: r.pares, t: E.int(r.pares) })), 'gold')}</div><div class="pan"><h3>Destajo ganado, 30 días</h3>${E.hbars(rows.filter(r => r.val).sort((a, b) => b.val - a.val).slice(0, 8).map(r => ({ l: empN(r.e), v: r.val, t: E.mshort(r.val) })))}</div></div>`
      + E.table([
        { h: 'Empleado', f: r => `<b>${esc(empN(r.e))}</b><br><span class="mut">${esc([...r.areas].join(', '))}</span>` }, { h: 'Tareas', n: 1, f: r => E.int(r.n) }, { h: 'Pares', n: 1, f: r => E.int(r.pares) },
        { h: 'Tiempo real', n: 1, f: r => r.real ? E.fdur(r.real) : '<span class="mut">un escaneo</span>' }, { h: 'Estimado', n: 1, f: r => r.est ? E.fdur(r.est) : '' },
        { h: 'Eficiencia', f: r => r.real ? `${E.bar(Math.min(100, r.est / r.real * 100), r.est / r.real < .7 ? 'bad' : 'ok')}<small class="mut">${pct(r.est / r.real)}</small>` : '' },
        { h: 'Destajo', n: 1, f: r => r.val ? money(r.val) : '' }, { h: '', f: r => sv.emp(r.e).pago === 'destajo' ? `<button type="button" class="btn sm" data-act="em-ver" data-id="${r.e}">Detalle</button>` : '' }], rows, { empty: 'Nadie ha escaneado tareas en los últimos 30 días.' })
      + '<p class="note" style="margin-top:8px">La eficiencia compara el tiempo estimado en la plantilla con el tiempo real entre el escaneo de inicio y el de fin, contado en horas de jornada (7:00 a 17:30). En áreas de un solo escaneo solo se cuentan tareas y pares.</p>';
  } else if (cur === 'tiempos') {
    const rows = s.locs.map(loc => { const t = T.filter(x => x.h.loc === loc.id), d = t.filter(() => loc.modo === 'doble'); return { loc, n: t.length, est: avg(t, x => x.h.est || 0), real: d.length ? avg(d, x => Math.max(1, x.dur)) : null, esp: avg(t, x => loc.modo === 'doble' ? x.esp : E.minsHab(x.h.lleg, x.h.fin)), wip: activos.filter(l => sv.estadoLote(l).loc.id === loc.id).length }; }).filter(r => r.n || r.wip);
    body = `<div class="pan" style="margin-bottom:14px"><h3>Real frente a estimado por curva</h3><div class="rve">${rows.filter(r => r.real).map(r => { const mx = Math.max(r.real, r.est, 1); return `<span>${esc(r.loc.n)}</span><div><i class="re" style="width:${r.real / mx * 100}%" title="Real ${E.fdur(r.real)}"></i><i class="es" style="width:${r.est / mx * 100}%" title="Estimado ${E.fdur(r.est)}"></i></div><b class="${r.real > r.est * 1.15 ? 'bad' : ''}">${E.fdur(r.real)} / ${E.fdur(r.est)}</b>`; }).join('')}</div>${lg([['var(--s1)', 'Real'], ['var(--line-strong)', 'Estimado en la plantilla']])}</div>`
      + E.table([
        { h: 'Área', f: r => `<b>${esc(r.loc.n)}</b><br><span class="mut">${esc((sv.centro(r.loc.centro) || {}).nombre || '')}</span>` }, { h: 'Escaneo', f: r => r.loc.modo === 'doble' ? 'Inicio y fin' : 'Único' },
        { h: 'Tareas 30 d', n: 1, f: r => E.int(r.n) }, { h: 'Estimado', n: 1, f: r => E.fdur(r.est) }, { h: 'Real promedio', n: 1, f: r => r.real != null ? E.fdur(r.real) : '<span class="mut">no se mide</span>' },
        { h: 'Cumplimiento', n: 1, f: r => r.real ? `<b style="color:${r.est / r.real < .7 ? 'var(--bad)' : 'var(--ok)'}">${pct(r.est / r.real)}</b>` : '' },
        { h: 'Espera promedio', n: 1, f: r => E.fdur(r.esp) }, { h: 'Lotes ahora', n: 1, f: r => r.wip || '' }], rows)
      + '<p class="note" style="margin-top:8px">Los tiempos se cuentan en horas de jornada, de 7:00 a 17:30. La espera es el tiempo entre que el lote termina en el área anterior y alguien lo escanea aquí. En áreas de escaneo único incluye el trabajo.</p>';
  } else if (cur === 'pend') {
    const rows = activos.map(l => { const e = sv.estadoLote(l), desde = e.abierto ? e.abierto.ini : e.llegada; return { l, e, desde, m: E.mins(desde, E.now()), mh: E.minsHab(desde, E.now()) }; }).sort((a, b) => b.m - a.m);
    body = E.table([
      { h: 'Lote', f: r => lk('lote-ver', r.l.id) }, { h: 'Referencia', f: r => `<b>${esc(r.l.ref)}</b> · ${r.l.pares} p<br>${E.comb(r.l.comb, true)}` },
      { h: 'Área', f: r => `${esc(r.e.loc.n)}<br><span class="mut">paso ${r.l.paso + 1} de ${r.l.act.length}</span>` },
      { h: 'Estado', f: r => `<span class="tag ${r.e.abierto ? 'warn' : ''}">${r.e.txt}</span>${r.e.abierto ? `<br><span class="mut">${esc(empN(r.e.abierto.emp))}</span>` : ''}` },
      { h: 'Desde', f: r => E.fts(r.desde) }, { h: 'Transcurrido', n: 1, f: r => { const late = r.e.abierto ? r.mh > r.e.a.min * 1.5 : r.mh > 630; return `<b style="${late ? 'color:var(--bad)' : ''}">${E.fdur(r.m)}</b>`; } },
      { h: 'Estimado', n: 1, f: r => E.fdur(r.e.a.min) }, { h: '', f: r => `<button type="button" class="btn sm ${r.e.abierto ? 'pri' : ''}" data-act="esc" data-id="${esc(r.l.id)}">${r.e.abierto ? 'Escanear fin' : 'Escanear'}</button>` }], rows, { empty: 'No hay tareas pendientes: toda la producción está en bodega.' });
  } else if (cur === 'hist') {
    body = E.table([
      { h: 'Terminó', f: t => E.fts(t.h.fin) }, { h: 'Lote', f: t => lk('lote-ver', t.l.id) }, { h: 'Referencia', f: t => `<b>${esc(t.l.ref)}</b> ${E.comb(t.l.comb, true)}` }, { h: 'Área', f: t => esc(t.loc.n) },
      { h: 'Operario', f: t => esc(empN(t.h.empFin || t.h.emp)) }, { h: 'Inició', f: t => t.loc.modo === 'doble' ? esc(t.h.ini.slice(11)) : '' },
      { h: 'Duración', n: 1, f: t => t.loc.modo === 'doble' ? `${E.fdur(t.dur)} <span class="mut">/ ${E.fdur(t.h.est)}</span>` : '<span class="mut">único</span>' }, { h: 'Pares', n: 1, f: t => t.l.pares }, { h: 'Destajo', n: 1, f: t => t.h.val ? money(t.h.val) : '' }],
      T.sort((a, b) => b.h.fin.localeCompare(a.h.fin)).slice(0, 150));
  } else if (cur === 'ins') {
    const byR = {}; finL.forEach(l => { const o = byR[l.ref] = byR[l.ref] || { ref: l.ref, n: 0, pares: 0, cmp: 0, cmo: 0, nov: 0 }; o.n++; o.pares += l.pares; o.cmp += l.cons ?? l.cmp; o.cmo += l.cmo; o.nov += l.nov.length; });
    const cons = {}; s.kardex.filter(k => k.tipo === 'salida' && k.f > d30 && sv.lote(k.doc)).forEach(k => { const m = sv.mp(k.item), o = cons[k.item] = cons[k.item] || { m, cant: 0, val: 0, lotes: new Set() }; o.cant += k.cant; o.val += k.cant * (m.costo || 0); o.lotes.add(k.doc); });
    const nov30 = s.novedades.filter(n => n.f > d30);
    body = E.table([
      { h: 'Referencia', f: r => `<b>${esc(r.ref)}</b><br><span class="mut">${esc(sv.ref(r.ref).nombre)}</span>` }, { h: 'Curvas', n: 1, k: 'n' }, { h: 'Pares', n: 1, f: r => E.int(r.pares) },
      { h: 'Material', n: 1, f: r => money(r.cmp) }, { h: 'Mano de obra', n: 1, f: r => money(r.cmo) }, { h: 'Costo por par', n: 1, f: r => `<b>${money((r.cmp + r.cmo) / r.pares)}</b>` },
      { h: 'Precio', n: 1, f: r => money(sv.ref(r.ref).precio) }, { h: 'Margen', n: 1, f: r => pct(1 - (r.cmp + r.cmo) / r.pares / sv.ref(r.ref).precio) }, { h: 'Novedades', n: 1, f: r => r.nov || '' }], Object.values(byR), { empty: 'No se terminaron curvas en los últimos 30 días.' })
      + `<div class="row"><div class="pan"><h3>Insumos que más consume la producción, 30 días</h3>${E.hbars(Object.values(cons).sort((a, b) => b.val - a.val).slice(0, 8).map(o => ({ l: o.m.nombre, v: o.val, t: E.mshort(o.val) })))}</div><div class="pan"><h3>Material repuesto por novedades</h3>${nov30.length ? E.hbars(top(nov30.reduce((o, n) => { const k = sv.loc(n.loc).n; o[k] = (o[k] || 0) + (n.valor ?? n.cant * sv.mp(n.mp).costo); return o; }, {}), E.mshort)) + `<p class="note" style="margin-top:8px">${nov30.length} novedades en 30 días. Las que tienen lote cargan su costo a ese lote; las demás quedan como pérdida.</p>` : '<p class="note">Sin novedades de material en 30 días.</p>'}</div></div>`
      + `<div class="sec"><h3>Consumo por insumo</h3>${E.table([{ h: 'Insumo', f: o => `<b>${esc(o.m.nombre)}</b>` }, { h: 'Consumido', n: 1, f: o => `${E.num(o.cant)} ${esc(o.m.und)}` }, { h: 'Valor', n: 1, f: o => money(o.val) }, { h: 'Lotes', n: 1, f: o => o.lotes.size }, { h: 'Queda en bodega de producción', n: 1, f: o => `${E.num(sv.stock(o.m.id))} ${esc(o.m.und)}` }], Object.values(cons).sort((a, b) => b.val - a.val))}</div>`;
  } else if (cur === 'pagar') {
    const des = {}; s.destajo.filter(d => !d.pagado).forEach(d => { const o = des[d.emp] = des[d.emp] || { e: d.emp, n: 0, pares: 0, v: 0, f: d.f }; o.n++; o.pares += d.pares; o.v += d.valor; if (d.f < o.f) o.f = d.f; });
    const cxp = sv.cxpDocs().filter(d => d.saldo > 0).sort((a, b) => a.venc.localeCompare(b.venc));
    body = E.kpis([{ l: 'Destajo pendiente', v: E.mshort(st.destajo), s: `${Object.keys(des).length} operarios`, c: 'hi' }, { l: 'Proveedores y gastos', v: E.mshort(st.cxp), s: `${cxp.length} documentos` }, { l: 'Vencido', v: E.mshort(sum(cxp.filter(d => d.venc < hoy), d => d.saldo)), s: 'ya pasó la fecha', c: cxp.some(d => d.venc < hoy) ? 'bad' : '' }, { l: 'Total por pagar', v: E.mshort(st.destajo + st.cxp), s: 'destajo más cuentas' }])
      + `<div class="sec"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px"><h3 style="font-size:19px">Destajo por empleado</h3>${E.chip('nomina')}</div>${E.table([{ h: 'Empleado', f: o => `<b>${esc(empN(o.e))}</b>` }, { h: 'Tareas', n: 1, k: 'n' }, { h: 'Pares', n: 1, f: o => E.int(o.pares) }, { h: 'Desde', f: o => E.fdate(o.f) }, { h: 'Valor', n: 1, f: o => `<b>${money(o.v)}</b>` }, { h: '', f: o => `<button type="button" class="btn sm" data-act="em-ver" data-id="${o.e}">Detalle</button>` }], Object.values(des).sort((a, b) => b.v - a.v), { empty: 'No hay destajo pendiente.' })}</div>`
      + `<div class="sec"><h3>Compras y gastos a crédito</h3>${E.table([{ h: 'Documento', f: d => lk('doc-ver', d.id) }, { h: 'Proveedor', f: d => esc(sv.ter(d.prov).nombre) + (/^GA-/.test(d.id) ? ` <span class="mut">· ${esc(d.cat)}</span>` : '') }, { h: 'Vence', f: d => `<span style="${d.venc < hoy ? 'color:var(--bad)' : ''}">${E.fdate(d.venc)}</span>` }, { h: 'Saldo', n: 1, f: d => `<b>${money(d.saldo)}</b>` }, { h: '', f: d => `<button type="button" class="btn sm pri" data-act="abono" data-id="${d.id}">Pagar</button>` }], cxp, { empty: 'No hay cuentas por pagar.' })}</div>`;
  } else {
    body = al.map(([c, t, x, go]) => `<div class="alert"><span class="tag ${c}">${esc(t)}</span><span>${esc(x)}</span>${E.chip(go)}</div>`).join('') || '<div class="empty">Todo en orden.</div>';
  }
  v.innerHTML = E.head('igerencial')
    + E.kpis([
      { l: 'Pares terminados', v: E.int(st.terminados), s: `${st.curvasTerm} curvas en 30 días`, c: 'hi' },
      { l: 'Pares vendidos', v: E.int(st.paresVend), s: 'últimos 30 días' },
      { l: 'Ciclo de producción', v: lead ? lead.toFixed(1).replace('.', ',') + ' d' : '—', s: 'de la planeación a bodega' },
      { l: 'Cumplimiento de tiempos', v: pct(cumpl), s: 'estimado frente a real', c: cumpl && cumpl < .7 ? 'bad' : '' },
      { l: 'Días de inventario', v: diasInv.toFixed(0), s: 'al ritmo de venta actual' }])
    + `<div class="sec pan"><h3>Se terminaron ${E.int(st.terminados)} pares y se vendieron ${E.int(st.paresVend)} en 30 días</h3>${lg([['var(--s1)', 'Terminados'], ['var(--s2)', 'Vendidos']])}<div class="fig chart" id="ch-prod"><svg role="img" aria-label="Pares terminados y vendidos por día"></svg></div></div>`
    + `<div class="row"><div class="pan"><h3>Dónde está la producción</h3>${E.hbars(s.locs.filter(l => byArea[l.n]).map(l => ({ l: l.n, v: byArea[l.n], t: byArea[l.n] + ' pares' })))}</div><div class="pan"><h3>Lo que más se vende, 30 días</h3>${E.hbars(top(byRef, x => x + ' pares'))}</div></div>`
    + `<div class="sec">${tabs}${body}</div>`;
  E.colChart(v.querySelector('#ch-prod'), term, { fmt: x => E.int(x), ca: 'var(--s1)', cb: 'var(--s2)', na: 'Terminados', nb: 'Vendidos' });
};

/* ================= FINANCIEROS ================= */
const finMes = f => { const d = E.addDays(f.slice(0, 8) + '01', 0); return E.addDays(d, -1); };
E.acts.fper = b => {
  const hoy = E.today(), k = b.dataset.k;
  const d = k === 'abierto' ? sv.periodoAbierto() : k === 'mes' ? hoy.slice(0, 8) + '01' : k === 'ant' ? finMes(hoy).slice(0, 8) + '01' : k === '30' ? sv.desde(30) : hoy.slice(0, 5) + '01-01';
  E.ui.fdes = d < E.S.cfg.inicio ? E.S.cfg.inicio : d; E.ui.fhas = k === 'ant' ? finMes(hoy) : hoy; E.ui.fk = k; E.refresh();
};
E.acts['ctb-close'] = () => {
  const s = E.S, hoy = E.today(), ab = sv.periodoAbierto(), fm = finMes(hoy), def = fm >= ab ? fm : hoy;
  if (ab > hoy) return E.modal({ title: 'Cerrar contabilidad', ok: '', body: `<p class="md">La contabilidad ya está cerrada hasta hoy (${s.cortes[s.cortes.length - 1].id}). El próximo periodo empieza el ${E.flong(ab)}.</p>` });
  const box = h => { const r = sv.resultados(ab, h); return `<div class="pl"><span>Ingresos</span><b>${money(r.ingresos)}</b></div><div class="pl"><span>Costos</span><b>${money(-r.costos - r.varProd)}</b></div><div class="pl"><span>Gastos y nómina administrativa</span><b>${money(-(r.gastos + r.nomAdm))}</b></div><div class="pl"><span>Otros ingresos y egresos</span><b>${money(r.otrosIng - r.otrosEgr)}</b></div><div class="pl tot"><span>Utilidad que pasa al patrimonio</span><b>${money(r.utilidad)}</b></div>`; };
  E.modal({
    title: 'Cerrar contabilidad', ok: 'Cerrar periodo',
    body: `<p class="md">El periodo abierto empieza el <b>${E.flong(ab)}</b>. Al cerrar, la utilidad del periodo se suma a las utilidades acumuladas del patrimonio y el siguiente periodo arranca en cero.</p>${E.fld('ctb-h', 'Fecha de corte', E.inp('ctb-h', `type="date" min="${ab}" max="${hoy}" value="${def}"`))}<div id="ctb-p">${box(def)}</div>${s.cortes.length ? `<p class="note">Último cierre: ${s.cortes[s.cortes.length - 1].id}, al ${E.fdate(s.cortes[s.cortes.length - 1].hasta)}.</p>` : ''}`,
    onOpen: f => { const i = f.querySelector('#ctb-h'); i.addEventListener('change', () => { if (i.value >= ab) f.querySelector('#ctb-p').innerHTML = box(i.value); }); },
    onOk: f => { sv.cerrarPeriodo({ hasta: E.v(f, 'ctb-h') }); E.ui.fdes = sv.periodoAbierto() > hoy ? hoy : sv.periodoAbierto(); E.ui.fhas = hoy; E.ui.fk = 'abierto'; }
  });
};
E.mods.ifinanciero = v => {
  const s = E.S, st = sv.stats(), hoy = E.today(), dd = days(30), ab = sv.periodoAbierto();
  const des = E.ui.fdes || (ab > hoy ? hoy : ab), has = E.ui.fhas || hoy, fk = E.ui.fdes ? E.ui.fk : 'abierto';
  const r = sv.resultados(des, has), en = x => x.f >= des && x.f <= has;
  const real = m => m.doc !== 'SI' && !/^TR-/.test(m.doc);
  const flujo = dd.map(f => ({ x: E.fdate(f), lbl: E.fdate(f), a: sum(s.movs.filter(m => m.f === f && m.tipo === 'ingreso' && real(m)), m => m.v), b: sum(s.movs.filter(m => m.f === f && m.tipo === 'egreso' && real(m)), m => m.v) }));
  const ent = sum(flujo, d => d.a), sal = sum(flujo, d => d.b);
  const cxpC = sum(s.compras, c => c.saldo), cxpG = sum(s.gastos, g => g.saldo || 0);
  const act = st.caja + st.bancos + st.transito + st.cxc + st.mpValor + st.wipValor + st.ptValor, pas = cxpC + cxpG + st.destajo + st.iva, pat = act - pas;
  const cerr = sum(s.cortes, c => c.utilidad), abierto = sv.resultados(ab, hoy).utilidad, dif = pat - s.cfg.capital - cerr - abierto;
  const pl = (l, x, c = '') => `<div class="pl ${c}"><span>${l}</span><b>${money(x)}</b></div>`;
  const marg = r.ingresos ? r.utilidad / r.ingresos : 0;
  const byCli = {}, byRef = {}, byG = {};
  s.ventas.filter(en).forEach(x => { const n = sv.ter(x.cli).nombre; byCli[n] = (byCli[n] || 0) + x.sub; x.items.forEach(i => { byRef[i.ref] = byRef[i.ref] || { v: 0, c: 0 }; byRef[i.ref].v += i.cant * i.precio; }); });
  s.ventas.filter(en).forEach(x => { const tot = sum(x.items, i => i.cant * i.precio) || 1; x.items.forEach(i => { byRef[i.ref].c += x.costo * (i.cant * i.precio) / tot; }); });
  s.gastos.filter(en).forEach(g => { const k = `${g.serv} ${g.cat}`; byG[k] = (byG[k] || 0) + g.valor; });
  const perBtn = (k, l) => `<button type="button" class="btn sm ${fk === k ? 'pri' : ''}" data-act="fper" data-k="${k}">${l}</button>`;
  v.innerHTML = E.head('ifinanciero', E.btn('ctb-close', 'Cerrar contabilidad', 'pri'))
    + `<div class="pan per"><div class="acts">${perBtn('abierto', 'Periodo abierto')}${perBtn('mes', 'Este mes')}${perBtn('ant', 'Mes anterior')}${perBtn('30', 'Últimos 30 días')}${perBtn('anio', 'Este año')}</div><div class="g2">${E.fld('f-des', 'Desde', E.inp('f-des', `type="date" value="${des}" max="${hoy}"`))}${E.fld('f-has', 'Fecha de corte', E.inp('f-has', `type="date" value="${has}" max="${hoy}"`))}</div></div>`
    + E.kpis([
      { l: 'Utilidad del periodo', v: E.mshort(r.utilidad), s: `${pct(marg)} de los ingresos`, c: r.utilidad < 0 ? 'bad' : 'hi' },
      { l: 'Ingresos', v: E.mshort(r.ingresos), s: `${E.int(r.pares)} pares, sin IVA` },
      { l: 'Margen bruto', v: pct(r.ingresos ? r.bruta / r.ingresos : 0), s: `utilidad bruta ${E.mshort(r.bruta)}` },
      { l: 'Patrimonio hoy', v: E.mshort(pat), s: `activos ${E.mshort(act)} − pasivos ${E.mshort(pas)}` },
      { l: 'Periodo abierto desde', v: E.fdate(ab), s: s.cortes.length ? `${s.cortes.length} ${s.cortes.length === 1 ? 'cierre contable' : 'cierres contables'}` : 'sin cierres todavía' }])
    + `<div class="row"><div class="pan"><h3>Estado de resultados · ${E.fdate(des)} a ${E.fdate(has)}</h3>${pl('Ingresos por ventas', r.ingresos)}${pl('Costo de ventas (insumos + destajo)', -r.costos, 'sub')}${pl('Variaciones de producción (novedades y costo real)', -r.varProd, 'sub')}${pl('Utilidad bruta', r.bruta, 'tot')}${pl('Gastos operacionales', -r.gastos, 'sub')}${pl('Nómina de salario fijo', -r.nomAdm, 'sub')}${pl('Otros ingresos', r.otrosIng, 'sub')}${pl('Otros egresos', -r.otrosEgr, 'sub')}${pl('Utilidad del periodo', r.utilidad, 'tot')}<p class="note" style="margin-top:8px">IVA generado en el periodo: ${money(r.iva)}, queda como pasivo hasta que se declare. Otros ingresos y egresos son entradas o salidas manuales de caja, diferencias de arqueo y material perdido sin lote.</p></div>
      <div class="pan"><h3>Balance a hoy</h3>${pl('Cajas', st.caja)}${pl('Bancos', st.bancos)}${st.transito ? pl('Dinero en camino, por aceptar', st.transito) : ''}${pl('Cuentas por cobrar', st.cxc)}${pl('Insumos en bodegas', st.mpValor)}${pl('Producto en proceso', st.wipValor)}${pl('Producto terminado', st.ptValor)}${pl('Activos', act, 'tot')}${pl('Proveedores', cxpC, 'sub')}${pl('Gastos a crédito', cxpG, 'sub')}${pl('Destajo por pagar', st.destajo, 'sub')}${pl('IVA generado por pagar', st.iva, 'sub')}${pl('Pasivos', pas, 'tot')}${pl('Patrimonio', pat, 'tot')}</div></div>`
    + `<div class="row"><div class="pan"><h3>De la utilidad al patrimonio</h3>${pl('Capital inicial', s.cfg.capital)}${pl('Utilidades de periodos cerrados', cerr)}${pl(`Utilidad del periodo abierto (desde ${E.fdate(ab)})`, abierto)}${pl('Ajustes de inventario y revaluación por costo promedio', dif, 'sub')}${pl('Patrimonio', pat, 'tot')}<p class="note" style="margin-top:8px">El patrimonio de hoy se explica con el capital, las utilidades cerradas y la del periodo abierto. La línea de ajustes recoge los conteos físicos y los cambios de costo promedio de los insumos.</p></div>
      <div class="pan"><h3>Cierres contables</h3>${E.table([{ h: 'Cierre', f: c => lk('doc-ver', c.id) }, { h: 'Periodo', f: c => `${E.fdate(c.desde)} a ${E.fdate(c.hasta)}` }, { h: 'Ingresos', n: 1, f: c => E.mshort(c.ingresos) }, { h: 'Utilidad', n: 1, f: c => `<b>${money(c.utilidad)}</b>` }], s.cortes.slice().reverse(), { empty: 'Aún no se ha cerrado ningún periodo.', cls: '' })}</div></div>`
    + `<div class="row"><div class="pan"><h3>Ingresos por cliente</h3>${E.hbars(top(byCli, E.mshort))}</div><div class="pan"><h3>Gastos por rubro</h3>${E.hbars(top(byG, E.mshort, 8))}</div></div>`
    + `<div class="sec"><h3>Ingresos y costos por referencia</h3>${E.table([{ h: 'Referencia', f: ([k]) => `<b>${esc(k)}</b> <span class="mut">${esc(sv.ref(k).nombre)}</span>` }, { h: 'Ingresos', n: 1, f: ([, o]) => money(o.v) }, { h: 'Costo', n: 1, f: ([, o]) => money(o.c) }, { h: 'Utilidad bruta', n: 1, f: ([, o]) => `<b>${money(o.v - o.c)}</b>` }, { h: 'Margen', f: ([, o]) => `${E.bar((o.v - o.c) / o.v * 100, 'ok')}<small class="mut">${pct((o.v - o.c) / o.v)}</small>` }], Object.entries(byRef).sort((a, b) => b[1].v - a[1].v), { empty: 'Sin ventas en el periodo.' })}</div>`
    + `<div class="sec pan"><h3>Entraron ${E.mshort(ent)} y salieron ${E.mshort(sal)} en 30 días</h3>${lg([['var(--s1)', 'Entradas'], ['var(--s2)', 'Salidas']])}<div class="fig chart" id="ch-flujo"><svg role="img" aria-label="Flujo de caja diario"></svg></div><p class="note">Cajas y bancos juntos, sin traslados entre cuentas.</p></div>`;
  const ch = (id, k) => v.querySelector('#' + id).addEventListener('change', e => { if (!e.target.value) return; E.ui.fdes = E.ui.fdes || des; E.ui.fhas = E.ui.fhas || has; E.ui[k] = e.target.value; E.ui.fk = ''; E.refresh(); });
  ch('f-des', 'fdes'); ch('f-has', 'fhas');
  E.colChart(v.querySelector('#ch-flujo'), flujo, { fmt: E.mshort, ca: 'var(--s1)', cb: 'var(--s2)', na: 'Entradas', nb: 'Salidas' });
};
}
