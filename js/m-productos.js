/* Productos: líneas de producción, plantillas por referencia, referencias, insumos, insumos producidos, servicios, unidades y presentaciones */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const refN = id => (sv.ref(id) || {}).nombre || id;
const mpOpts = () => E.S.mp.map(m => [m.id, `${m.nombre} (${m.und})`]);
const locOpts = ids => (ids ? ids.map(sv.loc) : E.S.locs).map(l => [l.id, l.n]);
const parseCurva = txt => { const o = {}; String(txt).split(/[,;\s]+/).filter(Boolean).forEach(p => { const [t, q] = p.split(/[:=x]/).map(Number); if (t > 0 && q > 0) o[t] = (o[t] || 0) + Math.round(q); }); return o; };
const curvaTxt = c => Object.entries(c).map(([t, q]) => `${t}:${q}`).join(', ');
const margen = (precio, costo) => precio ? (precio - costo) / precio * 100 : 0;
const pct = x => x.toFixed(0) + '%';
/* filas editables: cada una es un .ln con selects e inputs marcados con data-k */
const row = (cls, cells) => `<div class="ln ${cls}" data-ln>${cells.join('')}<button type="button" class="x" data-rm aria-label="Quitar">×</button></div>`;
const selK = (k, opts, v, label) => E.sel('', opts, v, `class="inp" data-k="${k}" aria-label="${label}"`);
const inpK = (k, v, label, attrs = 'type="number" step="0.001" min="0"') => `<input class="inp" data-k="${k}" value="${esc(v ?? '')}" aria-label="${label}" ${attrs}>`;
const readRows = (form, id) => [...form.querySelectorAll(`#${id} [data-ln]`)].map(l => Object.fromEntries([...l.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value])));
const bindRows = (form, map) => {
  form.addEventListener('click', e => {
    if (e.target.closest('[data-rm]')) { e.target.closest('[data-ln]').remove(); return; }
    const add = e.target.closest('[data-add]'); if (add && map[add.dataset.add]) form.querySelector('#' + add.dataset.add).insertAdjacentHTML('beforeend', map[add.dataset.add]());
    const mv = e.target.closest('[data-mv]'); if (mv) { const r = mv.closest('[data-ln]'), sib = mv.dataset.mv === 'up' ? r.previousElementSibling : r.nextElementSibling; if (sib) mv.dataset.mv === 'up' ? sib.before(r) : sib.after(r); }
  });
};
const block = (id, title, note, inner, addLabel) => `<div><b>${title}</b>${note ? `<p class="note">${note}</p>` : ''}<div class="lines" id="${id}" style="margin-top:8px">${inner}</div><button type="button" class="btn sm" data-add="${id}" style="margin-top:8px">+ ${addLabel}</button></div>`;

