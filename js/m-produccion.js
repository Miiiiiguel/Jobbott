/* Producción: planeación por curvas, vales con QR, tablero por área, escaneo y novedades */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const mini = cur => `<div class="mini">${Object.entries(cur).map(([t, q]) => `<span>${t}·${q}</span>`).join('')}</div>`;
E.miniCurva = mini;
const refN = id => (sv.ref(id) || {}).nombre || id;
const num = id => '#' + String(id).split('#')[1];
const empN = id => (sv.emp(id) || {}).nombre || '';
const hace = ts => { const m = E.mins(ts, E.now()); return m < 1 ? 'ahora' : 'hace ' + E.fdur(m); };
const hhmm = ts => ts ? ts.slice(11) : '';
E.ruta = l => `<ol class="ruta">${l.act.map((a, i) => { const st = sv.estadoLote(l), c = i < l.paso ? 'ok' : i === l.paso && !l.fin ? (st.abierto ? 'on' : 'cur') : ''; return `<li class="${c}"><span>${esc(sv.loc(a.loc).n)}</span></li>`; }).join('')}</ol>`;
const avance = l => l.fin ? 100 : l.paso / l.act.length * 100;
const opsDe = loc => { const o = E.S.empleados.filter(e => e.loc === loc && e.activo !== false); return o.length ? o : E.S.empleados.filter(e => e.activo !== false && e.pago === 'destajo'); };

