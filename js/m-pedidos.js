/* Pedidos de clientes: lo que el cliente pide por curvas, lo que ya hay en bodega, lo que se produce para él y lo que se le despacha.
   Une Ventas con Producción e Inventario: el pedido aparta pares, manda a planear lo que falta y se cumple al facturar. */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const refN = id => (sv.ref(id) || {}).nombre || id;
const terN = id => (sv.ter(id) || {}).nombre || id;
const sum = (a, f) => a.reduce((x, y) => x + (f ? f(y) : y), 0);
const cuando = f => { const d = E.diff(E.today(), f); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d > 1 ? `en ${d} días` : d === -1 ? 'ayer' : `hace ${-d} días`; };
const cerrarVentanas = () => document.querySelectorAll('#modal-root .ov').forEach(o => o.remove());

/* avance de un pedido en una sola barra: entregado, listo en bodega, en producción y sin planear */
E.pedidoBarra = (p, c) => {
  const tot = p.pares || 1, ent = c ? c.ent : sum(p.items, i => i.ent);
  const seg = (v, cls) => v > 0 ? `<i class="${cls}" style="width:${(v / tot * 100).toFixed(2)}%"></i>` : '';
  const txt = c ? `${ent} entregados, ${c.listo} listos en bodega, ${c.prod} en producción, ${c.falta} sin planear` : `${ent} de ${p.pares} entregados`;
  return `<span class="pbar" role="img" aria-label="${txt}" title="${txt}">${seg(ent, 'ent')}${c ? seg(c.listo, 'lis') + seg(c.prod, 'pro') + seg(c.falta, 'fal') : ''}</span>`;
};
const LEYENDA = '<p class="pleg"><span><i class="ent"></i>Entregado</span><span><i class="lis"></i>Listo en bodega</span><span><i class="pro"></i>En producción</span><span><i class="fal"></i>Sin planear</span></p>';
const avanceTxt = (p, c) => c ? (c.listo >= c.pend ? `${c.pend} pares listos para despachar` : c.falta ? `faltan ${c.falta} por planear` : `${c.prod} pares en producción`) : `${sum(p.items, i => i.ent)} de ${p.pares} entregados`;
const tagEstado = st => `<span class="tag ${st.c}">${esc(st.t)}</span>`;

/* qué botón resuelve cada pedido */
const accion = (p, c, st) => st.k === 'listo' || (c && c.listo > 0 && st.k === 'vencido') ? E.btn('pd-fac', 'Facturar', 'sm pri', `data-id="${p.id}"`)
  : c && c.falta > 0 ? E.btn('pd-plan', 'Planear', 'sm pri', `data-id="${p.id}"`) : '';

/* ================= PESTAÑA EN VENTAS ================= */
E.pedidosTab = () => {
  const s = E.S, cov = sv.cobertura(), hoy = E.today();
  const ab = s.pedidos.filter(p => p.estado === 'abierto').sort((a, b) => a.entrega.localeCompare(b.entrega));
  const otros = s.pedidos.filter(p => p.estado !== 'abierto').slice().reverse().slice(0, 15);
  const est = p => sv.pedidoEstado(p, cov[p.id]);
  const listos = ab.filter(p => est(p).k === 'listo').length, venc = ab.filter(p => p.entrega < hoy).length, falta = sum(ab, p => cov[p.id].falta);
  const cols = [
    { h: 'Pedido', f: p => `<button type="button" class="lk" data-act="pd-ver" data-id="${esc(p.id)}">${esc(p.id)}</button><br><span class="mut">${E.fdate(p.f)}</span>` },
    { h: 'Cliente', f: p => `${esc(terN(p.cli))}${p.suc ? `<br><span class="mut">${esc(p.suc)}</span>` : ''}` },
    { h: 'Entrega', f: p => `${E.fdate(p.entrega)}<br><span class="mut">${p.estado === 'abierto' ? cuando(p.entrega) : p.fin ? 'cerrado ' + E.fdate(p.fin) : ''}</span>` },
    { h: 'Pares', n: 1, k: 'pares' },
    { h: 'Avance', f: p => `${E.pedidoBarra(p, cov[p.id])}<small class="mut">${avanceTxt(p, cov[p.id])}</small>` },
    { h: 'Estado', f: p => tagEstado(est(p)) },
    { h: '', f: p => `<span class="acts">${p.estado === 'abierto' ? accion(p, cov[p.id], est(p)) : ''}<button type="button" class="btn sm" data-act="pd-ver" data-id="${esc(p.id)}">Ver</button></span>` }];
  return `<p class="md" style="margin:0 0 12px">Lo que los clientes piden por curvas. El sistema <b>aparta lo que ya hay en bodega</b>, te dice qué falta producir y, cuando está listo, lo factura en un clic.</p>
    <div class="pstats"><div><b>${ab.length}</b><span>pedidos abiertos</span></div><div class="${listos ? 'ok' : ''}"><b>${listos}</b><span>listos para despachar</span></div><div class="${falta ? 'warn' : ''}"><b>${E.int(falta)}</b><span>pares por planear</span></div><div class="${venc ? 'bad' : ''}"><b>${venc}</b><span>entregas vencidas</span></div></div>
    ${LEYENDA}
    ${ab.length ? E.table(cols, ab) : `<div class="empty">No hay pedidos abiertos. Cuando un cliente pida, regístralo aquí: el sistema aparta lo que hay en bodega y te dice qué producir.<br><br><span class="acts" style="justify-content:center">${E.btn('pd-new', 'Nuevo pedido', 'pri')}${s.pedidos.length ? '' : E.btn('pd-demo', 'Ver un ejemplo', '', 'title="Carga dos pedidos de ejemplo: uno que ya está en bodega y otro que hay que producir"')}</span></div>`}
    ${otros.length ? `<h3 class="sub-h">Cumplidos y cerrados</h3>${E.table(cols, otros)}` : ''}`;
};