/* ================= MÓDULO ================= */
E.mods.productos = v => {
  const s = E.S, st = sv.stats();
  const [tabs, cur] = E.tabs('prod', [['pl', 'Plantillas de producción'], ['ln', 'Líneas de producción'], ['ref', 'Referencias'], ['ins', 'Insumos'], ['pi', 'Insumos producidos'], ['srv', 'Servicios'], ['und', 'Unidades y presentaciones']], 'pl');
  const costos = s.plantillas.map(p => ({ p, c: sv.costoPar(p.ref), r: sv.ref(p.ref) }));
  let body = '', acts = '';
  if (cur === 'pl') {
    acts = E.btn('plt-ed', 'Nueva plantilla', 'pri');
    body = `<div class="cards3">${costos.map(({ p, c, r }) => {
      const ln = sv.linea(p.linea), mg = margen(r.precio, c);
      return `<article class="pan pcard"><div class="ph"><div><span class="tag">${esc(ln ? ln.nombre : 'Sin línea')}</span><h3>${esc(p.ref)}</h3><p class="note">${esc(r.nombre)} · ${sv.paresCurva(p)} pares por curva</p></div><span class="tag ${mg > 50 ? 'ok' : 'warn'}">${pct(mg)} margen</span></div>
        ${E.miniCurva(p.curva)}<div class="combs">${p.combs.map(c => E.comb(c, true)).join('')}</div>
        <ol class="ruta">${p.act.map(a => `<li><span title="${E.fdur(a.min)} por curva">${esc(sv.loc(a.loc).n)}</span></li>`).join('')}</ol>
        <div class="sumline"><span>Costo/par <b>${money(c)}</b></span><span>Precio <b>${money(r.precio)}</b></span><span>Curva <b>${E.fdur(sv.minCurva(p))}</b></span></div>
        <div class="acts"><button type="button" class="btn sm" data-act="plt-ver" data-id="${p.id}">Ficha completa</button><button type="button" class="btn sm" data-act="plt-ed" data-id="${p.id}">Editar</button><button type="button" class="btn sm pri" data-act="pl-new" data-pl="${p.id}">Planear</button></div></article>`;
    }).join('')}</div><p class="note" style="margin-top:10px">La plantilla es lo que el jefe de producción manda a producir: hereda de su línea las áreas, los insumos genéricos y los servicios, y agrega la curva, las combinaciones y los insumos de cada color.</p>`;
  } else if (cur === 'ln') {
    acts = E.btn('ln-ed', 'Nueva línea', 'pri');
    body = `<div class="cards3">${s.lineas.map(ln => {
      const pls = s.plantillas.filter(p => p.linea === ln.id);
      return `<article class="pan pcard"><div class="ph"><div><h3>${esc(ln.nombre)}</h3><p class="note">${esc(ln.desc || '')}</p></div><span class="tag">${pls.length} plantilla${pls.length === 1 ? '' : 's'}</span></div>
        <ol class="ruta">${ln.areas.map(a => `<li><span>${esc(sv.loc(a).n)}</span></li>`).join('')}</ol>
        <div><b class="note" style="color:var(--ink)">Insumos genéricos</b><div class="mini" style="margin-top:4px">${ln.gen.map(g => `<span>${esc(sv.mp(g.mp).nombre)} ${E.num(g.cant)} · ${esc(sv.loc(g.loc).n)}</span>`).join('')}</div></div>
        <div><b class="note" style="color:var(--ink)">Servicios al destajo</b><div class="mini" style="margin-top:4px">${ln.serv.map(x => { const sx = sv.serv(x.s); return `<span>${esc(sx.id)} ${esc(sx.n)} ${money(sx.tarifa)}/par</span>`; }).join('')}</div></div>
        <p class="note">${ln.aut.length} insumos autorizados en ${new Set(ln.aut.map(a => a.loc)).size} áreas · destajo ${money(ln.serv.reduce((a, x) => a + (sv.serv(x.s).tarifa || 0), 0))} por par</p>
        <div class="acts"><button type="button" class="btn sm" data-act="ln-ed" data-id="${ln.id}">Editar línea</button>${pls.map(p => `<button type="button" class="chip g-op" data-act="plt-ver" data-id="${p.id}">${esc(p.ref)}</button>`).join('')}</div></article>`;
    }).join('')}</div>`;
  } else if (cur === 'ref') {
    acts = E.btn('ref-ed', 'Nueva referencia', 'pri');
    body = E.table([
      { h: 'Referencia', f: r => `<b>${esc(r.id)}</b><br><span class="mut">${esc(r.nombre)}</span>` }, { h: 'Línea', f: r => esc((sv.linea(r.linea) || {}).nombre || '') },
      { h: 'Presentación', f: r => esc((s.presentaciones.find(p => p.id === r.pres) || {}).n || r.pres) },
      { h: 'Plantilla', f: r => { const p = sv.plRef(r.id); return p ? `<button type="button" class="chip g-op" data-act="plt-ver" data-id="${p.id}">${esc(p.id)}</button>` : `<button type="button" class="btn sm" data-act="plt-ed" data-ref="${esc(r.id)}">Crear plantilla</button>`; } },
      { h: 'Precio', n: 1, f: r => money(r.precio) }, { h: 'Costo/par', n: 1, f: r => sv.plRef(r.id) ? money(sv.costoPar(r.id)) : '' },
      { h: 'Margen', n: 1, f: r => sv.plRef(r.id) ? pct(margen(r.precio, sv.costoPar(r.id))) : '' },
      { h: 'En bodega', n: 1, f: r => E.int(Object.entries(s.pt).filter(([k]) => k.startsWith(r.id + '|')).reduce((a, [, q]) => a + q, 0)) },
      { h: 'En proceso', n: 1, f: r => E.int(s.lotes.filter(l => !l.fin && l.ref === r.id).reduce((a, l) => a + l.pares, 0)) },
      { h: '', f: r => `<button type="button" class="btn sm" data-act="ref-ed" data-id="${esc(r.id)}">Editar</button>` }], s.refs);
  } else if (cur === 'ins') {
    acts = E.btn('mp-ed', 'Nuevo insumo', 'pri');
    body = E.table([
      { h: 'Código', f: m => `<b>${esc(m.id)}</b>` }, { h: 'Insumo', k: 'nombre' }, { h: 'Unidad', k: 'und' },
      { h: 'Costo prom.', n: 1, f: m => money(m.costo) }, { h: 'Mínimo', n: 1, f: m => E.num(m.min) },
      { h: 'Bodega producción', n: 1, f: m => `<span style="${sv.stock(m.id) < m.min ? 'color:var(--bad);font-weight:600' : ''}">${E.num(sv.stock(m.id))}</span>` },
      { h: 'En áreas', n: 1, f: m => E.num(sv.stockTot(m.id) - sv.stock(m.id)) },
      { h: 'Proveedor', f: m => m.prov ? esc((sv.ter(m.prov) || {}).nombre || '') : '<span class="tag">Se produce</span>' },
      { h: 'Usado en', f: m => s.plantillas.filter(p => sv.recetaCurva(p, p.combs[0]).some(r => r.mp === m.id) || p.esp.some(e => e.mp === m.id)).map(p => `<span class="tag">${esc(p.ref)}</span>`).join(' ') || '<span class="mut">—</span>' },
      { h: '', f: m => `<button type="button" class="btn sm" data-act="mp-ed" data-id="${m.id}">Editar</button>` }], s.mp);
  } else if (cur === 'pi') {
    acts = E.btn('pi-ed', 'Nueva plantilla de insumo', 'pri');
    body = `<div class="cards3">${s.pinsumos.map(p => {
      const out = sv.mp(p.mp), c = p.ins.reduce((a, i) => a + i.cant * sv.mp(i.mp).costo, 0);
      return `<article class="pan pcard"><div class="ph"><div><h3>${esc(p.nombre)}</h3><p class="note">${esc(p.com || '')}</p></div><span class="tag">${esc(sv.loc(p.loc).n)}</span></div>
        <div class="sumline"><span>Produce <b>${E.num(p.cant)} ${esc(out.und)}</b> de ${esc(out.nombre)}</span></div>
        ${E.table([{ h: 'Consume', f: i => esc(sv.mp(i.mp).nombre) }, { h: 'Por tanda', n: 1, f: i => `${E.num(i.cant)} ${esc(sv.mp(i.mp).und)}` }, { h: 'Hay', n: 1, f: i => E.num(sv.stock(i.mp)) }], p.ins, { cls: '' })}
        <div class="sumline"><span>Costo por ${esc(out.und.toLowerCase())} <b>${money(c / p.cant)}</b></span><span>En bodega <b>${E.num(sv.stock(out.id))}</b></span></div>
        <div class="acts"><button type="button" class="btn sm" data-act="pi-ed" data-id="${p.id}">Editar</button><button type="button" class="btn sm pri" data-act="pi-prod" data-id="${p.id}">Producir</button></div></article>`;
    }).join('') || '<div class="empty">No hay plantillas de insumos producidos.</div>'}</div>
    <div class="sec"><h3>Producciones de insumos</h3>${E.table([{ h: 'Documento', f: x => `<b>${esc(x.id)}</b>` }, { h: 'Fecha', f: x => E.fdate(x.f) }, { h: 'Plantilla', f: x => esc((s.pinsumos.find(p => p.id === x.pi) || {}).nombre || '') }, { h: 'Tandas', n: 1, k: 'veces' }, { h: 'Producido', n: 1, f: x => E.num(x.q) }, { h: 'Costo', n: 1, f: x => money(x.costo) }], s.producidos.slice().reverse().slice(0, 30))}</div>`;
  } else if (cur === 'srv') {
    acts = E.btn('srv-ed', 'Nuevo servicio', 'pri');
    const d30 = sv.desde(30);
    body = E.table([
      { h: 'Código', f: x => `<b>${esc(x.id)}</b>` }, { h: 'Servicio', k: 'n' }, { h: 'Tipo', f: x => x.tipo === 'destajo' ? '<span class="tag warn">Destajo</span>' : '<span class="tag">Gasto</span>' },
      { h: 'Tarifa', n: 1, f: x => x.tipo === 'destajo' ? money(x.tarifa) + '/par' : '' },
      { h: 'Se usa en', f: x => x.tipo === 'destajo' ? s.lineas.flatMap(ln => ln.serv.filter(y => y.s === x.id).map(y => `<span class="tag">${esc(ln.nombre)} · ${esc(sv.loc(y.loc).n)}</span>`)).join(' ') : `<button type="button" class="chip g-fin" data-go="gastos">Gastos</button>` },
      { h: '30 días', n: 1, f: x => money(x.tipo === 'destajo' ? s.destajo.filter(d => d.serv === x.id && d.f > d30).reduce((a, d) => a + d.valor, 0) : s.gastos.filter(g => g.serv === x.id && g.f > d30).reduce((a, g) => a + g.valor, 0)) },
      { h: '', f: x => `<button type="button" class="btn sm" data-act="srv-ed" data-id="${esc(x.id)}">Editar</button>` }], s.servicios);
  } else {
    body = `<div class="row" style="margin-top:0"><div class="pan"><h3>Unidades de medida</h3><div class="mini big">${s.unidades.map(u => `<span>${esc(u)} <small>${s.mp.filter(m => m.und === u).length}</small></span>`).join('')}</div><button type="button" class="btn sm" data-act="und-new" style="margin-top:12px">+ Unidad</button><p class="note" style="margin-top:8px">«Paquete curva» es un paquete con lo justo para una curva completa, como las suelas o las plantillas de las 12 tallas.</p></div>
      <div class="pan"><h3>Presentaciones</h3>${E.table([{ h: 'Presentación', k: 'n' }, { h: 'Pares', n: 1, k: 'pares' }, { h: 'Referencias', n: 1, f: p => s.refs.filter(r => r.pres === p.id).length }], s.presentaciones, { cls: '' })}<button type="button" class="btn sm" data-act="pres-new" style="margin-top:12px">+ Presentación</button><p class="note" style="margin-top:8px">Hoy todo se produce y se vende por par${s.refs.length ? `, por ejemplo ${esc(s.refs[0].id)}-Par` : ''}.</p></div></div>`;
  }
  v.innerHTML = E.head('productos', acts)
    + E.kpis([
      { l: 'Líneas de producción', v: E.int(s.lineas.length), s: `${s.locs.length} áreas configuradas` },
      { l: 'Plantillas', v: E.int(s.plantillas.length), s: `${s.plantillas.reduce((a, p) => a + p.combs.length, 0)} combinaciones de color`, c: 'hi' },
      { l: 'Insumos', v: E.int(s.mp.length), s: `${E.mshort(st.mpValor)} en todas las bodegas` },
      { l: 'Costo promedio por par', v: E.mshort(costos.reduce((a, x) => a + x.c, 0) / (costos.length || 1)), s: 'insumos y destajo' },
      { l: 'Margen promedio', v: pct(costos.reduce((a, x) => a + margen(x.r.precio, x.c), 0) / (costos.length || 1)), s: 'precio frente a costo' }])
    + `<div class="sec">${tabs}${body}</div>`;
};