/* ================= MÓDULO ================= */
E.mods.produccion = v => {
  const s = E.S, st = sv.stats(), hoy = E.today(), d30 = sv.desde(30);
  const fin30 = s.lotes.flatMap(l => l.hist.filter(h => h.fin && h.fin.slice(0, 10) > d30 && sv.loc(h.loc).modo === 'doble'));
  const estT = fin30.reduce((a, h) => a + (h.est || 0), 0), realT = fin30.reduce((a, h) => a + Math.max(1, E.minsHab(h.ini, h.fin)), 0);
  const scansHoy = s.lotes.reduce((a, l) => a + l.hist.filter(h => (h.ini || '').startsWith(hoy) || (h.fin || '').startsWith(hoy)).length, 0);
  const porPlanear = E.pedidosPorPlanear ? E.pedidosPorPlanear().length : 0;
  const [tabs, cur] = E.tabs('prd', [['tab', 'Tablero por área'], ['ruta', 'Ruta de cada lote'], ['plan', 'Planeaciones'], ['ped', `Para pedidos${porPlanear ? ' · ' + porPlanear : ''}`], ['esc', 'Escaneos y novedades']], 'tab');
  const activos = s.lotes.filter(l => !l.fin);
  let body = '';
  if (cur === 'tab') {
    const locs = s.locs.filter(l => s.lineas.some(ln => ln.areas.includes(l.id)));
    const cols = locs.map(loc => {
      const ls = activos.filter(l => sv.estadoLote(l).loc.id === loc.id).sort((a, b) => (sv.estadoLote(b).abierto ? 1 : 0) - (sv.estadoLote(a).abierto ? 1 : 0) || a.ts.localeCompare(b.ts));
      return `<section class="col"><header><b>${esc(loc.n)}</b><span>${ls.length ? ls.reduce((a, l) => a + l.pares, 0) + ' pares' : ''}</span></header><p class="note" style="margin:-6px 4px 0">${loc.modo === 'doble' ? 'Escanea al iniciar y al terminar' : 'Un escaneo: inicia y finaliza'}</p>
        ${ls.map(l => { const e = sv.estadoLote(l), on = !!e.abierto; return `<div class="card lote${on ? ' on' : ''}"><div class="cr"><button type="button" class="lk" data-act="lote-ver" data-id="${esc(l.id)}">${esc(num(l.id))}</button><span class="tag ${on ? 'warn' : ''}">${on ? 'En proceso' : 'En espera'}</span></div>
          <div><b>${esc(l.ref)}</b> <span class="mut">${esc(refN(l.ref))}</span></div>${E.comb(l.comb, true)}${l.pedido && sv.pedido(l.pedido) ? `<button type="button" class="pdt" data-act="pd-ver" data-id="${esc(l.pedido)}" title="Lote del pedido ${esc(l.pedido)}">${E.icon('ventas', 13)}<span>${esc(sv.ter(sv.pedido(l.pedido).cli).nombre)}</span></button>` : ''}
          <div class="cr"><span class="mut">${on ? `desde ${hhmm(e.abierto.ini)} · ${esc(empN(e.abierto.emp).split(' ')[0])}` : `llegó ${hace(e.llegada)}`}</span><b>${l.pares} p</b></div>
          <span class="prog" title="Paso ${l.paso + 1} de ${l.act.length}"><i style="width:${avance(l)}%"></i></span>
          <button type="button" class="btn sm ${on ? 'pri' : ''}" data-act="esc" data-id="${esc(l.id)}">${on ? 'Escanear fin' : loc.modo === 'doble' ? 'Escanear inicio' : 'Escanear'}</button></div>`; }).join('') || '<div class="empty">Sin lotes</div>'}</section>`;
    }).join('');
    body = `<div class="scroll"><div class="kb areas" style="--n:${locs.length}">${cols}</div></div><p class="note" style="margin-top:8px">Cada tarjeta es una curva con su vale. Desliza para ver todas las áreas, en el orden en que pasa el zapato.</p>`;
  } else if (cur === 'ruta') {
    const locs = s.locs.filter(l => activos.some(x => x.act.some(a => a.loc === l.id)));
    const cell = (l, loc) => {
      const i = l.act.findIndex(a => a.loc === loc.id);
      if (i < 0) return '<td class="c"><span class="dot no" title="No pasa por aquí"></span></td>';
      const h = l.hist.find(x => x.loc === loc.id);
      if (i < l.paso) return `<td class="c" title="${esc(loc.n)}: ${esc(E.fts(h.fin))}${loc.modo === 'doble' ? ' · ' + E.fdur(E.minsHab(h.ini, h.fin)) + ' de jornada' : ''}"><span class="dot ok"></span><small>${esc(hhmm(h.fin))}</small></td>`;
      if (i === l.paso) return `<td class="c"><span class="dot ${h && !h.fin ? 'on' : 'cur'}"></span><small>${h && !h.fin ? 'en proceso' : 'en espera'}</small></td>`;
      return '<td class="c"><span class="dot"></span></td>';
    };
    body = activos.length ? `<div class="scroll"><table class="t rt"><thead><tr><th>Lote</th><th>Referencia</th>${locs.map(l => `<th class="c">${esc(l.n)}</th>`).join('')}</tr></thead><tbody>${activos.sort((a, b) => b.paso / b.act.length - a.paso / a.act.length).map(l => `<tr><td><button type="button" class="lk" data-act="lote-ver" data-id="${esc(l.id)}">${esc(l.id)}</button></td><td><b>${esc(l.ref)}</b><br>${E.comb(l.comb, true)}</td>${locs.map(loc => cell(l, loc)).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="note" style="margin-top:8px"><span class="dot ok"></span> pasó, con la hora del escaneo final · <span class="dot on"></span> en proceso · <span class="dot cur"></span> en espera · <span class="dot"></span> le falta · <span class="dot no"></span> su plantilla no pasa por esa área</p>` : '<div class="empty">No hay lotes en producción. Planea una referencia.</div>';
  } else if (cur === 'plan') {
    body = E.table([
      { h: 'Planeación', f: p => `<button type="button" class="lk" data-act="pl-ver" data-id="${p.id}">${p.id}</button>` }, { h: 'Fecha', f: p => E.fts(p.ts) },
      { h: 'Referencia', f: p => `<b>${esc(p.ref)}</b><br><span class="mut">${esc(refN(p.ref))}</span>${p.pedido ? `<br><button type="button" class="lk" data-act="pd-ver" data-id="${esc(p.pedido)}">Pedido ${esc(p.pedido)}</button>` : ''}` },
      { h: 'Curvas', n: 1, f: p => p.lotes.length }, { h: 'Pares', n: 1, k: 'pares' },
      { h: 'Combinaciones', f: p => [...new Set(p.combs)].map(c => E.comb(c, true)).join('<br>') },
      { h: 'Avance', f: p => { const ls = p.lotes.map(sv.lote), t = ls.filter(l => l.fin).length, a = ls.reduce((x, l) => x + avance(l), 0) / ls.length; return `${E.bar(a, t === ls.length ? 'ok' : 'gold')}<small class="mut">${t} de ${ls.length} en bodega</small>`; } },
      { h: 'Insumos', n: 1, f: p => E.mshort(p.cmp) },
      { h: '', f: p => `<span class="acts"><button type="button" class="btn sm" data-act="vales" data-id="${p.id}">Vales</button><button type="button" class="btn sm" data-act="pl-ver" data-id="${p.id}">Detalle</button></span>` }], s.planes.slice().reverse().slice(0, 60), { empty: 'Aún no hay planeaciones.' });
  } else if (cur === 'ped') {
    body = E.pedidosProd ? E.pedidosProd() : '';
  } else {
    const ev = [];
    s.lotes.forEach(l => l.hist.forEach(h => {
      const loc = sv.loc(h.loc);
      if (loc.modo === 'doble') ev.push({ ts: h.ini, l, loc, t: 'Inicio', emp: h.emp });
      if (h.fin) ev.push({ ts: h.fin, l, loc, t: loc.modo === 'doble' ? 'Fin' : 'Escaneo único', emp: h.empFin || h.emp, dur: loc.modo === 'doble' ? E.minsHab(h.ini, h.fin) : null, est: h.est, val: h.val });
    }));
    ev.sort((a, b) => b.ts.localeCompare(a.ts));
    body = `<div class="row" style="margin-top:0"><div class="pan" style="grid-column:1/-1"><h3>Últimos escaneos</h3>${E.table([
      { h: 'Hora', f: x => E.fts(x.ts) }, { h: 'Lote', f: x => `<button type="button" class="lk" data-act="lote-ver" data-id="${esc(x.l.id)}">${esc(x.l.id)}</button>` }, { h: 'Área', f: x => esc(x.loc.n) },
      { h: 'Evento', f: x => `<span class="tag ${x.t === 'Inicio' ? 'warn' : 'ok'}">${x.t}</span>` }, { h: 'Operario', f: x => esc(empN(x.emp)) },
      { h: 'Tiempo', n: 1, f: x => x.dur != null ? `${E.fdur(x.dur)} <span class="mut">/ ${E.fdur(x.est)}</span>` : '' }, { h: 'Destajo', n: 1, f: x => x.val ? money(x.val) : '' }], ev.slice(0, 80))}</div></div>
      <div class="sec"><div class="cr" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><h3 style="font-size:19px">Novedades de material</h3>${E.btn('rep-new', 'Reportar novedad')}</div>${E.table([
      { h: 'Fecha', f: n => E.fdate(n.f) }, { h: 'Envío', f: n => E.lkDoc ? E.lkDoc(n.id) : `<b>${esc(n.id)}</b>` }, { h: 'Lote', f: n => n.lote ? `<button type="button" class="lk" data-act="lote-ver" data-id="${esc(n.lote)}">${esc(num(n.lote))}</button>` : '' },
      { h: 'Área', f: n => esc(sv.loc(n.loc).n) }, { h: 'Insumo', f: n => esc(sv.mp(n.mp).nombre) }, { h: 'Cantidad', n: 1, f: n => `${E.num(n.cant)} ${esc(sv.mp(n.mp).und)}` }, { h: 'Motivo', k: 'motivo' }], s.novedades.slice().reverse(), { empty: 'Sin novedades: nadie ha reportado material perdido o dañado.' })}</div>`;
  }
  v.innerHTML = E.head('produccion', E.btn('pl-new', 'Planear producción', 'pri') + E.btn('esc', 'Escanear vale') + E.btn('rep-new', 'Novedad de material'))
    + E.kpis([
      { l: 'Curvas en producción', v: E.int(st.wipN), s: `${E.int(st.wipPares)} pares · ${st.enProceso} en proceso ahora`, c: 'hi' },
      { l: 'Escaneos hoy', v: E.int(scansHoy), s: 'inicios y finales en las áreas' },
      { l: 'Terminadas, 30 días', v: E.int(st.curvasTerm), s: `${E.int(st.terminados)} pares a bodega` },
      { l: 'Cumplimiento de tiempos', v: realT ? Math.round(estT / realT * 100) + '%' : '—', s: 'estimado frente a real, áreas de dos escaneos', c: realT && estT / realT < .7 ? 'bad' : '' },
      { l: 'Destajo por pagar', v: E.mshort(st.destajo), s: 'se liquida en Nómina' }])
    + `<div class="sec">${tabs}${body}</div>`;
};

/* ================= PLANEAR ================= */
E.acts['pl-new'] = b => {
  if (E.faltaProd('Planear producción', 'Para planear producción')) return;
  const s = E.S, ds = (b && b.dataset) || {}, p0 = sv.pl(ds.pl || '') || s.plantillas[0], hoy = E.today();
  /* desde un pedido llegan las curvas que lo cubren, ya repartidas por combinación */
  const pre = ds.combs ? ds.combs.split('|').filter(c => p0.combs.includes(c)) : null, pd = ds.pedido ? sv.pedido(ds.pedido) : null;
  const falta = pd ? (sv.cobertura()[pd.id] || { items: [] }).items.filter(i => i.ref === p0.ref).reduce((a, i) => a + i.falta, 0) : 0;
  E.modal({
    title: pd ? `Planear para el pedido ${pd.id}` : 'Planear producción', wide: true, ok: 'Mandar a producir',
    body: `${pd ? `<p class="pdnota">${E.icon('ventas', 16)}<span>Pedido <b>${esc(pd.id)}</b> de ${esc(sv.ter(pd.cli).nombre)}, entrega el ${E.fdate(pd.entrega)}: faltan <b>${falta}</b> pares de ${esc(p0.ref)}. Ya quedaron puestas las curvas que los cubren; los lotes quedan marcados para este cliente.</span></p>` : ''}<div class="g2">${E.fld('pn-p', 'Referencia a producir', E.sel('pn-p', s.plantillas.map(p => [p.id, `${p.ref} · ${refN(p.ref)}`]), p0.id))}${E.fld('pn-f', 'Fecha de la planeación', E.inp('pn-f', `type="date" value="${hoy}" max="${hoy}"`))}${E.fld('pn-n', 'Cantidad de curvas', E.inp('pn-n', `type="number" min="1" max="30" value="${pre && pre.length ? pre.length : p0.curvas}"`))}</div>
      <div id="pn-info" class="sumline"></div>
      <div><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:8px"><b>Combinación de cada curva</b><label class="fld" style="min-width:240px"><span>Poner la misma en todas</span><select id="pn-all"></select></label></div><div id="pn-cur" class="curvas"></div></div>
      <div id="pn-req"></div><div id="pn-act"></div><div class="sumline" id="pn-sum"></div>`,
    onOpen: form => {
      const P = () => sv.pl(E.v(form, 'pn-p'));
      const combs = () => [...form.querySelectorAll('[data-cv]')].map(x => x.value);
      const err = m => { form.querySelector('.err').textContent = m || ''; };
      let first = true;
      const drawCurvas = keep => {
        const p = P(), n = Math.max(1, Math.min(30, E.nv(form, 'pn-n') || 1)), prev = keep ? combs() : first && pre ? pre : [];
        first = false;
        form.querySelector('#pn-all').innerHTML = `<option value="">Elegir…</option>` + p.combs.map(c => `<option>${esc(c)}</option>`).join('');
        form.querySelector('#pn-cur').innerHTML = Array.from({ length: n }, (_, i) => `<label class="cv"><span>Curva ${i + 1}</span><select data-cv aria-label="Combinación de la curva ${i + 1}">${p.combs.map(c => `<option ${c === (prev[i] || p.combs[i % p.combs.length]) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><i class="sw">${E.comb(prev[i] || p.combs[i % p.combs.length], true)}</i></label>`).join('');
        draw();
      };
      const draw = () => {
        const p = P(), cs = combs(), ln = sv.linea(p.linea), pc = sv.paresCurva(p), req = sv.requerido(p, cs);
        form.querySelectorAll('.cv').forEach(l => { l.querySelector('.sw').innerHTML = E.comb(l.querySelector('select').value, true); });
        form.querySelector('#pn-info').innerHTML = `<span>Línea <b>${esc(ln ? ln.nombre : '')}</b></span><span>Curva ${mini(p.curva)}</span><span><b>${pc}</b> pares por curva</span><span><b>${p.act.length}</b> áreas</span>`;
        const def = req.filter(x => !x.ok);
        form.querySelector('#pn-req').innerHTML = `<b>Insumos requeridos</b> <span class="note">frente a la bodega de producción</span>` + E.table([
          { h: 'Insumo', f: x => `<b>${esc(x.n)}</b><br><span class="mut">${x.locs.map(l => esc(sv.loc(l).n)).join(', ')}</span>` },
          { h: 'Requerido', n: 1, f: x => `${E.num(x.req)} ${esc(x.und)}` }, { h: 'Existente', n: 1, f: x => E.num(x.ex) },
          { h: 'Abastece', f: x => x.ok ? '<span class="tag ok">Sí</span>' : '<span class="tag bad">No</span>' },
          { h: 'Sobrante', n: 1, f: x => x.ok ? E.num(x.sobra) : '<b style="color:var(--bad)">¡En déficit!</b>' },
          { h: 'Por comprar', n: 1, f: x => x.comprar ? `${E.num(x.comprar)}${x.pi ? ` <button type="button" class="btn sm" data-prod="${x.pi.id}" data-q="${Math.ceil((x.req - x.ex) / x.pi.cant - 1e-9)}">Producir</button>` : ''}` : '' }], req)
          + (def.length ? `<div class="sumline" style="margin-top:8px;align-items:center"><span style="color:var(--bad)"><b>${def.length}</b> insumo${def.length > 1 ? 's' : ''} en déficit: no alcanza para mandar a producir.</span>${def.some(x => x.prov) ? '<button type="button" class="btn sm pri" id="pn-buy">Comprar lo que falta</button>' : ''}</div>` : '');
        const sched = []; let acc = 0, total = 0;
        p.act.forEach(a => { const ops = Math.max(1, s.empleados.filter(e => e.loc === a.loc).length), d = a.min * cs.length / ops; sched.push({ a, x: acc, d }); total = Math.max(total, acc + d); acc += a.min; });
        form.querySelector('#pn-act').innerHTML = `<b>Cronograma estimado de actividades</b><div class="gantt" style="margin-top:8px">${sched.map(r => `<span>${esc(sv.loc(r.a.loc).n)}</span><span class="tr"><i style="left:${(r.x / total * 100).toFixed(2)}%;width:${Math.max(1.5, r.d / total * 100).toFixed(2)}%"></i></span><b>${E.fdur(r.a.min)} <span class="mut">por curva</span></b>`).join('')}</div><p class="note" style="margin-top:6px">Las ${cs.length} curvas salen de emplantillado en unas ${E.fdur(total)} de trabajo si no hay otras curvas en cola. Las áreas con más operarios trabajan varias curvas a la vez.</p>`;
        const cmp = req.reduce((a, x) => a + x.costo, 0), cmo = sv.moPar(p) * pc * cs.length, pares = pc * cs.length;
        form.querySelector('#pn-sum').innerHTML = `<span><b>${cs.length}</b> curvas · <b>${pares}</b> pares</span><span>Insumos <b>${money(cmp)}</b></span><span>Destajo <b>${money(cmo)}</b></span><span>Por par <b>${money((cmp + cmo) / pares)}</b></span>`;
        form.querySelector('button[type=submit]').disabled = def.length > 0;
      };
      form.querySelector('#pn-p').addEventListener('change', () => { form.querySelector('#pn-n').value = P().curvas; drawCurvas(false); });
      form.querySelector('#pn-n').addEventListener('input', () => drawCurvas(true));
      form.querySelector('#pn-all').addEventListener('change', e => { if (!e.target.value) return; form.querySelectorAll('[data-cv]').forEach(x => { x.value = e.target.value; }); draw(); });
      form.addEventListener('change', e => { if (e.target.dataset.cv !== undefined) draw(); });
      form.addEventListener('click', e => {
        const t = e.target;
        try {
          if (t.id === 'pn-buy') { const ids = sv.comprarFaltante(sv.requerido(P(), combs()).filter(x => x.prov), null, P().id); err(''); draw(); form.querySelector('#pn-req').insertAdjacentHTML('afterbegin', `<p class="note" style="color:var(--ok);font-weight:600">Listo: ${ids.join(', ')} a crédito. Los insumos ya están en la bodega de producción.</p>`); }
          if (t.dataset.prod) { sv.producirInsumo(t.dataset.prod, +t.dataset.q); err(''); draw(); }
        } catch (x) { err(x.message); }
      });
      drawCurvas(false);
      form._get = () => ({ pl: E.v(form, 'pn-p'), combs: combs(), f: E.v(form, 'pn-f') });
    },
    onOk: form => {
      const g = form._get();
      if (!g.f || g.f > E.today()) throw Error('La fecha no puede ser futura.');
      const ped = pd && pd.estado === 'abierto' && pd.items.some(i => i.ref === (sv.pl(g.pl) || {}).ref) ? pd.id : null;
      const id = sv.planear({ pl: g.pl, combs: g.combs, ts: g.f === E.today() ? E.now() : E.tsAt(g.f, 7 * 60 + 30), jefe: 'E16', pedido: ped });
      setTimeout(() => E.acts['pl-ok']({ dataset: { id } }), 60);
    }
  });
};