/* ================= PESTAÑA EN PRODUCCIÓN ================= */
E.pedidosPorPlanear = () => { const cov = sv.cobertura(); return E.S.pedidos.filter(p => p.estado === 'abierto' && cov[p.id] && cov[p.id].falta > 0).sort((a, b) => a.entrega.localeCompare(b.entrega)); };
E.pedidosProd = () => {
  const s = E.S, cov = sv.cobertura();
  const ab = s.pedidos.filter(p => p.estado === 'abierto' && (cov[p.id].falta > 0 || cov[p.id].prod > 0)).sort((a, b) => a.entrega.localeCompare(b.entrega));
  const cols = [
    { h: 'Pedido', f: p => `<button type="button" class="lk" data-act="pd-ver" data-id="${esc(p.id)}">${esc(p.id)}</button>` },
    { h: 'Cliente', f: p => esc(terN(p.cli)) },
    { h: 'Entrega', f: p => `${E.fdate(p.entrega)}<br><span class="mut" style="${p.entrega < E.today() ? 'color:var(--bad)' : ''}">${cuando(p.entrega)}</span>` },
    { h: 'Avance', f: p => `${E.pedidoBarra(p, cov[p.id])}<small class="mut">${cov[p.id].prod ? `${cov[p.id].prod} pares ya en producción` : 'nada en producción todavía'}</small>` },
    { h: 'Falta mandar a producir', f: p => { const cv = sv.pedidoCurvas(p.id); return cv.length ? cv.map(c => `<div class="pp-r"><span><b>${c.combs.length} curva${c.combs.length > 1 ? 's' : ''}</b> de ${esc(c.ref)} <span class="mut">${esc(refN(c.ref))}</span> · ${c.faltan} pares</span>${E.btn('pd-plan', 'Planear', 'sm pri', `data-id="${esc(p.id)}" data-ref="${esc(c.ref)}"`)}</div>`).join('') : '<span class="tag ok">Todo planeado</span>'; } },
    { h: '', f: p => `<button type="button" class="btn sm" data-act="pd-ver" data-id="${esc(p.id)}">Ver</button>` }];
  return `<p class="md" style="margin:0 0 12px">Lo que los clientes pidieron y la bodega no alcanza a cubrir. Al planear desde aquí, <b>los lotes quedan marcados con el cliente</b> y el pedido sabe cuándo está listo para despachar.</p>
    ${LEYENDA}${ab.length ? E.table(cols, ab) : '<div class="empty">Ningún pedido necesita producción: lo que piden los clientes ya está en bodega o en proceso.</div>'}`;
};

