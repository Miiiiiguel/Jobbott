/* Panel: el mapa vivo de conexiones, cifras clave, accesos y la bitácora */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc;
/* rejilla 5 × 3: la ruta del par va por el centro, el dinero por abajo, el diseño y los informes arriba */
const POS = {
  archivos: [0, 0], productos: [1, 0], produccion: [2, 0], centros: [3, 0], igerencial: [4, 0],
  terceros: [0, 1], compras: [1, 1], inventario: [2, 1], ventas: [3, 1], cuadres: [4, 1],
  gastos: [0, 2], nomina: [1, 2], caja: [2, 2], bancos: [3, 2], ifinanciero: [4, 2]
};
const SKIP = new Set(['gastos>ifinanciero', 'productos>inventario']);
const MAP_EDGES = () => E.edges.filter(([a, b]) => POS[a] && POS[b] && a !== 'archivos' && b !== 'archivos' && !SKIP.has(a + '>' + b));

const nodeVal = st => ({
  produccion: `${st.wipN} curvas`, inventario: `${E.int(st.ptPares)} pares`, productos: `${E.S.plantillas.length} plantillas`,
  centros: `${E.S.locs.length} áreas`, ventas: E.mshort(st.ventas), compras: E.mshort(st.compras), terceros: `${E.S.terceros.length} fichas`,
  caja: E.mshort(st.caja), bancos: E.mshort(st.bancos), cuadres: E.mshort(st.cxc), gastos: E.mshort(st.gastos), nomina: E.mshort(st.destajo),
  igerencial: `${E.int(st.terminados)} hechos`, ifinanciero: E.mshort(sv.resultados(sv.periodoAbierto(), E.today()).utilidad), archivos: `${E.int(st.docs)} docs`
});
const cardVal = st => ({
  produccion: `${st.wipN} curvas en proceso · ${E.int(st.wipPares)} pares`, inventario: `${E.int(st.ptPares)} pares en bodega · ${sv.bodegas().length} bodegas`, productos: `${E.S.plantillas.length} plantillas · ${E.S.lineas.length} líneas`,
  centros: `${E.S.centros.length} sedes · ${E.S.locs.length} áreas`, ventas: `${E.mshort(st.ventas)} en 30 días`, compras: `${E.mshort(st.compras)} en 30 días`,
  terceros: `${E.S.terceros.filter(t => t.tipo === 'cliente').length} clientes activos`, caja: `${E.mshort(st.caja)} en ${E.S.cajas.length} cajas`, bancos: `${E.mshort(st.bancos)} en ${E.S.bancos.length} cuentas`,
  cuadres: `${E.mshort(st.cxc)} por cobrar`, gastos: `${E.mshort(st.gastos)} en 30 días`, nomina: `${E.mshort(st.destajo)} de destajo`,
  igerencial: `${E.int(st.terminados)} pares terminados en 30 días`, ifinanciero: `margen ${st.ventas ? ((st.ventas - st.costoVentas) / st.ventas * 100).toFixed(0) : 0}%`, archivos: `${E.int(st.docs)} documentos`,
  planta: `${E.S.empleados.filter(e => e.loc && e.pago === 'destajo').length} operarios escaneando`
});