E.acts['pl-ok'] = b => {
  const p = sv.plan(b.dataset.id), ls = p.lotes.map(sv.lote);
  E.modal({
    title: 'Planeación exitosa', ok: '', wide: true,
    body: `<div class="ok-hero">${E.icon('produccion', 30)}<div><h3>${p.lotes.length} curvas de ${esc(refN(p.ref))} van a producción</h3><p class="note">${p.id} · ${E.fts(p.ts)} · los insumos ya salieron de la bodega de producción hacia cada área.</p></div></div>
      ${E.table([{ h: 'Tarea', f: l => `<b>${esc(l.id)}</b>` }, { h: 'Combinación', f: l => E.comb(l.comb) }, { h: 'Pares', n: 1, k: 'pares' }, { h: 'Primera área', f: l => esc(sv.loc(l.act[0].loc).n) }], ls)}
      <div class="acts" style="justify-content:flex-end"><button type="button" class="btn" data-go="produccion">Ver tablero</button><button type="button" class="btn pri" data-act="vales" data-id="${p.id}">Imprimir vales</button></div>`
  });
};

/* ================= VALES CON QR ================= */
const vale = (l, p) => `<article class="vale"><header><div><small>${esc(E.S.cfg.empresa)}</small><h4>Vale de producción</h4><p>${esc(p ? p.id : l.plan)} · ${E.fts(l.ts)}</p></div>${E.qr(l.id, 128)}</header>
  <div class="vid">${esc(l.id)}</div>
  <dl><dt>Referencia</dt><dd><b>${esc(l.ref)}</b> · ${esc(refN(l.ref))}</dd><dt>Combinación</dt><dd>${E.comb(l.comb)}</dd><dt>Curva</dt><dd>${mini(l.curva)}</dd><dt>Pares</dt><dd><b>${l.pares}</b></dd></dl>
  <ol>${l.act.map((a, i) => { const loc = sv.loc(a.loc); return `<li><b>${i + 1}</b>${esc(loc.n)}<em>${loc.modo === 'doble' ? 'inicio y fin' : '1 escaneo'}</em></li>`; }).join('')}</ol>
  <footer>Escanea este código al recibir y al entregar en cada área.</footer></article>`;
