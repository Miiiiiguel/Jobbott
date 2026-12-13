/* Finanzas: Caja (una por usuario), Bancos, Cuadres y Gastos */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const origen = m => E.meta[m.mod] ? E.chip(m.mod) : '';
const ledger = cta => { let s = 0; return E.S.movs.filter(m => m.cta === cta).map(m => ({ ...m, run: (s += m.tipo === 'ingreso' ? m.v : -m.v) })).reverse(); };
const movTable = (rows, empty) => E.table([
  { h: 'Fecha', f: m => E.fdate(m.f) }, { h: 'Documento', f: m => `<button type="button" class="lk" data-act="doc-ver" data-id="${esc(m.doc)}">${esc(m.doc)}</button>` }, { h: 'Concepto', k: 'c' }, { h: 'Origen', f: origen },
  { h: 'Entrada', n: 1, f: m => m.tipo === 'ingreso' ? `<span style="color:var(--ok)">+${money(m.v)}</span>` : '' },
  { h: 'Salida', n: 1, f: m => m.tipo === 'egreso' ? `−${money(m.v)}` : '' }, { h: 'Saldo', n: 1, f: m => money(m.run) }], rows, { empty });
const porOrigen = (cta, tipo) => {
  const d30 = sv.desde(30), by = {};
  E.S.movs.filter(m => (Array.isArray(cta) ? cta.includes(m.cta) : m.cta === cta) && m.tipo === tipo && m.f > d30 && m.doc !== 'SI').forEach(m => { by[m.mod] = (by[m.mod] || 0) + m.v; });
  return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ l: E.short(k), v, t: E.mshort(v), c: tipo === 'ingreso' ? 'ok' : '' }));
};
const flow = (id, t, d) => E.S.movs.filter(m => m.cta === id && m.tipo === t && m.f > d && m.doc !== 'SI').reduce((a, m) => a + m.v, 0);

/* lo disponible en la cuenta elegida, en vivo: si el valor no alcanza, se dice de una vez (y al guardar no deja) */
const saldoVivo = (f, ctaId, valId, despuesDe, aplica = () => true) => {
  const box = document.createElement('p'); box.className = 'note dispo'; box.setAttribute('aria-live', 'polite');
  const fld = f.querySelector('#' + despuesDe); (fld.closest('.g2') || fld.closest('label') || fld).after(box);
  const d = () => {
    if (!aplica()) { box.hidden = true; return; }
    const c = E.v(f, ctaId), disp = sv.saldo(c), v = E.nv(f, valId); box.hidden = false;
    box.innerHTML = v > disp ? `<b style="color:var(--bad)">No alcanza: en ${esc(sv.ctaName(c))} hay ${money(disp)} y quieres sacar ${money(v)}.</b> Registra primero la entrada de ese dinero, elige otra cuenta${f.querySelector('#g-f') ? ' o déjalo a crédito' : ''}.` : `Disponible en ${esc(sv.ctaName(c))}: <b>${money(disp)}</b>`;
  };
  f.addEventListener('input', d); f.addEventListener('change', d); d();
  return d;
};
/* la caja de quien está usando la app (en la nube), si tiene una */
const miCaja = () => { const y = E.quienSoy(), c = y.emp && E.S.cajas.find(x => x.usuario === y.emp); return c ? c.id : 'caja'; };
E.miCaja = miCaja;

