/* Jobbott: pantalla de planta. Para el televisor de la fábrica: se actualiza sola con cada escaneo */
{
const E = ERP, sv = E.sv, esc = E.esc, $ = s => document.querySelector(s);
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
const svg = (d, s = 18, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const TVI = 'M3 5h18v12H3zM8 21h8M12 17v4';
let tv = null;

/* el ritmo normal de la planta: pares terminados por día con trabajo en las últimas dos semanas */
const ritmo = () => {
  const s = E.S, d14 = sv.desde(14), hoy = E.today(), por = {};
  s.lotes.filter(l => l.fin && l.fin > d14 && l.fin < hoy).forEach(l => { por[l.fin] = (por[l.fin] || 0) + l.pares; });
  const dias = Object.keys(por).length;
  return dias ? sum(Object.values(por), x => x) / dias : 0;
};
E.ritmo = ritmo;
const hora = () => new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?a\.?\s?m\.?/i, ' a. m.').replace(/\s?p\.?\s?m\.?/i, ' p. m.');
const corto = id => '#' + String(id).split('#').pop();
const anillo = (v, meta) => {
  const p = meta ? Math.min(1, v / meta) : 0, r = 42, c = 2 * Math.PI * r;
  return `<svg class="tv-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" class="bg"/><circle cx="50" cy="50" r="${r}" class="fg" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>`;
};

const pintar = () => {
  if (!tv) return;
  const s = E.S, hoy = E.today(), act = s.lotes.filter(l => !l.fin);
  const finHoy = s.lotes.filter(l => l.fin === hoy), paresHoy = sum(finHoy, l => l.pares);
  const meta = Math.ceil(ritmo() / 12) * 12 + 12; /* una curva más que el ritmo normal: la meta empuja */
  const tareasHoy = s.destajo.filter(d => d.f === hoy), trabajando = act.filter(l => sv.estadoLote(l).abierto).length;
  const cov = sv.cobertura(), peds = s.pedidos.filter(p => p.estado === 'abierto').sort((a, b) => a.entrega.localeCompare(b.entrega));
  /* estaciones en el orden en que pasa el zapato */
  const usadas = new Set(s.plantillas.flatMap(p => p.act.map(a => a.loc)));
  const est = s.locs.filter(l => usadas.has(l.id)).map(loc => ({ loc, lotes: act.filter(l => l.act[l.paso] && l.act[l.paso].loc === loc.id).map(l => ({ l, st: sv.estadoLote(l) })) }));
  /* quién produce más esta semana (pares trabajados, sin plata: esto lo ve toda la planta) */
  const d7 = sv.desde(7), by = {};
  s.destajo.filter(d => d.f > d7).forEach(d => { const o = by[d.emp] = by[d.emp] || { e: d.emp, pares: 0, n: 0 }; o.pares += d.pares; o.n++; });
  const rank = Object.values(by).sort((a, b) => b.pares - a.pares).slice(0, 5), top = rank[0] ? rank[0].pares : 1;
  const alertas = E.alertas ? E.alertas().slice(0, 6).map(a => a[2]) : [];
  const feed = s.log.filter(x => x.f === hoy || x.h).slice(0, 7);
  /* curvas que se terminaron desde la última vez: se celebran */
  const nuevas = tv.vistos ? finHoy.filter(l => !tv.vistos.has(l.id)) : [];
  tv.vistos = new Set(finHoy.map(l => l.id));
  const ultimo = feed[0] ? feed[0].f + feed[0].h + feed[0].txt : '';
  const nuevoFeed = tv.ultimo !== undefined && tv.ultimo !== ultimo;
  tv.ultimo = ultimo;

  tv.el.querySelector('.tv-body').innerHTML = `
    <section class="tv-kpis" aria-label="El día en cifras">
      <div class="tv-k tv-meta ${paresHoy >= meta ? 'ok' : ''}">${anillo(paresHoy, meta)}<div><b>${paresHoy}<small> / ${meta}</small></b><span>pares terminados hoy</span><em>${paresHoy >= meta ? '¡Meta del día cumplida!' : `faltan ${meta - paresHoy} para la meta`}</em></div></div>
      <div class="tv-k"><b>${act.length}</b><span>curva${act.length === 1 ? '' : 's'} en proceso</span><em>${E.int(sum(act, l => l.pares))} pares · ${trabajando} trabajándose ahora</em></div>
      <div class="tv-k"><b>${tareasHoy.length}</b><span>tareas escaneadas hoy</span><em>${E.int(sum(tareasHoy, d => d.pares))} pares pasaron de área</em></div>
      <div class="tv-k"><b>${peds.length}</b><span>pedido${peds.length === 1 ? '' : 's'} por entregar</span><em>${peds[0] ? `el próximo: ${E.fdate(peds[0].entrega)}` : 'sin pedidos abiertos'}</em></div>
    </section>
    <section class="tv-line" aria-labelledby="tv-l"><h2 id="tv-l">Dónde va cada curva</h2>
      <ol class="tv-st">${est.map(({ loc, lotes }) => `<li class="${lotes.some(x => x.st.abierto) ? 'go' : lotes.length ? 'on' : ''}"><i class="tv-dot" aria-hidden="true"></i><b>${esc(loc.n)}</b><span class="tv-n">${lotes.length ? `${lotes.length} curva${lotes.length === 1 ? '' : 's'}` : 'libre'}</span>
        <ul>${lotes.slice(0, 3).map(({ l, st }) => `<li class="${st.abierto ? 'go' : ''}"><b>${esc(corto(l.id))}</b><small>${esc(l.ref)} · ${l.pares}p${l.pedido ? ' · ' + esc(l.pedido) : ''}</small>${st.abierto ? `<em>${esc((sv.emp(st.abierto.emp) || {}).nombre || 'trabajando')}</em>` : ''}</li>`).join('')}${lotes.length > 3 ? `<li class="mas">+${lotes.length - 3} más</li>` : ''}</ul></li>`).join('')}</ol>
    </section>
    <div class="tv-row">
      <section class="tv-p" aria-labelledby="tv-r"><h2 id="tv-r">Los que más producen <small>últimos 7 días</small></h2>
        ${rank.length ? `<ol class="tv-rank">${rank.map((r, i) => { const e = sv.emp(r.e) || {}; return `<li><span class="tv-pos">${i + 1}</span><div><b>${esc(e.nombre || r.e)}</b><small>${esc((sv.loc(e.loc) || {}).n || e.cargo || '')} · ${r.n} tareas</small><i class="tv-bar"><i style="width:${(r.pares / top * 100).toFixed(1)}%"></i></i></div><em>${E.int(r.pares)}<small>pares</small></em></li>`; }).join('')}</ol>` : '<p class="tv-vacio">Todavía no hay escaneos esta semana.</p>'}</section>
      <section class="tv-p" aria-labelledby="tv-e"><h2 id="tv-e">Próximas entregas</h2>
        ${peds.length ? `<ul class="tv-ent">${peds.slice(0, 4).map(p => { const c = cov[p.id] || { listo: 0, pend: 1 }, d = E.diff(hoy, p.entrega), pc = c.pend ? c.listo / c.pend : 1; return `<li class="${d < 0 ? 'bad' : d <= 3 && pc < 1 ? 'warn' : ''}"><div><b>${esc((sv.ter(p.cli) || {}).nombre || p.cli)}</b><small>${esc(p.id)} · ${c.pend} pares · ${d < 0 ? `atrasado ${-d} día${d === -1 ? '' : 's'}` : d === 0 ? 'se entrega hoy' : d === 1 ? 'mañana' : `en ${d} días`}</small></div><span class="tv-pc">${Math.round(pc * 100)}%</span><i class="tv-bar"><i style="width:${(pc * 100).toFixed(1)}%"></i></i></li>`; }).join('')}</ul>` : '<p class="tv-vacio">No hay pedidos por entregar.</p>'}</section>
      <section class="tv-p" aria-labelledby="tv-u"><h2 id="tv-u">Lo último que pasó</h2>
        <ul class="tv-feed" aria-live="polite">${feed.map((x, i) => `<li class="${i === 0 && nuevoFeed ? 'nuevo' : ''}"><time>${esc(x.h || E.fdate(x.f))}</time><span>${esc(x.txt)}</span></li>`).join('') || '<li><span>Sin movimientos hoy.</span></li>'}</ul></section>
    </div>`;
  const tk = tv.el.querySelector('.tv-tick');
  const txt = alertas.length ? alertas : ['Todo en orden: sin alertas en la planta'];
  const linea = txt.map(t => `<span>${esc(t)}</span>`).join('');
  if (tk.dataset.t !== linea) { tk.dataset.t = linea; tk.querySelector('div').innerHTML = linea + linea; }
  if (nuevas.length) celebrar(nuevas);
};
const celebrar = ls => {
  const l = ls[ls.length - 1], c = document.createElement('div');
  c.className = 'tv-fiesta'; c.setAttribute('role', 'status');
  c.innerHTML = `${E.bot(64)}<div><small>¡Curva terminada!</small><b>${esc(corto(l.id))} · ${esc((sv.ref(l.ref) || {}).nombre || l.ref)}</b><span>${l.pares} pares entraron a la bodega${l.pedido ? ` para ${esc(l.pedido)}` : ''}</span></div>`;
  tv.el.append(c); setTimeout(() => c.classList.add('fuera'), 4200); setTimeout(() => c.remove(), 4700);
};
let pend = 0;
const pronto = () => { clearTimeout(pend); pend = setTimeout(pintar, 160); };
/* cada movimiento del sistema repinta la pantalla */
const emit0 = E.emit;
E.emit = (...a) => { const r = emit0(...a); if (tv) pronto(); return r; };

const reloj = () => { if (!tv) return; const h = tv.el.querySelector('.tv-clock b'); if (h) h.textContent = hora(); const f = tv.el.querySelector('.tv-clock small'); if (f) f.textContent = E.flong(E.today()); };
const cerrar = () => {
  if (!tv) return;
  clearInterval(tv.t1); clearInterval(tv.t2); removeEventListener('keydown', tecla, true);
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  tv.el.remove(); document.body.classList.remove('tv-on');
  const de = tv.de; tv = null;
  if (de && document.contains(de)) de.focus();
};
function tecla(e) { if (e.key === 'Escape' && tv && !document.fullscreenElement && !document.body.classList.contains('presentando')) { e.preventDefault(); cerrar(); } }
E.tv = { abrir: (grande = true) => {
  if (tv) return;
  const el = document.createElement('div');
  el.id = 'tv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pantalla de planta');
  el.innerHTML = `<header class="tv-h">${E.logo(52)}<div class="tv-who"><b>${esc(E.S.cfg.empresa)}</b><small>Pantalla de planta</small></div>
    <span class="tv-live"><i aria-hidden="true"></i>En vivo</span>
    <div class="tv-acts">${E.demoDia ? `<button type="button" class="btn" data-tv="sim" title="Mueve la planta para ver cómo se actualiza la pantalla">${svg('M6 4l14 8-14 8z', 16)}<span>Simular movimiento</span></button>` : ''}<button type="button" class="btn ico" data-tv="full" aria-label="Pantalla completa" title="Pantalla completa">${svg('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', 18)}</button></div>
    <div class="tv-clock"><b></b><small></small></div>
    <button type="button" class="tv-x" data-tv="x" aria-label="Salir de la pantalla de planta">×</button></header>
    <div class="tv-body"></div>
    <div class="tv-tick" aria-hidden="true"><b>Atención</b><div></div></div>`;
  document.body.append(el); document.body.classList.add('tv-on');
  tv = { el, de: document.activeElement, t1: setInterval(reloj, 1000), t2: setInterval(pintar, 30000) };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tv]'); if (!b) return;
    const a = b.dataset.tv;
    if (a === 'x') cerrar();
    else if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (el.requestFullscreen) el.requestFullscreen().catch(() => E.aviso && E.aviso('Este navegador no dejó usar pantalla completa. Usa F11.')); }
    else if (a === 'sim' && E.demoDia && !E.demo) { b.disabled = true; E.demoDia().finally(() => { b.disabled = false; }); }
  });
  addEventListener('keydown', tecla, true);
  reloj(); pintar();
  if (grande && el.requestFullscreen && !document.body.classList.contains('presentando')) el.requestFullscreen().catch(() => {});
  setTimeout(() => { const x = el.querySelector('.tv-x'); if (x) x.focus({ preventScroll: true }); }, 60);
}, cerrar, abierta: () => !!tv };

