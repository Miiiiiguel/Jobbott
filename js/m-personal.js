/* Personal y archivo: Nómina, Archivos y el visor de documentos que usan todos los módulos */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const areaN = e => e.loc ? esc(sv.loc(e.loc)?.n || '') : '<span class="mut">Administración</span>';

/* ================= NÓMINA ================= */
E.mods.nomina = v => {
  const s = E.S, pre = sv.preNomina(), last = s.nominas[s.nominas.length - 1];
  const tot = k => pre.reduce((a, l) => a + l[k], 0);
  const rows = s.empleados.map(e => ({ e, l: pre.find(x => x.emp === e.id) || { pares: 0, destajo: 0, fijo: 0, total: 0 } }));
  v.innerHTML = E.head('nomina', E.btn('no-new', 'Liquidar quincena', 'pri') + E.btn('em-ed', 'Nuevo empleado'))
    + E.kpis([
      { l: 'Destajo acumulado', v: E.mshort(tot('destajo')), s: `${E.int(tot('pares'))} pares por servicio, desde los escaneos`, c: 'hi' },
      { l: 'Salarios fijos', v: E.mshort(tot('fijo')), s: 'media quincena' },
      { l: 'Próxima liquidación', v: E.mshort(tot('total')), s: `${pre.length} personas` },
      { l: 'Última nómina', v: last ? E.mshort(last.total) : '—', s: last ? `${E.fdate(last.f)} · ${esc(last.periodo)}` : 'sin liquidar' }])
    + `<div class="sec"><h3>Lo que lleva cada persona en esta quincena</h3>${E.table([
      { h: 'Empleado', f: r => `<b>${esc(r.e.nombre)}</b><br><span class="mut">${esc(r.e.cargo)}</span>` },
      { h: 'Área', f: r => areaN(r.e) },
      { h: 'Pago', f: r => `<span class="tag ${r.e.pago === 'destajo' ? 'warn' : ''}">${r.e.pago === 'destajo' ? 'Destajo' : 'Fijo'}</span>` },
      { h: 'Pares', n: 1, f: r => r.e.pago === 'destajo' ? E.int(r.l.pares) : '' },
      { h: 'Destajo', n: 1, f: r => r.l.destajo ? money(r.l.destajo) : '' }, { h: 'Fijo', n: 1, f: r => r.l.fijo ? money(r.l.fijo) : '' },
      { h: 'Total', n: 1, f: r => `<b>${money(r.l.total)}</b>` },
      { h: '', f: r => `<span class="acts">${r.e.pago === 'destajo' ? `<button type="button" class="btn sm" data-act="em-ver" data-id="${r.e.id}">Detalle</button>` : ''}<button type="button" class="btn sm" data-act="em-ed" data-id="${r.e.id}">Editar</button></span>` }], rows)}</div>`
    + `<div class="sec"><h3>Nóminas liquidadas</h3>${E.table([{ h: 'Nómina', f: n => `<button type="button" class="chip g-per" data-act="doc-ver" data-id="${n.id}">${esc(n.id)}</button>` }, { h: 'Fecha', f: n => E.fdate(n.f) }, { h: 'Periodo', k: 'periodo' }, { h: 'Personas', n: 1, f: n => n.lin.length }, { h: 'Pagado desde', f: n => esc(sv.ctaName(n.cta)) }, { h: 'Total', n: 1, f: n => money(n.total) }], s.nominas.slice().reverse(), { empty: 'Aún no se ha liquidado ninguna nómina.' })}</div>
      <p class="note" style="margin-top:12px">Esta liquidación cubre fijo y destajo. Prestaciones, seguridad social y nómina electrónica se agregan según la ley de tu país.</p>`;
};
E.acts['no-new'] = () => {
  const s = E.S, pre = sv.preNomina(), total = pre.reduce((a, l) => a + l.total, 0);
  E.modal({
    title: 'Liquidar quincena', ok: `Pagar ${money(total)}`, wide: true,
    body: `<div class="g2">${E.fld('n-p', 'Periodo', E.inp('n-p', `value="Quincena al ${E.fdate(E.today())}"`))}${E.fld('n-c', 'Se paga desde', E.sel('n-c', sv.ctas(), s.bancos[0]?.id))}</div>${E.table([{ h: 'Empleado', k: 'n' }, { h: 'Pares', n: 1, f: l => l.pares || '' }, { h: 'Destajo', n: 1, f: l => money(l.destajo) }, { h: 'Fijo', n: 1, f: l => money(l.fijo) }, { h: 'Total', n: 1, f: l => `<b>${money(l.total)}</b>` }], pre, { empty: 'No hay nada por liquidar.' })}<p class="note">El destajo queda marcado como pagado, sale el dinero de la cuenta y los desprendibles quedan en Archivos.</p>`,
    onOk: f => sv.nomina({ periodo: E.v(f, 'n-p').trim() || 'Quincena', cta: E.v(f, 'n-c') })
  });
};
E.acts['em-ver'] = b => {
  const e = sv.emp(b.dataset.id), all = E.S.destajo.filter(x => x.emp === e.id), d = all.slice().reverse().slice(0, 80), pend = all.filter(x => !x.pagado);
  const bySrv = {}; pend.forEach(x => { const k = `${x.serv} ${(sv.serv(x.serv) || {}).n || ''}`; bySrv[k] = (bySrv[k] || 0) + x.valor; });
  E.modal({
    title: e.nombre, ok: '', wide: true,
    body: `<p class="md">${esc(e.cargo)} · ${areaN(e)}</p><div class="sumline"><span>Pendiente <b>${money(pend.reduce((a, x) => a + x.valor, 0))}</b></span><span>Tareas <b>${pend.length}</b></span><span>Pares <b>${E.int(pend.reduce((a, x) => a + x.pares, 0))}</b></span></div>${Object.keys(bySrv).length ? E.hbars(Object.entries(bySrv).map(([l, v]) => ({ l, v, t: E.mshort(v), c: 'gold' }))) : ''}
      ${E.table([{ h: 'Fecha', f: x => E.fdate(x.f) }, { h: 'Tarea', f: x => `<button type="button" class="chip g-op" data-act="lote-ver" data-id="${esc(x.lote)}">${esc(x.lote)}</button>` }, { h: 'Área', f: x => esc(sv.loc(x.loc)?.n || '') }, { h: 'Servicio', f: x => `${esc(x.serv)} ${esc((sv.serv(x.serv) || {}).n || '')}` }, { h: 'Pares', n: 1, k: 'pares' }, { h: 'Valor', n: 1, f: x => money(x.valor) }, { h: 'Estado', f: x => x.pagado ? `<button type="button" class="tag ok tagbtn" data-act="doc-ver" data-id="${esc(x.pagado)}" title="Ver la nómina ${esc(x.pagado)}">Pagado ${esc(x.pagado)}</button>` : '<span class="tag warn">Pendiente</span>' }], d, { empty: 'Sin destajo registrado.' })}`
  });
};
E.acts['em-ed'] = b => {
  const s = E.S, e = b.dataset.id ? sv.emp(b.dataset.id) : { nombre: '', cargo: '', loc: (s.locs[0] || {}).id || '', pago: s.locs.length ? 'destajo' : 'fijo', base: 0, activo: true };
  E.modal({
    title: e.id ? e.nombre : 'Nuevo empleado',
    body: `${E.fld('e-n', 'Nombre completo', E.inp('e-n', `value="${esc(e.nombre)}"`))}<div class="g2">${E.fld('e-c', 'Cargo', E.inp('e-c', `value="${esc(e.cargo)}"`))}${E.fld('e-ct', 'Área donde trabaja', E.sel('e-ct', [['', 'Administración'], ...s.locs.map(l => [l.id, `${l.n} · ${(sv.centro(l.centro) || {}).nombre || ''}`])], e.loc || ''))}${E.fld('e-p', 'Forma de pago', E.sel('e-p', [['destajo', 'Destajo por par'], ['fijo', 'Salario fijo']], e.pago))}${E.fld('e-b', 'Salario mensual (si es fijo)', E.inp('e-b', `type="number" min="0" value="${e.base || 0}"`))}${E.fld('e-a', 'Estado', E.sel('e-a', [['1', 'Activo'], ['0', 'Retirado']], e.activo === false ? '0' : '1'))}</div>`,
    onOk: f => {
      const n = E.v(f, 'e-n').trim(); if (!n) throw Error('Escribe el nombre.');
      const d = { nombre: n, cargo: E.v(f, 'e-c').trim() || 'Operario', loc: E.v(f, 'e-ct') || null, pago: E.v(f, 'e-p'), base: E.nv(f, 'e-b'), activo: E.v(f, 'e-a') === '1' };
      if (d.pago === 'fijo' && !d.base) throw Error('Escribe el salario mensual.');
      if (e.id) Object.assign(e, d); else { d.id = E.nid(s.empleados, 'E'); s.empleados.push(d); }
      E.emit('nomina', `Empleado ${n} ${e.id ? 'actualizado' : 'creado'}`, d.loc ? ['centros', 'produccion'] : []);
    }
  });
};