/* la ruta del zapato y del dinero: siete estaciones con su cifra de hoy */
const pedSt = () => { const ab = E.S.pedidos.filter(p => p.estado === 'abierto'), cov = sv.cobertura(); return { n: ab.length, pend: ab.reduce((a, p) => a + ((cov[p.id] || {}).pend || 0), 0), venc: ab.filter(p => sv.pedidoEstado(p, cov[p.id]).k === 'vencido').length }; };
const ESTACIONES = st => { const ps = pedSt(); return [
  { m: 'ventas', tv: 'ped', ic: 'pedidos', t: 'Pedidos', v: ps.n ? `${ps.n} abierto${ps.n > 1 ? 's' : ''}` : 'Sin pedidos', s: ps.n ? `${E.int(ps.pend)} pares por entregar` : 'de clientes', c: ps.venc ? 'bad' : '' },
  { m: 'inventario', tv: 'bp', ic: 'inventario', t: 'Insumos', v: st.bajoMin ? `${st.bajoMin} por comprar` : 'Surtido', s: `${E.mshort(st.mpValor)} en bodegas`, c: st.bajoMin ? 'warn' : '' },
  { m: 'produccion', tv: 'plan', ic: 'productos', t: 'Planeación', v: `${st.planes30} planes`, s: 'en los últimos 30 días' },
  { m: 'produccion', tv: 'tab', ic: 'produccion', t: 'Producción', v: `${E.int(st.wipPares)} pares`, s: `${st.wipN} curvas · ${st.enProceso} trabajándose` },
  { m: 'inventario', tv: 'pt', ic: 'inventario', t: 'Bodega', v: `${E.int(st.ptPares)} pares`, s: 'listos para vender' },
  { m: 'ventas', ic: 'ventas', t: 'Ventas', v: E.mshort(st.ventas), s: `${E.int(st.paresVend)} pares en 30 días` },
  { m: 'cuadres', tv: 'cxc', ic: 'cuadres', t: 'Cobro', v: E.mshort(st.cxc), s: st.vencCxc ? `${E.mshort(st.vencCxc)} vencido` : 'nada vencido', c: st.vencCxc ? 'bad' : '' },
  { m: 'bancos', ic: 'caja', t: 'Dinero', v: E.mshort(st.caja + st.bancos), s: 'en cajas y bancos', c: 'ok' }
]; };
const TK = { inventario: 'inv', produccion: 'prd', cuadres: 'cua', ventas: 'ven' };
const irBtn = (m, tv, inner, cls = '') => `<button type="button" class="${cls}" data-act="ir" data-m="${m}" ${tv && TK[m] ? `data-tk="${TK[m]}" data-tv="${tv}"` : ''}>${inner}</button>`;