/* ================= NUEVO PEDIDO ================= */
E.acts['pd-new'] = b => {
  if (E.faltaProd('Nuevo pedido de cliente', 'Para registrar pedidos')) return;
  const s = E.S, clis = s.terceros.filter(t => t.tipo === 'cliente' && t.id !== 'C05'), hoy = E.today();
  if (!clis.length) { E.falta('Nuevo pedido de cliente', 'Primero crea el cliente que hace el pedido.', [['ter-ed', 'Nuevo cliente', 'data-tipo="cliente"']]); return; }
  const cli0 = (b && b.dataset && b.dataset.cli) || (clis[0] || {}).id;
  const sucSel = (cli, val) => { const t = sv.ter(cli); return E.sel('pd-s', [['', 'Sede principal'], ...((t && t.sucs) || []).map(x => [x.n, `${x.n} · ${x.ciudad}`])], val || ''); };
  const block = () => {
    const p = s.plantillas[0], r = sv.ref(p.ref);
    return `<div class="pan" data-pblk style="display:grid;gap:10px;padding:12px"><div class="g2"><label class="fld"><span>Referencia</span>${E.sel('', s.refs.filter(x => sv.plRef(x.id)).map(x => [x.id, `${x.id} · ${x.nombre}`]), r.id, 'data-k="ref" class="inp"')}</label><label class="fld"><span>Combinación</span><select data-k="comb" class="inp">${p.combs.map(c => `<option>${esc(c)}</option>`).join('')}</select></label><label class="fld"><span>Curvas</span><input data-k="cv" class="inp" type="number" min="0" max="30" value="1" inputmode="numeric"></label><label class="fld"><span>Precio por par</span><input data-k="pre" class="inp" type="number" min="0" value="${r.precio}"></label></div><div class="pz-row"><div class="pz" data-zap aria-hidden="true"></div><div class="curva" data-cur></div></div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><span class="note">Cambia las curvas o escribe los pares de cada talla.</span><button type="button" class="btn sm" data-rmb>Quitar referencia</button></div></div>`;
  };
  E.modal({
    title: 'Nuevo pedido de cliente', wide: true, ok: 'Registrar pedido',
    body: `<p class="note">El pedido no descuenta la bodega: <b>aparta</b> lo que hay y lo que falta se manda a producir. Se descuenta al facturarlo.</p>
      <div class="g2">${E.fld('pd-c', 'Cliente', E.sel('pd-c', clis.map(t => [t.id, t.nombre]), cli0))}<label class="fld" for="pd-s"><span>Sucursal del cliente</span><span id="pd-sw">${sucSel(cli0)}</span></label>${E.fld('pd-e', 'Fecha de entrega prometida', E.inp('pd-e', `type="date" min="${hoy}" value="${E.addDays(hoy, 10)}"`))}</div>
      <div id="pd-blks" style="display:grid;gap:10px">${block()}</div><button type="button" class="btn sm" id="pd-add">+ Otra referencia</button>
      ${E.fld('pd-n', 'Nota para producción y despacho (opcional)', E.inp('pd-n', 'placeholder="Ej. Empacar por sucursal"'))}
      <div class="sumline" id="pd-sum"></div><div class="cupo" id="pd-prom" role="status"></div><div class="cupo" id="pd-cupo" role="status"></div>`,
    onOpen: form => {
      const ap = sv.apartado();
      const fillCv = blk => { const p = sv.plRef(blk.querySelector('[data-k=ref]').value), n = Math.max(0, +blk.querySelector('[data-k=cv]').value || 0); blk.querySelectorAll('[data-t]').forEach(i => { i.value = (p.curva[i.dataset.t] || 0) * n; }); };
      const drawCur = blk => {
        const ref = blk.querySelector('[data-k=ref]').value, c = blk.querySelector('[data-k=comb]').value;
        blk.querySelector('[data-cur]').innerHTML = sv.tallas(ref).map(t => { const q = Math.max(0, sv.stockPT(ref, c, t) - (ap[sv.ptKey(ref, c, t)] || 0)); return `<label>${t}<input type="number" min="0" inputmode="numeric" data-t="${t}" value="0" aria-label="Talla ${t}"><small>hay ${q}</small></label>`; }).join('');
        fillCv(blk);
        const z = blk.querySelector('[data-zap]'); if (z && E.zapato) z.innerHTML = E.zapato(c);
      };
      const items = () => [...form.querySelectorAll('[data-pblk]')].flatMap(b2 => [...b2.querySelectorAll('[data-t]')].map(i => ({ ref: b2.querySelector('[data-k=ref]').value, comb: b2.querySelector('[data-k=comb]').value, talla: +i.dataset.t, cant: +i.value || 0, precio: +b2.querySelector('[data-k=pre]').value || 0 }))).filter(i => i.cant > 0);
      const sumar = () => {
        const it = items(), pares = sum(it, i => i.cant), val = sum(it, i => i.cant * i.precio), usado = {};
        const hay = sum(it, i => { const k = sv.ptKey(i.ref, i.comb, i.talla), libre = Math.max(0, sv.stockPT(i.ref, i.comb, i.talla) - (ap[k] || 0) - (usado[k] || 0)), x = Math.min(i.cant, libre); usado[k] = (usado[k] || 0) + x; return x; });
        form.querySelector('#pd-sum').innerHTML = `<span><b>${pares}</b> pares</span><span>Valor <b>${money(val)}</b> + IVA</span><span>Ya hay en bodega <b>${hay}</b></span><span>Por producir <b>${pares - hay}</b></span>`;
        /* semáforo de crédito: se revisa al recibir el pedido, antes de fabricar, no al facturar */
        const cr = sv.credito(E.v(form, 'pd-c'), val * (1 + s.cfg.iva / 100));
        form.querySelector('#pd-cupo').className = 'cupo ' + cr.k;
        form.querySelector('#pd-cupo').innerHTML = `<i aria-hidden="true"></i><div><b>${esc(cr.t)}</b><span>${esc(cr.d)}</span></div>`;
        /* promesa de entrega: qué fecha puede cumplir la planta de verdad */
        const pm = form.querySelector('#pd-prom'), ent = E.v(form, 'pd-e');
        if (!pares) { pm.className = 'cupo'; pm.innerHTML = ''; return; }
        const pr = sv.promesa(pares - hay), justa = !pr.bodega && ent && ent < pr.fecha;
        pm.className = 'cupo prom ' + (justa ? 'warn' : 'ok');
        pm.innerHTML = pr.bodega
          ? `<i aria-hidden="true"></i><div><b>Todo está en bodega: se puede despachar hoy mismo</b><span>No hay que producir nada para este pedido.</span></div>`
          : `<i aria-hidden="true"></i><div><b>${justa ? `La fecha prometida queda muy justa: Jobbott calcula el ${E.flong(pr.fecha).replace(/ de \d{4}$/, "")}` : `Se alcanza a entregar: Jobbott calcula que queda listo el ${E.flong(pr.fecha).replace(/ de \d{4}$/, "")}`}</b><span>La planta termina unos ${Math.round(pr.ritmo)} pares al día y tiene ${pr.cola} pares delante; una curva tarda unos ${pr.lead} días en pasar por todas las áreas.</span></div>${justa ? `<button type="button" class="btn sm" data-prom="${pr.fecha}">Usar ${E.fdate(pr.fecha)}</button>` : ''}`;
      };
      form.addEventListener('click', e => { const b = e.target.closest('[data-prom]'); if (!b) return; form.querySelector('#pd-e').value = b.dataset.prom; sumar(); });
      form.querySelectorAll('[data-pblk]').forEach(drawCur);
      form.querySelector('#pd-add').addEventListener('click', () => { form.querySelector('#pd-blks').insertAdjacentHTML('beforeend', block()); drawCur(form.querySelector('[data-pblk]:last-child')); sumar(); });
      form.addEventListener('change', e => {
        const blk = e.target.closest('[data-pblk]');
        if (e.target.id === 'pd-c') form.querySelector('#pd-sw').innerHTML = sucSel(e.target.value);
        if (blk && e.target.dataset.k === 'ref') { const r = sv.ref(e.target.value); blk.querySelector('[data-k=comb]').innerHTML = sv.combs(r.id).map(c => `<option>${esc(c)}</option>`).join(''); blk.querySelector('[data-k=pre]').value = r.precio; drawCur(blk); }
        if (blk && e.target.dataset.k === 'comb') drawCur(blk);
        sumar();
      });
      form.addEventListener('input', e => { const blk = e.target.closest('[data-pblk]'); if (blk && e.target.dataset.k === 'cv') fillCv(blk); sumar(); });
      form.addEventListener('click', e => { const x = e.target.closest('[data-rmb]'); if (x && form.querySelectorAll('[data-pblk]').length > 1) { x.closest('[data-pblk]').remove(); sumar(); } });
      sumar();
      form._items = items;
    },
    onOk: form => {
      const id = sv.pedidoNuevo({ cli: E.v(form, 'pd-c'), suc: E.v(form, 'pd-s'), entrega: E.v(form, 'pd-e'), items: form._items(), nota: E.v(form, 'pd-n') });
      setTimeout(() => E.acts['pd-ver']({ dataset: { id } }), 60);
    }
  });
};

