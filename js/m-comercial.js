/* Comercial: Ventas, Compras y Clientes y proveedores */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const estado = d => d.saldo <= 0 ? '<span class="tag ok">Pagada</span>' : d.venc < E.today() ? `<span class="tag bad">Vencida ${E.diff(d.venc, E.today())} d</span>` : `<span class="tag warn">Debe ${E.mshort(d.saldo)}</span>`;
const forma = d => `<span class="tag">${d.forma === 'credito' ? 'Crédito' : 'Contado'}</span>`;
const search = (key, ph) => `<div class="search"><input class="inp" id="q-${key}" type="search" placeholder="${ph}" value="${esc(E.ui['q' + key] || '')}" aria-label="${ph}"></div>`;
E.bindSearch = (v, key) => {
  const i = v.querySelector('#q-' + key); if (!i) return;
  i.addEventListener('input', () => { E.ui['q' + key] = i.value; clearTimeout(E._qt); E._qt = setTimeout(() => { E.refresh(); const n = document.querySelector('#q-' + key); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
};
const match = (key, txt) => { const q = (E.ui['q' + key] || '').toLowerCase().trim(); return !q || txt.toLowerCase().includes(q); };
const pagoFields = (form0 = 'contado') => `<div class="g2">${E.fld('pg-f', 'Forma de pago', E.sel('pg-f', [['contado', 'Contado'], ['credito', 'Crédito']], form0))}${E.fld('pg-c', 'Cuenta', E.sel('pg-c', sv.ctas(), E.miCaja ? E.miCaja() : 'caja'), 'pg-cf')}${E.fld('pg-p', 'Plazo en días', E.inp('pg-p', 'type="number" min="1" value="30"'), 'pg-pf')}</div>`;
const bindPago = (form, cb) => { const d = () => { const c = E.v(form, 'pg-f') === 'contado'; form.querySelector('.pg-cf').style.display = c ? '' : 'none'; form.querySelector('.pg-pf').style.display = c ? 'none' : ''; cb && cb(); }; form.querySelector('#pg-f').addEventListener('change', d); d(); };
const pago = form => ({ forma: E.v(form, 'pg-f'), cta: E.v(form, 'pg-c'), plazo: E.nv(form, 'pg-p') || 30 });

/* ================= VENTAS ================= */
E.mods.ventas = v => {
  const s = E.S, st = sv.stats(), d30 = sv.desde(30), v30 = s.ventas.filter(x => x.f > d30);
  const rows = s.ventas.slice().reverse().filter(x => match('ven', x.id + ' ' + sv.ter(x.cli).nombre + ' ' + (x.suc || '') + ' ' + (x.pedido || '')));
  const nped = s.pedidos.filter(p => p.estado === 'abierto').length;
  const [tabs, cur] = E.tabs('ven', [['fac', 'Facturas'], ['ped', `Pedidos de clientes${nped ? ' · ' + nped : ''}`], ...(E.catalogoTab ? [['cat', 'Catálogo']] : [])], 'fac');
  v.innerHTML = E.head('ventas', E.btn('fv-new', 'Nueva venta', 'pri') + E.btn('vale-ven', 'Vender por vale') + E.btn('pd-new', 'Nuevo pedido') + E.btn('fv-imp', 'Cargar ventas desde archivo'))
    + E.kpis([
      { l: 'Ventas, 30 días', v: E.mshort(st.ventas), s: 'antes de IVA', c: 'hi' },
      { l: 'Pares vendidos', v: E.int(st.paresVend), s: `${v30.length} facturas` },
      { l: 'Precio medio por par', v: E.mshort(st.paresVend ? st.ventas / st.paresVend : 0), s: 'sin IVA' },
      { l: 'Margen bruto', v: (st.ventas ? (st.ventas - st.costoVentas) / st.ventas * 100 : 0).toFixed(0) + '%', s: `costo ${E.mshort(st.costoVentas)}` },
      { l: 'Cargadas desde archivo', v: E.int(v30.filter(x => x.origen === 'archivo').length), s: 'sin digitar una por una' }])
    + `<div class="sec">${tabs}${cur === 'ped' && E.pedidosTab ? E.pedidosTab() : cur === 'cat' && E.catalogoTab ? E.catalogoTab() : `${search('ven', 'Buscar factura, cliente, sucursal o pedido')}${E.table([
      { h: 'Factura', f: x => `<b>${esc(x.id)}</b>` }, { h: 'Fecha', f: x => E.fdate(x.f) }, { h: 'Cliente', f: x => `${esc(sv.ter(x.cli).nombre)}${x.suc ? `<br><span class="mut">${esc(x.suc)}</span>` : ''}${x.pedido ? `<br><button type="button" class="lk" data-act="pd-ver" data-id="${esc(x.pedido)}">Pedido ${esc(x.pedido)}</button>` : ''}` },
      { h: 'Pares', n: 1, k: 'pares' }, { h: 'Total', n: 1, f: x => money(x.total) }, { h: 'Pago', f: forma }, { h: 'Estado', f: estado },
      { h: '', f: x => `<button type="button" class="btn sm" data-act="doc-ver" data-id="${x.id}">Ver</button>` }], rows.slice(0, 120), { empty: 'Ninguna factura coincide.' })}`}</div>`;
  E.bindSearch(v, 'ven');
};

const sucSel = (cli, val) => { const t = sv.ter(cli); return t && t.sucs && t.sucs.length ? E.sel('fv-s', [['', 'Sede principal'], ...t.sucs.map(x => [x.n, `${x.n} · ${x.ciudad}`])], val) : E.sel('fv-s', [['', 'Sede principal']], ''); };
E.acts['fv-new'] = b => {
  if (E.faltaProd('Nueva venta', 'Para vender')) return;
  const s = E.S, clis = s.terceros.filter(t => t.tipo === 'cliente');
  if (!clis.length) { E.falta('Nueva venta', 'Primero crea el cliente a quien le vendes.', [['ter-ed', 'Nuevo cliente', 'data-tipo="cliente"']]); return; }
  /* si viene de un pedido, se carga lo que está listo en bodega para ese pedido */
  const pd = b && b.dataset && b.dataset.pedido ? sv.pedido(b.dataset.pedido) : null, cov = pd ? sv.cobertura()[pd.id] : null;
  const ap = sv.apartado(pd ? pd.id : null);
  const grupos = cov ? Object.values(cov.items.filter(i => i.listo > 0).reduce((o, i) => { const k = i.ref + '|' + i.comb, g = o[k] = o[k] || { ref: i.ref, comb: i.comb, precio: i.precio, t: {} }; g.t[i.talla] = (g.t[i.talla] || 0) + i.listo; return o; }, {})) : [];
  const cli0 = pd ? pd.cli : clis[0].id;
  const block = (ref0, comb0, pre0) => {
    const p = (ref0 && sv.plRef(ref0)) || s.plantillas[0], r = sv.ref(p.ref);
    return `<div class="pan" data-blk style="display:grid;gap:10px;padding:12px"><div class="g2"><label class="fld"><span>Referencia</span>${E.sel('', s.refs.filter(x => sv.plRef(x.id)).map(x => [x.id, `${x.id} · ${x.nombre}`]), r.id, 'data-k="ref" class="inp"')}</label><label class="fld"><span>Combinación</span><select data-k="comb" class="inp">${p.combs.map(c => `<option ${c === comb0 ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label class="fld"><span>Precio por par</span><input data-k="pre" class="inp" type="number" min="0" value="${pre0 || r.precio}"></label></div><div class="curva" data-cur></div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-fullc>Una curva completa</button><button type="button" class="btn sm" data-rmb>Quitar referencia</button></div></div>`;
  };
  E.modal({
    title: pd ? `Facturar el pedido ${pd.id}` : 'Nueva venta', wide: true, ok: 'Facturar',
    body: `${pd ? `<p class="pdnota">${E.icon('ventas', 16)}<span>Factura del pedido <b>${esc(pd.id)}</b> de ${esc(sv.ter(pd.cli).nombre)}: se cargaron los <b>${cov.listo}</b> pares que ya están en bodega${cov.pend > cov.listo ? ` de los ${cov.pend} que faltan por entregar` : ''}. Al facturar, el pedido descuenta lo entregado.</span></p>` : ''}<div class="g2">${E.fld('fv-c', 'Cliente', E.sel('fv-c', clis.map(t => [t.id, t.nombre]), cli0))}<label class="fld" for="fv-s"><span>Sucursal del cliente</span><span id="fv-sw">${sucSel(cli0, pd ? pd.suc : '')}</span></label></div><p class="note" id="fv-cupo"></p>${pagoFields('credito')}
      <div id="fv-blks" style="display:grid;gap:10px">${grupos.length ? grupos.map(g => block(g.ref, g.comb, g.precio)).join('') : block()}</div><button type="button" class="btn sm" id="fv-add">+ Otra referencia</button><div class="sumline" id="fv-sum"></div>`,
    onOpen: form => {
      const drawCur = blk => {
        const ref = blk.querySelector('[data-k=ref]').value, c = blk.querySelector('[data-k=comb]').value;
        blk.querySelector('[data-cur]').innerHTML = sv.tallas(ref).map(t => { const q = sv.stockPT(ref, c, t), a = ap[sv.ptKey(ref, c, t)] || 0; return `<label>${t}<input type="number" min="0" max="${q}" inputmode="numeric" data-t="${t}" value="0" ${q ? '' : 'disabled'} aria-label="Talla ${t}"><small>hay ${q}</small>${a ? `<small class="apt" title="${a} de estos pares están apartados para otros pedidos">${a} apartad${a > 1 ? 'os' : 'o'}</small>` : ''}</label>`; }).join('');
      };
      const items = () => [...form.querySelectorAll('[data-blk]')].flatMap(b => [...b.querySelectorAll('[data-t]')].map(i => ({ ref: b.querySelector('[data-k=ref]').value, comb: b.querySelector('[data-k=comb]').value, talla: +i.dataset.t, cant: +i.value || 0, precio: +b.querySelector('[data-k=pre]').value || 0 }))).filter(i => i.cant > 0);
      const sum = () => {
        const it = items(), pares = it.reduce((a, i) => a + i.cant, 0), sub = it.reduce((a, i) => a + i.cant * i.precio, 0), iva = Math.round(sub * s.cfg.iva / 100);
        form.querySelector('#fv-sum').innerHTML = `<span>${pares} pares</span><span>Subtotal <b>${money(sub)}</b></span><span>IVA ${s.cfg.iva}% <b>${money(iva)}</b></span><span>Total <b>${money(sub + iva)}</b></span>`;
        const c = sv.ter(E.v(form, 'fv-c')), deuda = s.ventas.filter(x => x.cli === c.id).reduce((a, x) => a + x.saldo, 0);
        form.querySelector('#fv-cupo').textContent = c.cupo ? `Cupo ${money(c.cupo)} · debe ${money(deuda)} · disponible ${money(c.cupo - deuda)}` : 'Cliente de contado, sin cupo de crédito.';
      };
      form.querySelectorAll('[data-blk]').forEach(drawCur);
      /* lo listo del pedido queda escrito talla por talla */
      if (grupos.length) form.querySelectorAll('[data-blk]').forEach((blk, i) => { const g = grupos[i]; if (g) blk.querySelectorAll('[data-t]').forEach(inp => { const q = g.t[inp.dataset.t] || 0; if (q) inp.value = Math.min(q, +inp.max || 0); }); });
      form.querySelector('#fv-add').addEventListener('click', () => { form.querySelector('#fv-blks').insertAdjacentHTML('beforeend', block()); drawCur(form.querySelector('[data-blk]:last-child')); });
      form.addEventListener('change', e => {
        const blk = e.target.closest('[data-blk]');
        if (e.target.id === 'fv-c') form.querySelector('#fv-sw').innerHTML = sucSel(e.target.value);
        if (blk && e.target.dataset.k === 'ref') { const r = sv.ref(e.target.value); blk.querySelector('[data-k=comb]').innerHTML = sv.combs(r.id).map(c => `<option>${esc(c)}</option>`).join(''); blk.querySelector('[data-k=pre]').value = r.precio; drawCur(blk); }
        if (blk && e.target.dataset.k === 'comb') drawCur(blk);
        sum();
      });
      form.addEventListener('input', sum);
      form.addEventListener('click', e => {
        const b = e.target.closest('[data-rmb]'); if (b && form.querySelectorAll('[data-blk]').length > 1) { b.closest('[data-blk]').remove(); sum(); }
        const fc = e.target.closest('[data-fullc]'); if (fc) { const blk = fc.closest('[data-blk]'), p = sv.plRef(blk.querySelector('[data-k=ref]').value); blk.querySelectorAll('[data-t]').forEach(i => { i.value = Math.min(+i.max || 0, p.curva[i.dataset.t] || 0); }); sum(); }
      });
      bindPago(form, sum);
      form._items = items;
    },
    onOk: form => { sv.venta({ cli: E.v(form, 'fv-c'), suc: E.v(form, 'fv-s'), items: form._items(), ...pago(form), pedido: pd ? pd.id : null }); }
  });
};

/* ================= VENDER POR VALE =================
   Se escanea el QR del vale del lote: se ve de qué lote salió (referencia, color, quién lo hizo y cuándo)
   y se descuenta par por par de ese mismo lote. La factura guarda el lote de cada par. */
const quienesLote = l => [...new Set(l.hist.map(h => h.empFin || h.emp).filter(Boolean))].map(id => (sv.emp(id) || {}).nombre).filter(Boolean);
E.acts['vale-ven'] = b => {
  const s = E.S, clis = s.terceros.filter(t => t.tipo === 'cliente');
  const conPares = l => l.fin && Object.values(sv.dispLote(l)).some(q => q > 0);
  if (!s.lotes.some(conPares)) { E.falta('Vender por vale', s.lotes.some(l => !l.fin) ? 'Ningún lote ha terminado todavía. Cuando un lote pasa su última área en la planta, sus pares entran a bodega y su vale sirve para venderlo aquí.' : 'Todavía no hay lotes terminados con pares en bodega. Cuando un lote termina en la planta, su vale sirve para venderlo aquí, par por par.'); return; }
  if (!clis.length) { E.falta('Vender por vale', 'Primero crea el cliente a quien le vendes.', [['ter-ed', 'Nuevo cliente', 'data-tipo="cliente"']]); return; }
  const sel = {}, precio = {}, orden = [];
  let parar = null;
  E.modal({
    title: 'Vender por vale', wide: true, ok: 'Facturar',
    body: `<div class="scan"><div class="scanbox" id="vv-box">${E.icon('ventas', 34)}<span>QR</span></div><div style="display:grid;gap:8px">${E.fld('vv-id', 'Código del vale', `<input id="vv-id" name="vv-id" list="vv-l" autocomplete="off" placeholder="${esc(s.cfg.prefijo)}…#" spellcheck="false" enterkeyhint="go">`)}<datalist id="vv-l">${s.lotes.filter(conPares).slice(-80).reverse().map(l => `<option value="${esc(l.id)}">${esc(l.ref)} · ${esc(l.comb)}</option>`).join('')}</datalist>
      <p class="note">Escanea el QR del vale que acompaña los pares, o escribe su código. Cada toque en una talla descuenta un par de ese lote.${E.hayCamaraQR() ? ' <button type="button" class="btn sm" id="vv-cam">Usar la cámara</button>' : ''}</p></div></div>
      <p class="note" id="vv-msg" role="status"></p><div id="vv-lotes" style="display:grid;gap:10px"></div>
      <div class="g2">${E.fld('fv-c', 'Cliente', E.sel('fv-c', clis.map(t => [t.id, t.nombre]), clis[0].id))}<label class="fld" for="fv-s"><span>Sucursal del cliente</span><span id="fv-sw">${sucSel(clis[0].id, '')}</span></label></div><p class="note" id="fv-cupo"></p>${pagoFields('contado')}<div class="sumline" id="vv-sum"></div>`,
    onOpen: (form, w) => {
      const msg = t => { form.querySelector('#vv-msg').textContent = t || ''; };
      const draw = () => {
        form.querySelector('#vv-lotes').innerHTML = orden.map(id => {
          const l = sv.lote(id), r = sv.ref(l.ref), d = sv.dispLote(l), vend = sv.vendidoLote(id), q = sel[id], gente = quienesLote(l), pd = l.pedido && sv.pedido(l.pedido);
          return `<div class="pan vv-lote" data-l="${esc(id)}" style="display:grid;gap:10px;padding:12px">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start"><div><b>Lote ${esc(id)}</b><br><span>${esc(l.ref)} · ${esc(r.nombre)}</span> ${E.comb(l.comb, true)}<p class="note" style="margin:4px 0 0">Terminado el ${E.fdate(l.fin)}${gente.length ? ' · lo hicieron ' + gente.map(esc).join(', ') : ''}${pd ? ` · era para el pedido ${esc(pd.id)} de ${esc(sv.ter(pd.cli).nombre)}` : ''}</p></div><button type="button" class="btn sm" data-quita="${esc(id)}">Quitar</button></div>
            <div class="vv-tallas">${Object.keys(l.curva).map(t => { const n = q[t] || 0, quedan = (d[t] || 0) - n; return `<div class="vv-t${n ? ' on' : ''}"><button type="button" class="vv-mas" data-mas="${esc(id)}" data-t="${t}" ${quedan > 0 ? '' : 'disabled'} aria-label="Agregar un par talla ${t} del lote ${esc(id)}"><b>${t}</b><small>${quedan > 0 ? `quedan ${quedan}` : (vend[t] ? 'vendida' : 'no hay')}</small></button>${n ? `<span class="vv-n"><button type="button" data-menos="${esc(id)}" data-t="${t}" aria-label="Quitar un par talla ${t}">−</button><b>${n}</b></span>` : ''}</div>`; }).join('')}</div>
            <label class="fld" style="max-width:220px"><span>Precio por par</span><input class="inp" type="number" min="0" data-pre="${esc(id)}" value="${precio[id]}"></label></div>`;
        }).join('') || '<div class="empty">Escanea el primer vale.</div>';
        sum();
      };
      const items = () => orden.flatMap(id => { const l = sv.lote(id); return Object.entries(sel[id]).filter(([, n]) => n > 0).map(([t, n]) => ({ ref: l.ref, comb: l.comb, talla: +t, cant: n, precio: +precio[id] || 0, lote: id })); });
      const sum = () => {
        const it = items(), pares = it.reduce((a, i) => a + i.cant, 0), sub = it.reduce((a, i) => a + i.cant * i.precio, 0), iva = Math.round(sub * s.cfg.iva / 100);
        form.querySelector('#vv-sum').innerHTML = `<span>${pares} pares de ${new Set(it.map(i => i.lote)).size} lote${new Set(it.map(i => i.lote)).size === 1 ? '' : 's'}</span><span>Subtotal <b>${money(sub)}</b></span><span>IVA ${s.cfg.iva}% <b>${money(iva)}</b></span><span>Total <b>${money(sub + iva)}</b></span>`;
        const c = sv.ter(E.v(form, 'fv-c')), deuda = s.ventas.filter(x => x.cli === c.id).reduce((a, x) => a + x.saldo, 0);
        form.querySelector('#fv-cupo').textContent = c.cupo ? `Cupo ${money(c.cupo)} · debe ${money(deuda)} · disponible ${money(c.cupo - deuda)}` : 'Cliente de contado, sin cupo de crédito.';
      };
      /* un vale leído: si ya estaba, y le queda una sola talla, suma un par de esa talla */
      const leer = txt => {
        const id = String(txt || '').trim().toUpperCase(), l = sv.lote(id);
        form.querySelector('#vv-id').value = '';
        if (!id) return;
        if (!l) return msg(`El código ${id} no corresponde a ningún vale.`);
        if (!l.fin) return msg(`El lote ${id} todavía está en ${sv.estadoLote(l).loc.n}: sus pares aún no están en bodega.`);
        const d = sv.dispLote(l);
        if (!Object.values(d).some(q => q > 0)) return msg(`Del lote ${id} ya no quedan pares en bodega.`);
        if (!sel[id]) { sel[id] = {}; precio[id] = sv.ref(l.ref).precio; orden.push(id); msg(`Lote ${id}: toca cada talla para descontar un par.`); }
        else { const libres = Object.keys(d).filter(t => d[t] - (sel[id][t] || 0) > 0); if (libres.length === 1) { sel[id][libres[0]] = (sel[id][libres[0]] || 0) + 1; msg(`Un par más de talla ${libres[0]} del lote ${id}.`); } else msg(`El lote ${id} ya está en la lista: toca la talla.`); }
        draw();
        const el = form.querySelector(`[data-l="${CSS.escape(id)}"]`); if (el) el.scrollIntoView({ block: 'nearest' });
      };
      const inp = form.querySelector('#vv-id');
      inp.addEventListener('change', () => leer(inp.value));
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); leer(inp.value); } });
      form.addEventListener('click', e => {
        const m = e.target.closest('[data-mas]'), r = e.target.closest('[data-menos]'), x = e.target.closest('[data-quita]');
        if (m) { const id = m.dataset.mas, t = m.dataset.t; if ((sv.dispLote(id)[t] || 0) > (sel[id][t] || 0)) sel[id][t] = (sel[id][t] || 0) + 1; draw(); }
        if (r) { const id = r.dataset.menos, t = r.dataset.t; sel[id][t] = Math.max(0, (sel[id][t] || 0) - 1); draw(); }
        if (x) { const id = x.dataset.quita; delete sel[id]; delete precio[id]; orden.splice(orden.indexOf(id), 1); draw(); }
      });
      form.addEventListener('input', e => { if (e.target.dataset.pre) { precio[e.target.dataset.pre] = +e.target.value || 0; sum(); } });
      form.addEventListener('change', e => { if (e.target.id === 'fv-c') { form.querySelector('#fv-sw').innerHTML = sucSel(e.target.value); sum(); } });
      const cam = form.querySelector('#vv-cam');
      if (cam) cam.addEventListener('click', async () => {
        try { if (parar) parar(); parar = await E.leerQR(form.querySelector('#vv-box'), txt => { form.querySelector('#vv-box').innerHTML = E.icon('ventas', 34) + '<span>QR</span>'; leer(txt); }); }
        catch (err) { form.querySelector('.err').textContent = 'La cámara no está disponible aquí. Escribe o elige el código del vale.'; }
      });
      new MutationObserver((mm, o) => { if (!document.body.contains(w)) { if (parar) parar(); o.disconnect(); } }).observe(document.querySelector('#modal-root'), { childList: true });
      bindPago(form, sum);
      if (b && b.dataset && b.dataset.id) leer(b.dataset.id); else draw();
      form._items = items;
    },
    onOk: form => {
      const it = form._items();
      if (!it.length) throw Error('Escanea un vale y toca al menos una talla.');
      sv.venta({ cli: E.v(form, 'fv-c'), suc: E.v(form, 'fv-s'), items: it, ...pago(form) });
    }
  });
};

/* ventas desde un archivo organizado (por ejemplo, el que prepara la IA): una fila por talla */
const EJEMPLO = 'cliente;referencia;combinacion;talla;pares;precio;pago\nC02;FIVEH040;NEGRO-AZULREY-NEGRO-BLANCO;40;2;;credito\nC02;FIVEH040;NEGRO-AZULREY-NEGRO-BLANCO;41;2;;credito\nBoutique Rosé;FIVED030;GRIS-AZULREY-GRIS-BLANCO;36;1;84000;contado';
/* el ejemplo se arma con lo que hay en bodega para que siempre se pueda facturar */
const ejemplo = () => {
  const s = E.S, rows = ['cliente;referencia;combinacion;talla;pares;precio;pago'], usado = {};
  const pick = (cli, n, pago, precio) => {
    for (const p of s.plantillas.slice().sort(() => Math.random() - .5)) for (const c of p.combs) {
      const ts = sv.tallas(p.ref).filter(t => sv.stockPT(p.ref, c, t) - (usado[sv.ptKey(p.ref, c, t)] || 0) >= 2).slice(0, n);
      if (ts.length >= Math.min(n, 2)) { ts.forEach(t => { const k = sv.ptKey(p.ref, c, t), q = Math.min(2, sv.stockPT(p.ref, c, t) - (usado[k] || 0)); usado[k] = (usado[k] || 0) + q; rows.push(`${cli};${p.ref};${c};${t};${q};${precio ? sv.ref(p.ref).precio : ''};${pago}`); }); return; }
    }
  };
  pick('C02', 3, 'credito'); pick('Boutique Rosé', 1, 'contado', true); pick('901.234.118-2', 2, 'credito');
  return rows.length > 1 ? rows.join('\n') : EJEMPLO;
};
const parseVentas = txt => {
  const s = E.S, lines = String(txt).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return { rows: [], err: [] };
  const sep = [';', '\t', ','].find(d => lines[0].includes(d)) || ';';
  const head = /cliente/i.test(lines[0]) ? lines.shift() : null;
  const rows = [], err = [];
  lines.forEach((l, i) => {
    const [cl, ref, comb, talla, pares, precio, pago] = l.split(sep).map(x => (x || '').trim());
    const n = i + (head ? 2 : 1), norm = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const t = s.terceros.find(x => x.tipo === 'cliente' && (x.id === cl.toUpperCase() || x.nit === cl || norm(x.nombre) === norm(cl)));
    const r = sv.ref((ref || '').toUpperCase()), c = (comb || '').toUpperCase().replace(/\s+/g, '');
    if (!t) return err.push(`Fila ${n}: no existe el cliente «${cl}».`);
    if (!r) return err.push(`Fila ${n}: no existe la referencia «${ref}».`);
    if (!sv.combs(r.id).includes(c)) return err.push(`Fila ${n}: ${r.id} no tiene la combinación «${comb}».`);
    if (!sv.tallas(r.id).includes(+talla)) return err.push(`Fila ${n}: ${r.id} no maneja la talla ${talla}.`);
    if (!(+pares > 0)) return err.push(`Fila ${n}: la cantidad de pares debe ser mayor que cero.`);
    const fp = /cont/i.test(pago) ? 'contado' : /cr/i.test(pago) ? 'credito' : (t.cupo ? 'credito' : 'contado');
    rows.push({ cli: t.id, ref: r.id, comb: c, talla: +talla, cant: Math.round(+pares), precio: +precio > 0 ? Math.round(+precio) : r.precio, forma: fp });
  });
  return { rows, err };
};
E.acts['fv-imp'] = () => {
  const s = E.S;
  E.modal({
    title: 'Cargar ventas desde archivo', wide: true, ok: 'Facturar',
    body: `<p class="md">Sube un archivo CSV o pega las filas. Cada fila es una talla de una referencia; las filas del mismo cliente y forma de pago quedan en una sola factura.</p>
      <div class="acts"><label class="btn" for="im-f">Elegir archivo</label><input type="file" id="im-f" accept=".csv,.txt,text/csv,text/plain" hidden><button type="button" class="btn" id="im-ej">Usar el ejemplo</button>${E.fld('im-c', 'Las de contado entran a', E.sel('im-c', sv.ctas(), 'CJ2'), 'inline')}</div>
      ${E.fld('im-t', 'Filas: cliente; referencia; combinación; talla; pares; precio; pago', `<textarea id="im-t" name="im-t" rows="6" spellcheck="false" placeholder="${esc(EJEMPLO.split('\n').slice(0, 3).join('\n'))}"></textarea>`)}
      <p class="note">El cliente puede ir por código, NIT o nombre. Si el precio va vacío se usa el de lista; si el pago va vacío, crédito para quien tiene cupo.</p><div id="im-p"></div>`,
    onOpen: form => {
      const ta = form.querySelector('#im-t');
      const draw = () => {
        const { rows, err } = parseVentas(ta.value), g = {};
        rows.forEach(r => { const k = r.cli + '|' + r.forma; (g[k] = g[k] || []).push(r); });
        const fx = Object.entries(g).map(([k, it]) => { const [cli, fp] = k.split('|'), sub = it.reduce((a, i) => a + i.cant * i.precio, 0); return { cli, fp, n: it.length, pares: it.reduce((a, i) => a + i.cant, 0), sub, falta: it.filter(i => sv.stockPT(i.ref, i.comb, i.talla) < i.cant).length }; });
        form.querySelector('#im-p').innerHTML = (err.length ? `<div class="pan" style="border-color:var(--bad)"><b style="color:var(--bad)">${err.length} fila${err.length > 1 ? 's' : ''} con problemas</b><ul class="conseq">${err.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '')
          + (fx.length ? `<b>Se van a generar ${fx.length} factura${fx.length > 1 ? 's' : ''}</b>` + E.table([{ h: 'Cliente', f: x => esc(sv.ter(x.cli).nombre) }, { h: 'Pago', f: x => x.fp === 'credito' ? 'Crédito' : 'Contado' }, { h: 'Filas', n: 1, k: 'n' }, { h: 'Pares', n: 1, k: 'pares' }, { h: 'Subtotal', n: 1, f: x => money(x.sub) }, { h: 'Existencias', f: x => x.falta ? `<span class="tag bad">${x.falta} sin stock</span>` : '<span class="tag ok">Alcanza</span>' }], fx, { cls: '' }) : '');
        form._g = g;
      };
      ta.addEventListener('input', draw);
      form.querySelector('#im-ej').addEventListener('click', () => { ta.value = ejemplo(); draw(); });
      form.querySelector('#im-f').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { ta.value = r.result; draw(); }; r.readAsText(f); });
      draw();
    },
    onOk: form => {
      const { rows, err } = parseVentas(E.v(form, 'im-t'));
      if (err.length) throw Error('Corrige las filas con problemas antes de facturar.');
      if (!rows.length) throw Error('No hay filas para facturar.');
      const ids = [], g = form._g, need = {};
      rows.forEach(r => { const k = sv.ptKey(r.ref, r.comb, r.talla); need[k] = (need[k] || 0) + r.cant; });
      for (const k in need) if (need[k] > sv.stockPT(...k.split('|'))) { const [r, c, t] = k.split('|'); throw Error(`Sin existencias: ${r} ${c} talla ${t}. Hay ${sv.stockPT(r, c, t)}, el archivo pide ${need[k]}.`); }
      for (const [k, it] of Object.entries(g)) { const [cli, fp] = k.split('|'); if (fp !== 'credito') continue; const t = sv.ter(cli), tot = it.reduce((a, i) => a + i.cant * i.precio, 0) * (1 + s.cfg.iva / 100), deuda = s.ventas.filter(x => x.cli === cli).reduce((a, x) => a + x.saldo, 0); if (!t.cupo || deuda + tot > t.cupo) throw Error(`${t.nombre} no tiene cupo para ${money(tot)} a crédito. Cambia esas filas a contado.`); }
      for (const [k, it] of Object.entries(g)) { const [cli, fp] = k.split('|'); ids.push(sv.venta({ cli, items: it, forma: fp, cta: E.v(form, 'im-c'), plazo: 30, origen: 'archivo' })); }
      E.ui.qven = '';
    }
  });
};