/* ================= ARCHIVOS ================= */
E.mods.archivos = v => {
  const s = E.S, q = (E.ui.qarc || '').toLowerCase(), fm = E.ui.farc || '';
  const rows = s.archivos.slice().reverse().filter(a => (!fm || a.mod === fm) && (!q || (a.doc + ' ' + a.tipo + ' ' + (a.desc || '')).toLowerCase().includes(q)));
  const byT = {}; s.archivos.forEach(a => { byT[a.tipo] = (byT[a.tipo] || 0) + 1; });
  const adj = s.archivos.filter(a => !a.auto);
  v.innerHTML = E.head('archivos', `<label class="btn pri" for="arc-in">Adjuntar archivo</label><input type="file" id="arc-in" multiple hidden>`)
    + E.kpis([
      { l: 'Documentos', v: E.int(s.archivos.length), s: 'en el archivo', c: 'hi' },
      { l: 'Generados solos', v: E.int(s.archivos.length - adj.length), s: 'por los módulos' },
      { l: 'Adjuntos', v: E.int(adj.length), s: 'subidos a mano' },
      { l: 'Hoy', v: E.int(s.archivos.filter(a => a.f === E.today()).length), s: 'documentos nuevos' }])
    + `<div class="row"><div class="pan"><h3>Por tipo</h3>${E.hbars(Object.entries(byT).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([l, x]) => ({ l, v: x, t: E.int(x), c: 'gold' })))}</div><div class="pan drop" id="arc-drop" style="display:grid;place-items:center;gap:6px"><b>Suelta aquí facturas de proveedores, fotos de muestras o contratos</b><span class="note">Se registran con fecha y módulo. Las imágenes pequeñas se pueden previsualizar.</span></div></div>`
    + `<div class="sec"><div class="search"><input class="inp" id="q-arc" type="search" placeholder="Buscar documento" value="${esc(E.ui.qarc || '')}" aria-label="Buscar documento">${E.sel('f-arc', [['', 'Todos los módulos'], ...Object.keys(E.meta).filter(k => k !== 'inicio').map(k => [k, E.meta[k].t])], fm, 'class="inp" aria-label="Filtrar por módulo"')}</div>
      ${E.table([{ h: 'Fecha', f: a => E.fdate(a.f) }, { h: 'Documento', f: a => `<b>${esc(a.doc)}</b>` }, { h: 'Tipo', k: 'tipo' }, { h: 'Módulo', f: a => E.meta[a.mod] ? E.chip(a.mod) : '' }, { h: 'Detalle', k: 'desc' }, { h: '', f: a => `<button type="button" class="btn sm" data-act="doc-ver" data-id="${esc(a.auto ? a.doc : a.id)}">Ver</button>` }], rows.slice(0, 150), { empty: 'Nada coincide con el filtro.' })}</div>`;
  const add = files => {
    [...files].forEach(file => {
      const rec = { id: sv.next('AR'), f: E.today(), tipo: 'Adjunto', doc: file.name, mod: fm || 'archivos', desc: `${(file.size / 1024).toFixed(0)} KB · ${file.type || 'archivo'}`, auto: false };
      s.archivos.push(rec);
      if (E.nube && E.nube.on) E.nube.subir(file, rec);
      else if (/^image\//.test(file.type) && file.size < 180000) { const r = new FileReader(); r.onload = () => { rec.img = r.result; E.save(); }; r.readAsDataURL(file); }
      E.emit('archivos', `Adjunto ${file.name} registrado`, fm ? [fm] : []);
    });
    E.refresh();
  };
  v.querySelector('#arc-in').addEventListener('change', e => add(e.target.files));
  const dz = v.querySelector('#arc-drop');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('on'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('on'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('on'); add(e.dataTransfer.files); });
  v.querySelector('#f-arc').addEventListener('change', e => { E.ui.farc = e.target.value; E.refresh(); });
  const qi = v.querySelector('#q-arc');
  qi.addEventListener('input', () => { E.ui.qarc = qi.value; clearTimeout(E._at); E._at = setTimeout(() => { E.refresh(); const n = document.querySelector('#q-arc'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
};

/* ================= VISOR DE DOCUMENTOS ================= */
/* el NIT de la empresa: el de sus ajustes; la demostración conserva el de ejemplo */
E.nitEmpresa = () => E.S.cfg.nit || (E.nube && E.nube.on ? '' : '900.555.214-3');
const docHead = (titulo, id, f, quien, extra = '') => `<header><div><p class="note">${esc(E.S.cfg.empresa)}${E.nitEmpresa() ? ' · NIT ' + esc(E.nitEmpresa()) : ''}</p><h4>${esc(titulo)} ${esc(id)}</h4><p class="note">${E.flong(f)}</p></div><div style="text-align:right">${quien}${extra}</div></header>`;
E.acts['doc-ver'] = b => {
  const s = E.S, id = b.dataset.id;
  /* un solo botón abre cualquier código: cada tipo va a su propio visor */
  if (sv.plan(id)) return E.acts['pl-ver'](b);
  if (sv.lote(id)) return E.acts['lote-ver'](b);
  if (sv.pedido && sv.pedido(id)) return E.acts['pd-ver'](b);
  if (sv.ter(id)) return E.acts['ter-ver'](b);
  if (sv.emp(id)) return E.acts['em-ver'](b);
  let body = '', title = id;
  const en = s.envios.find(x => x.id === id), ds = s.destajo.find(x => x.id === id);
  const v = s.ventas.find(x => x.id === id), c = s.compras.find(x => x.id === id), ab = s.abonos.find(x => x.id === id), g = s.gastos.find(x => x.id === id), n = s.nominas.find(x => x.id === id), cc = s.cierres.find(x => x.id === id), ct = s.cortes.find(x => x.id === id), att = s.archivos.find(x => x.id === id && !x.auto);
  if (v) {
    const t = sv.ter(v.cli); title = 'Factura de venta';
    const su = (t.sucs || []).find(x => x.n === v.suc);
    body = docHead('Factura', id, v.f, `<b>${esc(t.nombre)}</b><p class="note">${t.nit ? `NIT ${esc(t.nit)} · ` : ''}${esc(su ? su.n + ', ' + su.ciudad : t.ciudad)}</p>`)
      + E.table([{ h: 'Referencia', f: i => esc(sv.ref(i.ref).nombre) }, { h: 'Combinación', f: i => E.comb(i.comb, 1) }, { h: 'Talla', n: 1, k: 'talla' }, { h: 'Pares', n: 1, k: 'cant' }, { h: 'Precio', n: 1, f: i => money(i.precio) }, { h: 'Total', n: 1, f: i => money(i.cant * i.precio) }], v.items, { cls: '' })
      + `<div class="pl"><span>Subtotal</span><b>${money(v.sub)}</b></div><div class="pl"><span>IVA ${s.cfg.iva}%</span><b>${money(v.iva)}</b></div><div class="pl tot"><span>Total</span><b>${money(v.total)}</b></div><div class="sumline"><span>${v.forma === 'credito' ? 'Crédito, vence ' + E.fdate(v.venc) : 'Contado en ' + esc(sv.ctaName(v.cta))}</span><span>Saldo <b>${money(v.saldo)}</b></span>${v.pedido ? `<span>Pedido ${E.lkDoc ? E.lkDoc(v.pedido) : esc(v.pedido)}</span>` : ''}<span>Costo <b>${money(v.costo)}</b></span></div>`;
  } else if (c) {
    const t = sv.ter(c.prov); title = 'Orden de compra';
    body = docHead(title, id, c.f, `<b>${esc(t.nombre)}</b><p class="note">${t.nit ? `NIT ${esc(t.nit)} · ` : ''}${esc(t.ciudad)}</p>`)
      + E.table([{ h: 'Insumo', f: i => esc(sv.mp(i.mp)?.nombre) }, { h: 'Cantidad', n: 1, f: i => `${E.num(i.cant)} ${esc(sv.mp(i.mp)?.und)}` }, { h: 'Unitario', n: 1, f: i => money(i.costo) }, { h: 'Total', n: 1, f: i => money(i.cant * i.costo) }], c.items, { cls: '' })
      + `<div class="pl tot"><span>Total</span><b>${money(c.total)}</b></div><div class="sumline"><span>${c.forma === 'credito' ? 'Crédito, vence ' + E.fdate(c.venc) : 'Contado desde ' + esc(sv.ctaName(c.cta))}</span><span>Saldo <b>${money(c.saldo)}</b></span>${c.origen === 'planeacion' ? '<span>Generada desde una planeación</span>' : ''}</div><p class="note">Los insumos entraron a la Bodega de producción.</p>`;
  } else if (ab) {
    const t = sv.ter(ab.ter); title = ab.tipo === 'cxc' ? 'Recibo de caja' : 'Comprobante de egreso';
    body = docHead(title, id, ab.f, `<b>${esc(t.nombre)}</b>`) + `<div class="pl"><span>Abona a</span><b>${esc(ab.doc)}</b></div><div class="pl"><span>${ab.tipo === 'cxc' ? 'Entró a' : 'Salió de'}</span><b>${esc(sv.ctaName(ab.cta))}</b></div><div class="pl tot"><span>Valor</span><b>${money(ab.valor)}</b></div>`;
  } else if (g) {
    title = 'Soporte de gasto';
    body = docHead(title, id, g.f, `<span class="tag">${esc(g.serv)} ${esc(g.cat)}</span>`) + `<div class="pl"><span>Descripción</span><b>${esc(g.desc)}</b></div><div class="pl"><span>Centro</span><b>${esc(g.centro ? sv.centro(g.centro)?.nombre : 'Administración general')}</b></div>`
      + (g.forma === 'credito' ? `<div class="pl"><span>A crédito con</span><b>${esc(sv.ter(g.prov).nombre)}</b></div><div class="pl"><span>Vence</span><b>${E.fdate(g.venc)}</b></div><div class="pl"><span>Saldo</span><b>${money(g.saldo)}</b></div>` : `<div class="pl"><span>Pagado desde</span><b>${esc(sv.ctaName(g.cta))}</b></div>`)
      + `<div class="pl tot"><span>Valor</span><b>${money(g.valor)}</b></div>`;
  } else if (n) {
    title = 'Nómina';
    body = docHead('Nómina', id, n.f, `<b>${esc(n.periodo)}</b><p class="note">Desde ${esc(sv.ctaName(n.cta))}</p>`) + E.table([{ h: 'Empleado', k: 'n' }, { h: 'Pares', n: 1, f: l => l.pares || '' }, { h: 'Destajo', n: 1, f: l => money(l.destajo) }, { h: 'Fijo', n: 1, f: l => money(l.fijo) }, { h: 'Neto', n: 1, f: l => money(l.total) }], n.lin, { cls: '' }) + `<div class="pl tot"><span>Total pagado</span><b>${money(n.total)}</b></div>`;
  } else if (cc) {
    title = 'Cierre de caja';
    body = docHead(`${title} · ${sv.ctaName(cc.caja || 'caja')}`, id, cc.f, `<span class="tag ${cc.dif < 0 ? 'bad' : 'ok'}">${cc.dif ? (cc.dif > 0 ? 'Sobrante' : 'Faltante') : 'Cuadrado'}</span>`) + `<div class="pl"><span>Según sistema</span><b>${money(cc.sis)}</b></div><div class="pl"><span>Contado</span><b>${money(cc.contado)}</b></div><div class="pl tot"><span>Diferencia</span><b>${money(cc.dif)}</b></div>`;
  } else if (ct) {
    title = 'Cierre contable';
    const pl = (l, x, c = '') => `<div class="pl ${c}"><span>${l}</span><b>${money(x)}</b></div>`;
    body = docHead(title, id, ct.f, `<b>${E.fdate(ct.desde)} a ${E.fdate(ct.hasta)}</b>`) + pl('Ingresos por ventas', ct.ingresos) + pl('Costo de ventas', -ct.costos, 'sub') + (ct.varProd ? pl('Variaciones de producción', -ct.varProd, 'sub') : '') + pl('Utilidad bruta', ct.bruta, 'tot') + pl('Gastos operacionales', -ct.gastos, 'sub') + pl('Nómina de salario fijo', -ct.nomAdm, 'sub') + pl('Otros ingresos', ct.otrosIng, 'sub') + pl('Otros egresos', -ct.otrosEgr, 'sub') + pl('Utilidad que pasó al patrimonio', ct.utilidad, 'tot') + `<p class="note">IVA generado: ${money(ct.iva)} · ${E.int(ct.pares)} pares vendidos.</p>`;
  } else if (en) {
    const nv = s.novedades.find(x => x.id === id);
    title = nv ? 'Reposición de material' : 'Envío entre bodegas';
    body = docHead(title, id, en.f, `<b>${esc(sv.bod(en.de))} → ${esc(sv.bod(en.a))}</b><p class="note">${esc(nv ? nv.motivo : en.motivo || '')}</p>`)
      + E.table([{ h: 'Insumo', f: i => esc((sv.mp(i.mp) || {}).nombre || i.mp) }, { h: 'Cantidad', n: 1, f: i => `${E.num(i.cant)} ${esc((sv.mp(i.mp) || {}).und || '')}` }, { h: 'Costo', n: 1, f: i => money(i.cant * ((sv.mp(i.mp) || {}).costo || 0)) }], en.items, { cls: '' })
      + (nv ? `<p class="note">Lo perdido o dañado salió de ${esc(sv.bod(en.a))} y se repuso desde la ${esc(sv.bod(en.de).toLowerCase())}.${nv.lote ? ' El costo se cargó al lote.' : ' Sin lote: el costo va a otros egresos.'}</p>` : '');
  } else if (ds) {
    title = 'Destajo';
    const sx = sv.serv(ds.serv) || {};
    body = docHead('Destajo', id, ds.f, `<b>${esc((sv.emp(ds.emp) || {}).nombre || ds.emp)}</b><p class="note">${esc((sv.loc(ds.loc) || {}).n || '')}</p>`)
      + `<div class="pl"><span>Servicio</span><b>${esc(ds.serv)} ${esc(sx.n || '')}</b></div><div class="pl"><span>Pares</span><b>${ds.pares}</b></div><div class="pl"><span>Tarifa por par</span><b>${money(sx.tarifa || 0)}</b></div><div class="pl tot"><span>Valor</span><b>${money(ds.valor)}</b></div><p class="note">${ds.pagado ? 'Pagado en la nómina ' + esc(ds.pagado) + '.' : 'Pendiente: se paga en la próxima liquidación de nómina.'}</p>`;
  } else if (att) {
    title = 'Adjunto';
    body = docHead('Adjunto', '', att.f, E.meta[att.mod] ? E.chip(att.mod) : '') + `<div class="pl"><span>Archivo</span><b style="overflow-wrap:anywhere">${esc(att.doc)}</b></div><div class="pl"><span>Detalle</span><b>${esc(att.desc)}</b></div>` + (att.ruta ? `${/^image\//.test(att.mime || '') ? `<img class="nb-prev" alt="${esc(att.doc)}" style="max-width:100%;border-radius:10px;min-height:40px">` : ''}<p class="acts" style="margin:10px 0 0"><button type="button" class="btn pri" data-act="arc-abrir" data-id="${esc(att.id)}">Abrir archivo</button><button type="button" class="btn" data-act="arc-bajar" data-id="${esc(att.id)}">Descargar</button></p><p class="note">Guardado en la nube de la empresa. Solo lo ven las personas con cuenta.</p>`
      : att.subiendo ? '<p class="note">Subiendo a la nube…</p>'
      : att.img && /^data:image\//.test(att.img) ? `<img src="${esc(att.img)}" alt="${esc(att.doc)}" style="max-width:100%;border-radius:10px">`
      : `<p class="note">${E.nube && E.nube.disponible ? 'Este adjunto se registró en la demostración: el archivo quedó solo en el equipo donde se subió.' : 'En la demostración solo se guardan las fotos pequeñas. En la versión con cuentas, cada archivo se guarda completo en la nube.'}</p>`);
  } else if (sv.trf && sv.trf(id)) {
    const t = sv.trf(id), ms = s.movs.filter(m => m.doc === id);
    const est = { pendiente: ['warn', 'Por aceptar'], aceptada: ['ok', 'Aceptada'], rechazada: ['bad', 'Rechazada'], anulada: ['', 'Anulada'] }[t.estado] || ['', t.estado];
    title = 'Nota de transferencia';
    body = docHead(title, id, t.f, `<span class="tag ${est[0]}">${est[1]}</span>`)
      + `<div class="pl"><span>Sale de</span><b>${esc(sv.ctaName(t.de))}</b></div><div class="pl"><span>Entra a</span><b>${esc(sv.ctaName(t.a))}</b></div>`
      + `<div class="pl"><span>La envió</span><b>${esc(t.porN || (t.por ? sv.trfNombre(t.por) : 'Gerencia'))} · ${E.fdate(t.f)} ${esc(t.h || '')}</b></div><div class="pl"><span>La acepta</span><b>${esc(sv.trfNombre(t.recibe))}</b></div>`
      + (t.estado !== 'pendiente' ? `<div class="pl"><span>${est[1]}</span><b>${esc(t.quienN || (t.quien ? sv.trfNombre(t.quien) : 'Gerencia'))} · ${E.fdate(t.fin)} ${esc(t.hfin || '')}</b></div>` : '')
      + (t.motivo ? `<div class="pl"><span>Motivo</span><b>${esc(t.motivo)}</b></div>` : '')
      + `<div class="pl tot"><span>Valor</span><b>${money(t.valor)}</b></div>`
      + (ms.length ? E.table([{ h: 'Cuenta', f: m => esc(sv.ctaName(m.cta)) }, { h: 'Concepto', k: 'c' }, { h: 'Ingreso', n: 1, f: m => m.tipo === 'ingreso' ? money(m.v) : '' }, { h: 'Egreso', n: 1, f: m => m.tipo === 'egreso' ? money(m.v) : '' }], ms, { cls: '' }) : '')
      + (t.estado === 'pendiente' && E.trfLista ? `<p class="note">El dinero va en camino: ya salió de ${esc(sv.ctaName(t.de))} y entra a ${esc(sv.ctaName(t.a))} cuando la acepten.</p>${E.trfLista([t])}` : '');
  } else {
    const ms = s.movs.filter(m => m.doc === id), k = s.kardex.filter(x => x.doc === id), a = s.archivos.find(x => x.doc === id);
    title = a ? a.tipo : 'Documento';
    body = docHead(title, id, (ms[0] || k[0] || a || { f: E.today() }).f, a && E.meta[a.mod] ? E.chip(a.mod) : '')
      + (ms.length ? E.table([{ h: 'Cuenta', f: m => esc(sv.ctaName(m.cta)) }, { h: 'Concepto', k: 'c' }, { h: 'Ingreso', n: 1, f: m => m.tipo === 'ingreso' ? money(m.v) : '' }, { h: 'Egreso', n: 1, f: m => m.tipo === 'egreso' ? money(m.v) : '' }], ms, { cls: '' }) : '')
      + (k.length ? E.table([{ h: 'Ítem', k: 'nombre' }, { h: 'Movimiento', f: x => x.tipo }, { h: 'Cantidad', n: 1, f: x => `${E.num(x.cant)} ${esc(x.und)}` }, { h: 'Saldo', n: 1, f: x => E.num(x.saldo) }], k, { cls: '' }) : '')
      + (a ? `<p class="note">${esc(a.desc || '')}</p>` : '');
  }
  const links = [...new Set([...s.movs.filter(m => m.doc === id).map(m => sv.ctaMod(m.cta)), ...(s.kardex.some(x => x.doc === id) ? ['inventario'] : []), ...(s.abonos.some(x => x.doc === id) ? ['cuadres'] : []), 'archivos'])];
  const m = E.modal({ title, ok: '', wide: true, body: `<div class="doc">${body}${E.hilo ? E.hilo(id) : ''}<p class="ml"><span>Este documento movió</span>${links.map(E.chip).join('')}</p></div>` });
  const im = m.el.querySelector('.nb-prev');
  if (im && att && E.nube) E.nube.vistaPrevia(att, im);
};
E.acts['arc-abrir'] = b => { const a = E.S.archivos.find(x => x.id === b.dataset.id); if (a && E.nube) E.nube.abrirArchivo(a, false); };
E.acts['arc-bajar'] = b => { const a = E.S.archivos.find(x => x.id === b.dataset.id); if (a && E.nube) E.nube.abrirArchivo(a, true); };
}