/* ================= FICHA DE LA PLANTILLA ================= */
E.acts['plt-ver'] = b => {
  const p = sv.pl(b.dataset.id), r = sv.ref(p.ref), ln = sv.linea(p.linea), pc = sv.paresCurva(p);
  const t = (rows, cols) => E.table(cols, rows, { cls: '', empty: 'Ninguno.' });
  E.modal({
    title: `Plantilla ${p.ref}`, ok: '', wide: true,
    body: `<div class="doc"><header><div><h4>${esc(r.nombre)}</h4><p class="note">${esc(p.nombre)} · línea ${esc(ln ? ln.nombre : '')} · ${p.curvas} curvas por defecto</p></div>${E.miniCurva(p.curva)}</header>
      <b>Actividades de la plantilla</b>${t(p.act, [{ h: 'Orden', f: a => p.act.indexOf(a) + 1 }, { h: 'Área', f: a => esc(sv.loc(a.loc).n) }, { h: 'Escaneo', f: a => sv.loc(a.loc).modo === 'doble' ? 'Inicio y fin' : 'Uno' }, { h: 'Tiempo estimado por curva', n: 1, f: a => E.fdur(a.min) }, { h: 'Servicio', f: a => sv.serviciosArea(p, a.loc).map(x => `${esc(x.id)} ${esc(x.n)} ${money(x.tarifa)}`).join(', ') }])}
      <b>Insumos genéricos por línea</b> <span class="note">heredados de ${esc(ln ? ln.nombre : '')}</span>${t((ln ? ln.gen : []).filter(g => p.act.some(a => a.loc === g.loc)), [{ h: 'Insumo', f: g => esc(sv.mp(g.mp).nombre) }, { h: 'Área', f: g => esc(sv.loc(g.loc).n) }, { h: 'Cant. × curva', n: 1, f: g => `${E.num(g.cant)} ${esc(sv.mp(g.mp).und)}` }])}
      <b>Insumos genéricos por plantilla</b>${t(p.gen, [{ h: 'Insumo', f: g => esc(sv.mp(g.mp).nombre) }, { h: 'Área', f: g => esc(sv.loc(g.loc).n) }, { h: 'Cant. × curva', n: 1, f: g => `${E.num(g.cant)} ${esc(sv.mp(g.mp).und)}` }])}
      <b>Insumos específicos por combinación</b>${t(p.esp, [{ h: 'Combinación', f: e => E.comb(e.comb, true) }, { h: 'Insumo', f: e => esc(sv.mp(e.mp).nombre) }, { h: 'Área', f: e => esc(sv.loc(e.loc).n) }, { h: 'Cant. × curva', n: 1, f: e => `${E.num(e.cant)} ${esc(sv.mp(e.mp).und)}` }])}
      <b>Costo por combinación</b>${t(p.combs, [{ h: 'Combinación', f: c => E.comb(c) }, { h: 'Insumos por curva', n: 1, f: c => money(sv.costoCurva(p, c)) }, { h: 'Destajo por curva', n: 1, f: () => money(sv.moPar(p) * pc) }, { h: 'Costo por par', n: 1, f: c => `<b>${money(sv.costoPar(p.ref, c))}</b>` }, { h: 'Margen', n: 1, f: c => pct(margen(r.precio, sv.costoPar(p.ref, c))) }])}
      <div class="acts" style="justify-content:flex-end"><button type="button" class="btn" data-act="plt-ed" data-id="${p.id}">Editar</button><button type="button" class="btn pri" data-act="pl-new" data-pl="${p.id}">Planear producción</button></div></div>`
  });
};

