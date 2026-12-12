/* Operación: Inventario por bodegas y Centros productivos con sus áreas */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;

/* ================= INVENTARIO ================= */
E.mods.inventario = v => {
  const s = E.S, st = sv.stats();
  const [tabs, cur] = E.tabs('inv', [['bp', 'Bodega de producción'], ['areas', 'Bodegas por área'], ['pt', 'Producto terminado'], ['env', 'Envíos'], ['kdx', 'Kardex']], 'bp');
  const areas = sv.bodegas().filter(b => b !== 'BP');
  const valArea = areas.reduce((a, b) => a + Object.entries(s.stk[b] || {}).reduce((x, [mp, q]) => x + q * sv.mp(mp).costo, 0), 0);
  let body = '';
  if (cur === 'bp') {
    body = E.table([
      { h: 'Insumo', f: m => `<b>${esc(m.nombre)}</b><br><span class="mut">${esc(m.id)} · ${m.prov ? esc(sv.ter(m.prov).nombre) : 'se produce en la fábrica'}</span>` },
      { h: 'Existencia', n: 1, f: m => `${E.num(sv.stock(m.id))} ${esc(m.und)}` },
      { h: 'Nivel', f: m => E.bar(sv.stock(m.id) / (m.min * 2.5) * 100, sv.stock(m.id) < m.min ? 'bad' : 'ok') },
      { h: 'Mínimo', n: 1, f: m => E.num(m.min) }, { h: 'Costo prom.', n: 1, f: m => money(m.costo) }, { h: 'Valor', n: 1, f: m => money(sv.stock(m.id) * m.costo) },
      { h: 'En áreas', n: 1, f: m => E.num(sv.stockTot(m.id) - sv.stock(m.id)) },
      { h: 'Estado', f: m => sv.stock(m.id) < m.min ? '<span class="tag bad">Bajo mínimo</span>' : '<span class="tag ok">Bien</span>' },
      { h: '', f: m => `<button type="button" class="btn sm" data-act="inv-aj" data-key="BP:${m.id}">Ajustar</button>` }], s.mp)
      + '<p class="note" style="margin-top:8px">Aquí llega todo lo que se compra. Cada planeación envía a la bodega de cada área lo que sus curvas van a gastar.</p>';
  } else if (cur === 'areas') {
    const mps = s.mp.filter(m => areas.some(b => sv.stock(m.id, b) > 0));
    const max = Math.max(1, ...mps.flatMap(m => areas.map(b => sv.stock(m.id, b) * m.costo)));
    body = mps.length ? `<div class="scroll"><table class="t mtx"><thead><tr><th>Insumo</th>${areas.map(b => `<th class="n">${esc(sv.loc(b).n)}</th>`).join('')}</tr></thead><tbody>${mps.map(m => `<tr><td><b>${esc(m.nombre)}</b> <span class="mut">${esc(m.und)}</span></td>${areas.map(b => { const q = sv.stock(m.id, b); return q ? `<td class="h" style="--h:${Math.round(q * m.costo / max * 50) + 6}%"><button type="button" data-act="inv-aj" data-key="${b}:${m.id}" class="cellbtn" aria-label="Ajustar ${esc(m.nombre)} en ${esc(sv.loc(b).n)}">${E.num(q)}</button></td>` : '<td class="n mut">·</td>'; }).join('')}</tr>`).join('')}
      <tr><td><b>Valor</b></td>${areas.map(b => `<td class="n"><b>${E.mshort(Object.entries(s.stk[b] || {}).reduce((x, [mp, q]) => x + q * sv.mp(mp).costo, 0))}</b></td>`).join('')}</tr></tbody></table></div><p class="note" style="margin-top:8px">Lo que ya está en cada área esperando que el operario escanee el vale. Se descuenta al marcar el fin del área.</p>` : '<div class="empty">Las bodegas de las áreas están vacías.</div>';
  } else if (cur === 'pt') {
    /* lo apartado para pedidos de clientes: sigue en bodega pero ya tiene dueño */
    const ap = sv.apartado ? sv.apartado() : {}, apT = Object.values(ap).reduce((a, b) => a + b, 0), ptT = Object.values(s.pt).reduce((a, b) => a + (b || 0), 0);
    const apRow = (p, c, ts) => { const q = ts.map(t => ap[sv.ptKey(p.ref, c, t)] || 0), n = q.reduce((a, b) => a + b, 0); return n ? `<tr class="r-apt"><td><small>apartado para pedidos</small></td>${q.map(x => `<td class="n">${x || '<span class="mut">·</span>'}</td>`).join('')}<td class="n"><b>${n}</b></td></tr>` : ''; };
    body = (apT ? `<div class="sumline" style="margin-bottom:14px"><span>En bodega <b>${E.int(ptT)}</b> pares</span><span>Apartados para pedidos <b>${E.int(apT)}</b></span><span>Libres para vender <b>${E.int(Math.max(0, ptT - apT))}</b></span><button type="button" class="lk" data-act="ir" data-m="ventas" data-tk="ven" data-tv="ped">Ver pedidos</button></div>` : '') + s.plantillas.map(p => {
      const r = sv.ref(p.ref), ts = sv.tallas(p.ref), max = Math.max(1, ...p.combs.flatMap(c => ts.map(t => sv.stockPT(p.ref, c, t))));
      return `<div class="pan" style="margin-bottom:14px"><h3>${esc(p.ref)} · ${esc(r.nombre)}</h3><div class="scroll"><table class="t mtx"><thead><tr><th>Combinación</th>${ts.map(t => `<th class="n">${t}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${p.combs.map(c => { const q = ts.map(t => sv.stockPT(p.ref, c, t)); return `<tr><td>${E.comb(c, true)}</td>${q.map((x, i) => `<td class="h ${x ? '' : 'z'}" style="--h:${Math.round(x / max * 55)}%"><button type="button" class="cellbtn" data-act="inv-aj" data-key="${esc(sv.ptKey(p.ref, c, ts[i]))}" aria-label="Ajustar talla ${ts[i]}">${x}</button></td>`).join('')}<td class="n"><b>${q.reduce((a, b) => a + b, 0)}</b></td></tr>${apRow(p, c, ts)}`; }).join('')}</tbody></table></div></div>`;
    }).join('') + '<p class="note">Pares por talla. En rojo, tallas agotadas. Toca una celda para ajustarla por conteo. Lo apartado ya está comprometido con un pedido: al facturar ese pedido sale de aquí.</p>';
  } else if (cur === 'env') {
    body = E.table([
      { h: 'Envío', f: x => `<button type="button" class="lk" data-act="doc-ver" data-id="${esc(x.id)}">${esc(x.id)}</button>` }, { h: 'Fecha', f: x => E.fdate(x.f) }, { h: 'Sale de', f: x => esc(sv.bod(x.de)) }, { h: 'Llega a', f: x => esc(sv.bod(x.a)) },
      { h: 'Insumos', f: x => x.items.map(i => `${esc(sv.mp(i.mp).nombre)} ${E.num(i.cant)}`).join(', ') },
      { h: 'Motivo', f: x => x.doc && sv.plan(x.doc) ? `<button type="button" class="chip g-op" data-act="pl-ver" data-id="${esc(x.doc)}">${esc(x.doc)}</button>` : x.doc && sv.lote(x.doc) ? `${esc(x.motivo)} <button type="button" class="chip g-op" data-act="lote-ver" data-id="${esc(x.doc)}">${esc('#' + x.doc.split('#')[1])}</button>` : esc(x.motivo) }], s.envios.slice().reverse().slice(0, 120));
  } else {
    const q = (E.ui.kq || '').toLowerCase(), fb = E.ui.kb || '';
    const rows = s.kardex.slice().reverse().filter(k => (!fb || k.bod === fb) && (!q || (k.nombre + ' ' + k.doc).toLowerCase().includes(q))).slice(0, 200);
    body = `<div class="search"><input class="inp" id="kq" type="search" placeholder="Buscar ítem o documento" value="${esc(E.ui.kq || '')}" aria-label="Buscar en kardex">${E.sel('kb', [['', 'Todas las bodegas'], ...sv.bodegas().map(b => [b, sv.bod(b)]), ['PT', 'Producto terminado']], fb, 'class="inp" aria-label="Filtrar por bodega"')}</div>` + E.table([
      { h: 'Fecha', f: k => E.fdate(k.f) }, { h: 'Documento', f: k => `<button type="button" class="lk" data-act="doc-ver" data-id="${esc(k.doc)}">${esc(k.doc)}</button>` }, { h: 'Bodega', f: k => esc(sv.bod(k.bod)) }, { h: 'Ítem', k: 'nombre' },
      { h: 'Entrada', n: 1, f: k => k.tipo === 'entrada' ? `+${E.num(k.cant)}` : '' }, { h: 'Salida', n: 1, f: k => k.tipo === 'salida' ? `−${E.num(k.cant)}` : '' },
      { h: 'Saldo', n: 1, f: k => `${E.num(k.saldo)} ${esc(k.und)}` }], rows, { empty: 'Nada coincide con la búsqueda.' });
  }
  v.innerHTML = E.head('inventario', E.btn('oc-sug', 'Compra sugerida', 'pri') + E.btn('inv-env', 'Enviar a un área') + E.btn('inv-aj', 'Ajuste por conteo'))
    + E.kpis([
      { l: 'Insumos', v: E.mshort(st.mpValor), s: 'en todas las bodegas, a costo promedio' },
      { l: 'Bajo mínimo', v: E.int(st.bajoMin), s: 'en la bodega de producción', c: st.bajoMin ? 'bad' : '' },
      { l: 'En las áreas', v: E.mshort(valArea), s: 'enviado por las planeaciones' },
      { l: 'Pares en bodega', v: E.int(st.ptPares), s: `valen ${E.mshort(st.ptValor)} a costo`, c: 'hi' },
      { l: 'Pares en proceso', v: E.int(st.wipPares), s: `${st.wipN} curvas en Producción` }])
    + `<div class="sec">${tabs}${body}</div>`;
  const kq = v.querySelector('#kq');
  if (kq) {
    kq.addEventListener('input', () => { E.ui.kq = kq.value; clearTimeout(E._kt); E._kt = setTimeout(() => { E.refresh(); const k = document.querySelector('#kq'); k.focus(); k.setSelectionRange(k.value.length, k.value.length); }, 250); });
    v.querySelector('#kb').addEventListener('change', e => { E.ui.kb = e.target.value; E.refresh(); });
  }
};

E.acts['inv-aj'] = b => {
  const s = E.S, bods = sv.bodegas();
  if (!s.mp.length && !s.plantillas.length) { E.falta('Ajuste por conteo físico', 'Aún no hay nada que contar: crea primero los insumos (y, para el producto terminado, las referencias con su plantilla).', [['mp-ed', 'Nuevo insumo']]); return; }
  const opts = [...bods.flatMap(bd => s.mp.filter(m => bd === 'BP' || sv.stock(m.id, bd) > 0).map(m => [`${bd}:${m.id}`, `${sv.bod(bd)} · ${m.nombre} (${m.und})`])), ...s.plantillas.flatMap(p => p.combs.flatMap(c => sv.tallas(p.ref).map(t => [sv.ptKey(p.ref, c, t), `Producto terminado · ${p.ref} ${c} talla ${t}`])))];
  const key0 = (b.dataset && b.dataset.key) || opts[0][0];
  if (!opts.some(o => o[0] === key0)) opts.unshift([key0, key0]);
  const actual = k => k.includes('|') ? (s.pt[k] || 0) : sv.stock(k.split(':')[1], k.split(':')[0]);
  E.modal({
    title: 'Ajuste por conteo físico', ok: 'Registrar ajuste',
    body: `${E.fld('aj-k', 'Ítem y bodega', E.sel('aj-k', opts, key0))}<div class="g2">${E.fld('aj-n', 'Conteo físico', E.inp('aj-n', `type="number" step="0.01" min="0" value="${actual(key0)}"`))}${E.fld('aj-m', 'Motivo', E.sel('aj-m', ['Conteo de cierre', 'Daño o merma', 'Error de registro', 'Muestra comercial']))}</div><p class="note" id="aj-s"></p>`,
    onOpen: form => {
      const draw = () => { const k = E.v(form, 'aj-k'); form.querySelector('#aj-s').textContent = `El sistema dice ${E.num(actual(k))}. La diferencia queda en el kardex y en Archivos.`; };
      form.querySelector('#aj-k').addEventListener('change', () => { form.querySelector('#aj-n').value = actual(E.v(form, 'aj-k')); draw(); }); draw();
    },
    onOk: form => sv.ajuste(E.v(form, 'aj-k'), E.v(form, 'aj-n'), E.v(form, 'aj-m'))
  });
};
E.acts['inv-env'] = () => {
  const s = E.S, dest = sv.bodegas().filter(b => b !== 'BP');
  if (!dest.length) { E.falta('Enviar insumos a un área', s.locs.length ? 'Todas tus áreas trabajan directo con la bodega de producción, así que no hace falta enviarles insumos. Si un área tiene su propia bodega, edítala en Centros y quita esa marca.' : 'Primero crea las áreas de la planta (corte, guarnición, montaje…). Las que tienen bodega propia reciben insumos desde la bodega de producción.', s.locs.length ? [['go:centros', 'Ir a Centros']] : [['ar-ed', 'Nueva área']]); return; }
  if (!s.mp.length) { E.falta('Enviar insumos a un área', 'Primero crea los insumos y regístrales una compra para que haya qué enviar.', [['mp-ed', 'Nuevo insumo']]); return; }
  E.modal({
    title: 'Enviar insumos a un área', ok: 'Enviar',
    body: `<p class="note">Las planeaciones envían solas lo que cada curva necesita. Usa esto para surtir un área por fuera de una planeación.</p><div class="g2">${E.fld('en-a', 'Área', E.sel('en-a', dest.map(b => [b, sv.loc(b).n])))}${E.fld('en-m', 'Insumo', E.sel('en-m', s.mp.map(m => [m.id, `${m.nombre} (${m.und})`])))}${E.fld('en-c', 'Cantidad', E.inp('en-c', 'type="number" min="0" step="0.01"'))}</div><p class="note" id="en-s"></p>`,
    onOpen: form => { const d = () => { const m = E.v(form, 'en-m'), a = E.v(form, 'en-a'); form.querySelector('#en-s').textContent = `Bodega de producción: ${E.num(sv.stock(m))} ${sv.mp(m).und} · ${sv.bod(a)}: ${E.num(sv.stock(m, a))}`; }; form.addEventListener('change', d); d(); },
    onOk: form => { sv.enviar({ a: E.v(form, 'en-a'), items: [{ mp: E.v(form, 'en-m'), cant: E.v(form, 'en-c') }], motivo: 'Envío manual' }); }
  });
};

/* ================= CENTROS PRODUCTIVOS ================= */
E.mods.centros = v => {
  const s = E.S, d30 = sv.desde(30), activos = s.lotes.filter(l => !l.fin);
  const info = loc => {
    const h = s.lotes.flatMap(l => l.hist.filter(x => x.loc === loc.id && x.fin && x.fin.slice(0, 10) > d30).map(x => ({ ...x, pares: l.pares })));
    const dob = h.filter(() => loc.modo === 'doble'), real = dob.reduce((a, x) => a + E.minsHab(x.ini, x.fin), 0), est = dob.reduce((a, x) => a + (x.est || 0), 0);
    const aqui = activos.filter(l => sv.estadoLote(l).loc.id === loc.id), proc = aqui.filter(l => sv.estadoLote(l).abierto);
    const bodVal = loc.bod ? null : Object.entries(s.stk[loc.id] || {}).reduce((a, [mp, q]) => a + q * sv.mp(mp).costo, 0);
    return { hechas: h.length, pares: h.reduce((a, x) => a + x.pares, 0), valor: h.reduce((a, x) => a + (x.val || 0), 0), cola: aqui.length - proc.length, proc: proc.length, uso: h.length / (loc.cap * 26) * 100, real: dob.length ? real / dob.length : 0, est: dob.length ? est / dob.length : 0, gente: s.empleados.filter(e => e.loc === loc.id && e.activo !== false), bodVal, lineas: s.lineas.filter(ln => ln.areas.includes(loc.id)) };
  };
  const all = s.locs.map(l => ({ l, ...info(l) }));
  v.innerHTML = E.head('centros', E.btn('ar-ed', 'Nueva área', 'pri') + E.btn('ct-ed', 'Nuevo centro'))
    + E.kpis([
      { l: 'Centros productivos', v: E.int(s.centros.length), s: 'sedes del negocio' },
      { l: 'Áreas de producción', v: E.int(s.locs.length), s: `${s.empleados.filter(e => e.loc).length} operarios asignados` },
      { l: 'Curvas por área, 30 días', v: E.int(all.reduce((a, x) => a + x.hechas, 0)), s: 'escaneos de fin', c: 'hi' },
      { l: 'En cola ahora', v: E.int(all.reduce((a, x) => a + x.cola, 0)), s: `${all.reduce((a, x) => a + x.proc, 0)} en proceso` },
      { l: 'Destajo generado', v: E.mshort(all.reduce((a, x) => a + x.valor, 0)), s: '30 días, va a Nómina' }])
    + s.centros.map(c => `<section class="sec"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px"><div><h3 style="font-size:21px">${esc(c.nombre)}</h3><p class="note">${esc(c.dir || '')}${c.resp ? ' · responsable ' + esc(sv.emp(c.resp).nombre) : ''}</p></div><button type="button" class="btn sm" data-act="ct-ed" data-id="${c.id}">Editar centro</button></div>
      <div class="cards3">${all.filter(x => x.l.centro === c.id).map(({ l, hechas, pares, valor, cola, proc, uso, real, est, gente, bodVal, lineas }) => `<article class="pan" style="display:grid;gap:10px;align-content:start">
        <div style="display:flex;gap:10px;align-items:center">${E.tile('centros', 40)}<div style="flex:1"><h3 style="font-size:18px">${esc(l.n)}</h3><p class="note">${l.modo === 'doble' ? 'Escanea inicio y fin' : 'Un solo escaneo'} · ${l.cap} curvas/día</p></div>${proc ? `<span class="tag warn">${proc} en proceso</span>` : ''}</div>
        <div><div style="display:flex;justify-content:space-between;font-size:13px"><span>Uso de capacidad, 30 días</span><b>${uso.toFixed(0)}%</b></div>${E.bar(uso, uso > 90 ? 'bad' : 'gold')}</div>
        <div class="sumline"><span>En cola <b>${cola}</b></span><span>Hechas <b>${hechas}</b></span><span>Pares <b>${E.int(pares)}</b></span><span>Destajo <b>${E.mshort(valor)}</b></span></div>
        ${real ? `<p class="note">Tiempo real promedio <b style="color:${real > est * 1.15 ? 'var(--bad)' : 'var(--ink)'}">${E.fdur(real)}</b> por curva, estimado ${E.fdur(est)}</p>` : ''}
        <p class="note">${gente.length ? gente.map(e => esc(e.nombre)).join(' · ') : 'Sin operarios asignados'}${bodVal != null ? ` · bodega ${E.mshort(bodVal)}` : ' · usa la bodega de producción'}</p>
        <p class="note">${lineas.map(ln => `<span class="tag">${esc(ln.nombre)}</span>`).join(' ') || 'Ninguna línea pasa por aquí'}</p>
        <div class="acts"><button type="button" class="btn sm" data-act="ar-ed" data-id="${l.id}">Editar</button><button type="button" class="btn sm" data-go="produccion">Ver tablero</button></div></article>`).join('') || '<div class="empty">Este centro aún no tiene áreas.</div>'}</div></section>`).join('');
};
E.acts['ar-ed'] = b => {
  const s = E.S, l = b.dataset.id ? sv.loc(b.dataset.id) : { n: '', centro: (s.centros[0] || {}).id, modo: 'doble', cap: 6 };
  if (!s.centros.length) { E.falta('Nueva área de producción', 'Primero crea un centro productivo: la sede donde está la planta.', [['ct-ed', 'Nuevo centro']]); return; }
  E.modal({
    title: l.id ? `Área ${l.n}` : 'Nueva área de producción',
    body: `${E.fld('a-n', 'Nombre del área', E.inp('a-n', `value="${esc(l.n)}" placeholder="Ej. Bordado"`))}<div class="g2">${E.fld('a-c', 'Centro productivo', E.sel('a-c', s.centros.map(c => [c.id, c.nombre]), l.centro))}${E.fld('a-m', 'Cómo se escanea el vale', E.sel('a-m', [['doble', 'Inicio y fin por separado'], ['unico', 'Un escaneo inicia y finaliza']], l.modo))}${E.fld('a-k', 'Capacidad, curvas por día', E.inp('a-k', `type="number" min="1" value="${l.cap}"`))}</div><label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="a-b" style="width:20px;height:20px" ${l.bod ? 'checked' : ''}> Trabaja directo con la bodega de producción (no tiene bodega propia)</label>`,
    onOk: f => {
      const n = E.v(f, 'a-n').trim(); if (!n) throw Error('Escribe el nombre del área.');
      const d = { n, centro: E.v(f, 'a-c'), modo: E.v(f, 'a-m'), cap: Math.max(1, E.nv(f, 'a-k')), bod: f.querySelector('#a-b').checked ? 'BP' : undefined };
      if (l.id) { Object.assign(l, d); if (!d.bod) delete l.bod; }
      else { d.id = E.nid(s.locs, 'L'); if (!d.bod) delete d.bod; s.locs.push(d); }
      E.emit('centros', `Área ${n} ${l.id ? 'actualizada' : 'creada'} en ${sv.centro(d.centro).nombre}`, ['produccion', 'productos', 'inventario']);
    }
  });
};
E.acts['ct-ed'] = b => {
  const s = E.S, c = b.dataset.id ? sv.centro(b.dataset.id) : { nombre: '', dir: '', resp: (s.empleados.find(e => /gerente/i.test(e.cargo)) || s.empleados[0] || {}).id };
  E.modal({
    title: c.id ? c.nombre : 'Nuevo centro productivo',
    body: `${E.fld('c-n', 'Nombre', E.inp('c-n', `value="${esc(c.nombre)}" placeholder="Ej. Sede de terminado"`))}${E.fld('c-d', 'Dirección', E.inp('c-d', `value="${esc(c.dir || '')}"`))}${E.fld('c-r', 'Responsable', E.sel('c-r', s.empleados.map(e => [e.id, `${e.nombre} · ${e.cargo}`]), c.resp))}`,
    onOk: f => {
      const n = E.v(f, 'c-n').trim(); if (!n) throw Error('Escribe el nombre del centro.');
      const d = { nombre: n, dir: E.v(f, 'c-d').trim(), resp: E.v(f, 'c-r') };
      if (c.id) Object.assign(c, d); else { d.id = E.nid(s.centros, 'CT', 0); s.centros.push(d); }
      E.emit('centros', `Centro ${n} ${c.id ? 'actualizado' : 'creado'}`, ['produccion', 'gastos']);
    }
  });
};
}