E.acts.vales = b => {
  const p = sv.plan(b.dataset.id), ls = p ? p.lotes.map(sv.lote) : [sv.lote(b.dataset.id)];
  E.modal({
    title: p ? `Vales de ${p.id}` : `Vale ${ls[0].id}`, ok: '', wide: true,
    body: `<div class="acts noprint" style="justify-content:space-between;align-items:center"><span class="note">${ls.length} vale${ls.length > 1 ? 's' : ''}, uno por curva. Cada QR lleva el consecutivo de su tarea.</span><button type="button" class="btn pri" data-print>Imprimir vales</button></div><div class="vales">${ls.map(l => vale(l, p)).join('')}</div>`,
    onOpen: form => form.querySelector('[data-print]').addEventListener('click', () => {
      document.body.classList.add('printing');
      const off = () => { document.body.classList.remove('printing'); removeEventListener('afterprint', off); };
      addEventListener('afterprint', off);
      try { window.print(); } catch (e) { off(); }
      setTimeout(off, 1500);
    })
  });
};

/* ================= ESCANEAR ================= */
E.acts.esc = b => {
  const s = E.S, act = s.lotes.filter(l => !l.fin), id0 = (b && b.dataset && b.dataset.id) || '', emp0 = (b && b.dataset && b.dataset.emp) || (E.current() === 'planta' ? E.pref.operario : '');
  let stream = null;
  E.modal({
    title: 'Escanear vale', wide: true, ok: 'Registrar escaneo', guard: false,
    body: `<div class="scan"><div class="scanbox" id="sc-box">${E.icon('produccion', 34)}<span>QR</span></div><div style="display:grid;gap:8px">${E.fld('sc-id', 'Código del vale', `<input id="sc-id" name="sc-id" list="sc-l" value="${esc(id0)}" autocomplete="off" placeholder="${esc(s.cfg.prefijo)}…#" spellcheck="false">`)}<datalist id="sc-l">${act.map(l => `<option value="${esc(l.id)}">${esc(refN(l.ref))} · ${esc(l.comb)} · ${esc(sv.estadoLote(l).loc.n)}</option>`).join('')}</datalist>
      <p class="note">En la planta, el operario escanea el QR del vale con el celular. Aquí puedes escribir o elegir el consecutivo${'BarcodeDetector' in window ? ', o <button type="button" class="btn sm" id="sc-cam">usar la cámara</button>' : ''}.</p></div></div><div id="sc-info"></div>`,
    onOpen: (form, w) => {
      const draw = () => {
        const l = sv.lote(E.v(form, 'sc-id').trim().toUpperCase()), box = form.querySelector('#sc-info'), sub = form.querySelector('button[type=submit]');
        if (!l) { box.innerHTML = E.v(form, 'sc-id').trim() ? '<p class="note">Ese código no corresponde a ningún vale.</p>' : ''; sub.disabled = true; sub.textContent = 'Registrar escaneo'; return; }
        const st = sv.estadoLote(l);
        form.querySelector('#sc-box').innerHTML = E.qr(l.id, 96);
        if (st.fin) { box.innerHTML = `<div class="sumline"><span><b>${esc(l.id)}</b> ya está terminado</span><span>Entró a bodega el ${E.fts(l.tsFin)}</span></div>`; sub.disabled = true; return; }
        const loc = st.loc, ops = opsDe(loc.id), inicio = loc.modo === 'doble' && !st.abierto, cons = l.req.filter(x => x.loc === loc.id), bod = sv.bodLoc(loc.id);
        const servs = sv.serviciosArea(l.pl, loc.id), ultimo = l.paso === l.act.length - 1;
        box.innerHTML = `<div class="pan" style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>${esc(l.ref)}</b> ${esc(refN(l.ref))} · <b>${l.pares}</b> pares<br>${E.comb(l.comb)}</div>${mini(l.curva)}</div>${E.ruta(l)}</div>
          <div class="g2" style="margin-top:12px"><div class="kpi"><span class="kl">Área actual</span><b class="kv" style="font-size:22px">${esc(loc.n)}</b><span class="ks">${st.abierto ? `En proceso desde ${E.fts(st.abierto.ini)}` : `Llegó ${hace(st.llegada)}`}</span></div>
          ${E.fld('sc-e', 'Operario que escanea', E.sel('sc-e', ops.map(e => [e.id, e.nombre]), emp0 && ops.some(e => e.id === emp0) ? emp0 : st.abierto ? st.abierto.emp : ops[0] && ops[0].id))}</div>
          <div class="pan" style="margin-top:12px"><b>${inicio ? 'Al marcar el inicio' : st.abierto ? 'Al marcar el fin' : 'Este escaneo inicia y finaliza el área'}</b><ul class="conseq">${inicio ? `<li>${E.chip('centros')} Queda registrada la hora de inicio y el operario. El fin se marca con un segundo escaneo.</li>` : `
            ${cons.length ? `<li>${E.chip('inventario')} Se descuentan de la ${esc(sv.bod(bod).toLowerCase())}: ${cons.map(c => { const m = sv.mp(c.mp), ok = sv.stock(c.mp, bod) >= c.cant - 1e-9; return `<span class="${ok ? '' : 'bad'}">${E.num(c.cant)} ${esc(m.und)} de ${esc(m.nombre)}${ok ? '' : ' (no alcanza)'}</span>`; }).join(', ')}.</li>` : ''}
            ${servs.length ? `<li>${E.chip('nomina')} Destajo: ${servs.map(x => `${esc(x.id)} ${esc(x.n)} ${l.pares} × ${money(x.tarifa)} = <b>${money(l.pares * x.tarifa)}</b>`).join(', ')}.</li>` : `<li>${E.chip('nomina')} Esta área no tiene servicio al destajo.</li>`}
            <li>${ultimo ? `${E.chip('inventario')} Es la última área: los ${l.pares} pares entran a la bodega de producto terminado, talla por talla.` : `${E.chip('centros')} El lote pasa a <b>${esc(sv.loc(l.act[l.paso + 1].loc).n)}</b>.`}</li>`}</ul></div>`;
        sub.disabled = false;
        sub.textContent = inicio ? 'Marcar inicio' : st.abierto ? 'Marcar fin' : 'Iniciar y finalizar';
      };
      const inp = form.querySelector('#sc-id');
      inp.addEventListener('input', draw); inp.addEventListener('change', draw);
      const cam = form.querySelector('#sc-cam');
      if (cam) cam.addEventListener('click', async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          const vid = document.createElement('video'); vid.srcObject = stream; vid.playsInline = true; vid.muted = true; await vid.play();
          const box = form.querySelector('#sc-box'); box.innerHTML = ''; box.append(vid);
          const det = new BarcodeDetector({ formats: ['qr_code'] });
          const loop = async () => { if (!stream) return; try { const r = await det.detect(vid); if (r[0]) { inp.value = r[0].rawValue; stream.getTracks().forEach(t => t.stop()); stream = null; draw(); return; } } catch (e) { /* sigue intentando */ } requestAnimationFrame(loop); };
          loop();
        } catch (e) { form.querySelector('.err').textContent = 'La cámara no está disponible en esta ventana. Escribe o elige el código.'; }
      });
      new MutationObserver((m, o) => { if (!document.body.contains(w)) { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; o.disconnect(); } }).observe(document.querySelector('#modal-root'), { childList: true });
      draw();
    },
    onOk: form => { sv.escanear(E.v(form, 'sc-id'), { emp: E.v(form, 'sc-e') }); }
  });
};