/* ================= EDITAR PLANTILLA ================= */
E.acts['plt-ed'] = b => {
  const s = E.S, p = b.dataset.id ? sv.pl(b.dataset.id) : null;
  if (!p && E.faltaProd('Nueva plantilla', 'Para crear una plantilla de producción', 3)) return;
  const libres = s.refs.filter(r => !sv.plRef(r.id) || (p && r.id === p.ref));
  if (!p && !libres.length) { E.modal({ title: 'Nueva plantilla', ok: '', body: '<p class="md">Cada referencia ya tiene su plantilla. Crea primero una referencia nueva.</p><button type="button" class="btn pri" data-act="ref-ed">Nueva referencia</button>' }); return; }
  const r0 = p ? p.ref : (b.dataset.ref || libres[0].id), ln0 = p ? p.linea : ((sv.linea(sv.ref(r0).linea) && sv.ref(r0).linea) || s.lineas[0].id);
  const d = p || { nombre: `Plantilla ${r0}`, curvas: 6, curva: { 38: 1, 39: 2, 40: 3, 41: 3, 42: 2, 43: 1 }, combs: ['NEGRO-NEGRO-NEGRO-BLANCO'], act: [], gen: [], esp: [] };
  const genRow = (g = {}) => row('', [selK('mp', mpOpts(), g.mp, 'Insumo'), inpK('cant', g.cant ?? 1, 'Cantidad por curva'), selK('loc', locOpts(), g.loc, 'Área')]);
  const espRow = (e = {}) => row('ln5', [inpK('comb', e.comb || '', 'Combinación', 'list="plt-cl" placeholder="Combinación"'), selK('mp', mpOpts(), e.mp, 'Insumo'), inpK('cant', e.cant ?? 1, 'Cantidad por curva'), selK('loc', locOpts(), e.loc, 'Área')]);
  E.modal({
    title: p ? `Editar plantilla ${p.ref}` : 'Nueva plantilla de producción', wide: true,
    body: `<div class="g2">${E.fld('pt-r', 'Referencia', E.sel('pt-r', libres.map(r => [r.id, `${r.id} · ${r.nombre}`]), r0))}${E.fld('pt-l', 'Línea de producción', E.sel('pt-l', s.lineas.map(l => [l.id, l.nombre]), ln0))}${E.fld('pt-n', 'Nombre de la plantilla', E.inp('pt-n', `value="${esc(d.nombre)}"`))}${E.fld('pt-k', 'Curvas por defecto', E.inp('pt-k', `type="number" min="1" max="30" value="${d.curvas}"`))}</div>
      <div class="g2">${E.fld('pt-c', 'Curva de tallas (talla:pares)', E.inp('pt-c', `value="${esc(curvaTxt(d.curva))}"`))}<div id="pt-cv" style="align-self:end"></div></div>
      ${E.fld('pt-co', 'Combinaciones, una por renglón (capellada-detalle-forro-suela)', `<textarea id="pt-co" name="pt-co" rows="3" spellcheck="false">${esc(d.combs.join('\n'))}</textarea>`)}<datalist id="plt-cl"></datalist>
      <div><b>Actividades de la plantilla</b><p class="note">Las áreas vienen de la línea, en su orden. Desmarca las que este zapato no usa y ajusta el tiempo estimado por curva.</p><div id="pt-act" class="acts-grid" style="margin-top:8px"></div></div>
      ${block('pt-gen', 'Insumos genéricos por plantilla', 'Se usan en todas las combinaciones de esta referencia. Cantidad por curva.', d.gen.map(genRow).join(''), 'Insumo genérico')}
      ${block('pt-esp', 'Insumos específicos por combinación', 'Cambian con el color. Cantidad por curva.', d.esp.map(espRow).join(''), 'Insumo específico')}
      <p class="note" id="pt-her"></p>`,
    onOpen: form => {
      bindRows(form, { 'pt-gen': genRow, 'pt-esp': espRow });
      const combs = () => E.v(form, 'pt-co').split('\n').map(x => x.trim().toUpperCase().replace(/\s+/g, '')).filter(Boolean);
      const drawAct = () => {
        const ln = sv.linea(E.v(form, 'pt-l')), prev = Object.fromEntries([...form.querySelectorAll('[data-act-l]')].map(r => [r.dataset.actL, { on: r.querySelector('input[type=checkbox]').checked, min: +r.querySelector('input[type=number]').value }]));
        const base = Object.fromEntries((d.act || []).map(a => [a.loc, a.min]));
        form.querySelector('#pt-act').innerHTML = ln.areas.map(l => { const pv = prev[l], on = pv ? pv.on : (!p || l in base), min = pv ? pv.min : base[l] || 60; return `<label class="actrow" data-act-l="${l}"><input type="checkbox" ${on ? 'checked' : ''}><span>${esc(sv.loc(l).n)}</span><input class="inp" type="number" min="1" value="${min}" aria-label="Minutos por curva en ${esc(sv.loc(l).n)}"><small>min</small></label>`; }).join('');
        form.querySelector('#pt-her').textContent = `Hereda de la línea ${ln.nombre}: ${ln.gen.length} insumos genéricos y ${ln.serv.length} servicios al destajo.`;
      };
      const drawCv = () => { const c = parseCurva(E.v(form, 'pt-c')); form.querySelector('#pt-cv').innerHTML = `${E.miniCurva(c)}<span class="note">${sv.pares(c)} pares por curva</span>`; form.querySelector('#plt-cl').innerHTML = combs().map(x => `<option value="${esc(x)}">`).join(''); };
      form.querySelector('#pt-l').addEventListener('change', drawAct);
      form.querySelector('#pt-c').addEventListener('input', drawCv); form.querySelector('#pt-co').addEventListener('input', drawCv);
      form.querySelector('#pt-r').addEventListener('change', e => { if (!p) form.querySelector('#pt-n').value = 'Plantilla ' + e.target.value; });
      drawAct(); drawCv();
      form._combs = combs;
    },
    onOk: form => {
      const curva = parseCurva(E.v(form, 'pt-c')), combs = form._combs(), ref = E.v(form, 'pt-r');
      if (!sv.pares(curva)) throw Error('Escribe la curva de tallas, por ejemplo 38:1, 39:2, 40:3.');
      if (!combs.length) throw Error('Escribe al menos una combinación.');
      const act = [...form.querySelectorAll('[data-act-l]')].filter(r => r.querySelector('input[type=checkbox]').checked).map(r => ({ loc: r.dataset.actL, min: Math.max(1, +r.querySelector('input[type=number]').value || 1) }));
      if (!act.length) throw Error('La plantilla necesita al menos un área.');
      const gen = readRows(form, 'pt-gen').map(x => ({ mp: x.mp, cant: +x.cant, loc: x.loc })).filter(x => x.mp && x.loc && x.cant > 0);
      const esp = readRows(form, 'pt-esp').map(x => ({ comb: x.comb.trim().toUpperCase().replace(/\s+/g, ''), mp: x.mp, cant: +x.cant, loc: x.loc })).filter(x => x.mp && x.loc && x.cant > 0);
      const malas = esp.filter(x => !combs.includes(x.comb));
      if (malas.length) throw Error(`La combinación ${malas[0].comb || '(vacía)'} no está en la lista de combinaciones.`);
      const fuera = [...gen, ...esp].filter(x => !act.some(a => a.loc === x.loc));
      if (fuera.length) throw Error(`${sv.mp(fuera[0].mp).nombre} va en ${sv.loc(fuera[0].loc).n}, pero esa área no está en las actividades.`);
      const data = { ref, linea: E.v(form, 'pt-l'), nombre: E.v(form, 'pt-n').trim() || 'Plantilla ' + ref, curvas: Math.max(1, E.nv(form, 'pt-k')), curva, combs, act, gen, esp };
      if (p) Object.assign(p, data); else { data.id = E.nid(E.S.plantillas, 'PL'); E.S.plantillas.push(data); }
      const ln = sv.linea(data.linea);
      [...gen, ...esp].forEach(x => { if (!ln.aut.some(a => a.loc === x.loc && a.mp === x.mp)) ln.aut.push({ loc: x.loc, mp: x.mp }); });
      E.emit('productos', `Plantilla ${ref} ${p ? 'actualizada' : 'creada'}: ${combs.length} combinaciones, ${act.length} áreas, costo ${money(sv.costoPar(ref))} por par`, ['produccion', 'inventario', 'centros']);
    }
  });
};