/* ================= COMPRAS ================= */
E.mods.compras = v => {
  const s = E.S, st = sv.stats(), d30 = sv.desde(30);
  const rows = s.compras.slice().reverse().filter(x => match('com', x.id + ' ' + sv.ter(x.prov).nombre));
  const det = c => esc(c.items.map(i => sv.mp(i.mp)?.nombre).slice(0, 2).join(', ')) + (c.items.length > 2 ? ` y ${c.items.length - 2} más` : '') + (c.origen === 'planeacion' ? ' <span class="tag">Planeación</span>' : '');
  v.innerHTML = E.head('compras', E.btn('oc-new', 'Nueva compra', 'pri') + E.btn('oc-sug', 'Compra sugerida'))
    + E.kpis([
      { l: 'Compras, 30 días', v: E.mshort(st.compras), s: `${s.compras.filter(c => c.f > d30).length} órdenes`, c: 'hi' },
      { l: 'Por pagar', v: E.mshort(st.cxp), s: 'saldo a proveedores' },
      { l: 'Por planeaciones', v: E.mshort(s.compras.filter(c => c.origen === 'planeacion' && c.f > d30).reduce((a, c) => a + c.total, 0)), s: 'faltantes comprados desde Producción' },
      { l: 'Insumos bajo mínimo', v: E.int(st.bajoMin), s: 'listos para compra sugerida', c: st.bajoMin ? 'bad' : '' }])
    + `<div class="sec">${search('com', 'Buscar orden o proveedor')}${E.table([
      { h: 'Orden', f: x => `<b>${esc(x.id)}</b>` }, { h: 'Fecha', f: x => E.fdate(x.f) }, { h: 'Proveedor', f: x => esc(sv.ter(x.prov).nombre) },
      { h: 'Detalle', f: det }, { h: 'Total', n: 1, f: x => money(x.total) }, { h: 'Pago', f: forma }, { h: 'Estado', f: estado },
      { h: '', f: x => `<button type="button" class="btn sm" data-act="doc-ver" data-id="${x.id}">Ver</button>` }], rows.slice(0, 120), { empty: 'Ninguna orden coincide.' })}</div>`;
  E.bindSearch(v, 'com');
};