/* ================= DETALLE DEL LOTE Y DE LA PLANEACIÓN ================= */
E.acts['lote-ver'] = b => {
  const l = sv.lote(b.dataset.id), st = sv.estadoLote(l), pc = l.pares;
  const rows = l.act.map((a, i) => ({ a, i, loc: sv.loc(a.loc), h: l.hist.find(x => x.loc === a.loc) }));
  E.modal({
    title: `Lote ${l.id}`, ok: '', wide: true,
    body: `<div class="doc"><header><div><h4>${esc(refN(l.ref))}</h4><p class="note">${esc(l.ref)} · ${esc(l.plan)} · planeado el ${E.fts(l.ts)}</p>${l.pedido && sv.pedido(l.pedido) ? `<p class="pdnota sm">${E.icon('ventas', 14)}<span>Lote del pedido <button type="button" class="lk" data-act="pd-ver" data-id="${esc(l.pedido)}">${esc(l.pedido)}</button> de <b>${esc(sv.ter(sv.pedido(l.pedido).cli).nombre)}</b>, entrega ${E.fdate(sv.pedido(l.pedido).entrega)}</span></p>` : ''}${E.comb(l.comb)}<div style="margin-top:8px">${mini(l.curva)}</div></div><div style="text-align:right">${E.qr(l.id, 96)}<br><span class="tag ${st.fin ? 'ok' : st.abierto ? 'warn' : ''}">${st.fin ? 'En bodega' : st.txt + ' · ' + esc(st.loc.n)}</span></div></header>
      ${E.ruta(l)}
      ${E.table([{ h: 'Área', f: r => `<b>${r.i + 1}. ${esc(r.loc.n)}</b>` }, { h: 'Inicio', f: r => r.h ? E.fts(r.h.ini) : '' }, { h: 'Fin', f: r => r.h && r.h.fin ? E.fts(r.h.fin) : r.i === l.paso && !l.fin ? '<span class="mut">pendiente</span>' : '' },
        { h: 'Operario', f: r => r.h ? esc(empN(r.h.empFin || r.h.emp)) : '' },
        { h: 'Real', n: 1, f: r => r.h && r.h.fin && r.loc.modo === 'doble' ? E.fdur(E.minsHab(r.h.ini, r.h.fin)) : r.h && r.h.fin ? '<span class="mut">1 escaneo</span>' : '' },
        { h: 'Estimado', n: 1, f: r => E.fdur(r.a.min) }, { h: 'Destajo', n: 1, f: r => r.h && r.h.val ? money(r.h.val) : '' }], rows, { cls: '' })}
      ${l.nov.length ? `<b>Novedades</b><ul class="conseq">${l.nov.map(n => `<li>${E.fdate(n.f)} ${esc(n.h)} · ${esc(n.txt)} (${E.lkDoc ? E.lkDoc(n.env) : esc(n.env)})</li>`).join('')}</ul>` : ''}
      <div class="sumline"><span>Insumos planeados <b>${money(l.cmp)}</b></span><span>Consumidos <b>${money(l.cons || 0)}</b></span><span>Destajo <b>${money(l.cmo)}</b></span><span>Costo por par hasta hoy <b>${money(((l.cons || 0) + l.cmo) / pc)}</b></span><span>Plantilla <b>${money(sv.costoPar(l.ref, l.comb))}</b></span>${l.fin && l.var != null ? `<span>Diferencia con el estándar <b style="color:var(--${l.var > 0 ? 'bad' : 'ok'})">${l.var > 0 ? '+' : ''}${money(l.var)}</b></span>` : ''}</div>
      ${st.fin ? (() => { const d = sv.dispLote(l), quedan = Object.values(d).reduce((a, q) => a + q, 0), vend = Object.values(sv.vendidoLote(l.id)).reduce((a, q) => a + q, 0), facts = E.S.ventas.filter(x => x.items.some(i => i.lote === l.id)); return `<div class="sumline"><span>De este lote quedan en bodega <b>${quedan}</b> pares${quedan ? ` (${Object.entries(d).filter(([, q]) => q).map(([t, q]) => `T${t}: ${q}`).join(', ')})` : ''}</span><span>Vendidos con su vale <b>${vend}</b>${facts.length ? ' en ' + facts.map(f => `<button type="button" class="chip g-com" data-act="doc-ver" data-id="${esc(f.id)}">${esc(f.id)}</button>`).join(' ') : ''}</span></div>`; })() : ''}
      <div class="acts" style="justify-content:flex-end">${st.fin ? (E.puede('ventas') && Object.values(sv.dispLote(l)).some(q => q > 0) ? `<button type="button" class="btn pri" data-act="vale-ven" data-id="${esc(l.id)}">Vender de este lote</button>` : '') : `<button type="button" class="btn" data-act="rep-new" data-lote="${esc(l.id)}">Novedad de material</button><button type="button" class="btn pri" data-act="esc" data-id="${esc(l.id)}">Escanear</button>`}<button type="button" class="btn" data-act="vales" data-id="${esc(l.id)}">Ver vale</button></div>${E.hilo ? E.hilo(l.id) : ''}</div>`
  });
};
E.acts['pl-ver'] = b => {
  const p = sv.plan(b.dataset.id), ls = p.lotes.map(sv.lote), req = {};
  ls.forEach(l => l.req.forEach(r => { const k = r.mp; const x = req[k] = req[k] || { mp: r.mp, q: 0, usado: 0 }; x.q += r.cant; if (l.hist.some(h => h.loc === r.loc && h.fin)) x.usado += r.cant; }));
  E.modal({
    title: `Planeación ${p.id}`, ok: '', wide: true,
    body: `<div class="doc"><header><div><h4>${esc(refN(p.ref))}</h4><p class="note">${esc(p.ref)} · ${E.fts(p.ts)} · ${p.jefe ? 'planeó ' + esc(empN(p.jefe)) : ''}</p>${p.pedido && sv.pedido(p.pedido) ? `<p class="pdnota sm">${E.icon('ventas', 14)}<span>Para el pedido <button type="button" class="lk" data-act="pd-ver" data-id="${esc(p.pedido)}">${esc(p.pedido)}</button> de <b>${esc(sv.ter(sv.pedido(p.pedido).cli).nombre)}</b></span></p>` : ''}</div><div style="text-align:right"><b>${p.lotes.length}</b> curvas · <b>${p.pares}</b> pares</div></header>
      ${E.table([{ h: 'Tarea', f: l => `<button type="button" class="lk" data-act="lote-ver" data-id="${esc(l.id)}">${esc(l.id)}</button>` }, { h: 'Combinación', f: l => E.comb(l.comb, true) }, { h: 'Va en', f: l => l.fin ? '<span class="tag ok">En bodega</span>' : esc(sv.estadoLote(l).loc.n) }, { h: 'Avance', f: l => E.bar(avance(l), l.fin ? 'ok' : 'gold') }], ls, { cls: '' })}
      <b>Insumo por producción</b>${E.table([{ h: 'Insumo', f: x => esc(sv.mp(x.mp).nombre) }, { h: 'Requerido', n: 1, f: x => `${E.num(x.q)} ${esc(sv.mp(x.mp).und)}` }, { h: 'Ya consumido', n: 1, f: x => E.num(x.usado) }, { h: 'Costo', n: 1, f: x => money(x.q * sv.mp(x.mp).costo) }], Object.values(req), { cls: '' })}
      <p class="ml"><span>Envíos a las áreas</span>${p.envios.map(e => `<button type="button" class="chip g-op" data-act="doc-ver" data-id="${e}">${e}</button>`).join('')}</p>
      <div class="acts" style="justify-content:flex-end"><button type="button" class="btn pri" data-act="vales" data-id="${p.id}">Imprimir vales</button></div>${E.hilo ? E.hilo(p.id) : ''}</div>`
  });
};