/* ================= CAJA ================= */
E.mods.caja = v => {
  const s = E.S, hoy = E.today(), d30 = sv.desde(30), st = sv.stats();
  const [tabs, cur] = E.tabs('caja', [...s.cajas.map(c => [c.id, c.nombre]), ['inf', 'Informe de cajas']], s.cajas.some(c => c.id === miCaja()) ? miCaja() : s.cajas[0].id);
  const cj = s.cajas.find(c => c.id === cur);
  let acts, kp, body;
  if (cj) {
    const m = s.movs.filter(x => x.cta === cj.id && x.f === hoy), lc = s.cierres.filter(c => c.caja === cj.id).pop();
    acts = E.btn('mv-new', 'Entrada de dinero', 'pri', `data-tipo="ingreso" data-cta="${cj.id}"`) + E.btn('mv-new', 'Salida de dinero', '', `data-tipo="egreso" data-cta="${cj.id}"`) + E.btn('tr-new', 'Transferir efectivo', '', `data-de="${cj.id}"`) + E.btn('cc-new', 'Cierre de caja', '', `data-caja="${cj.id}"`);
    kp = [
      { l: cj.nombre, v: money(sv.saldo(cj.id)), s: `a cargo de ${esc((sv.emp(cj.usuario) || {}).nombre || '')}`, c: 'hi' },
      { l: 'Entró hoy', v: E.mshort(m.filter(x => x.tipo === 'ingreso').reduce((a, x) => a + x.v, 0)), s: `${m.filter(x => x.tipo === 'ingreso').length} movimientos` },
      { l: 'Salió hoy', v: E.mshort(m.filter(x => x.tipo === 'egreso').reduce((a, x) => a + x.v, 0)), s: `${m.filter(x => x.tipo === 'egreso').length} movimientos` },
      { l: 'Último cierre', v: lc ? E.fdate(lc.f) : 'Ninguno', s: lc ? (lc.dif ? `${lc.dif > 0 ? 'Sobró' : 'Faltó'} ${money(Math.abs(lc.dif))}` : 'Cuadró exacto') : 'haz el arqueo al final del día', c: lc && lc.dif < 0 ? 'bad' : '' },
      { l: 'Todas las cajas', v: E.mshort(st.caja), s: `${s.cajas.length} cajas, una por usuario` }];
    body = `<div class="row" style="margin-top:0"><div class="pan"><h3>De dónde entra, 30 días</h3>${E.hbars(porOrigen(cj.id, 'ingreso'))}</div><div class="pan"><h3>A dónde sale, 30 días</h3>${E.hbars(porOrigen(cj.id, 'egreso'))}</div></div>
      <div class="sec"><h3>Movimientos de ${esc(cj.nombre)}</h3>${movTable(ledger(cj.id).slice(0, 120), 'Esta caja no tiene movimientos.')}</div>`;
  } else {
    acts = E.btn('cj-ed', 'Nueva caja', 'pri');
    kp = [{ l: 'Efectivo en cajas', v: E.mshort(st.caja), s: `${s.cajas.length} cajas`, c: 'hi' }, { l: 'Entró, 30 días', v: E.mshort(s.cajas.reduce((a, c) => a + flow(c.id, 'ingreso', d30), 0)), s: 'todas las cajas' }, { l: 'Salió, 30 días', v: E.mshort(s.cajas.reduce((a, c) => a + flow(c.id, 'egreso', d30), 0)), s: 'todas las cajas' }, { l: 'Cierres', v: E.int(s.cierres.length), s: `${s.cierres.filter(c => c.dif < 0).length} con faltante` }];
    body = E.table([
      { h: 'Caja', f: c => `<b>${esc(c.nombre)}</b>` }, { h: 'Responsable', f: c => esc((sv.emp(c.usuario) || {}).nombre || '') }, { h: 'Saldo', n: 1, f: c => `<b>${money(sv.saldo(c.id))}</b>` },
      { h: 'Entradas 30 d', n: 1, f: c => money(flow(c.id, 'ingreso', d30)) }, { h: 'Salidas 30 d', n: 1, f: c => money(flow(c.id, 'egreso', d30)) },
      { h: 'Último cierre', f: c => { const l = s.cierres.filter(x => x.caja === c.id).pop(); return l ? `${E.fdate(l.f)} · ${l.dif ? `<span style="color:${l.dif < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(l.dif)}</span>` : 'cuadró'}` : '<span class="mut">sin cierres</span>'; } },
      { h: '', f: c => `<span class="acts"><button type="button" class="btn sm" data-tabk="caja" data-tab="${c.id}">Ver</button><button type="button" class="btn sm" data-act="cj-ed" data-id="${c.id}">Editar</button></span>` }], s.cajas)
      + `<div class="sec"><h3>Cierres y arqueos</h3>${E.table([{ h: 'Cierre', f: c => `<button type="button" class="lk" data-act="doc-ver" data-id="${c.id}">${c.id}</button>` }, { h: 'Fecha', f: c => `${E.fdate(c.f)} ${esc(c.h)}` }, { h: 'Caja', f: c => esc(sv.ctaName(c.caja)) }, { h: 'Sistema', n: 1, f: c => money(c.sis) }, { h: 'Contado', n: 1, f: c => money(c.contado) }, { h: 'Diferencia', n: 1, f: c => c.dif ? `<b style="color:${c.dif < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(c.dif)}</b>` : 'cuadra' }], s.cierres.slice().reverse())}</div>`;
  }
  const y = quienSoy(), enCamino = sv.trfPendientes().filter(t => { const r = trfRol(t); return r.recibe || r.envia || r.gerente || E.rol() === 'admin'; });
  const camino = enCamino.length ? `<section class="sec pan trfc" aria-labelledby="trf-h"><h3 id="trf-h">Dinero en camino: ${enCamino.length} por aceptar</h3><p class="note">Ya salió de la caja de origen y entra a la de destino cuando la persona a cargo la acepta${y.nube ? ' desde su cuenta' : ''}. Si la rechaza, vuelve.</p>${E.trfLista(enCamino)}</section>` : '';
  v.innerHTML = E.head('caja', acts) + camino + E.kpis(kp) + `<div class="sec">${tabs}${body}</div>`;
};
E.acts['cj-ed'] = b => {
  const s = E.S, c = b.dataset.id ? s.cajas.find(x => x.id === b.dataset.id) : { nombre: '', usuario: s.empleados[0].id };
  E.modal({
    title: c.id ? c.nombre : 'Nueva caja',
    body: `${E.fld('cj-n', 'Nombre de la caja', E.inp('cj-n', `value="${esc(c.nombre)}" placeholder="Ej. Caja punto de fábrica"`))}<div class="g2">${E.fld('cj-u', 'Usuario responsable', E.sel('cj-u', s.empleados.map(e => [e.id, e.nombre]), c.usuario))}${c.id ? '' : E.fld('cj-s', 'Base inicial', E.inp('cj-s', 'type="number" min="0" value="0"'))}</div>`,
    onOk: f => {
      const n = E.v(f, 'cj-n').trim(); if (!n) throw Error('Escribe el nombre de la caja.');
      if (c.id) Object.assign(c, { nombre: n, usuario: E.v(f, 'cj-u') });
      else { const id = E.nid(s.cajas, 'CJ', 0); s.cajas.push({ id, nombre: n, usuario: E.v(f, 'cj-u') }); const si = E.nv(f, 'cj-s'); if (si > 0) sv.mov(id, 'ingreso', si, 'Base inicial', 'SI', 'caja'); E.ui.caja = id; }
      E.emit('caja', `Caja ${n} ${c.id ? 'actualizada' : 'creada'} para ${sv.emp(E.v(f, 'cj-u')).nombre}`, ['bancos', 'ifinanciero']);
    }
  });
};
E.acts['mv-new'] = b => {
  const tipo = b.dataset.tipo, s = E.S;
  E.modal({
    title: tipo === 'ingreso' ? 'Entrada de dinero' : 'Salida de dinero',
    body: `<div class="g2">${E.fld('mv-c', 'Cuenta', E.sel('mv-c', sv.ctas(), b.dataset.cta || miCaja()))}${E.fld('mv-v', 'Valor', E.inp('mv-v', 'type="number" min="0" inputmode="numeric"'))}</div>${E.fld('mv-t', 'Concepto', E.inp('mv-t', `placeholder="${tipo === 'ingreso' ? 'Ej. venta de retal de sintético' : 'Ej. anticipo a mensajero'}"`))}${E.fld('mv-r', 'Tercero (opcional)', E.sel('mv-r', [['', 'Ninguno'], ...s.terceros.map(t => [t.id, t.nombre])], ''))}<p class="note">Para ventas, compras, gastos y nómina usa su módulo: así queda conectado con todo lo demás.</p>`,
    onOpen: f => { if (tipo !== 'ingreso') saldoVivo(f, 'mv-c', 'mv-v', 'mv-c'); },
    onOk: f => sv.manual({ cta: E.v(f, 'mv-c'), tipo, valor: E.v(f, 'mv-v'), concepto: E.v(f, 'mv-t').trim(), ter: E.v(f, 'mv-r') })
  });
};
/* ---------- transferencias: la caja de otra persona recibe el dinero cuando esa persona lo acepta en su equipo ---------- */
const normN = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
/* quién está usando la app; el gerente sin empleado unido se reconoce por su nombre (así su propia caja es suya) */
const quienSoy = E.quienSoy = () => {
  const N = E.nube;
  if (!(N && N.on && N.yo)) return { emp: '', nombre: '', gerente: true, nube: false };
  const g = N.yo.rol === 'gerente', n = N.yo.quien || '';
  const emp = N.yo.emp || (g && n ? ((E.S.empleados || []).find(e => normN(e.nombre) === normN(n)) || {}).id || '' : '');
  return { emp, nombre: n, gerente: g, nube: true };
};
/* qué puede hacer esta persona con una transferencia pendiente */
const trfRol = t => {
  const y = quienSoy();
  if (!y.nube) return { recibe: true, prueba: true };
  if (y.emp && y.emp === t.recibe) return { recibe: true };
  if (y.emp && y.emp === t.por) return { envia: true };
  if (y.gerente) return { gerente: true };
  return {};
};
/* las que esperan que yo las acepte (el gerente ve todas: es quien responde por el dinero) */
E.trfMias = () => sv.trfPendientes().filter(t => { const r = trfRol(t); return r.recibe || r.gerente; });
const trfBotones = t => {
  const r = trfRol(t), d = `data-id="${esc(t.id)}"`;
  if (r.recibe) return E.btn('trf-ok', 'Aceptar', 'pri sm', d) + E.btn('trf-no', 'Rechazar', 'sm', d + ' data-como="rechazo"');
  if (r.gerente) return E.btn('trf-ok', 'Aceptar', 'pri sm', d) + E.btn('trf-no', 'Anular', 'sm', d + ' data-como="anulo"');
  if (r.envia) return E.btn('trf-no', 'Anular', 'sm', d + ' data-como="anulo"');
  return '';
};
const trfFila = t => `<li class="trf"><div class="trf-v"><b>${money(t.valor)}</b><span class="tag warn">Por aceptar</span></div>
  <p class="trf-r">${esc(sv.ctaName(t.de))} <span aria-hidden="true">→</span><span class="sr">a</span> <b>${esc(sv.ctaName(t.a))}</b></p>
  <p class="note">La envió ${esc(t.porN || (t.por ? sv.trfNombre(t.por) : 'gerencia'))} el ${E.fdate(t.f)}, ${esc(t.h || '')} · ${trfRol(t).recibe && quienSoy().nube ? 'la aceptas tú' : 'la acepta ' + esc(sv.trfNombre(t.recibe))} · <button type="button" class="lk" data-act="doc-ver" data-id="${esc(t.id)}">${esc(t.id)}</button></p>
  <div class="acts">${trfBotones(t)}</div></li>`;
E.trfLista = lista => `<ul class="trfs">${lista.map(trfFila).join('')}</ul>`;
/* tarjeta del inicio: dinero que me enviaron y espera que lo acepte */
E.trfCard = () => {
  const l = E.trfMias(); if (!l.length) return '';
  const tot = l.reduce((a, t) => a + t.valor, 0), y = quienSoy();
  return `<section class="pan trfc" id="por-aceptar" aria-labelledby="trfc-h"><h3 id="trfc-h">${y.nube && !y.gerente ? 'Te enviaron dinero' : 'Dinero por aceptar'}: ${money(tot)}</h3>
    <p class="note">Acepta solo cuando el dinero ya esté en tus manos o en la cuenta. Mientras tanto no cuenta en ninguna caja: va en camino.${y.nube ? '' : ' Con cuentas en la nube, cada persona lo acepta desde su propio celular o computador.'}</p>${E.trfLista(l)}</section>`;
};
E.acts['trf-ok'] = b => {
  const t = sv.trf(b.dataset.id); if (!t || t.estado !== 'pendiente') { E.aviso('Esa transferencia ya no está por aceptar.'); E.refresh(); return; }
  const r = trfRol(t), y = quienSoy(), otro = r.gerente && t.recibe !== y.emp;
  E.modal({
    title: `Aceptar ${money(t.valor)}`, ok: 'Sí, ya lo recibí',
    body: `<p class="md">${esc(sv.ctaName(t.de))} → <b>${esc(sv.ctaName(t.a))}</b></p><p class="note">Al aceptar, entran <b>${money(t.valor)}</b> a ${esc(sv.ctaName(t.a))}. Hazlo solo si el dinero ya ${otro ? `llegó a manos de ${esc(sv.trfNombre(t.recibe))}` : 'está en tus manos'}.</p>`,
    onOk: () => sv.trasladoAceptar({ id: t.id, quien: r.recibe && y.emp === t.recibe ? y.emp : '', nombre: y.nombre })
  });
};
E.acts['trf-no'] = b => {
  const t = sv.trf(b.dataset.id); if (!t || t.estado !== 'pendiente') { E.aviso('Esa transferencia ya no está por aceptar.'); E.refresh(); return; }
  const r = trfRol(t), y = quienSoy(), anula = b.dataset.como === 'anulo';
  E.modal({
    title: `${anula ? 'Anular' : 'Rechazar'} ${money(t.valor)}`, ok: anula ? 'Anular transferencia' : 'Rechazar',
    body: `<p class="note">${anula ? 'La transferencia se cancela' : 'No la recibes'}: los <b>${money(t.valor)}</b> vuelven a ${esc(sv.ctaName(t.de))}.</p>${E.fld('trf-m', anula ? 'Por qué la anulas (opcional)' : 'Por qué la rechazas (opcional)', E.inp('trf-m', `maxlength="140" placeholder="${anula ? 'Ej. me equivoqué de caja' : 'Ej. no me llegó el dinero'}"`))}`,
    onOk: f => sv.trasladoDevolver({ id: t.id, como: anula ? 'anulo' : 'rechazo', quien: (anula ? r.envia : r.recibe && !r.prueba) ? y.emp : '', nombre: y.nombre, motivo: E.v(f, 'trf-m').trim() })
  });
};
/* de dónde puede sacar dinero cada persona: en la nube, ventas transfiere desde sus propias cajas */
const misOrigenes = () => {
  const y = quienSoy(), s = E.S, todas = sv.ctas();
  if (!y.nube || y.gerente || !y.emp || E.rol() !== 'ventas') return todas;
  const o = s.cajas.filter(c => c.usuario === y.emp).map(c => [c.id, c.nombre]);
  return o.length ? o : todas;
};
E.acts['tr-new'] = b => {
  const c = sv.ctas(), orig = misOrigenes(), y = quienSoy();
  const de = orig.some(x => x[0] === b.dataset.de) ? b.dataset.de : (orig.find(x => x[0] === 'caja') || orig[0])[0];
  if (c.length < 2) return E.falta('Transferir dinero', 'Para transferir necesitas al menos dos cuentas: otra caja o un banco.', [['cj-ed', 'Crear una caja'], ['go:bancos', 'Crear una cuenta de banco']]);
  E.modal({
    title: 'Transferir dinero',
    body: `<div class="g2">${E.fld('tr-d', 'Sale de', E.sel('tr-d', orig, de))}${E.fld('tr-a', 'Entra a', E.sel('tr-a', c, (c.find(x => x[0] !== de) || c[0])[0]))}${E.fld('tr-v', 'Valor', E.inp('tr-v', 'type="number" min="0" inputmode="numeric"'))}</div><p class="note" id="tr-s" aria-live="polite"></p><p class="note" id="tr-q"></p>`,
    onOpen: f => {
      const d = () => {
        const o = E.v(f, 'tr-d'), a = E.v(f, 'tr-a'), disp = sv.saldo(o), v = E.nv(f, 'tr-v'), rec = sv.trfRecibe(a);
        const s1 = f.querySelector('#tr-s');
        s1.innerHTML = v > disp ? `<b style="color:var(--bad)">No alcanza: en ${esc(sv.ctaName(o))} hay ${money(disp)}.</b>` : `Disponible en ${esc(sv.ctaName(o))}: <b>${money(disp)}</b>`;
        f.querySelector('#tr-q').innerHTML = o === a ? 'Elige una cuenta de destino distinta.' : rec && rec !== y.emp
          ? `La recibe <b>${esc(sv.trfNombre(rec))}</b>: el dinero sale ya de ${esc(sv.ctaName(o))} y entra a ${esc(sv.ctaName(a))} cuando esa persona la acepte en su cuenta. Si la rechaza, vuelve. Sirve también cuando entregas el efectivo en la mano.`
          : `Entra de una vez a ${esc(sv.ctaName(a))}. Sirve para pasar efectivo entre tus cajas, consignar en el banco o surtir una caja desde el banco.`;
      };
      f.addEventListener('input', d); f.addEventListener('change', d); d();
    },
    onOk: f => sv.traslado({ de: E.v(f, 'tr-d'), a: E.v(f, 'tr-a'), valor: E.v(f, 'tr-v'), por: y.emp, nombre: y.nombre })
  });
};
E.acts['cc-new'] = b => {
  const den = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100], caja = (b && b.dataset.caja) || 'caja', sis = sv.saldo(caja);
  E.modal({
    title: `Cierre de ${sv.ctaName(caja)}`, ok: 'Cerrar caja',
    body: `${(() => { const p = sv.trfPendientes().filter(t => t.a === caja); return p.length ? `<p class="note warnbox">Hay ${p.length === 1 ? 'una transferencia' : p.length + ' transferencias'} por aceptar a esta caja por <b>${money(p.reduce((a, t) => a + t.valor, 0))}</b>. Si ya tienes ese dinero, acéptala antes de contar: mientras no la aceptes, el sistema no la cuenta.</p>` : ''; })()}<p class="md">El sistema espera <b>${money(sis)}</b> en efectivo. Cuenta billetes y monedas:</p><div class="curva">${den.map(d => `<label>${E.mshort(d).replace(' mil', 'k')}<input type="number" min="0" data-d="${d}" value="0" aria-label="Cantidad de ${money(d)}"></label>`).join('')}</div><div class="sumline" id="cc-s"></div>`,
    onOpen: f => {
      const tot = () => [...f.querySelectorAll('[data-d]')].reduce((a, i) => a + i.dataset.d * (+i.value || 0), 0);
      const d = () => { const t = tot(), dif = t - sis; f.querySelector('#cc-s').innerHTML = `<span>Contado <b>${money(t)}</b></span><span>Diferencia <b style="color:${dif < 0 ? 'var(--bad)' : dif > 0 ? 'var(--ok)' : 'inherit'}">${dif === 0 ? 'cuadra' : (dif > 0 ? '+' : '') + money(dif)}</b></span>`; };
      f.addEventListener('input', () => { f._seguro = 0; d(); }); d(); f._tot = tot;
    },
    onOk: f => {
      /* una diferencia muy grande casi siempre es un error al contar (un cero de más): se confirma antes de registrarla */
      const dif = f._tot() - sis;
      if (Math.abs(dif) > Math.max(50000, Math.abs(sis) * 0.2) && !f._seguro) {
        f._seguro = 1;
        throw Error(`La diferencia es de ${(dif > 0 ? '+' : '') + money(dif)} y quedaría registrada como ${dif > 0 ? 'sobrante' : 'faltante'}. Revisa el conteo. Si está bien, toca «Cerrar caja» otra vez.`);
      }
      sv.cierre({ caja, contado: f._tot() });
    }
  });
};

/* ================= BANCOS ================= */
E.mods.bancos = v => {
  const s = E.S, d30 = sv.desde(30), cur = E.ui.bco && s.bancos.some(b => b.id === E.ui.bco) ? E.ui.bco : s.bancos[0]?.id, st = sv.stats();
  v.innerHTML = E.head('bancos', E.btn('bc-ed', 'Nueva cuenta', 'pri') + E.btn('mv-new', 'Consignación', '', `data-tipo="ingreso" data-cta="${cur}"`) + E.btn('mv-new', 'Retiro', '', `data-tipo="egreso" data-cta="${cur}"`) + E.btn('tr-new', 'Transferir', '', `data-de="${cur}"`))
    + `<div class="cards3">${s.bancos.map(b => `<article class="pan" style="display:grid;gap:8px;${b.id === cur ? 'border-color:var(--acc);border-width:2px' : ''}">
        <div style="display:flex;justify-content:space-between;gap:8px"><div><h3 style="font-size:18px">${esc(b.banco)}</h3><p class="note">${esc(b.tipo)} ${esc(b.numero)}</p></div>${E.tile('bancos', 38)}</div>
        <b class="kv">${money(sv.saldo(b.id))}</b>
        <div class="sumline"><span>Entró <b style="color:var(--ok)">${E.mshort(flow(b.id, 'ingreso', d30))}</b></span><span>Salió <b>${E.mshort(flow(b.id, 'egreso', d30))}</b></span></div>
        <div class="acts"><button type="button" class="btn sm ${b.id === cur ? 'pri' : ''}" data-tabk="bco" data-tab="${b.id}">Ver movimientos</button><button type="button" class="btn sm" data-act="bc-ed" data-id="${b.id}">Editar</button></div></article>`).join('')}
      <article class="pan" style="display:grid;gap:8px;align-content:start"><h3 style="font-size:18px">Total disponible</h3><p class="note">Bancos más ${s.cajas.length} cajas</p><b class="kv">${money(st.bancos + st.caja)}</b><div class="sumline"><span>Por cobrar <b>${E.mshort(st.cxc)}</b></span><span>Por pagar <b>${E.mshort(st.cxp)}</b></span></div></article></div>`
    + `<div class="row"><div class="pan"><h3>Entradas por origen, 30 días</h3>${E.hbars(porOrigen(s.bancos.map(b => b.id), 'ingreso'))}</div><div class="pan"><h3>Salidas por origen, 30 días</h3>${E.hbars(porOrigen(s.bancos.map(b => b.id), 'egreso'))}</div></div>`
    + (cur ? `<div class="sec"><h3>Movimientos de ${esc(sv.ctaName(cur))}</h3>${movTable(ledger(cur).slice(0, 120), 'Esta cuenta no tiene movimientos.')}</div>` : '');
};
E.acts['bc-ed'] = b => {
  const s = E.S, c = b.dataset.id ? s.bancos.find(x => x.id === b.dataset.id) : { banco: '', tipo: 'Corriente', numero: '' };
  E.modal({
    title: c.id ? 'Editar cuenta' : 'Nueva cuenta bancaria',
    body: `${E.fld('b-n', 'Banco', E.inp('b-n', `value="${esc(c.banco)}"`))}<div class="g2">${E.fld('b-t', 'Tipo', E.sel('b-t', ['Corriente', 'Ahorros'], c.tipo))}${E.fld('b-u', 'Número (últimos 4)', E.inp('b-u', `value="${esc(c.numero.replace('****', ''))}" inputmode="numeric" maxlength="4"`))}${c.id ? '' : E.fld('b-s', 'Saldo inicial', E.inp('b-s', 'type="number" min="0" value="0"'))}</div>`,
    onOk: f => {
      const n = E.v(f, 'b-n').trim(), u = E.v(f, 'b-u').trim(); if (!n || !/^\d{4}$/.test(u)) throw Error('Escribe el banco y los últimos 4 dígitos.');
      const d = { banco: n, tipo: E.v(f, 'b-t'), numero: '****' + u };
      if (c.id) Object.assign(c, d); else { d.id = E.nid(s.bancos, 'B', 0); s.bancos.push(d); const si = E.nv(f, 'b-s'); if (si > 0) sv.mov(d.id, 'ingreso', si, 'Saldo inicial', 'SI', 'bancos'); E.ui.bco = d.id; }
      E.emit('bancos', `Cuenta ${n} ${d.numero} ${c.id ? 'actualizada' : 'creada'}`, ['caja', 'ifinanciero']);
    }
  });
};

/* ================= CUADRES ================= */
const buckets = docs => { const h = E.today(), b = [['Al día', 0], ['1 a 30 días', 0], ['31 a 60 días', 0], ['Más de 60', 0]]; docs.forEach(d => { const x = E.diff(d.venc, h); b[x <= 0 ? 0 : x <= 30 ? 1 : x <= 60 ? 2 : 3][1] += d.saldo; }); return b; };
E.mods.cuadres = v => {
  const s = E.S, st = sv.stats(), hoy = E.today();
  const [tabs, cur] = E.tabs('cua', [['cxc', 'Por cobrar a clientes'], ['cxp', 'Por pagar a proveedores']], 'cxc');
  const cxc = cur === 'cxc', docs = (cxc ? s.ventas : sv.cxpDocs()).filter(d => d.saldo > 0).sort((a, b) => a.venc.localeCompare(b.venc));
  const ter = d => sv.ter(cxc ? d.cli : d.prov);
  const by = {}; docs.forEach(d => { const t = ter(d).nombre; by[t] = (by[t] || 0) + d.saldo; });
  v.innerHTML = E.head('cuadres')
    + E.kpis([
      { l: 'Por cobrar', v: E.mshort(st.cxc), s: `${s.ventas.filter(d => d.saldo > 0).length} facturas abiertas`, c: 'hi' },
      { l: 'Cobro vencido', v: E.mshort(st.vencCxc), s: 'ya pasó la fecha', c: st.vencCxc ? 'bad' : '' },
      { l: 'Por pagar', v: E.mshort(st.cxp), s: `${sv.cxpDocs().filter(d => d.saldo > 0).length} compras y gastos abiertos` },
      { l: 'Posición neta', v: E.mshort(st.cxc - st.cxp + st.caja + st.bancos), s: 'disponible + cobrar − pagar' }])
    + `<div class="sec">${tabs}<div class="row" style="margin-top:0"><div class="pan"><h3>Edades de cartera</h3>${E.hbars(buckets(docs).map(([l, x], i) => ({ l, v: x, t: E.mshort(x), c: i ? (i > 1 ? 'bad' : 'warn') : 'ok' })))}</div><div class="pan"><h3>Mayores saldos</h3>${E.hbars(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l, x]) => ({ l, v: x, t: E.mshort(x) })))}</div></div>
      <div class="sec">${E.table([
        { h: 'Documento', f: d => `<button type="button" class="chip ${/^GA-/.test(d.id) ? 'g-fin' : 'g-com'}" data-act="doc-ver" data-id="${d.id}">${esc(d.id)}</button>` }, { h: cxc ? 'Cliente' : 'Proveedor', f: d => esc(ter(d).nombre) + (/^GA-/.test(d.id) ? ` <span class="mut">· ${esc(d.cat)}</span>` : '') },
        { h: 'Fecha', f: d => E.fdate(d.f) }, { h: 'Vence', f: d => E.fdate(d.venc) },
        { h: 'Días', n: 1, f: d => { const x = E.diff(d.venc, hoy); return x > 0 ? `<span style="color:var(--bad)">+${x}</span>` : `${-x} por vencer`; } },
        { h: 'Total', n: 1, f: d => money(d.total) }, { h: 'Saldo', n: 1, f: d => `<b>${money(d.saldo)}</b>` },
        { h: '', f: d => `<button type="button" class="btn sm pri" data-act="abono" data-id="${d.id}">${cxc ? 'Recaudar' : 'Pagar'}</button>` }], docs, { empty: cxc ? 'Ningún cliente debe. Todo recaudado.' : 'No hay cuentas por pagar.' })}</div>
      <div class="sec"><h3>Últimos abonos</h3>${E.table([{ h: 'Recibo', f: a => `<button type="button" class="lk" data-act="doc-ver" data-id="${esc(a.id)}">${esc(a.id)}</button>` }, { h: 'Fecha', f: a => E.fdate(a.f) }, { h: 'Tercero', f: a => esc(sv.ter(a.ter).nombre) }, { h: 'Documento', f: a => `<button type="button" class="lk" data-act="doc-ver" data-id="${esc(a.doc)}">${esc(a.doc)}</button>` }, { h: 'Cuenta', f: a => esc(sv.ctaName(a.cta)) }, { h: 'Valor', n: 1, f: a => money(a.valor) }], s.abonos.filter(a => a.tipo === cur).slice(-12).reverse())}</div></div>`;
};
E.acts.abono = b => {
  const s = E.S, d = s.ventas.find(x => x.id === b.dataset.id) || sv.cxpDocs().find(x => x.id === b.dataset.id), cxc = !!d.cli, t = sv.ter(cxc ? d.cli : d.prov);
  E.modal({
    title: cxc ? `Recaudar ${d.id}` : `Pagar ${d.id}`, ok: cxc ? 'Registrar recaudo' : 'Registrar pago',
    body: `<div class="sumline"><span>${esc(t.nombre)}</span><span>Total <b>${money(d.total)}</b></span><span>Saldo <b>${money(d.saldo)}</b></span></div><div class="g2">${E.fld('ab-v', 'Valor', E.inp('ab-v', `type="number" min="1" max="${d.saldo}" value="${d.saldo}"`))}${E.fld('ab-c', cxc ? 'Entra a' : 'Sale de', E.sel('ab-c', sv.ctas(), miCaja() !== 'caja' ? miCaja() : s.bancos[0]?.id || 'caja'))}</div><p class="note">Queda un ${cxc ? 'recibo de caja' : 'comprobante de egreso'} en Archivos y el saldo baja en el estado de cuenta del tercero.</p>`,
    onOk: f => sv.abono(d.id, E.v(f, 'ab-v'), E.v(f, 'ab-c'))
  });
};

/* ================= GASTOS ================= */
E.mods.gastos = v => {
  const s = E.S, d30 = sv.desde(30), g30 = s.gastos.filter(g => g.f > d30), tot = g30.reduce((a, g) => a + g.valor, 0), st = sv.stats();
  const by = k => { const o = {}; g30.forEach(g => { const x = k(g); o[x] = (o[x] || 0) + g.valor; }); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([l, x]) => ({ l, v: x, t: E.mshort(x) })); };
  const cats = by(g => `${g.serv} ${g.cat}`), cred = s.gastos.filter(g => g.saldo > 0);
  v.innerHTML = E.head('gastos', E.btn('ga-new', 'Nuevo gasto', 'pri'))
    + E.kpis([
      { l: 'Gastos, 30 días', v: E.mshort(tot), s: `${g30.length} soportes`, c: 'hi' },
      { l: 'Mayor rubro', v: cats[0] ? esc(cats[0].l.slice(4)) : '—', s: cats[0] ? `${(cats[0].v / tot * 100).toFixed(0)}% del total` : '' },
      { l: 'A crédito por pagar', v: E.mshort(cred.reduce((a, g) => a + g.saldo, 0)), s: `${cred.length} gastos, en Cuadres` },
      { l: 'Frente a ventas', v: (st.ventas ? tot / st.ventas * 100 : 0).toFixed(1).replace('.', ',') + '%', s: 'gasto operativo / ventas' }])
    + `<div class="row"><div class="pan"><h3>Por servicio o rubro</h3>${E.hbars(cats)}</div><div class="pan"><h3>Por centro de costo</h3>${E.hbars(by(g => g.centro ? (sv.centro(g.centro) || {}).nombre || 'General' : 'Administración general'))}</div></div>`
    + `<div class="sec"><h3>Soportes</h3>${E.table([{ h: 'Gasto', f: g => `<button type="button" class="lk" data-act="doc-ver" data-id="${g.id}">${esc(g.id)}</button>` }, { h: 'Fecha', f: g => E.fdate(g.f) }, { h: 'Rubro', f: g => `<span class="tag">${esc(g.serv)} ${esc(g.cat)}</span>` }, { h: 'Descripción', k: 'desc' }, { h: 'Pago', f: g => g.forma === 'credito' ? `Crédito · ${esc(sv.ter(g.prov).nombre)}${g.saldo ? ` <span class="tag warn">debe ${E.mshort(g.saldo)}</span>` : ' <span class="tag ok">pagado</span>'}` : esc(sv.ctaName(g.cta)) }, { h: 'Valor', n: 1, f: g => money(g.valor) }], s.gastos.slice().reverse().slice(0, 100))}<p class="note" style="margin-top:8px">Los rubros son los servicios de tipo gasto configurados en Productos, con su código.</p></div>`;
};
E.acts['ga-new'] = () => {
  const s = E.S, srv = s.servicios.filter(x => x.tipo === 'gasto');
  E.modal({
    title: 'Nuevo gasto',
    body: `<div class="g2">${E.fld('g-c', 'Servicio o rubro', E.sel('g-c', srv.map(x => [x.id, `${x.id} · ${x.n}`])))}${E.fld('g-v', 'Valor', E.inp('g-v', 'type="number" min="0"'))}</div>${E.fld('g-d', 'Descripción', E.inp('g-d', 'placeholder="Ej. flete de despacho a Medellín"'))}
      <div class="g2">${E.fld('g-f', 'Forma de pago', E.sel('g-f', [['contado', 'Contado'], ['credito', 'Crédito']], 'contado'))}${E.fld('g-a', 'Pagado desde', E.sel('g-a', sv.ctas(), miCaja()), 'g-af')}${E.fld('g-p', 'Se le debe a', E.sel('g-p', s.terceros.filter(t => t.tipo === 'proveedor').map(t => [t.id, t.nombre])), 'g-pf')}${E.fld('g-pl', 'Plazo en días', E.inp('g-pl', 'type="number" min="1" value="30"'), 'g-pf')}${E.fld('g-ct', 'Centro de costo', E.sel('g-ct', [['', 'Administración general'], ...s.centros.map(c => [c.id, c.nombre])]))}</div>`,
    onOpen: f => {
      const vivo = saldoVivo(f, 'g-a', 'g-v', 'g-a', () => E.v(f, 'g-f') === 'contado');
      const d = () => { const c = E.v(f, 'g-f') === 'contado'; f.querySelector('.g-af').style.display = c ? '' : 'none'; f.querySelectorAll('.g-pf').forEach(x => { x.style.display = c ? 'none' : ''; }); vivo(); }; f.querySelector('#g-f').addEventListener('change', d); d();
    },
    onOk: f => sv.gasto({ serv: E.v(f, 'g-c'), desc: E.v(f, 'g-d').trim(), valor: E.v(f, 'g-v'), forma: E.v(f, 'g-f'), cta: E.v(f, 'g-a'), prov: E.v(f, 'g-p'), plazo: E.nv(f, 'g-pl') || 30, centro: E.v(f, 'g-ct') })
  });
};
}
