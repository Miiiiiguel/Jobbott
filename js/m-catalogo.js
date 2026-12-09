/* Jobbott: cada zapato dibujado con los colores de su combinación, y el catálogo vivo para vender */
{
const E = ERP, sv = E.sv, esc = E.esc, money = E.money;
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
let uid = 0;
/* la combinación se lee en orden: capellada, detalles, forro y cordones, suela */
E.zapato = (comb, cls = '') => {
  const c = String(comb || '').split('-').map(x => E.hex(x)), k = i => c[i] || c[c.length - 1] || '#8d9096', id = 'zp' + (++uid);
  const osc = (x, p) => `color-mix(in srgb, ${x} ${100 - p}%, #000)`;
  const L = 'stroke="rgba(8,12,40,.42)" stroke-width="1.6" stroke-linejoin="round"';
  return `<svg class="zap ${cls}" viewBox="22 62 400 226" role="img" aria-label="Zapato ${esc(String(comb).toLowerCase().replace(/-/g, ', '))}">
<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<clipPath id="${id}c"><path d="M48 212C40 190 38 150 52 118Q56 108 64 104C82 96 100 100 116 108C136 118 156 126 174 122C192 118 202 98 216 86C224 78 240 74 252 82C268 100 300 126 332 144C362 160 386 170 397 186C406 198 410 214 410 222V230H38L40 222C41 218 44 214 48 212Z"/></clipPath></defs>
<ellipse cx="222" cy="276" rx="192" ry="8" fill="rgba(0,9,60,.16)"/>
<g clip-path="url(#${id}c)">
<rect x="30" y="70" width="390" height="210" fill="${k(0)}"/>
<path d="M30 70H98C88 116 90 172 110 232H30Z" fill="${k(1)}"/>
<path d="M346 206C352 188 372 176 402 182L420 200V232H358C348 224 343 216 346 206Z" fill="${k(1)}"/>
<path d="M128 192C196 182 262 158 326 124L338 136C276 172 206 198 134 206Z" fill="${k(1)}"/>
<path d="M30 70H420V280H30Z" fill="url(#${id}g)"/>
<path d="M150 190C210 182 266 162 318 142M50 214H406M72 113C100 107 140 129 172 132" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="1.3" stroke-dasharray="4 4"/>
</g>
<path d="M48 212C40 190 38 150 52 118Q56 108 64 104C82 96 100 100 116 108C136 118 156 126 174 122C192 118 202 98 216 86C224 78 240 74 252 82C268 100 300 126 332 144C362 160 386 170 397 186C406 198 410 214 410 222V228H38L40 222C41 218 44 214 48 212Z" fill="none" ${L}/>
<path d="M62 106C82 97 100 101 116 109C136 119 156 127 174 123C192 119 203 99 217 87" fill="none" stroke="${k(2)}" stroke-width="9" stroke-linecap="round"/>
<path d="M62 106C82 97 100 101 116 109C136 119 156 127 174 123C192 119 203 99 217 87" fill="none" stroke="rgba(8,12,40,.35)" stroke-width="1.2"/>
<path d="M238 84C262 104 292 128 322 146" fill="none" stroke="${osc(k(0), 22)}" stroke-width="16" stroke-linecap="round"/>
<path d="M246 86L262 101M258 96L246 108M262 103L278 117M274 112L262 124M278 119L294 132M290 128L278 139M294 134L310 145" fill="none" stroke="${k(2)}" stroke-width="4.5" stroke-linecap="round"/>
<path d="M246 86L262 101M258 96L246 108M262 103L278 117M274 112L262 124M278 119L294 132M290 128L278 139M294 134L310 145" fill="none" stroke="rgba(8,12,40,.3)" stroke-width="1" stroke-linecap="round"/>
<g fill="${osc(k(0), 45)}" stroke="rgba(255,255,255,.55)" stroke-width="1.2"><circle cx="248" cy="88" r="3.2"/><circle cx="264" cy="101" r="3.2"/><circle cx="280" cy="114" r="3.2"/><circle cx="296" cy="127" r="3.2"/><circle cx="312" cy="139" r="3.2"/></g>
<g transform="translate(0 -42)"><path d="M44 266C38 266 34 274 34 282C34 293 42 298 54 298H394C406 298 412 291 410 281C408 271 400 265 388 265C330 268 272 272 222 270C170 268 112 262 44 266Z" fill="${k(3)}" ${L}/>
<path d="M52 284C110 276 170 292 232 284C292 276 344 292 398 281" fill="none" stroke="${osc(k(3), 25)}" stroke-width="1.6"/>
<path d="M50 298H398C405 298 410 302 408 306C405 311 399 312 391 312H60C51 312 45 308 47 303C48 300 49 298 50 298Z" fill="${osc(k(3), 38)}" ${L}/>
<path d="${Array.from({ length: 24 }, (_, i) => `M${62 + i * 14} 300l5 10`).join('')}" stroke="rgba(0,0,0,.28)" stroke-width="2"/>
<path d="M44 268C112 262 170 270 222 272C272 274 330 268 388 266" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.4"/>
</g>
</svg>`;
};

/* ---------- el catálogo vivo: lo que hay para vender hoy, talla por talla ---------- */
const NOM = { AZULREY: 'azul rey' };
const colores = c => { const u = [...new Set(String(c).split('-'))].map(x => NOM[x] || x.toLowerCase()); return u.length > 1 ? u.slice(0, -1).join(', ') + ' y ' + u[u.length - 1] : u[0] || ''; };
E.colores = colores;
const items = () => {
  const s = E.S, ap = sv.apartado(), out = [];
  s.plantillas.forEach(p => { const r = sv.ref(p.ref); if (!r) return; p.combs.forEach(c => {
    if (out.some(x => x.ref === p.ref && x.comb === c)) return;
    const ts = sv.tallas(p.ref).map(t => { const k = sv.ptKey(p.ref, c, t); return { t, libre: Math.max(0, sv.stockPT(p.ref, c, t) - (ap[k] || 0)) }; });
    out.push({ ref: p.ref, comb: c, r, ts, libre: sum(ts, x => x.libre), prod: sum(s.lotes.filter(l => !l.fin && l.ref === p.ref && l.comb === c), l => l.pares), linea: sv.linea(p.linea) });
  }); });
  return out;
};
const card = x => `<article class="ct${x.libre ? '' : ' ago'}">
  <div class="ct-img">${E.zapato(x.comb)}${x.libre ? '' : '<span class="ct-ago">Agotado</span>'}${x.prod ? `<span class="ct-prod">${x.prod} en producción</span>` : ''}</div>
  <div class="ct-b"><p class="ct-k">${esc(x.ref)}${x.linea ? ' · ' + esc(x.linea.nombre) : ''}</p><h4>${esc(x.r.nombre)}</h4><p class="ct-c">${esc(colores(x.comb))}</p>
  <p class="ct-p"><b>${money(x.r.precio)}</b> por par · <span>${x.libre} libres</span></p>
  <ul class="ct-t" aria-label="Pares libres por talla">${x.ts.map(t => `<li class="${t.libre ? '' : 'no'}" title="Talla ${t.t}: ${t.libre} libres"><b>${t.t}</b><small>${t.libre}</small></li>`).join('')}</ul>
  <div class="ct-a"><button type="button" class="btn sm pri" data-act="ct-pedir" data-ref="${esc(x.ref)}" data-comb="${esc(x.comb)}">Tomar pedido</button><button type="button" class="btn sm wa-b" data-act="wa-disp" data-ref="${esc(x.ref)}" data-comb="${esc(x.comb)}" aria-label="Enviar la disponibilidad de ${esc(x.r.nombre)} ${esc(colores(x.comb))} por WhatsApp" title="Enviar por WhatsApp">${E.waIcon ? E.waIcon(16) : ''}<span>Enviar</span></button></div></div></article>`;
E.catalogoTab = () => {
  const its = items(), f = E.ui.catf || 'todo', lineas = [...new Set(its.map(x => x.linea && x.linea.nombre).filter(Boolean))];
  const vis = its.filter(x => f === 'todo' || (f === 'hay' ? x.libre > 0 : x.linea && x.linea.nombre === f));
  return `<div class="ct-top"><p class="md" style="margin:0">Lo que hay para vender hoy. Los pares <b>libres</b> ya descuentan lo apartado para pedidos de clientes; se actualiza con cada factura y cada curva que entra a bodega.</p>${E.wa ? `<button type="button" class="btn wa-b" data-act="wa-disp">${E.waIcon(18)}<span>Enviar disponibilidad por WhatsApp</span></button>` : ''}</div>
    <div class="ct-f" role="group" aria-label="Filtrar el catálogo">${[['todo', `Todo · ${its.length}`], ['hay', 'Con pares libres'], ...lineas.map(l => [l, l.charAt(0) + l.slice(1).toLowerCase()])].map(([k, l]) => `<button type="button" class="sugc${f === k ? ' on' : ''}" data-act="ct-f" data-f="${esc(k)}" aria-pressed="${f === k}">${esc(l)}</button>`).join('')}</div>
    <div class="ct-g">${vis.map(card).join('') || '<div class="empty">Nada coincide con el filtro.</div>'}</div>`;
};
E.acts['ct-f'] = b => { E.ui.catf = b.dataset.f; E.refresh(); };
E.acts['ct-abrir'] = () => { E.ui.ven = 'cat'; E.go('ventas'); };
E.acts['ct-pedir'] = b => {
  const { ref, comb } = b.dataset;
  E.acts['pd-new']({ dataset: {} });
  setTimeout(() => {
    const blk = document.querySelector('#modal-root [data-pblk]'); if (!blk) return;
    const r = blk.querySelector('[data-k=ref]'); r.value = ref; r.dispatchEvent(new Event('change', { bubbles: true }));
    const c = blk.querySelector('[data-k=comb]'); c.value = comb; c.dispatchEvent(new Event('change', { bubbles: true }));
  }, 60);
};
/* la disponibilidad para mandarla a un cliente o a un grupo de vendedores */
E.acts['wa-disp'] = b => {
  if (!E.wa) return;
  const { ref, comb } = (b && b.dataset) || {}, its = items().filter(x => (!ref || (x.ref === ref && x.comb === comb)) && x.libre > 0);
  const L = [`*${E.S.cfg.empresa} · disponible hoy* 👟`, `_${E.flong(E.today()).replace(/ de \d{4}$/, '')}_`, ''];
  its.forEach(x => L.push(`*${x.r.nombre}* (${x.ref}) · ${money(x.r.precio)}`, `${colores(x.comb).replace(/^./, m => m.toUpperCase())}: ${x.ts.filter(t => t.libre).map(t => `${t.t} (${t.libre})`).join(' · ')}`, ''));
  if (!its.length) L.push('En este momento no hay pares libres de esta referencia; con gusto se la fabricamos.', '');
  L.push('Precio por par, IVA aparte. Entre paréntesis: pares disponibles por talla.', 'Le separamos su pedido por aquí. ¡Gracias!');
  E.wa(ref ? 'Disponibilidad por WhatsApp' : 'Catálogo disponible por WhatsApp', 'Cliente o vendedores', L.join('\n'), '');
};
}