/* ================= NOVEDAD DE MATERIAL ================= */
E.acts['rep-new'] = b => {
  const s = E.S, act = s.lotes.filter(l => !l.fin), l0 = b && b.dataset && b.dataset.lote ? sv.lote(b.dataset.lote) : null;
  const areas = s.locs.filter(l => !l.bod && s.lineas.some(ln => ln.aut.some(a => a.loc === l.id)));
  if (!areas.length) { if (!E.faltaProd('Novedad de material', 'Para reponer material a un área', 2)) E.falta('Novedad de material', 'Ninguna área tiene insumos autorizados todavía. Se autorizan en la línea de producción («Insumos autorizados por área») o al poner insumos en una plantilla.', [['go:productos', 'Ir a Productos']]); return; }
  const okA = x => areas.some(y => y.id === x), cur0 = l0 && !l0.fin ? l0.act[l0.paso].loc : null;
  const a0 = cur0 && okA(cur0) ? cur0 : ((l0 && l0.act.map(a => a.loc).find(okA)) || areas[0].id);
  E.modal({
    title: 'Novedad de material', ok: 'Reponer desde la bodega',
    body: `<p class="note">Si un material se pierde, se daña o no alcanza, el área avisa al jefe de producción. Él repone desde la bodega de producción solo los insumos autorizados para esa área.</p>
      <div class="g2">${E.fld('rp-l', 'Lote (opcional)', E.sel('rp-l', [['', 'Sin lote'], ...act.map(l => [l.id, `${l.id} · ${l.ref}`])], l0 ? l0.id : ''))}${E.fld('rp-a', 'Área', E.sel('rp-a', areas.map(l => [l.id, l.n]), a0))}${E.fld('rp-m', 'Insumo autorizado', '<select id="rp-m" name="rp-m"></select>')}${E.fld('rp-c', 'Cantidad', E.inp('rp-c', 'type="number" min="0" step="0.01"'))}${E.fld('rp-r', 'Motivo', E.sel('rp-r', ['Material extraviado', 'Material dañado', 'Faltante en conteo', 'Error de corte']))}</div><p class="note" id="rp-s"></p>`,
    onOpen: form => {
      const fill = () => { const a = E.v(form, 'rp-a'), mps = [...new Set(s.lineas.flatMap(ln => ln.aut.filter(x => x.loc === a).map(x => x.mp)))]; form.querySelector('#rp-m').innerHTML = mps.map(m => `<option value="${m}">${esc(sv.mp(m).nombre)} (${esc(sv.mp(m).und)})</option>`).join(''); info(); };
      const info = () => { const a = E.v(form, 'rp-a'), m = E.v(form, 'rp-m'); if (!m) return; form.querySelector('#rp-s').textContent = `Bodega de producción: ${E.num(sv.stock(m))} ${sv.mp(m).und} · ${sv.bod(sv.bodLoc(a))}: ${E.num(sv.stock(m, sv.bodLoc(a)))}`; };
      form.querySelector('#rp-a').addEventListener('change', fill); form.querySelector('#rp-m').addEventListener('change', info); fill();
    },
    onOk: form => { sv.reponer({ loc: E.v(form, 'rp-a'), mp: E.v(form, 'rp-m'), cant: E.v(form, 'rp-c'), lote: E.v(form, 'rp-l'), motivo: E.v(form, 'rp-r') }); }
  });
};
}