/* entradas: arriba en el computador, en el menú del celular y en Producción */
const topa = $('.topact');
if (topa) {
  const ref = topa.querySelector('#demo');
  const html = `<button id="tv-btn" class="btn ico" type="button" title="Pantalla de planta: para el televisor de la fábrica" aria-label="Pantalla de planta">${svg(TVI, 18, 1.8)}</button>`;
  if (ref) ref.insertAdjacentHTML('beforebegin', html); else topa.insertAdjacentHTML('beforeend', html);
  $('#tv-btn').addEventListener('click', () => E.tv.abrir());
}
const sx = $('.side-x');
if (sx) {
  sx.insertAdjacentHTML('beforeend', `<button type="button" class="btn" id="side-tv" style="margin-top:8px">${svg(TVI)}<span class="bt">Pantalla de planta</span></button>`);
  sx.querySelector('#side-tv').addEventListener('click', () => { E.side.close(); E.tv.abrir(); });
}
E.acts['tv-abrir'] = () => E.tv.abrir();
E.hooks.push(id => {
  if (id !== 'produccion' && id !== 'planta') return;
  const h = document.querySelector('#view .mhead .acts');
  if (!h || h.querySelector('.tv-cta')) return;
  h.insertAdjacentHTML('afterbegin', `<button type="button" class="btn tv-cta" data-act="tv-abrir">${svg(TVI, 17, 1.8)}Ver en el televisor</button>`);
});
}