/* pendientes de hoy: agrupados, con el botón que los resuelve, según el rol */
const pendientes = st => {
  const s = E.S, hoy = E.today(), d = +hoy.slice(8), it = [], al = E.alertas ? E.alertas() : [];
  const de = a => al.filter(x => x[1] === a);
  const bajo = s.mp.filter(m => sv.stock(m.id) < m.min);
  if (bajo.length) it.push(['bad', `${bajo.length} insumo${bajo.length > 1 ? 's' : ''} bajo el mínimo: ${bajo.slice(0, 3).map(m => m.nombre).join(', ')}${bajo.length > 3 ? '…' : ''}`, 'compras', E.btn('oc-sug', 'Compra sugerida', 'sm'), bajo.length]);
  const ago = de('Producto terminado');
  if (ago.length) it.push(['warn', `${ago.length} combinación${ago.length > 1 ? 'es' : ''} agotada${ago.length > 1 ? 's' : ''} en varias tallas y sin curvas en producción`, 'produccion', E.btn('pl-new', 'Planear', 'sm'), ago.length]);
  /* pedidos de clientes: lo listo se factura, lo que falta se planea, lo vencido se avisa */
  const cov = sv.cobertura(), ped = s.pedidos.filter(p => p.estado === 'abierto'), terN = id => (sv.ter(id) || {}).nombre || id;
  const listos = ped.filter(p => sv.pedidoEstado(p, cov[p.id]).k === 'listo');
  if (listos.length) it.push(['', `${listos.length === 1 ? 'El pedido de ' + terN(listos[0].cli) + ' está listo' : listos.length + ' pedidos están listos'} para despachar`, 'ventas', listos.length === 1 ? E.btn('pd-fac', 'Facturar', 'sm', `data-id="${listos[0].id}"`) : irBtn('ventas', 'ped', 'Ver pedidos', 'btn sm'), listos.length]);
  const venc = ped.filter(p => p.entrega < hoy && cov[p.id].listo < cov[p.id].pend);
  if (venc.length) it.push(['bad', `${venc.length} pedido${venc.length > 1 ? 's' : ''} con la entrega vencida: ${venc.slice(0, 2).map(p => terN(p.cli)).join(', ')}`, 'ventas', irBtn('ventas', 'ped', 'Ver pedidos', 'btn sm'), venc.length]);
  const sinPlan = ped.filter(p => cov[p.id].falta > 0).sort((a, b) => a.entrega.localeCompare(b.entrega));
  if (sinPlan.length) it.push(['warn', `${sinPlan.length} pedido${sinPlan.length > 1 ? 's' : ''} de clientes con pares sin planear: ${E.int(sinPlan.reduce((a, p) => a + cov[p.id].falta, 0))} pares, el primero se entrega el ${E.fdate(sinPlan[0].entrega)}`, 'produccion', irBtn('produccion', 'ped', 'Planear', 'btn sm'), sinPlan.length]);
  const mat = de('Bodegas de área');
  if (mat.length) it.push(['warn', `${mat.length} insumo${mat.length > 1 ? 's' : ''} no alcanza${mat.length > 1 ? 'n' : ''} en las bodegas de área para los lotes que vienen`, 'produccion', E.btn('rep-new', 'Reponer', 'sm'), mat.length]);
  const lento = de('Producción');
  if (lento.length) it.push(['warn', `${lento.length} curva${lento.length > 1 ? 's' : ''} demorada${lento.length > 1 ? 's' : ''} en un área`, 'produccion', irBtn('produccion', 'tab', 'Ver tablero', 'btn sm'), lento.length]);
  const cart = s.ventas.filter(x => x.saldo > 0 && x.venc < hoy);
  if (cart.length) it.push(['bad', `${cart.length} factura${cart.length > 1 ? 's' : ''} vencida${cart.length > 1 ? 's' : ''} por cobrar: ${E.money(cart.reduce((a, x) => a + x.saldo, 0))}`, 'cuadres', irBtn('cuadres', 'cxc', 'Cobrar', 'btn sm'), cart.length]);
  const pag = sv.cxpDocs().filter(x => x.saldo > 0 && x.venc < hoy);
  if (pag.length) it.push(['warn', `${pag.length} pago${pag.length > 1 ? 's' : ''} a proveedores vencido${pag.length > 1 ? 's' : ''}: ${E.money(pag.reduce((a, x) => a + x.saldo, 0))}`, 'cuadres', irBtn('cuadres', 'cxp', 'Pagar', 'btn sm'), pag.length]);
  de('Caja').forEach(x => it.push(['bad', x[2], 'caja', `<button type="button" class="btn sm" data-go="caja">Ver caja</button>`]));
  const porAceptar = E.trfMias ? E.trfMias() : [];
  if (porAceptar.length) it.push(['warn', `${porAceptar.length === 1 ? 'Una transferencia espera' : porAceptar.length + ' transferencias esperan'} que la aceptes: ${E.money(porAceptar.reduce((a, t) => a + t.valor, 0))}`, E.puede('caja') ? 'caja' : 'inicio', E.puede('caja') ? `<button type="button" class="btn sm" data-go="caja">Ver y aceptar</button>` : `<button type="button" class="btn sm" data-act="trf-ok" data-id="${porAceptar[0].id}">Aceptar</button>`, porAceptar.length]);
  if (st.destajo > 0 && ((d >= 13 && d <= 16) || d >= 28 || d === 1)) it.push(['warn', `Fin de quincena: hay ${E.money(st.destajo)} de destajo por liquidar`, 'nomina', E.btn('no-new', 'Liquidar', 'sm')]);
  if (new Date().getHours() >= 16 && !s.cierres.some(c => c.f === hoy && c.caja === 'caja')) it.push(['', 'Al final del día: cerrar la caja general', 'caja', E.btn('cc-new', 'Cerrar caja', 'sm', 'data-caja="caja"')]);
  const ab = sv.periodoAbierto(), m0 = hoy.slice(0, 8) + '01';
  if (ab < m0) it.push(['', `La contabilidad está abierta desde el ${E.fdate(ab)}: cierra el mes anterior`, 'ifinanciero', E.btn('ctb-close', 'Cierre contable', 'sm')]);
  return it.filter(x => E.puede(x[2]));
};
/* lo mismo, para los contadores del menú y de la barra inferior: [tono, texto, módulo, botón, cantidad] */
E.pendientes = st => pendientes(st || { destajo: E.S.destajo.filter(d => !d.pagado).reduce((a, d) => a + d.valor, 0) });