/* ================= EDITAR LÍNEA ================= */
E.acts['ln-ed'] = b => {
  if (!b.dataset.id && E.faltaProd('Nueva línea', 'Para crear una línea de producción', 1)) return;
  const s = E.S, ln = b.dataset.id ? sv.linea(b.dataset.id) : { nombre: '', desc: '', areas: (d => d.length >= 3 ? d : s.locs.map(l => l.id))(['L01', 'L06', 'L08', 'L09', 'L11'].filter(sv.loc)), gen: [], serv: [], aut: [] };
  const areaRow = (a = '') => row('ln3', [selK('loc', locOpts(), a, 'Área'), `<span class="acts"><button type="button" class="btn sm" data-mv="up" aria-label="Subir">↑</button><button type="button" class="btn sm" data-mv="down" aria-label="Bajar">↓</button></span>`]);
  const genRow = (g = {}) => row('', [selK('mp', mpOpts(), g.mp, 'Insumo'), inpK('cant', g.cant ?? 1, 'Cantidad por curva'), selK('loc', locOpts(), g.loc, 'Área')]);
  const destajos = s.servicios.filter(y => y.tipo === 'destajo');
  const srvRow = (x = {}) => row('ln3', [selK('s', destajos.map(y => [y.id, `${y.id} · ${y.n} (${money(y.tarifa)}/par)`]), x.s, 'Servicio'), selK('loc', locOpts(), x.loc, 'Área')]);
  const autRow = (a = {}) => row('ln3', [selK('loc', locOpts(), a.loc, 'Área'), selK('mp', mpOpts(), a.mp, 'Insumo')]);
  E.modal({
    title: ln.id ? `Línea ${ln.nombre}` : 'Nueva línea de producción', wide: true,
    body: `<div class="g2">${E.fld('ln-n', 'Nombre de la línea', E.inp('ln-n', `value="${esc(ln.nombre)}" placeholder="Ej. ESCOLAR"`))}${E.fld('ln-d', 'Para qué mercado', E.inp('ln-d', `value="${esc(ln.desc || '')}" placeholder="Ej. calzado para estudiantes"`))}</div>
      ${block('ln-ar', 'Áreas por donde pasa, en orden', 'Del corte al emplantillado. Usa las flechas para ordenar.', ln.areas.map(areaRow).join(''), 'Área')}
      ${block('ln-ge', 'Insumos genéricos de la línea', 'Se usan en todos los zapatos de la línea, sin importar el color. Cantidad por curva.' + (s.mp.length ? '' : ' Puedes dejarlo vacío y agregarlos después de crear los insumos.'), ln.gen.map(genRow).join(''), 'Insumo genérico')}
      ${block('ln-sv', 'Servicios asociados', 'Lo que se paga al destajo, por par, cuando el operario termina el área.' + (destajos.length ? '' : ' Aún no hay servicios de destajo: créalos en Productos, pestaña Servicios, con tipo «Pago al destajo».'), ln.serv.map(srvRow).join(''), 'Servicio')}
      ${block('ln-au', 'Insumos autorizados por área', 'Solo estos se pueden reponer en cada área cuando hay una novedad.', ln.aut.map(autRow).join(''), 'Insumo autorizado')}`,
    onOpen: form => bindRows(form, { 'ln-ar': areaRow, 'ln-ge': genRow, 'ln-sv': srvRow, 'ln-au': autRow }),
    onOk: form => {
      const n = E.v(form, 'ln-n').trim().toUpperCase(); if (!n) throw Error('Escribe el nombre de la línea.');
      const areas = [...new Set(readRows(form, 'ln-ar').map(x => x.loc).filter(Boolean))]; if (!areas.length) throw Error('La línea necesita al menos un área.');
      const gen = readRows(form, 'ln-ge').map(x => ({ mp: x.mp, cant: +x.cant, loc: x.loc })).filter(x => x.mp && x.loc && x.cant > 0);
      const serv = readRows(form, 'ln-sv').map(x => ({ s: x.s, loc: x.loc })).filter(x => x.s && x.loc);
      const aut = readRows(form, 'ln-au').map(x => ({ loc: x.loc, mp: x.mp })).filter(x => x.loc && x.mp).filter((x, i, a) => a.findIndex(y => y.loc === x.loc && y.mp === x.mp) === i);
      const fuera = [...gen, ...serv].find(x => !areas.includes(x.loc));
      if (fuera) throw Error(`${sv.loc(fuera.loc).n} tiene insumos o servicios, pero no está en las áreas de la línea.`);
      gen.forEach(x => { if (!aut.some(a => a.loc === x.loc && a.mp === x.mp)) aut.push({ loc: x.loc, mp: x.mp }); });
      const data = { nombre: n, desc: E.v(form, 'ln-d').trim(), areas, gen, serv, aut };
      if (ln.id) Object.assign(ln, data); else { data.id = E.nid(s.lineas, 'LN', 0); s.lineas.push(data); }
      E.emit('productos', `Línea ${n} ${ln.id ? 'actualizada' : 'creada'}: ${areas.length} áreas, ${serv.length} servicios al destajo`, ['produccion', 'centros', 'nomina']);
    }
  });
};