const openCompra = (pre = {}) => {
  const s = E.S, provs = s.terceros.filter(t => t.tipo === 'proveedor');
  /* se compra todo insumo que no se produzca en la fábrica */
  const compra = s.mp.filter(m => m.prov || !s.pinsumos.some(p => p.mp === m.id));
  if (!provs.length) { E.falta('Nueva compra', 'Para registrar una compra, primero crea el proveedor a quien le compras.', [['ter-ed', 'Nuevo proveedor', 'data-tipo="proveedor"']]); return; }
  if (!compra.length) { E.falta('Nueva compra', 'Para registrar una compra, primero crea los insumos que compras: cuero, suelas, hilos, cajas…', [['mp-ed', 'Nuevo insumo']]); return; }
  const lineHtml = (l = {}) => `<div class="ln" data-ln>${E.sel('', compra.map(m => [m.id, `${m.nombre} (${m.und})`]), l.mp, 'class="inp" data-k="mp" aria-label="Insumo"')}<input class="inp" data-k="cant" type="number" step="0.01" min="0" value="${l.cant ?? ''}" placeholder="Cantidad" aria-label="Cantidad"><input class="inp" data-k="costo" type="number" min="0" value="${l.costo ?? (sv.mp(l.mp) || compra[0]).costo}" aria-label="Costo unitario"><button type="button" class="x" data-rm aria-label="Quitar">×</button></div>`;
  const sugFor = p => sv.sugerida().filter(x => x.prov === p);
  E.modal({
    title: pre.sug ? 'Compra sugerida' : 'Nueva compra', wide: true, ok: 'Registrar compra',
    body: `<div class="g2">${E.fld('oc-p', 'Proveedor', E.sel('oc-p', provs.map(t => [t.id, t.nombre]), pre.prov || provs[0].id))}</div>${pre.sug ? `<p class="note" id="oc-note"></p>` : ''}${pagoFields('credito')}
      <div><div class="ln note" style="margin-bottom:4px"><span>Insumo</span><span>Cantidad</span><span>Costo unitario</span><span></span></div><div class="lines" id="oc-lines">${(pre.lines || [{}]).map(lineHtml).join('')}</div><button type="button" class="btn sm" id="oc-add" style="margin-top:8px">+ Agregar insumo</button></div><div class="sumline" id="oc-sum"></div>`,
    onOpen: form => {
      const lines = () => [...form.querySelectorAll('[data-ln]')].map(l => ({ mp: l.querySelector('[data-k=mp]').value, cant: +l.querySelector('[data-k=cant]').value || 0, costo: +l.querySelector('[data-k=costo]').value || 0 }));
      const sum = () => { const t = lines().reduce((a, l) => a + l.cant * l.costo, 0); form.querySelector('#oc-sum').innerHTML = `<span>${lines().filter(l => l.cant > 0).length} materiales</span><span>Total <b>${money(t)}</b></span>`; };
      const note = () => { const n = form.querySelector('#oc-note'); if (!n) return; const otros = [...new Set(sv.sugerida().map(x => x.prov))].filter(p => p !== E.v(form, 'oc-p')).map(p => sv.ter(p).nombre); n.textContent = 'Cantidades para llevar cada insumo de la bodega de producción al doble de su mínimo.' + (otros.length ? ' También hay sugerencias para: ' + otros.join(', ') + '.' : ''); };
      form.querySelector('#oc-add').addEventListener('click', () => { form.querySelector('#oc-lines').insertAdjacentHTML('beforeend', lineHtml()); sum(); });
      form.addEventListener('click', e => { if (e.target.closest('[data-rm]')) { e.target.closest('[data-ln]').remove(); sum(); } });
      form.addEventListener('change', e => {
        if (e.target.dataset.k === 'mp') e.target.closest('[data-ln]').querySelector('[data-k=costo]').value = sv.mp(e.target.value).costo;
        if (e.target.id === 'oc-p' && pre.sug) { const l = sugFor(e.target.value); form.querySelector('#oc-lines').innerHTML = (l.length ? l : [{}]).map(lineHtml).join(''); note(); }
        sum();
      });
      form.addEventListener('input', sum);
      bindPago(form); sum(); note();
      form._lines = lines;
    },
    onOk: form => { sv.compra({ prov: E.v(form, 'oc-p'), items: form._lines(), ...pago(form) }); }
  });
};
E.acts['oc-new'] = () => openCompra();
E.acts['oc-sug'] = () => {
  const sug = sv.sugerida();
  if (!sug.length) { E.modal({ title: 'Compra sugerida', ok: '', body: '<p class="md">Todos los insumos están por encima de su mínimo. No hace falta comprar hoy.</p>' }); return; }
  const by = {}; sug.forEach(x => { by[x.prov] = (by[x.prov] || 0) + x.cant * x.costo; });
  const prov = Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
  openCompra({ sug: true, prov, lines: sug.filter(x => x.prov === prov) });
};