/* el zapato en vista explosionada: cada parte lee cuántas curvas hay hoy en sus áreas */
const PARTES = [
  { k: 'cap', n: 'Capellada', d: 'corte a jaleteado', x: 73, y: 22 },
  { k: 'mon', n: 'Montaje', d: 'montado en horma', x: 1, y: 9 },
  { k: 'pla', n: 'Plantilla', d: 'emplantillado', x: 73, y: 60 },
  { k: 'sue', n: 'Suela', d: 'pegado y cocida', x: 73, y: 85 }
];
const parte = loc => { const n = (loc && loc.n || '').toLowerCase(); return /bodega/.test(n) ? '' : /mont/.test(n) ? 'mon' : /plantill|empaq/.test(n) ? 'pla' : /suela|pegad|cocid/.test(n) ? 'sue' : 'cap'; };
const lecturas = () => {
  const r = {}; PARTES.forEach(p => { r[p.k] = { c: 0, p: 0 }; });
  E.S.lotes.filter(l => !l.fin).forEach(l => { const k = parte(sv.estadoLote(l).loc); if (r[k]) { r[k].c++; r[k].p += l.pares || 0; } });
  return r;
};
const XH = (x, y, n) => `<g transform="translate(${x} ${y})"><circle class="xh" r="7"/><path class="xh" d="M-13 0h-4M13 0h4M0-13v-4M0 13v4"/><circle class="xh-c" r="1.8"/><text class="mk" x="11" y="-11">${n}</text></g>`;
const ZAPATO = `<svg viewBox="0 0 600 400" aria-hidden="true">
<defs><linearGradient id="xv-up" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7DF6FF" stop-opacity=".16"/><stop offset="1" stop-color="#2b46e8" stop-opacity=".06"/></linearGradient>
<linearGradient id="xv-mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7DF6FF" stop-opacity=".55"/><stop offset=".5" stop-color="#2b46e8" stop-opacity=".75"/><stop offset="1" stop-color="#00095F"/></linearGradient></defs>
<path class="gd" d="M96 216V262M352 216V262"/><circle cx="96" cy="239" r="2.5" class="xh-c"/><circle cx="352" cy="239" r="2.5" class="xh-c"/>
<path class="up" fill="url(#xv-up)" d="M48 212C40 190 38 150 52 118Q56 108 64 104C82 96 100 100 116 108C136 118 156 126 174 122C192 118 202 98 216 86C224 78 240 74 252 82C268 100 300 126 332 144C362 160 386 170 397 186C406 198 404 208 398 212Z"/>
<path class="dt" d="M344 212C346 192 366 178 392 182M114 212C112 180 100 140 86 102M140 196C200 190 262 168 318 150M60 106L54 92L64 89L71 102"/>
<path class="st" d="M140 204C202 198 266 176 324 158M56 205H392M72 113C100 107 140 129 172 132"/>
<path class="dt" d="M244 90L258 97M260 101L274 108M276 112L290 119M292 122L306 129M250 92C246 104 238 114 230 122"/>
<g class="eye"><circle cx="250" cy="93" r="2.6"/><circle cx="266" cy="104" r="2.6"/><circle cx="282" cy="115" r="2.6"/><circle cx="298" cy="126" r="2.6"/><circle cx="314" cy="136" r="2.6"/></g>
<path class="ins" d="M58 240C58 233 70 232 90 232L360 233C384 233 396 236 396 240C396 245 384 247 360 247L90 246C70 246 58 246 58 240Z"/>
<path class="mid" fill="url(#xv-mid)" d="M44 266C38 266 34 274 34 282C34 293 42 298 54 298L394 298C406 298 412 291 410 281C408 271 400 265 388 265C330 268 272 272 222 270C170 268 112 262 44 266Z"/>
<path d="M52 284C110 276 170 292 232 284C292 276 344 292 398 281" fill="none" stroke="#fff" stroke-width="1.4" opacity=".75"/>
<g fill="rgba(255,255,255,.35)" stroke="#fff" stroke-opacity=".7"><rect x="62" y="273" width="10" height="17" rx="4"/><rect x="78" y="273" width="10" height="17" rx="4"/><rect x="94" y="273" width="10" height="17" rx="4"/></g>
<path class="out" d="M50 298H398C405 298 410 302 408 306C405 311 399 312 391 312H60C51 312 45 308 47 303C48 300 49 298 50 298Z"/>
<path class="tread" d="${Array.from({ length: 24 }, (_, i) => `M${62 + i * 14} 302l6 9`).join('')}"/>
<path class="dim" d="M34 344H410M34 338V350M410 338V350"/><text class="dimt" x="222" y="368" text-anchor="middle">265 MM · TALLA 40</text>
<path class="ld" d="M280 160L310 88H436M84 150V64M370 240H436M300 289L322 340H436"/>
${XH(280, 160, '01')}${XH(84, 150, '02')}${XH(370, 240, '03')}${XH(300, 289, '04')}
</svg>`;
const saludo = () => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; };
const QUICK = [['pl-new', 'Planear producción', 'produccion'], ['esc', 'Escanear vale', 'planta'], ['fv-new', 'Nueva venta', 'ventas'], ['pd-new', 'Nuevo pedido', 'ventas'], ['oc-sug', 'Compra sugerida', 'compras'], ['ga-new', 'Registrar gasto', 'gastos'], ['mv-new', 'Entrada de dinero', 'caja', 'data-tipo="ingreso"'], ['no-new', 'Liquidar quincena', 'nomina'], ['abono', '', 'cuadres']];
const ASK = { gerente: ['¿Qué debo atender hoy?', '¿Qué notaste esta semana?', '¿Cuánto ganamos este mes?'], jefe: ['¿Qué curvas van atrasadas?', 'Quiero planear producción', '¿Qué insumos faltan?'], ventas: ['¿Cómo van los pedidos?', '¿Cuántos pares hay en bodega?', '¿Quién me debe más?'], admin: ['¿Cuánto hay en cada caja?', '¿Qué hay que pagar esta semana?', 'Registra un flete de 85 mil'], operario: ['¿Cuánto llevo ganado?'] };