/* ================= REFERENCIA, INSUMO Y SERVICIO ================= */
E.acts['ref-ed'] = b => {
  if (!b.dataset.id && E.faltaProd('Nueva referencia', 'Para crear una referencia', 2)) return;
  const s = E.S, r = b.dataset.id ? sv.ref(b.dataset.id) : { id: '', nombre: '', linea: s.lineas[0].id, pres: (s.presentaciones[0] || {}).id || 'PAR', precio: 80000 };
  E.modal({
    title: r.id ? `Referencia ${r.id}` : 'Nueva referencia',
    body: `<div class="g2">${E.fld('rf-id', 'Código', E.inp('rf-id', `value="${esc(r.id)}" ${r.id ? 'disabled' : 'placeholder="Ej. FIVEH042"'}`))}${E.fld('rf-n', 'Nombre', E.inp('rf-n', `value="${esc(r.nombre)}"`))}${E.fld('rf-l', 'Línea de producción', E.sel('rf-l', s.lineas.map(l => [l.id, l.nombre]), r.linea))}${E.fld('rf-pr', 'Presentación', E.sel('rf-pr', s.presentaciones.map(p => [p.id, p.n]), r.pres))}${E.fld('rf-p', 'Precio por par sin IVA', E.inp('rf-p', `type="number" min="0" value="${r.precio}"`))}</div><p class="note">Las fotos y videos de la referencia se suben en Archivos. La curva, las combinaciones y los insumos van en su plantilla de producción.</p>`,
    onOk: form => {
      const id = (r.id || E.v(form, 'rf-id')).trim().toUpperCase(), n = E.v(form, 'rf-n').trim();
      if (!id || !n) throw Error('Escribe el código y el nombre.');
      if (!r.id && sv.ref(id)) throw Error('Ya existe una referencia con ese código.');
      const d = { nombre: n, linea: E.v(form, 'rf-l'), pres: E.v(form, 'rf-pr'), precio: E.nv(form, 'rf-p') };
      if (r.id) Object.assign(r, d); else s.refs.push({ id, ...d });
      E.emit('productos', `Referencia ${id} ${r.id ? 'actualizada' : 'creada'}${r.id ? '' : '. Falta su plantilla de producción'}`, ['ventas', 'inventario']);
      if (!r.id) setTimeout(() => E.acts['plt-ed']({ dataset: { ref: id } }), 60);
    }
  });
};
E.acts['mp-ed'] = b => {
  const s = E.S, m = b.dataset.id ? sv.mp(b.dataset.id) : { nombre: '', und: 'Unidad', costo: 0, min: 0, lote: 1, prov: (s.terceros.find(t => t.tipo === 'proveedor') || {}).id || '' };
  E.modal({
    title: m.id ? `Insumo ${m.id}` : 'Nuevo insumo',
    body: `${E.fld('m-n', 'Nombre', E.inp('m-n', `value="${esc(m.nombre)}"`))}<div class="g2">${E.fld('m-u', 'Unidad', E.sel('m-u', s.unidades, m.und))}${E.fld('m-c', 'Costo unitario', E.inp('m-c', `type="number" min="0" value="${m.costo}"`))}${E.fld('m-m', 'Existencia mínima', E.inp('m-m', `type="number" min="0" step="0.01" value="${m.min}"`))}${E.fld('m-l', 'Se compra de a', E.inp('m-l', `type="number" min="0.01" step="0.01" value="${m.lote || 1}"`))}${E.fld('m-p', 'Proveedor habitual', E.sel('m-p', [['', 'Sin proveedor fijo o se produce aquí'], ...s.terceros.filter(t => t.tipo === 'proveedor').map(t => [t.id, t.nombre])], m.prov || ''))}</div>`,
    onOk: form => {
      const n = E.v(form, 'm-n').trim(); if (!n) throw Error('Escribe el nombre.');
      const d = { nombre: n, und: E.v(form, 'm-u'), costo: E.nv(form, 'm-c'), min: E.nv(form, 'm-m'), lote: E.nv(form, 'm-l') || 1, prov: E.v(form, 'm-p') || null };
      if (m.id) Object.assign(m, d); else { d.id = E.nid(s.mp, 'I'); s.mp.push(d); }
      E.emit('productos', `Insumo ${n} ${m.id ? 'actualizado' : 'creado'}`, ['inventario', 'compras']);
    }
  });
};
E.acts['srv-ed'] = b => {
  const s = E.S, x = b.dataset.id ? sv.serv(b.dataset.id) : { id: '', n: '', tipo: b.dataset.tipo === 'destajo' ? 'destajo' : 'gasto', tarifa: 0 };
  E.modal({
    title: x.id ? `Servicio ${x.id}` : 'Nuevo servicio',
    body: `<div class="g2">${E.fld('sv-id', 'Código', E.inp('sv-id', `value="${esc(x.id)}" ${x.id ? 'disabled' : 'inputmode="numeric" placeholder="Ej. 012"'}`))}${E.fld('sv-n', 'Nombre', E.inp('sv-n', `value="${esc(x.n)}"`))}${E.fld('sv-t', 'Tipo', E.sel('sv-t', [['gasto', 'Gasto de la empresa'], ['destajo', 'Pago al destajo']], x.tipo))}${E.fld('sv-r', 'Tarifa por par (destajo)', E.inp('sv-r', `type="number" min="0" value="${x.tarifa || 0}"`))}</div><p class="note">Los de tipo gasto aparecen como rubros en Gastos. Los de destajo se asocian a un área en la línea de producción y se pagan al escanear.</p>`,
    onOk: form => {
      const id = (x.id || E.v(form, 'sv-id')).trim(), n = E.v(form, 'sv-n').trim();
      if (!id || !n) throw Error('Escribe el código y el nombre.');
      if (!x.id && sv.serv(id)) throw Error('Ya existe un servicio con ese código.');
      const d = { n, tipo: E.v(form, 'sv-t'), tarifa: E.nv(form, 'sv-r') };
      if (d.tipo === 'destajo' && !d.tarifa) throw Error('Escribe la tarifa por par.');
      if (x.id) Object.assign(x, d); else s.servicios.push({ id, ...d });
      s.servicios.sort((a, c) => a.id.localeCompare(c.id));
      E.emit('productos', `Servicio ${id} ${n} ${x.id ? 'actualizado' : 'creado'}`, [d.tipo === 'destajo' ? 'nomina' : 'gastos']);
    }
  });
};