/* ================= DETALLE DEL PEDIDO ================= */
E.acts['pd-ver'] = b => {
  const p = sv.pedido(b.dataset.id);
  if (!p) return;
  const t = sv.ter(p.cli) || {}, abierto = p.estado === 'abierto', cov = abierto ? sv.cobertura()[p.id] : null, st = sv.pedidoEstado(p, cov);
  const its = cov ? cov.items : p.items.map(i => ({ ...i, listo: 0, prod: 0, falta: 0 }));
  const grupos = Object.values(its.reduce((o, i) => { const k = i.ref + '|' + i.comb; (o[k] = o[k] || { ref: i.ref, comb: i.comb, precio: i.precio, it: [] }).it.push(i); return o; }, {}));
  const filas = [['Pidió', 'cant', ''], ['Entregado', 'ent', 'r-ent'], ['Listo en bodega', 'listo', 'r-lis'], ['En producción', 'prod', 'r-pro'], ['Falta planear', 'falta', 'r-fal']].filter(r => abierto || r[1] === 'cant' || r[1] === 'ent');
  const matriz = g => {
    const ts = [...new Set(g.it.map(i => i.talla))].sort((a, b) => a - b), v = (k, tl) => sum(g.it.filter(i => i.talla === tl), i => i[k] || 0);
    return `<div class="pgr"><div class="pgr-h">${E.zapato ? `<span class="pgr-z" aria-hidden="true">${E.zapato(g.comb)}</span>` : ''}<b>${esc(g.ref)}</b> <span class="mut">${esc(refN(g.ref))}</span>${E.comb(g.comb, true)}<span class="mut">${money(g.precio)} por par</span></div>
      <div class="scroll"><table class="t mtx"><thead><tr><th>Talla</th>${ts.map(x => `<th class="n">${x}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${filas.map(([l, k, c]) => `<tr class="${c}"><th scope="row">${l}</th>${ts.map(x => { const q = v(k, x); return `<td class="n">${q || '<span class="mut">·</span>'}</td>`; }).join('')}<td class="n"><b>${sum(ts, x => v(k, x))}</b></td></tr>`).join('')}</tbody></table></div></div>`;
  };
  const plan = cov && cov.falta > 0 ? sv.pedidoCurvas(p.id) : [];
  const resumen = c => Object.entries(c.combs.reduce((o, x) => { o[x] = (o[x] || 0) + 1; return o; }, {})).map(([cb, n]) => `<span class="pp-c">${n} ×${E.comb(cb, true)}</span>`).join('');
  E.modal({
    title: `Pedido ${p.id}`, ok: '', wide: true,
    body: `<div class="doc"><header><div><p class="note">${esc(E.S.cfg.empresa)} · pedido de cliente</p><h4>Pedido ${esc(p.id)}</h4><p class="note">Recibido el ${E.flong(p.f)}</p></div><div style="text-align:right"><b>${esc(t.nombre || '')}</b><p class="note">${esc(p.suc || t.ciudad || '')}</p>${tagEstado(st)}</div></header>
      <div class="sumline"><span>Entrega <b>${E.fdate(p.entrega)}</b> <span class="mut">${abierto ? cuando(p.entrega) : ''}</span></span><span><b>${p.pares}</b> pares</span><span>Valor <b>${money(p.total)}</b> + IVA</span>${cov ? `<span>Por entregar <b>${cov.pend}</b></span>` : ''}${cov && cov.falta + cov.prod > 0 ? (pr => `<span>Jobbott estima <b>${E.fdate(pr.fecha)}</b> <span class="mut">${pr.fecha > p.entrega ? 'después de lo prometido' : 'a tiempo'}</span></span>`)(sv.promesa(cov.falta + cov.prod, p.id)) : ''}</div>
      <div>${E.pedidoBarra(p, cov)}${cov ? LEYENDA : ''}</div>
      ${grupos.map(matriz).join('')}
      ${plan.length ? `<div class="pplan"><p class="hk">Para cubrir lo que falta</p>${plan.map(c => `<div class="pp-r"><span><b>${c.combs.length} curva${c.combs.length > 1 ? 's' : ''} de ${esc(c.ref)}</b> · ${c.pares} pares${c.sobran ? ` <span class="mut">(sobran ${c.sobran}, quedan en bodega)</span>` : ''}${resumen(c)}</span>${E.btn('pd-plan', 'Planear', 'sm pri', `data-id="${esc(p.id)}" data-ref="${esc(c.ref)}"`)}</div>`).join('')}</div>` : ''}
      ${p.nota ? `<p class="note"><b>Nota:</b> ${esc(p.nota)}</p>` : ''}
      ${abierto ? `<div class="acts" style="justify-content:flex-end">${E.btn('pd-cerrar', sum(p.items, i => i.ent) ? 'Cerrar con lo entregado' : 'Anular pedido', 'ghost', `data-id="${esc(p.id)}"`)}${cov.listo > 0 ? E.btn('pd-fac', `Facturar ${cov.listo} pares listos`, 'pri', `data-id="${esc(p.id)}"`) : ''}</div>` : ''}
      ${E.hilo ? E.hilo(p.id) : ''}</div>`
  });
};

/* dos pedidos de ejemplo para ver el flujo completo: uno que ya está en bodega y otro que hay que producir */
E.acts['pd-demo'] = () => {
  const s = E.S, f = E.today(), clis = s.terceros.filter(t => t.tipo === 'cliente' && t.id !== 'C05');
  const curvaDe = (p, comb, n) => Object.entries(p.curva).map(([tl, q]) => ({ ref: p.ref, comb, talla: +tl, cant: q * n, precio: (sv.ref(p.ref) || {}).precio || 0 }));
  const op = s.plantillas.flatMap(p => p.combs.map(c => ({ p, c, n: sv.tallas(p.ref).reduce((a, t) => a + sv.stockPT(p.ref, c, t), 0) }))).sort((a, b) => b.n - a.n);
  if (!op.length || !clis.length) return;
  const suc = c => ((c.sucs || [])[0] || {}).n || '', a = op[0], z = op[op.length - 1];
  sv.pedidoNuevo({ cli: clis[0].id, suc: suc(clis[0]), entrega: E.addDays(f, 7), items: curvaDe(a.p, a.c, 1), nota: 'Pedido de ejemplo: ya hay pares en bodega', f });
  if (z !== a) { const c2 = clis[1] || clis[0]; sv.pedidoNuevo({ cli: c2.id, suc: suc(c2), entrega: E.addDays(f, 14), items: curvaDe(z.p, z.c, 3), nota: 'Pedido de ejemplo: hay que producirlo', f }); }
  E.refresh();
};

/* planear lo que falta: abre la planeación con las curvas ya puestas */
E.acts['pd-plan'] = b => {
  const id = b.dataset.id, cv = sv.pedidoCurvas(id), c = cv.find(x => x.ref === b.dataset.ref) || cv[0];
  if (!c) return E.acts['pd-ver']({ dataset: { id } });
  cerrarVentanas();
  E.acts['pl-new']({ dataset: { pl: c.pl, combs: c.combs.join('|'), pedido: id } });
};
/* facturar lo listo: abre la venta con el cliente y los pares del pedido */
E.acts['pd-fac'] = b => { cerrarVentanas(); E.acts['fv-new']({ dataset: { pedido: b.dataset.id } }); };
E.acts['pd-cerrar'] = b => {
  const p = sv.pedido(b.dataset.id); if (!p) return;
  const ent = sum(p.items, i => i.ent);
  cerrarVentanas();
  E.confirm(ent ? `Cerrar el pedido ${p.id}` : `Anular el pedido ${p.id}`,
    ent ? `Se cierra con <b>${ent} de ${p.pares}</b> pares entregados; lo que falta ya no se despacha. Si hay curvas en producción para este pedido, siguen y quedan en bodega para la venta.` : 'El pedido se anula. Si hay curvas en producción para este pedido, siguen y quedan en bodega para la venta.',
    ent ? 'Cerrar pedido' : 'Anular pedido', () => sv.pedidoCerrar(p.id));
};
}