/* ¿alcanza para la quincena?: lo que hay, lo que entra y lo que sale hasta el próximo pago */
const quincenaPan = () => {
  let q; try { q = sv.quincena(); } catch (err) { console.error(err); return ''; }
  const max = Math.max(...q.lineas.map(l => Math.abs(l.v)), 1);
  const ln = q.lineas.filter(l => l.v || l.k === 'din').map(l => `<li class="${l.v < 0 ? 'neg' : 'pos'}">${irBtn(l.ir[0], l.ir[2], `<span class="qz-t"><b>${esc(l.t)}</b>${l.d ? `<small>${esc(l.d)}</small>` : ''}</span><span class="qz-b" aria-hidden="true"><i style="width:${Math.max(1.5, Math.abs(l.v) / max * 100).toFixed(1)}%"></i></span><span class="qz-v">${l.v < 0 ? '−' : '+'}&nbsp;${E.money(Math.abs(l.v))}</span>`, 'qz-l')}</li>`).join('');
  return `<section class="pan qz ${q.ok ? 'ok' : 'bad'}" aria-labelledby="qz-h"><div class="qz-a"><p class="eyebrow">Próximo pago de nómina · ${E.fdate(q.pago)}</p><h3 id="qz-h">¿Alcanza para la quincena?</h3>
    <p class="qz-r"><i aria-hidden="true">${q.ok ? '✓' : '!'}</i><span><b>${q.ok ? 'Sí alcanza' : 'No alcanza'}</b><span>${q.ok ? 'sobran' : 'faltan'} <em>${E.money(Math.abs(q.saldo))}</em></span></span></p>
    <p class="note">${q.dias ? `Faltan ${q.dias} día${q.dias === 1 ? '' : 's'} para el pago.` : 'El pago es hoy.'}${q.vencido ? ` Hay ${E.mshort(q.vencido)} en ${q.nVenc} factura${q.nVenc === 1 ? '' : 's'} vencida${q.nVenc === 1 ? '' : 's'} que no se cuentan, por si no pagan.` : ''}</p>
    ${q.vencido ? irBtn('cuadres', 'cxc', 'Cobrar las vencidas', 'btn sm') : ''}</div><ul class="qz-ls">${ln}</ul></section>`;
};
E.mods.inicio = v => {
  const s = E.S, st = sv.stats(), rol = E.rol(), R = E.ROLES[rol], cv = cardVal(st);
  const feed = s.log.slice(0, 6).map(l => `<li><time>${E.fdate(l.f)}${l.h ? '<br>' + esc(l.h) : ''}</time><span>${E.chip(l.mod)} ${E.ligar ? E.ligar(esc(l.txt)) : esc(l.txt)}</span><span class="fx">${l.fx.map(E.chip).join('')}</span></li>`).join('');
  const quick = QUICK.filter(([a, l, m]) => l && E.puede(m)).slice(0, 6);
  const pend = pendientes(st);
  const mods = R.mods && !E.ui.navAll ? R.mods : null;
  const card = id => `<a class="mod g-${E.meta[id].g}" href="#${id}">${E.tile(id, 46)}<span><b>${esc(E.meta[id].t)}</b><p>${esc(E.meta[id].d)}</p><em>${esc(cv[id] || '')}</em></span></a>`;
  const lx = lecturas(), cx = s.lotes.filter(l => !l.fin).length;
  const resumen = [E.puede('produccion') ? `<b>${cx} curva${cx === 1 ? '' : 's'}</b> en producción` : '', `<b>${pend.length} pendiente${pend.length === 1 ? '' : 's'}</b> por atender`, E.puede('cuadres') ? `<b>${E.mshort(st.cxc)}</b> por cobrar` : ''].filter(Boolean);
  const flecha = '<svg class="arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  /* empresa nueva: primero se configura; los primeros pasos de aprendizaje aparecen al terminar */
  const cfgCard = E.configCard ? E.configCard() : '';
  const trfCard = E.trfCard ? E.trfCard() : '';
  v.innerHTML = trfCard + cfgCard + `<section class="hero" aria-labelledby="hero-t"><div class="hero-a"><p class="eyebrow"><i class="led" aria-hidden="true"></i>${saludo()} · ${esc(R.n)}</p><h2 class="hero-t" id="hero-t">¿Qué hacemos <em>hoy?</em></h2>
      <p class="hero-p">Hay ${resumen.length > 2 ? resumen.slice(0, -1).join(', ') + ' y ' + resumen.slice(-1) : resumen.join(' y ')}. Escríbelo como se lo dirías a un compañero.</p>
      <form class="ask" id="ask"><span aria-hidden="true">${E.bot(28)}</span><input id="ask-q" autocomplete="off" placeholder="Escribe una pregunta o una tarea" aria-label="Pregúntale a Jobbott"><button class="btn pri" type="submit">Preguntar ${flecha}</button></form>
      <div class="askc">${(ASK[rol] || ASK.gerente).map(q => `<button type="button" class="sugc" data-act="asis-abrir" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>
      <div class="hero-b"><figure class="xv" aria-label="El zapato en vista explosionada con la producción de hoy en cada parte">${ZAPATO}<div class="scanl" aria-hidden="true"></div></figure>
      <div class="xcs">${PARTES.map((p, i) => `<button type="button" class="xc" style="--x:${p.x}%;--y:${p.y}%" title="${esc(p.n)}: ${esc(p.d)}" data-act="ir" data-m="produccion" data-tk="prd" data-tv="tab"><small><span class="n">0${i + 1}</span> · ${esc(p.n)}</small><b>${lx[p.k].c} curva${lx[p.k].c === 1 ? '' : 's'}</b><small>${lx[p.k].c ? `${E.int(lx[p.k].p)} pares` : 'sin carga'}</small><span class="sr">, ${esc(p.d)}. Ver en producción</span></button>`).join('')}</div></div></section>`
    + (E.pasosCard && !cfgCard ? E.pasosCard() : '')
    + (quick.length ? `<nav class="atajos" aria-label="Atajos"><p class="eyebrow">Atajos</p><div class="qk">${quick.map(([a, l, m, d]) => `<button type="button" class="qb g-${E.meta[m].g}" data-act="${a}" ${d || ''}>${E.tile(m, 34)}<span>${esc(l)}</span></button>`).join('')}</div></nav>` : '')
    + `<section class="pan rz"><header class="rz-h"><div><p class="eyebrow">Línea de producción y dinero · 08 estaciones</p><h3>La ruta del zapato y del dinero</h3><p class="note">Así se conecta todo: del pedido al insumo, del insumo al zapato, del zapato a la venta y de la venta al dinero. Toca una estación para entrar.</p></div></header>
      <ol class="stns">${ESTACIONES(st).map((x, i) => `<li>${irBtn(x.m, x.tv, `${E.tile(x.ic, 38)}<small>${String(i + 1).padStart(2, '0')} · ${esc(x.t)}</small><b>${esc(x.v)}</b><span>${esc(x.s)}</span>`, `stn g-${E.meta[x.m].g} ${x.c || ''}`)}</li>`).join('')}</ol>
      <p class="rz-out"><span>Lo que sale:</span>${irBtn('compras', '', `${E.icon('compras', 15)} Compras ${E.mshort(st.compras)}`, 'pill')}${irBtn('gastos', '', `${E.icon('gastos', 15)} Gastos ${E.mshort(st.gastos)}`, 'pill')}${irBtn('nomina', '', `${E.icon('nomina', 15)} Destajo por pagar ${E.mshort(st.destajo)}`, 'pill')}${irBtn('cuadres', 'cxp', `${E.icon('cuadres', 15)} Proveedores ${E.mshort(st.cxp)}`, 'pill')}<em>últimos 30 días</em></p></section>`
    + ((E.puede('caja') || E.puede('bancos')) ? quincenaPan() : '')
    + `<div class="row r2"><section class="pan pend"><h3>Pendientes de hoy ${pend.length ? `<span class="tag ${pend.some(x => x[0] === 'bad') ? 'bad' : 'warn'}">${pend.length}</span>` : ''}</h3>${pend.length ? `<ul class="plist">${pend.map(([n, t, m, b]) => `<li><span class="dot ${n === 'bad' ? 'rd' : n === 'warn' ? 'on' : ''}"></span><div><b class="pt">${esc(t)}</b><small>${esc(E.meta[m].t)}</small></div>${b}</li>`).join('')}</ul>` : `<div class="ok-hero">${E.icon('igerencial', 26)}<div><h3>Todo al día</h3><p class="md">No hay nada urgente. Buen momento para planear producción.</p></div></div>`}</section>
      <section class="pan"><h3>Lo último que pasó</h3><ul class="feed">${feed || '<li>Sin movimientos.</li>'}</ul></section></div>`
    + `<section class="sec"><div class="sec-h"><h3>${mods ? 'Tus módulos' : 'Todos los módulos'}</h3>${R.mods ? `<button type="button" class="lk" data-act="nav-todo">${mods ? 'Ver todos' : 'Ver solo los míos'}</button>` : ''}</div>${mods ? `<div class="mods">${mods.map(card).join('')}</div>` : E.groups.map(g => `<div class="grp g-${g.id}"><h3><i></i>${esc(g.n)}</h3><div class="mods">${g.mods.map(card).join('')}</div></div>`).join('')}</section>`
    + `<section class="sec"><div class="sec-h"><div><h3>Mapa de conexiones</h3><span class="note">Cada línea punteada es un dato que pasa de un módulo a otro; un punto ámbar la recorre cuando algo se mueve.</span></div>${E.cuadraPill ? E.cuadraPill() : ''}</div><div class="pan map"><div class="legend">${E.groups.map(g => `<span class="g-${g.id}"><i></i>${esc(g.n)}</span>`).join('')}</div><div class="fig" id="mapa"><svg role="img" aria-label="Mapa de conexiones entre los módulos"></svg></div></div></section>`;
  v.querySelector('#ask').addEventListener('submit', e => { e.preventDefault(); const q = v.querySelector('#ask-q').value.trim(); if (q && E.asis) E.asis.ask(q); else if (E.asis) E.asis.open(); });
  drawMap(v.querySelector('#mapa'), st);
};
E.acts['nav-todo'] = () => { E.ui.navAll = !E.ui.navAll; E.nav(); E.refresh(); };

/* ---------- mapa ---------- */
let geo = null;
function layout(W, H) {
  const narrow = W < 600, pts = {};
  Object.entries(POS).forEach(([id, [c, r]]) => {
    const fx = [.08, .29, .5, .71, .92][c], fy = [.13, .48, .83][r];
    pts[id] = narrow ? { x: [.15, .5, .85][r] * W, y: (.06 + c * .22) * H } : { x: fx * W, y: fy * H };
  });
  return { pts, narrow };
}
function curve(a, b, pts, all) {
  const P = pts[a], Q = pts[b], dx = Q.x - P.x, dy = Q.y - P.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const path = k => { const cx = (P.x + Q.x) / 2 + nx * k, cy = (P.y + Q.y) / 2 + ny * k; return [cx, cy, `M${P.x.toFixed(1)} ${P.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${Q.x.toFixed(1)} ${Q.y.toFixed(1)}`]; };
  /* cuenta cuántas veces la costura pisa otro módulo o su rótulo */
  const hits = k => {
    const [cx, cy] = path(k); let n = 0;
    for (let i = 1; i < 24; i++) {
      const t = i / 24, x = (1 - t) ** 2 * P.x + 2 * (1 - t) * t * cx + t * t * Q.x, y = (1 - t) ** 2 * P.y + 2 * (1 - t) * t * cy + t * t * Q.y;
      for (const id of all) { if (id === a || id === b) continue; const o = pts[id]; if (Math.abs(x - o.x) < 58 && y > o.y - 34 && y < o.y + 52) n++; }
      if (x < 4 || x > W0 - 4 || y < 4 || y > H0 - 4) n += 3;
    }
    return n;
  };
  const rev = MAP_EDGES().some(([x, y]) => x === b && y === a) ? (a < b ? 22 : -22) : 0;
  let best = rev, bh = Infinity;
  for (const k of [rev, .16 * L, -.16 * L, .26 * L, -.26 * L, .38 * L, -.38 * L, .5 * L, -.5 * L]) { const h = hits(k); if (h < bh) { bh = h; best = k; } if (!h) break; }
  return path(best)[2];
}
let H0 = 0, W0 = 0;
function drawMap(fig, st) {
  const svg = fig.querySelector('svg'), vals = nodeVal(st), ids = Object.keys(POS);
  E.chart(fig, () => {
    const W = fig.clientWidth;
    fig.style.minHeight = W < 600 ? '760px' : '';
    const H = fig.clientHeight, { pts, narrow } = layout(W, H), s = narrow ? 42 : 50;
    H0 = H; W0 = W;
    const paths = {};
    let h = MAP_EDGES().map(([a, b]) => { const d = curve(a, b, pts, ids); paths[a + '>' + b] = d; return `<path class="seam" data-e="${a}>${b}" d="${d}"/>`; }).join('');
    h += ids.map(id => {
      const p = pts[id], m = E.meta[id];
      return `<g class="node" data-go="${id}" data-n="${id}" tabindex="0" role="link" aria-label="${esc(m.t)}"><rect x="${p.x - s / 2}" y="${p.y - s / 2}" width="${s}" height="${s}" rx="13" fill="var(--g-${m.g})" stroke="var(--pan)" stroke-width="3"/><g transform="translate(${p.x - s * .26} ${p.y - s * .26}) scale(${s * .52 / 24})" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${E.iconPath(id)}"/></g><text x="${p.x}" y="${p.y + s / 2 + 17}" text-anchor="middle" font-size="13.5" font-weight="600">${esc(E.short(id))}</text><text class="ax" x="${p.x}" y="${p.y + s / 2 + 34}" text-anchor="middle">${esc(vals[id])}</text></g>`;
    }).join('');
    svg.innerHTML = h;
    geo = { paths, pts };
  });
  svg.addEventListener('keydown', e => { const g = e.target.closest('[data-go]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); E.go(g.dataset.go); } });
  E.mapPulse = (mod, fx) => {
    if (!geo || !document.body.contains(svg)) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    [mod, ...fx].forEach((id, i) => { const n = svg.querySelector(`[data-n="${id}"]`); if (!n) return; setTimeout(() => { n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), 1500); }, i * 160); });
    if (reduce) return;
    fx.forEach((to, i) => {
      let d = geo.paths[mod + '>' + to], back = false;
      if (!d && geo.paths[to + '>' + mod]) { d = geo.paths[to + '>' + mod]; back = true; }
      if (!d) { const P = geo.pts[mod], Q = geo.pts[to]; if (!P || !Q) return; d = `M${P.x} ${P.y} L${Q.x} ${Q.y}`; }
      const seam = svg.querySelector(`[data-e="${back ? to + '>' + mod : mod + '>' + to}"]`);
      setTimeout(() => {
        if (seam) { seam.classList.add('hot'); setTimeout(() => seam.classList.remove('hot'), 1300); }
        const NS = 'http://www.w3.org/2000/svg', c = document.createElementNS(NS, 'circle'), am = document.createElementNS(NS, 'animateMotion');
        c.setAttribute('r', '7'); c.setAttribute('style', 'fill:var(--amber);stroke:var(--b900);stroke-width:2');
        am.setAttribute('dur', '1.1s'); am.setAttribute('fill', 'freeze'); am.setAttribute('path', d); am.setAttribute('begin', 'indefinite');
        if (back) { am.setAttribute('keyPoints', '1;0'); am.setAttribute('keyTimes', '0;1'); am.setAttribute('calcMode', 'linear'); }
        c.append(am); svg.append(c);
        try { am.beginElement(); } catch (e) { /* sin SMIL: solo se resaltan los nodos */ }
        setTimeout(() => c.remove(), 1300);
      }, i * 180);
    });
  };
}
}