/* ================= INSUMOS PRODUCIDOS ================= */
E.acts['pi-prod'] = b => {
  const p = E.S.pinsumos.find(x => x.id === b.dataset.id);
  if (!p) { E.falta('Producir insumo', 'Primero crea una plantilla de insumo producido: qué insumo sale y qué consume cada tanda.', [['pi-ed', 'Nueva plantilla de insumo']]); return; }
  const out = sv.mp(p.mp);
  E.modal({
    title: p.nombre, ok: 'Producir',
    body: `${E.fld('pi-v', 'Tandas a producir', E.inp('pi-v', 'type="number" min="1" value="1"'))}<div id="pi-s"></div>`,
    onOpen: form => { const d = () => { const v = Math.max(1, E.nv(form, 'pi-v')); form.querySelector('#pi-s').innerHTML = `<div class="sumline"><span>Produce <b>${E.num(p.cant * v)} ${esc(out.und)}</b> de ${esc(out.nombre)}</span></div>` + E.table([{ h: 'Consume', f: i => esc(sv.mp(i.mp).nombre) }, { h: 'Necesita', n: 1, f: i => `${E.num(i.cant * v)} ${esc(sv.mp(i.mp).und)}` }, { h: 'Hay', n: 1, f: i => { const ok = sv.stock(i.mp) >= i.cant * v; return `<span class="tag ${ok ? 'ok' : 'bad'}">${E.num(sv.stock(i.mp))}</span>`; } }], p.ins, { cls: '' }); }; form.addEventListener('input', d); d(); },
    onOk: form => { sv.producirInsumo(p.id, E.nv(form, 'pi-v')); }
  });
};
E.acts['pi-ed'] = b => {
  const s = E.S;
  if (!b.dataset.id && !s.locs.length) { E.faltaProd('Nueva plantilla de insumo', 'Para producir un insumo en la fábrica', 1); return; }
  if (!b.dataset.id && s.mp.length < 2) { E.falta('Nueva plantilla de insumo', 'Un insumo producido sale de otros insumos (por ejemplo, la suela pintada sale de la suela y la pintura). Crea primero al menos dos insumos: el que se produce y el que se consume.', [['mp-ed', 'Nuevo insumo']]); return; }
  const p = b.dataset.id ? s.pinsumos.find(x => x.id === b.dataset.id) : { nombre: '', mp: s.mp[0].id, cant: 1, loc: s.locs[0].id, ins: [], com: '' };
  const insRow = (i = {}) => row('ln3', [selK('mp', mpOpts(), i.mp, 'Insumo'), inpK('cant', i.cant ?? 1, 'Cantidad por tanda')]);
  E.modal({
    title: p.id ? p.nombre : 'Nueva plantilla de insumo producido', wide: true,
    body: `<div class="g2">${E.fld('pe-n', 'Nombre', E.inp('pe-n', `value="${esc(p.nombre)}"`))}${E.fld('pe-m', 'Insumo que se produce', E.sel('pe-m', mpOpts(), p.mp))}${E.fld('pe-c', 'Cantidad por tanda', E.inp('pe-c', `type="number" min="0" step="0.01" value="${p.cant}"`))}${E.fld('pe-l', 'Área donde se produce', E.sel('pe-l', locOpts(), p.loc))}</div>${E.fld('pe-o', 'Comentario', E.inp('pe-o', `value="${esc(p.com || '')}"`))}
      ${block('pe-i', 'Insumos que consume cada tanda', '', p.ins.map(insRow).join(''), 'Insumo')}`,
    onOpen: form => bindRows(form, { 'pe-i': insRow }),
    onOk: form => {
      const n = E.v(form, 'pe-n').trim(); if (!n) throw Error('Escribe el nombre.');
      const ins = readRows(form, 'pe-i').map(x => ({ mp: x.mp, cant: +x.cant })).filter(x => x.mp && x.cant > 0);
      if (!ins.length) throw Error('Indica al menos un insumo que se consume.');
      if (ins.some(x => x.mp === E.v(form, 'pe-m'))) throw Error('El insumo producido no puede consumirse a sí mismo.');
      const d = { nombre: n, mp: E.v(form, 'pe-m'), cant: E.nv(form, 'pe-c'), loc: E.v(form, 'pe-l'), ins, com: E.v(form, 'pe-o').trim() };
      if (!(d.cant > 0)) throw Error('Escribe la cantidad por tanda.');
      if (p.id) Object.assign(p, d); else { d.id = E.nid(s.pinsumos, 'PI'); s.pinsumos.push(d); const m = sv.mp(d.mp); if (m.prov) m.prov = null; }
      E.emit('productos', `Plantilla de insumo ${n} ${p.id ? 'actualizada' : 'creada'}`, ['inventario']);
    }
  });
};
E.acts['und-new'] = () => E.modal({ title: 'Nueva unidad', body: E.fld('un-n', 'Nombre de la unidad', E.inp('un-n', 'placeholder="Ej. Rollo"')), onOk: f => { const n = E.v(f, 'un-n').trim(); if (!n) throw Error('Escribe la unidad.'); if (E.S.unidades.includes(n)) throw Error('Esa unidad ya existe.'); E.S.unidades.push(n); E.emit('productos', `Unidad ${n} creada`, ['inventario']); } });
E.acts['pres-new'] = () => E.modal({ title: 'Nueva presentación', body: `<div class="g2">${E.fld('pr-n', 'Nombre', E.inp('pr-n', 'placeholder="Ej. Caja x 3"'))}${E.fld('pr-p', 'Pares', E.inp('pr-p', 'type="number" min="1" value="1"'))}</div>`, onOk: f => { const n = E.v(f, 'pr-n').trim(); if (!n) throw Error('Escribe el nombre.'); E.S.presentaciones.push({ id: E.nid(E.S.presentaciones, 'PR', 0), n, pares: Math.max(1, E.nv(f, 'pr-p')) }); E.emit('productos', `Presentación ${n} creada`, ['ventas']); } });
}