/* ================= TERCEROS ================= */
E.mods.terceros = v => {
  const s = E.S, d30 = sv.desde(30);
  const [tabs, cur] = E.tabs('ter', [['cliente', 'Clientes'], ['proveedor', 'Proveedores']], 'cliente');
  const cli = cur === 'cliente';
  const rows = s.terceros.filter(t => t.tipo === cur && match('ter', t.nombre + ' ' + t.nit + ' ' + t.ciudad)).map(t => {
    const docs = cli ? s.ventas.filter(x => x.cli === t.id) : s.compras.filter(x => x.prov === t.id);
    return { ...t, saldo: docs.reduce((a, x) => a + x.saldo, 0), mov: docs.filter(x => x.f > d30).reduce((a, x) => a + x.total, 0), venc: docs.filter(x => x.saldo > 0 && x.venc < E.today()).length };
  }).sort((a, b) => b.mov - a.mov);
  const allC = s.terceros.filter(t => t.tipo === 'cliente').length;
  v.innerHTML = E.head('terceros', E.btn('ter-ed', 'Nuevo tercero', 'pri'))
    + E.kpis([
      { l: 'Clientes', v: E.int(allC), s: `${s.ventas.filter(x => x.f > d30).map(x => x.cli).filter((x, i, a) => a.indexOf(x) === i).length} compraron en 30 días` },
      { l: 'Proveedores', v: E.int(s.terceros.length - allC), s: 'de insumos' },
      { l: 'Nos deben', v: E.mshort(sv.stats().cxc), s: 'cuentas por cobrar', c: 'hi' },
      { l: 'Debemos', v: E.mshort(sv.stats().cxp), s: 'cuentas por pagar' }])
    + `<div class="sec">${tabs}${search('ter', 'Buscar por nombre, NIT o ciudad')}${E.table([
      { h: 'Nombre', f: t => `<b>${esc(t.nombre)}</b>${t.nit ? `<br><span class="mut">NIT ${esc(t.nit)}</span>` : ''}` }, { h: 'Ciudad', k: 'ciudad' }, { h: 'Sucursales', n: 1, f: t => (t.sucs || []).length || '' }, { h: 'Teléfono', f: t => `<span style="white-space:nowrap">${esc(t.tel)}</span>` },
      ...(cli ? [{ h: 'Cupo', n: 1, f: t => t.cupo ? E.mshort(t.cupo) : 'Contado' }] : []),
      { h: cli ? 'Compró, 30 días' : 'Le compramos, 30 días', n: 1, f: t => money(t.mov) },
      { h: 'Saldo', n: 1, f: t => t.saldo ? `<b>${money(t.saldo)}</b>` : '<span class="mut">Al día</span>' },
      { h: 'Vencidas', f: t => t.venc ? `<span class="tag bad">${t.venc}</span>` : '' },
      { h: '', f: t => `<span class="acts"><button type="button" class="btn sm" data-act="ter-ver" data-id="${t.id}">Estado de cuenta</button><button type="button" class="btn sm" data-act="ter-ed" data-id="${t.id}">Editar</button></span>` }], rows, { empty: 'Nadie coincide con la búsqueda.' })}</div>`;
  E.bindSearch(v, 'ter');
};

