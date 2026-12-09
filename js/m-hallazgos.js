/* Jobbott notó: hallazgos que nadie preguntó pero conviene saber. Salen de cruzar los datos de varios módulos */
{
const E = ERP, sv = E.sv, esc = E.esc, money = E.money;
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
const refN = id => (sv.ref(id) || {}).nombre || id;
const color = c => String(c || '').split('-').slice(0, 2).join(' y ').toLowerCase();

E.hallazgos = () => {
  const s = E.S, d7 = sv.desde(7), d14 = sv.desde(14), d30 = sv.desde(30), out = [];
  /* 0. cómo va a cerrar el mes, al ritmo que lleva */
  const hoy = E.today(), mes = hoy.slice(0, 7), dia = +hoy.slice(8, 10), dm = new Date(+hoy.slice(0, 4), +hoy.slice(5, 7), 0).getDate();
  const prev = E.addDays(mes + '-01', -1).slice(0, 7), MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const vm = sum(s.ventas.filter(v => v.f.slice(0, 7) === mes), v => v.sub), vp = sum(s.ventas.filter(v => v.f.slice(0, 7) === prev), v => v.sub);
  if (dia >= 5 && vm > 0) {
    const proy = vm / dia * dm, nm = MESES[+mes.slice(5) - 1], np = MESES[+prev.slice(5) - 1], dif = vp ? Math.round((proy / vp - 1) * 100) : 0;
    out.push({ k: 'mes', mod: 'igerencial', kick: 'Proyección', t: `${nm.charAt(0).toUpperCase() + nm.slice(1)} va para ${E.mshort(proy)} en ventas`, d: `Llevan ${E.mshort(vm)} en ${dia} días. Al mismo ritmo, el mes cierra ${vp ? `${Math.abs(dif)}% ${dif >= 0 ? 'por encima' : 'por debajo'} de ${np} (${E.mshort(vp)})` : `con ${E.mshort(proy)}`}${dif < 0 ? ': conviene empujar ventas estos días' : ''}.`, a: { m: 'ifinanciero', l: 'Ver informes financieros' } });
  }
  /* 1. el cuello de botella: dónde esperan más las curvas antes de empezar */
  const esp = {};
  s.lotes.forEach(l => l.hist.forEach(h => { if (!h.ini || !h.lleg || h.ini.slice(0, 10) <= d14) return; const o = esp[h.loc] = esp[h.loc] || { m: 0, n: 0 }; o.m += E.minsHab(h.lleg, h.ini); o.n++; }));
  const cu = Object.entries(esp).filter(([, o]) => o.n >= 3).map(([loc, o]) => ({ loc: sv.loc(loc), avg: o.m / o.n })).filter(x => x.loc && !x.loc.bod).sort((a, b) => b.avg - a.avg)[0];
  if (cu && cu.avg > 45) out.push({ k: 'cuello', mod: 'produccion', kick: 'Producción', t: `${cu.loc.n} es el cuello de botella`, d: `Ahí las curvas esperan en promedio ${E.fdur(Math.round(cu.avg))} de jornada antes de empezar. Un apoyo en esa área acelera toda la planta.`, a: { m: 'igerencial', tk: 'ige', tv: 'tiempos', l: 'Ver tiempos por área' } });
  /* 2. la talla que se va a acabar: ritmo de venta frente a lo libre en bodega */
  const vend = {}, ap = sv.apartado(), wip = new Set();
  s.ventas.filter(v => v.f > d30).forEach(v => v.items.forEach(i => { const k = sv.ptKey(i.ref, i.comb, i.talla); vend[k] = (vend[k] || 0) + i.cant; }));
  s.lotes.filter(l => !l.fin).forEach(l => Object.keys(l.curva).forEach(t => wip.add(sv.ptKey(l.ref, l.comb, t))));
  const ag = Object.entries(vend).filter(([k, n]) => n >= 3 && !wip.has(k)).map(([k, n]) => { const [ref, comb, t] = k.split('|'), libre = Math.max(0, sv.stockPT(ref, comb, t) - (ap[k] || 0)), dia = n / 30; return { ref, comb, t, libre, sem: n / 30 * 7, dias: libre / dia }; }).sort((a, b) => a.dias - b.dias)[0];
  if (ag && ag.dias < 21) out.push({ k: 'agota', mod: 'inventario', kick: 'Bodega', t: ag.libre ? `La talla ${ag.t} del ${refN(ag.ref)} se acaba en ${Math.max(1, Math.round(ag.dias))} día${Math.round(ag.dias) === 1 ? '' : 's'}` : `La talla ${ag.t} del ${refN(ag.ref)} ya se agotó`, d: `En ${color(ag.comb)} se venden unos ${Math.max(1, Math.round(ag.sem))} pares por semana y quedan ${ag.libre} libres. Conviene planear una curva antes de que pidan.`, a: { m: 'produccion', tk: 'prd', tv: 'plan', l: 'Planear producción' } });
  /* 3. la referencia que más plata deja */
  const util = {};
  s.ventas.filter(v => v.f > d30).forEach(v => v.items.forEach(i => { const o = util[i.ref] = util[i.ref] || { u: 0, p: 0, v: 0 }; const c = sv.costoPar(i.ref, i.comb) || 0; o.u += i.cant * (i.precio - c); o.p += i.cant; o.v += i.cant * i.precio; }));
  const ru = Object.entries(util).sort((a, b) => b[1].u - a[1].u);
  if (ru.length > 1) { const [id, o] = ru[0], tot = sum(ru, x => x[1].u); out.push({ k: 'ref', mod: 'productos', kick: 'Rentabilidad', t: `El ${refN(id)} es el que más plata deja`, d: `${money(Math.round(o.u))} de utilidad bruta en 30 días (${Math.round(o.u / Math.max(1, tot) * 100)}% del total), unos ${money(Math.round(o.u / Math.max(1, o.p)))} por par. Vale la pena empujarlo en ventas.`, a: { m: 'productos', l: 'Ver costos por referencia' } });
  }
  /* 4. el mejor cliente */
  const cl = {};
  s.ventas.filter(v => v.f > d30 && v.cli !== 'C05').forEach(v => { cl[v.cli] = (cl[v.cli] || 0) + v.total; });
  const rc = Object.entries(cl).sort((a, b) => b[1] - a[1]), totV = sum(s.ventas.filter(v => v.f > d30), v => v.total);
  if (rc.length) { const [id, v] = rc[0], t = sv.ter(id) || {}, debe = sum(s.ventas.filter(x => x.cli === id && x.saldo > 0), x => x.saldo); out.push({ k: 'cli', mod: 'terceros', kick: 'Clientes', t: `${t.nombre} es tu mejor cliente`, d: `Compró ${E.mshort(v)} en 30 días, el ${Math.round(v / Math.max(1, totV) * 100)}% de lo vendido.${debe ? ` Hoy debe ${E.mshort(debe)}.` : ' Está al día.'} Cuídalo: una llamada a tiempo vale más que un descuento.`, a: { act: 'ter-ver', id, l: 'Ver su cuenta' } }); }
  /* 5. quién produjo más esta semana */
  const by = {};
  s.destajo.filter(d => d.f > d7).forEach(d => { by[d.emp] = (by[d.emp] || 0) + d.pares; });
  const ro = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (ro.length > 2) { const e = sv.emp(ro[0][0]) || {}, prom = sum(ro, x => x[1]) / ro.length; out.push({ k: 'emp', mod: 'nomina', kick: 'Equipo', t: `${e.nombre} fue quien más produjo esta semana`, d: `${E.int(ro[0][1])} pares trabajados en ${(sv.loc(e.loc) || {}).n || e.cargo}, ${Math.round((ro[0][1] / prom - 1) * 100)}% más que el promedio. Un reconocimiento motiva a toda la planta.`, a: { act: 'em-ver', id: e.id, l: 'Ver su detalle' } }); }
  /* 6. lo que se pierde en material dañado */
  const nv = s.novedades.filter(n => n.f > d30), pv = sum(nv, n => n.valor || 0);
  if (pv > 0) { const area = {}; nv.forEach(n => { area[n.loc] = (area[n.loc] || 0) + (n.valor || 0); }); const [la] = Object.entries(area).sort((a, b) => b[1] - a[1])[0], mot = {}; nv.filter(n => n.loc === la).forEach(n => { mot[n.motivo] = (mot[n.motivo] || 0) + 1; }); const mm = Object.entries(mot).sort((a, b) => b[1] - a[1])[0];
    out.push({ k: 'nov', mod: 'inventario', kick: 'Desperdicio', t: `Se dañó material por ${money(pv)} este mes`, d: `La mayor parte en ${(sv.loc(la) || {}).n || la}${mm ? `, casi siempre por «${mm[0].toLowerCase()}»` : ''}. Revisar ese paso es plata que vuelve.`, a: { m: 'igerencial', tk: 'ige', tv: 'ins', l: 'Ver insumo por producción' } }); }
  return out.filter(h => !E.puede || E.puede(h.mod) || E.puede('igerencial'));
};

const accion = a => a.act ? `<button type="button" class="btn sm" data-act="${a.act}" data-id="${esc(a.id)}">${esc(a.l)}</button>` : `<button type="button" class="btn sm" data-act="ir" data-m="${esc(a.m)}" ${a.tk ? `data-tk="${a.tk}" data-tv="${a.tv}"` : ''}>${esc(a.l)}</button>`;
const ICO = { mes: 'M4 19h16M6 15l4-4 3 3 5-6M15 8h3v3', cuello: 'M4 6h16M7 12h10M10 18h4', agota: 'M4 18h16M6 18V9M10 18V6M14 18v-4M18 18v-2', ref: 'M4 17l5-5 4 4 7-8M15 8h5v5', cli: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', emp: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z', nov: 'M12 4l9 16H3zM12 10v4M12 17h.01' };
const card = h => `<article class="hz hz-${h.k}"><span class="hz-i" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICO[h.k]}"/></svg></span><p class="hz-k">${esc(h.kick)}</p><h4>${esc(h.t)}</h4><p class="hz-d">${esc(h.d)}</p>${accion(h.a)}</article>`;
E.hooks.push(id => {
  if (id !== 'inicio' || document.querySelector('#view .hzs')) return;
  const hs = E.hallazgos(); if (!hs.length) return;
  const ref = document.querySelector('#view .row.r2'); if (!ref) return;
  const wa = (E.puede ? (E.puede('cuadres') || E.puede('caja')) : true) && E.wa;
  ref.insertAdjacentHTML('beforebegin', `<section class="sec hzs" aria-labelledby="hz-h"><div class="sec-h"><div><h3 id="hz-h" class="hz-t">${E.bot(28)}Jobbott notó</h3><span class="note">Lo que salió de cruzar los datos de esta semana, sin que nadie lo preguntara.</span></div>${wa ? `<button type="button" class="btn wa-b" data-act="wa-resumen">${E.waIcon(18)}<span>Resumen del día por WhatsApp</span></button>` : ''}</div>
    <div class="hz-g">${hs.slice(0, 6).map(card).join('')}</div></section>`);
});
}