E.acts['ter-ed'] = b => {
  const s = E.S, t = b.dataset.id ? sv.ter(b.dataset.id) : { tipo: b.dataset.tipo || E.ui.ter || 'cliente', nombre: '', nit: '', ciudad: '', tel: '', cupo: 0 };
  E.modal({
    title: t.id ? t.nombre : 'Nuevo tercero',
    body: `<div class="g2">${E.fld('t-t', 'Tipo', E.sel('t-t', [['cliente', 'Cliente'], ['proveedor', 'Proveedor']], t.tipo))}${E.fld('t-nit', 'NIT o cédula', E.inp('t-nit', `value="${esc(t.nit)}"`))}</div>${E.fld('t-n', 'Razón social', E.inp('t-n', `value="${esc(t.nombre)}"`))}<div class="g2">${E.fld('t-c', 'Ciudad', E.inp('t-c', `value="${esc(t.ciudad)}"`))}${E.fld('t-tel', 'Teléfono', E.inp('t-tel', `type="tel" value="${esc(t.tel)}"`))}${E.fld('t-cu', 'Cupo de crédito (0 = solo contado)', E.inp('t-cu', `type="number" min="0" value="${t.cupo || 0}"`))}</div>${E.fld('t-su', 'Sucursales o puntos de venta, una por renglón: nombre · ciudad · dirección', `<textarea id="t-su" name="t-su" rows="3">${esc((t.sucs || []).map(x => [x.n, x.ciudad, x.dir].join(' · ')).join('\n'))}</textarea>`)}`,
    onOk: form => {
      const n = E.v(form, 't-n').trim(); if (!n) throw Error('Escribe la razón social.');
      const sucs = E.v(form, 't-su').split('\n').map(l => l.split(/·|\|/).map(x => x.trim())).filter(x => x[0]).map(([n2, ciudad = '', dir = '']) => ({ n: n2, ciudad, dir }));
      const d = { tipo: E.v(form, 't-t'), nombre: n, nit: E.v(form, 't-nit').trim(), ciudad: E.v(form, 't-c').trim(), tel: E.v(form, 't-tel').trim(), cupo: E.nv(form, 't-cu'), sucs };
      if (t.id) Object.assign(t, d); else { d.id = E.nid(s.terceros, d.tipo === 'cliente' ? 'C' : 'P'); s.terceros.push(d); }
      E.emit('terceros', `${d.tipo === 'cliente' ? 'Cliente' : 'Proveedor'} ${n} ${t.id ? 'actualizado' : 'creado'}`, [d.tipo === 'cliente' ? 'ventas' : 'compras', 'cuadres']);
    }
  });
};

E.acts['ter-ver'] = b => {
  const s = E.S, t = sv.ter(b.dataset.id), cli = t.tipo === 'cliente';
  const docs = (cli ? s.ventas.filter(x => x.cli === t.id) : sv.cxpDocs().filter(x => x.prov === t.id).sort((a, b) => a.f.localeCompare(b.f))).slice().reverse();
  const ab = s.abonos.filter(a => a.ter === t.id).slice().reverse();
  const saldo = docs.reduce((a, x) => a + x.saldo, 0);
  E.modal({
    title: `Estado de cuenta`, ok: '', wide: true,
    body: `<div class="doc"><header><div><h4>${esc(t.nombre)}</h4><p class="note">${t.nit ? `NIT ${esc(t.nit)} · ` : ''}${esc(t.ciudad)} · ${esc(t.tel)}</p>${(t.sucs || []).length ? `<p class="note">Sucursales: ${t.sucs.map(x => esc(x.n + ' (' + x.ciudad + ')')).join(', ')}</p>` : ''}</div><div style="text-align:right"><span class="note">${cli ? 'Nos debe' : 'Le debemos'}</span><h4>${money(saldo)}</h4></div></header>
      ${E.table([{ h: 'Documento', f: x => `<button type="button" class="chip ${/^GA-/.test(x.id) ? 'g-fin' : 'g-com'}" data-act="doc-ver" data-id="${x.id}">${esc(x.id)}</button>${/^GA-/.test(x.id) ? ` <span class="mut">${esc(x.cat)}</span>` : ''}` }, { h: 'Fecha', f: x => E.fdate(x.f) }, { h: 'Vence', f: x => E.fdate(x.venc) }, { h: 'Total', n: 1, f: x => money(x.total) }, { h: 'Saldo', n: 1, f: x => money(x.saldo) }, { h: 'Estado', f: estado },
        { h: '', f: x => x.saldo > 0 ? `<button type="button" class="btn sm" data-act="abono" data-id="${x.id}">${cli ? 'Recaudar' : 'Pagar'}</button>` : '' }], docs.slice(0, 40), { empty: 'Sin documentos todavía.' })}
      ${cli ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><b>Pedidos</b>${E.btn('pd-new', 'Nuevo pedido', 'sm', `data-cli="${esc(t.id)}"`)}</div>${E.table([{ h: 'Pedido', f: p => E.lkDoc(p.id) }, { h: 'Fecha', f: p => E.fdate(p.f) }, { h: 'Entrega', f: p => E.fdate(p.entrega) }, { h: 'Pares', n: 1, k: 'pares' }, { h: 'Avance', f: p => E.pedidoBarra ? E.pedidoBarra(p, p.estado === 'abierto' ? sv.cobertura()[p.id] : null) : '' }, { h: 'Estado', f: p => { const x = sv.pedidoEstado(p); return `<span class="tag ${x.c}">${esc(x.t)}</span>`; } }], s.pedidos.filter(p => p.cli === t.id).slice().reverse().slice(0, 12), { empty: 'Sin pedidos todavía.' })}` : ''}
      <b>Abonos</b>${E.table([{ h: 'Recibo', f: a => E.lkDoc(a.id) }, { h: 'Fecha', f: a => E.fdate(a.f) }, { h: 'Documento', f: a => E.lkDoc(a.doc) }, { h: 'Cuenta', f: a => esc(sv.ctaName(a.cta)) }, { h: 'Valor', n: 1, f: a => money(a.valor) }], ab.slice(0, 30), { empty: 'Sin abonos todavía.' })}</div>`
  });
};
}
