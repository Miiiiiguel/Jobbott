/* Arranque: catálogos de la fábrica, 35 días de ejemplo generados con las mismas funciones del sistema, simulador y ajustes */
{
const E = ERP, sv = ERP.sv, VER = 4;
E.VER = VER;

/* ---------- catálogos: así está configurada la fábrica de ejemplo ---------- */
const CURVA = { H: { 38: 1, 39: 2, 40: 3, 41: 3, 42: 2, 43: 1 }, D: { 35: 1, 36: 2, 37: 3, 38: 3, 39: 2, 40: 1 }, ESC: { 30: 1, 31: 1, 32: 2, 33: 2, 34: 2, 35: 2, 36: 1, 37: 1 } };
const MIN = { L01: 90, L02: 45, L03: 30, L04: 15, L12: 75, L05: 60, L06: 180, L07: 60, L08: 120, L09: 90, L10: 60, L11: 30 };
const SINT = { NEGRO: 'I01', AZULREY: 'I02', BLANCO: 'I03', GRIS: 'I04' }, FORRO = { NEGRO: 'I05', GRIS: 'I06' }, SUELA = { NEGRO: 'I07', BLANCO: 'I08' }, CORDON = { NEGRO: 'I16', BLANCO: 'I17' };
/* combinación = capellada-detalle-forro-suela: de ahí salen los insumos específicos */
const especificos = (combs, q) => combs.flatMap(c => {
  const [a, b, fo, su] = c.split('-'), o = [];
  if (a === b) o.push({ comb: c, mp: SINT[a], cant: +(q.cap + q.det).toFixed(2), loc: 'L01' });
  else o.push({ comb: c, mp: SINT[a], cant: q.cap, loc: 'L01' }, { comb: c, mp: SINT[b], cant: q.det, loc: 'L01' });
  o.push({ comb: c, mp: FORRO[fo], cant: q.forro, loc: 'L01' }, { comb: c, mp: SUELA[su], cant: 1, loc: 'L09' }, { comb: c, mp: CORDON[su], cant: 12, loc: 'L11' });
  return o;
});
const plantilla = (id, ref, linea, curva, combs, areas, gen, q, curvas = 6) => ({ id, ref, linea, nombre: `Plantilla ${ref}`, curvas, curva, combs, act: areas.map(l => ({ loc: l, min: MIN[l] })), gen, esp: especificos(combs, q) });
const LN1 = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09', 'L10', 'L11'], LN2 = ['L01', 'L04', 'L12', 'L06', 'L08', 'L09', 'L10', 'L11'];

const catalogo = () => ({
  unidades: ['Metro', 'Paquete curva', 'Paquete', 'Par', 'Unidad', 'Gramo', 'Litro'],
  presentaciones: [{ id: 'PAR', n: 'Par', pares: 1 }, { id: 'MDOC', n: 'Media docena', pares: 6 }, { id: 'DOC', n: 'Docena', pares: 12 }],
  centros: [{ id: 'CT1', nombre: 'Sede principal', dir: 'Cra 24 # 12-40, Bogotá', resp: 'E16' }, { id: 'CT2', nombre: 'Sede de montaje', dir: 'Cl 17 # 22-15, Bogotá', resp: 'E16' }],
  locs: [
    { id: 'L01', n: 'Corte', centro: 'CT1', modo: 'doble', cap: 8 }, { id: 'L02', n: 'Sublimado', centro: 'CT1', modo: 'unico', cap: 8 },
    { id: 'L03', n: 'DTF', centro: 'CT1', modo: 'unico', cap: 10 }, { id: 'L04', n: 'Bodega producción', centro: 'CT1', modo: 'unico', cap: 14, bod: 'BP' },
    { id: 'L12', n: 'Bordado', centro: 'CT1', modo: 'doble', cap: 6 }, { id: 'L05', n: 'Pre-guarnición', centro: 'CT1', modo: 'unico', cap: 7 },
    { id: 'L06', n: 'Guarnición', centro: 'CT1', modo: 'doble', cap: 6 }, { id: 'L07', n: 'Jaleteado', centro: 'CT1', modo: 'doble', cap: 7 },
    { id: 'L08', n: 'Montado', centro: 'CT2', modo: 'doble', cap: 6 }, { id: 'L09', n: 'Pegado de suela', centro: 'CT2', modo: 'doble', cap: 6 },
    { id: 'L10', n: 'Cocida', centro: 'CT2', modo: 'unico', cap: 7 }, { id: 'L11', n: 'Emplantillado', centro: 'CT2', modo: 'unico', cap: 9 }
  ],
  servicios: [
    ['001', 'Papelería'], ['002', 'Regalos decorativos'], ['003', 'Arriendo'], ['004', 'Energía'], ['005', 'Acueducto y aseo'], ['006', 'Transporte y fletes'],
    ['007', 'Mantenimiento de máquinas'], ['008', 'Cafetería'], ['009', 'Publicidad'], ['010', 'Internet y telefonía'], ['011', 'Otros gastos']
  ].map(([id, n]) => ({ id, n, tipo: 'gasto' })).concat([
    ['031', 'Cortar', 700], ['033', 'Sublimar', 300], ['034', 'Estampar DTF', 250], ['037', 'Pre-guarnecer', 600], ['039', 'Guarnecer', 1500], ['040', 'Jaletear', 650],
    ['041', 'Bordar', 550], ['042', 'Montar', 1300], ['044', 'Pegado', 1100], ['045', 'Coser suela', 700], ['046', 'Emplantillar', 400]
  ].map(([id, n, tarifa]) => ({ id, n, tipo: 'destajo', tarifa }))),
  mp: [
    ['I01', 'Sintético napa negro', 'Metro', 16500, 60, 'P01', 10, 150], ['I02', 'Sintético azul rey', 'Metro', 17800, 20, 'P01', 10, 45],
    ['I03', 'Sintético blanco', 'Metro', 16900, 40, 'P01', 10, 90], ['I04', 'Sintético gris', 'Metro', 17200, 40, 'P01', 10, 90],
    ['I05', 'Forro textil negro', 'Metro', 9800, 40, 'P01', 10, 100], ['I06', 'Forro textil gris', 'Metro', 9800, 30, 'P01', 10, 70],
    ['I07', 'Suela EVA negra', 'Paquete curva', 96000, 6, 'P02', 2, 14], ['I08', 'Suela EVA blanca', 'Paquete curva', 98000, 8, 'P02', 2, 20],
    ['I09', 'Plantilla confort', 'Paquete curva', 31200, 10, 'P02', 2, 26], ['I10', 'Papel de sublimación', 'Metro', 3900, 20, 'P05', 25, 60],
    ['I11', 'Film DTF', 'Metro', 14000, 4, 'P05', 5, 10], ['I12', 'Hilo nylon 40', 'Unidad', 9500, 6, 'P03', 6, 18],
    ['I13', 'Agujas de jaletear', 'Paquete', 16000, 2, 'P03', 1, 5], ['I14', 'Líquido 22', 'Litro', 24000, 6, 'P03', 4, 14],
    ['I15', 'Pegante PU', 'Litro', 29000, 10, 'P03', 4, 24], ['I16', 'Cordón plano negro', 'Par', 850, 100, 'P03', 48, 240],
    ['I17', 'Cordón plano blanco', 'Par', 850, 150, 'P03', 48, 320], ['I18', 'Caja individual', 'Unidad', 1650, 200, 'P04', 50, 450],
    ['I19', 'Tinta de sublimación', 'Gramo', 180, 500, 'P05', 500, 1500], ['I20', 'Logo DTF transferible', 'Unidad', 300, 150, null, 120, 360],
    ['I21', 'Tinta DTF', 'Litro', 190000, 0.3, 'P05', 1, 1]
  ].map(([id, nombre, und, costo, min, prov, lote, stock0]) => ({ id, nombre, und, costo, min, prov, lote, stock0 })),
  lineas: [
    { id: 'LN1', nombre: 'FI-PROMO', desc: 'Tenis casuales de promoción para hombre y dama', areas: LN1,
      gen: [{ mp: 'I12', cant: .25, loc: 'L06' }, { mp: 'I13', cant: .1, loc: 'L07' }, { mp: 'I14', cant: .3, loc: 'L09' }, { mp: 'I15', cant: .6, loc: 'L09' }, { mp: 'I12', cant: .15, loc: 'L10' }, { mp: 'I09', cant: 1, loc: 'L11' }, { mp: 'I18', cant: 12, loc: 'L11' }],
      serv: [['031', 'L01'], ['033', 'L02'], ['034', 'L03'], ['037', 'L05'], ['039', 'L06'], ['040', 'L07'], ['042', 'L08'], ['044', 'L09'], ['045', 'L10'], ['046', 'L11']].map(([x, l]) => ({ s: x, loc: l })), aut: [] },
    { id: 'LN2', nombre: 'ESCOLAR', desc: 'Calzado colegial para estudiantes, con logo bordado', areas: LN2,
      gen: [{ mp: 'I12', cant: .2, loc: 'L12' }, { mp: 'I12', cant: .25, loc: 'L06' }, { mp: 'I14', cant: .3, loc: 'L09' }, { mp: 'I15', cant: .55, loc: 'L09' }, { mp: 'I12', cant: .15, loc: 'L10' }, { mp: 'I09', cant: 1, loc: 'L11' }, { mp: 'I18', cant: 12, loc: 'L11' }],
      serv: [['031', 'L01'], ['041', 'L12'], ['039', 'L06'], ['042', 'L08'], ['044', 'L09'], ['045', 'L10'], ['046', 'L11']].map(([x, l]) => ({ s: x, loc: l })), aut: [] }
  ],
  refs: [
    { id: 'FIVEH040', nombre: 'Tenis Vento hombre', linea: 'LN1', pres: 'PAR', precio: 89000 },
    { id: 'FIVEH041', nombre: 'Tenis Brisa hombre', linea: 'LN1', pres: 'PAR', precio: 92000 },
    { id: 'FIVED030', nombre: 'Tenis Aura dama', linea: 'LN1', pres: 'PAR', precio: 84000 },
    { id: 'ESCU010', nombre: 'Colegial clásico', linea: 'LN2', pres: 'PAR', precio: 69000 }
  ],
  plantillas: [
    plantilla('PL01', 'FIVEH040', 'LN1', CURVA.H, ['NEGRO-AZULREY-NEGRO-BLANCO', 'NEGRO-GRIS-NEGRO-NEGRO', 'BLANCO-AZULREY-GRIS-BLANCO'], LN1, [{ mp: 'I10', cant: 1.5, loc: 'L02' }, { mp: 'I19', cant: 40, loc: 'L02' }, { mp: 'I20', cant: 24, loc: 'L03' }], { cap: 3.6, det: 1.2, forro: 2.4 }),
    plantilla('PL02', 'FIVEH041', 'LN1', CURVA.H, ['GRIS-NEGRO-GRIS-BLANCO', 'NEGRO-NEGRO-NEGRO-BLANCO'], LN1.filter(l => l !== 'L02'), [{ mp: 'I20', cant: 24, loc: 'L03' }], { cap: 3.8, det: 1, forro: 2.4 }),
    plantilla('PL03', 'FIVED030', 'LN1', CURVA.D, ['BLANCO-GRIS-GRIS-BLANCO', 'GRIS-AZULREY-GRIS-BLANCO'], LN1, [{ mp: 'I10', cant: 1.3, loc: 'L02' }, { mp: 'I19', cant: 35, loc: 'L02' }, { mp: 'I20', cant: 24, loc: 'L03' }], { cap: 3.2, det: 1, forro: 2.2 }),
    plantilla('PL04', 'ESCU010', 'LN2', CURVA.ESC, ['NEGRO-NEGRO-NEGRO-NEGRO'], LN2, [], { cap: 2.6, det: .4, forro: 2 }, 4)
  ],
  pinsumos: [{ id: 'PI01', nombre: 'Pliego de logos DTF', mp: 'I20', cant: 120, loc: 'L03', ins: [{ mp: 'I11', cant: 1.5 }, { mp: 'I21', cant: .08 }], com: 'Pliego de 120 logos para las capelladas de la línea FI-PROMO' }],
  terceros: [
    { id: 'C01', tipo: 'cliente', nombre: 'Almacenes La Pisada', nit: '901.234.118-2', ciudad: 'Bogotá', tel: '601 555 0142', cupo: 25000000, sucs: [{ n: 'La Pisada Centro', ciudad: 'Bogotá', dir: 'Cra 10 # 14-20' }, { n: 'La Pisada Restrepo', ciudad: 'Bogotá', dir: 'Cl 18 Sur # 21-35' }] },
    { id: 'C02', tipo: 'cliente', nombre: 'Calzado El Paso', nit: '900.876.330-1', ciudad: 'Medellín', tel: '604 555 0187', cupo: 15000000, sucs: [{ n: 'El Paso Junín', ciudad: 'Medellín', dir: 'Cra 49 # 52-18' }] },
    { id: 'C03', tipo: 'cliente', nombre: 'Boutique Rosé', nit: '1.032.455.871', ciudad: 'Cali', tel: '602 555 0119', cupo: 6000000, sucs: [] },
    { id: 'C04', tipo: 'cliente', nombre: 'Distribuidora Andina', nit: '900.412.907-5', ciudad: 'Bucaramanga', tel: '607 555 0164', cupo: 30000000, sucs: [{ n: 'Andina Cabecera', ciudad: 'Bucaramanga', dir: 'Cl 48 # 33-10' }, { n: 'Andina Cúcuta', ciudad: 'Cúcuta', dir: 'Av 5 # 9-60' }] },
    { id: 'C05', tipo: 'cliente', nombre: 'Venta en mostrador', nit: '222.222.222', ciudad: 'Bogotá', tel: 'No aplica', cupo: 0, sucs: [] },
    { id: 'P01', tipo: 'proveedor', nombre: 'Sintéticos del Valle', nit: '800.341.552-9', ciudad: 'Cali', tel: '602 555 0175', cupo: 0, sucs: [{ n: 'Bodega Bogotá', ciudad: 'Bogotá', dir: 'Cl 13 # 68-40' }] },
    { id: 'P02', tipo: 'proveedor', nombre: 'Suelas Andinas', nit: '900.128.774-3', ciudad: 'Bogotá', tel: '601 555 0133', cupo: 0, sucs: [] },
    { id: 'P03', tipo: 'proveedor', nombre: 'Insumos Zapateros', nit: '830.556.201-6', ciudad: 'Bogotá', tel: '601 555 0158', cupo: 0, sucs: [{ n: 'Punto Restrepo', ciudad: 'Bogotá', dir: 'Cra 19 # 17-22 Sur' }] },
    { id: 'P04', tipo: 'proveedor', nombre: 'Empaques del Norte', nit: '900.665.410-0', ciudad: 'Cúcuta', tel: '607 555 0121', cupo: 0, sucs: [] },
    { id: 'P05', tipo: 'proveedor', nombre: 'Sublimados y DTF Colombia', nit: '901.552.118-7', ciudad: 'Medellín', tel: '604 555 0190', cupo: 0, sucs: [] }
  ],
  empleados: [
    ['E01', 'Jorge Pineda', 'Cortador', 'L01'], ['E02', 'Martha Ríos', 'Cortadora', 'L01'], ['E03', 'Kevin Duarte', 'Sublimador', 'L02'], ['E04', 'Laura Méndez', 'Operaria DTF', 'L03'],
    ['E05', 'Rosa Pérez', 'Bodeguera', 'L04', 1550000], ['E14', 'Carolina León', 'Bordadora', 'L12'], ['E06', 'Luz Dary Gómez', 'Pre-guarnecedora', 'L05'], ['E07', 'Yaneth Castro', 'Guarnecedora', 'L06'],
    ['E08', 'Gloria Suárez', 'Guarnecedora', 'L06'], ['E09', 'Diego Rincón', 'Jaleteador', 'L07'], ['E10', 'Wilson Ortiz', 'Montador', 'L08'], ['E11', 'Fabián Torres', 'Solador', 'L09'],
    ['E12', 'Hernán Rojas', 'Costurero de suela', 'L10'], ['E13', 'Sandra Muñoz', 'Emplantilladora', 'L11'], ['E15', 'Paola Herrera', 'Auxiliar contable', null, 2100000],
    ['E16', 'Andrés Cárdenas', 'Jefe de producción', null, 3200000], ['E17', 'Diana Velásquez', 'Vendedora', null, 1800000]
  ].map(([id, nombre, cargo, loc, base]) => ({ id, nombre, cargo, loc, pago: base ? 'fijo' : 'destajo', base: base || 0, activo: true })),
  cajas: [{ id: 'caja', nombre: 'Caja general', usuario: 'E15' }, { id: 'CJ2', nombre: 'Caja mostrador', usuario: 'E17' }, { id: 'CJ3', nombre: 'Caja menor producción', usuario: 'E16' }],
  bancos: [{ id: 'B1', banco: 'Bancolombia', tipo: 'Corriente', numero: '****4821' }, { id: 'B2', banco: 'Davivienda', tipo: 'Ahorros', numero: '****1937' }]
});
/* los insumos autorizados de cada área salen de lo que la línea y sus plantillas usan allí */
const autorizar = s => s.lineas.forEach(ln => {
  const set = new Set();
  ln.gen.forEach(g => set.add(g.loc + '|' + g.mp));
  s.plantillas.filter(p => p.linea === ln.id).forEach(p => [...p.gen, ...p.esp].forEach(g => set.add(g.loc + '|' + g.mp)));
  ln.aut = [...set].map(k => { const [loc, mp] = k.split('|'); return { loc, mp }; });
});

E.seed = () => {
  const t = E.today(), d0 = E.addDays(t, -35), nd = new Date(), nowMin = nd.getHours() * 60 + nd.getMinutes();
  const cat = catalogo();
  const s = E.S = {
    v: VER, cfg: { empresa: 'Calzado Horizonte', nit: '900.555.214-3', iva: 19, prefijo: 'JBT', inicio: d0, capital: 0 }, seq: {}, ...cat,
    stk: { BP: {} }, pt: {}, kardex: [], planes: [], lotes: [], envios: [], novedades: [], producidos: [], destajo: [],
    ventas: [], compras: [], movs: [], abonos: [], gastos: [], nominas: [], archivos: [], cierres: [], cortes: [], pedidos: [], transferencias: [], log: []
  };
  autorizar(s);
  E.silent = true;
  let seed = 23;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const T = fn => { try { return fn(); } catch (e) { return null; } };
  const done = {}, once = (k, cond, fn) => { if (!done[k] && cond) { done[k] = 1; T(fn); } };
  const toMin = ts => +ts.slice(11, 13) * 60 + +ts.slice(14, 16);
  try {
    [['caja', 2800000], ['CJ2', 600000], ['CJ3', 400000], ['B1', 42000000], ['B2', 15000000]].forEach(([c, v]) => sv.mov(c, 'ingreso', v, 'Saldo inicial', 'SI', sv.ctaMod(c), d0));
    s.mp.forEach(m => { sv.addStk('BP', m.id, m.stock0); sv.kdx(m.id, m.nombre, 'entrada', m.stock0, m.und, 'SI', d0, m.stock0, 'BP'); delete m.stock0; });
    s.plantillas.forEach(p => p.combs.forEach((c, i) => Object.entries(p.curva).forEach(([tl, q]) => { const k = sv.ptKey(p.ref, c, tl), n = q * (i === 0 ? 3 : 2); s.pt[k] = n; sv.kdx(k, `${sv.ref(p.ref).nombre} ${c} T${tl}`, 'entrada', n, 'par', 'SI', d0, n, 'PT'); })));
    const st0 = sv.stats();
    s.cfg.capital = Math.round(st0.caja + st0.bancos + st0.mpValor + st0.ptValor);
    const finMes = E.addDays(t.slice(0, 8) + '01', -1);
    for (let i = 34; i >= 0; i--) {
      const f = E.addDays(t, -i), dw = E.dow(f), hoy = i === 0, endMin = hoy ? Math.min(17 * 60, nowMin) : 17 * 60;
      if (dw === 0) continue;
      /* compras de reposición cada tres días */
      if (!hoy && i % 3 === 0) {
        const g = {}; sv.sugerida().forEach(x => { (g[x.prov] = g[x.prov] || []).push(x); });
        Object.entries(g).forEach(([p, items]) => T(() => sv.compra({ prov: p, items, forma: rnd() < .65 ? 'credito' : 'contado', cta: 'B1', plazo: pick([30, 45, 60]), f })));
      }
      if (sv.stock('I20') < 150) T(() => sv.producirInsumo('PI01', 1, f));
      /* planeación del jefe de producción: lo que menos hay en bodega y en proceso */
      /* pedidos de clientes: el jefe los planea cuando faltan nueve días o menos para la entrega */
      const pdx = (!hoy || nowMin > 8 * 60) ? s.pedidos.filter(p => p.estado === 'abierto' && E.diff(p.f, f) >= 1 && E.diff(f, p.entrega) <= 9).map(p => ({ p, cv: sv.pedidoCurvas(p.id) })).find(x => x.cv.length) : null;
      if (pdx) {
        const c = pdx.cv[0], ts = E.tsAt(f, 7 * 60 + 10 + Math.floor(rnd() * 20)), go = () => sv.planear({ pl: c.pl, combs: c.combs, ts, jefe: 'E16', pedido: pdx.p.id });
        if (!T(go)) { T(() => sv.comprarFaltante(sv.requerido(sv.pl(c.pl), c.combs), f, c.pl)); T(go); }
      } else if ((!hoy || nowMin > 8 * 60) && (i % 2 === 0 || rnd() < .35)) {
        const cover = (ref, c) => sv.tallas(ref).reduce((a, tl) => a + sv.stockPT(ref, c, tl), 0) + s.lotes.filter(l => !l.fin && l.ref === ref && l.comb === c).reduce((a, l) => a + l.pares, 0);
        const opts = s.plantillas.map(p => ({ p, c: p.combs.map(c => ({ c, n: cover(p.ref, c) })).sort((a, b) => a.n - b.n) })).sort((a, b) => a.c[0].n - b.c[0].n);
        const o = opts[rnd() < .75 ? 0 : 1], n = pick([3, 4, 4, 5]), combs = Array.from({ length: n }, (_, k) => o.c[k % Math.min(o.c.length, k < 2 ? 1 : 3)].c);
        const ts = E.tsAt(f, 7 * 60 + 20 + Math.floor(rnd() * 50));
        if (!T(() => sv.planear({ pl: o.p.id, combs, ts, jefe: 'E16' }))) { T(() => sv.comprarFaltante(sv.requerido(o.p, combs), f, o.p.id)); T(() => sv.planear({ pl: o.p.id, combs, ts, jefe: 'E16' })); }
      }
      /* escaneos del día: cada área tiene su reloj y su capacidad */
      const clock = {}, used = {};
      s.locs.forEach(l => { clock[l.id] = 7 * 60 + Math.floor(rnd() * 12); });
      s.lotes.filter(l => !l.fin).sort((a, b) => a.ts.localeCompare(b.ts)).forEach(l => {
        let ready = l.f === f ? toMin(l.ts) + 25 : 7 * 60;
        for (let g = 0; g < 7; g++) {
          const st = sv.estadoLote(l);
          if (st.fin) break;
          const loc = st.loc, ops = s.empleados.filter(e => e.loc === loc.id);
          if (!ops.length || (used[loc.id] || 0) >= loc.cap) break;
          const dur = Math.round(st.a.min * (.75 + rnd() * .7)), par = Math.max(1, ops.length);
          if (st.abierto) {
            const t1 = Math.max(clock[loc.id], ready) + Math.round(dur * .45);
            if (t1 > endMin) break;
            T(() => sv.escanear(l.id, { emp: st.abierto.emp, ts: E.tsAt(f, t1) }));
            clock[loc.id] += Math.round(dur * .45 / par); used[loc.id] = (used[loc.id] || 0) + 1; ready = t1 + 10 + Math.floor(rnd() * 30);
          } else {
            const t0 = Math.max(clock[loc.id], ready), t1 = t0 + dur, emp = pick(ops).id;
            if (loc.modo === 'doble') {
              if (t0 > endMin - 25) break;
              T(() => sv.escanear(l.id, { emp, ts: E.tsAt(f, t0) }));
              if (t1 > endMin) { clock[loc.id] += Math.round(dur / par); break; }
              T(() => sv.escanear(l.id, { emp, ts: E.tsAt(f, t1) }));
            } else {
              if (t1 > endMin) break;
              T(() => sv.escanear(l.id, { emp, ts: E.tsAt(f, t1) }));
            }
            clock[loc.id] += Math.round(dur / par); used[loc.id] = (used[loc.id] || 0) + 1; ready = t1 + 10 + Math.floor(rnd() * 30);
          }
          if (rnd() < .38) break;
        }
      });
      /* novedades: de vez en cuando se pierde o se daña material en un área y el jefe lo repone */
      if (!hoy && rnd() < .22) {
        const cands = s.lotes.filter(l => !l.fin).map(l => { const st = sv.estadoLote(l), ln = sv.linea(sv.pl(l.pl).linea); return { l, a: (ln.aut || []).filter(x => x.loc === st.loc.id && sv.bodLoc(x.loc) !== 'BP') }; }).filter(x => x.a.length);
        if (cands.length) { const c = pick(cands), au = pick(c.a), m = sv.mp(au.mp); T(() => sv.reponer({ loc: au.loc, mp: au.mp, cant: m.und === 'Metro' ? .5 : m.und === 'Par' || m.und === 'Unidad' ? 2 : 1, lote: c.l.id, motivo: pick(['Material dañado en máquina', 'Pieza mal cortada', 'Material extraviado', 'Defecto del proveedor']), f })); }
      }
      /* pedidos de los mayoristas: por curvas, con fecha de entrega */
      const curvaDe = (p, comb, n) => Object.entries(p.curva).map(([tl, q]) => ({ ref: p.ref, comb, talla: +tl, cant: q * n, precio: sv.ref(p.ref).precio }));
      once('pd1', i <= 20, () => { const p = s.plantillas[0]; sv.pedidoNuevo({ cli: 'C01', suc: 'La Pisada Centro', entrega: E.addDays(f, 10), items: [...curvaDe(p, p.combs[0], 2), ...curvaDe(p, p.combs[1], 1)], f }); });
      once('pd2', i <= 9, () => { const p = s.plantillas[2]; sv.pedidoNuevo({ cli: 'C03', entrega: E.addDays(f, 12), items: [...curvaDe(p, p.combs[1], 2), ...curvaDe(p, p.combs[0], 1)], nota: 'Para la temporada de grados', f }); });
      once('pd3', i <= 4, () => {
        /* la combinación con menos pares en bodega: así el pedido necesita producción */
        const o = s.plantillas.flatMap(p => p.combs.map(c => ({ p, c, n: sv.tallas(p.ref).reduce((a, tl) => a + sv.stockPT(p.ref, c, tl), 0) }))).filter(x => !s.pedidos.some(q => q.estado === 'abierto' && q.items.some(y => y.ref === x.p.ref && y.comb === x.c))).sort((a, b) => a.n - b.n)[0];
        sv.pedidoNuevo({ cli: 'C04', suc: 'Andina Cúcuta', entrega: E.addDays(f, 14), items: curvaDe(o.p, o.c, 4), nota: 'Despachar en cajas de 12 pares', f });
      });
      once('pd4', i <= 1, () => {
        const usado = (p, c) => s.pedidos.some(x => x.estado === 'abierto' && x.items.some(y => y.ref === p.ref && y.comb === c));
        const o = s.plantillas.flatMap(p => p.combs.filter(c => !usado(p, c)).map(c => ({ p, c, n: Math.min(...Object.entries(p.curva).map(([tl, q]) => sv.stockPT(p.ref, c, tl) - q)) }))).sort((a, b) => b.n - a.n)[0];
        if (o && o.n >= 1) sv.pedidoNuevo({ cli: 'C02', suc: 'El Paso Junín', entrega: E.addDays(f, 5), items: curvaDe(o.p, o.c, 1), f });
      });
      if (!hoy) s.pedidos.filter(p => p.estado === 'abierto' && E.diff(f, p.entrega) <= 4).forEach(p => {
        const c = sv.cobertura()[p.id];
        if (c && c.listo > 0 && c.listo >= c.pend) T(() => sv.venta({ cli: p.cli, suc: p.suc, items: c.items.filter(x => x.listo > 0).map(x => ({ ref: x.ref, comb: x.comb, talla: x.talla, cant: x.listo, precio: x.precio })), forma: 'credito', plazo: 45, f, pedido: p.id }));
      });
      /* ventas: mayoristas por curva y mostrador por par */
      const nv = hoy ? (nowMin > 10 * 60 ? 1 : 0) : (rnd() < .5 ? 1 : 2) + (dw === 6 ? 1 : 0);
      for (let j = 0; j < nv; j++) {
        const cli = hoy ? 'C05' : pick(['C01', 'C02', 'C03', 'C04', 'C05', 'C01', 'C04', 'C05']), mostr = cli === 'C05', items = [], c = sv.ter(cli);
        const combos = s.plantillas.flatMap(p => p.combs.map(cb => ({ p, cb })));
        for (let k = 0, nr = 1 + Math.floor(rnd() * 2); k < nr; k++) {
          const { p, cb } = pick(combos), r = sv.ref(p.ref);
          Object.keys(p.curva).filter(tl => sv.stockPT(p.ref, cb, tl) > 0).sort(() => rnd() - .5).slice(0, mostr ? 1 : 6).forEach(tl => {
            const ya = items.filter(x => x.ref === p.ref && x.comb === cb && x.talla === +tl).reduce((a, x) => a + x.cant, 0);
            const q = Math.min(sv.stockPT(p.ref, cb, tl) - ya, mostr ? 1 : p.curva[tl] * (rnd() < .6 ? 2 : 1));
            if (q > 0) items.push({ ref: p.ref, comb: cb, talla: +tl, cant: q, precio: mostr ? Math.round(r.precio * 1.3 / 1000) * 1000 : r.precio });
          });
        }
        if (items.length) T(() => sv.venta({ cli, suc: c.sucs.length ? pick(c.sucs).n : null, items, forma: mostr ? 'contado' : (rnd() < .75 ? 'credito' : 'contado'), cta: mostr ? 'CJ2' : 'B1', plazo: pick([30, 30, 45, 60]), f }));
      }
      if (!hoy && rnd() < .5) { const o = s.ventas.filter(x => x.saldo > 0 && E.diff(x.f, f) >= 12); if (o.length) T(() => sv.abono(o[0].id, rnd() < .6 ? o[0].saldo : Math.round(o[0].saldo / 2000) * 1000, pick(['B1', 'B1', 'B2']), f)); }
      if (!hoy && rnd() < .35) { const o = s.compras.filter(x => x.saldo > 0 && E.diff(x.f, f) >= 10); if (o.length) T(() => sv.abono(o[0].id, o[0].saldo, 'B1', f)); }
      /* gastos con su código de servicio */
      once('arr', i <= 33, () => sv.gasto({ serv: '003', desc: 'Arriendo sede principal', valor: 4800000, cta: 'B1', centro: 'CT1', f }));
      once('arr2', i <= 33, () => sv.gasto({ serv: '003', desc: 'Arriendo sede de montaje', valor: 2200000, cta: 'B1', centro: 'CT2', f }));
      once('ene', i <= 26, () => sv.gasto({ serv: '004', desc: 'Energía de las dos sedes', valor: 1380000, cta: 'B1', centro: 'CT2', f }));
      once('agu', i <= 25, () => sv.gasto({ serv: '005', desc: 'Acueducto y aseo', valor: 296000, cta: 'B2', f }));
      once('man', i <= 20, () => sv.gasto({ serv: '007', desc: 'Afilado de troqueles de corte', valor: 420000, cta: 'caja', centro: 'CT1', f }));
      once('pub', i <= 15, () => sv.gasto({ serv: '009', desc: 'Catálogo de temporada', valor: 850000, cta: 'B2', f }));
      once('int', i <= 12, () => sv.gasto({ serv: '010', desc: 'Internet y celulares', valor: 189000, cta: 'B2', f }));
      once('rep', i <= 9, () => sv.gasto({ serv: '007', desc: 'Repuesto máquina de poste', valor: 365000, cta: 'CJ3', centro: 'CT2', f }));
      once('reg', i <= 6, () => sv.gasto({ serv: '002', desc: 'Decoración de vitrina', valor: 230000, cta: 'CJ2', f }));
      if (i % 10 === 4) T(() => sv.gasto({ serv: '001', desc: 'Papelería y tóner', valor: 68000, cta: 'CJ3', f }));
      if (dw === 5) T(() => sv.gasto({ serv: '006', desc: 'Fletes de despacho de la semana', valor: 180000 + Math.round(rnd() * 12) * 10000, cta: 'caja', f }));
      if (dw === 1) T(() => sv.gasto({ serv: '008', desc: 'Cafetería semanal', valor: 95000, cta: 'CJ3', centro: 'CT1', f }));
      if (dw === 1 && !hoy) T(() => sv.traslado({ de: 'B1', a: 'CJ3', valor: 300000, f }));
      if (!hoy && dw === 6 && sv.saldo('CJ2') > 1500000) T(() => sv.traslado({ de: 'CJ2', a: 'caja', valor: Math.round(sv.saldo('CJ2') * .8 / 100000) * 100000, f }));
      if (!hoy && dw === 6 && sv.saldo('caja') > 4000000) T(() => sv.traslado({ de: 'caja', a: 'B1', valor: Math.round(sv.saldo('caja') * .6 / 100000) * 100000, f }));
      once('n1', i <= 19, () => sv.nomina({ periodo: `Quincena al ${E.fdate(f)}`, cta: 'B1', f }));
      once('n2', i <= 4, () => sv.nomina({ periodo: `Quincena al ${E.fdate(f)}`, cta: 'B1', f }));
      once('ctb', finMes > d0 && f > finMes, () => sv.cerrarPeriodo({ hasta: finMes, f }));
      once('cc', i <= 1, () => { sv.cierre({ caja: 'caja', contado: sv.saldo('caja') - 3000, f }); sv.cierre({ caja: 'CJ2', contado: sv.saldo('CJ2'), f }); });
    }
  } finally { E.silent = false; }
  return s;
};

/* ---------- empresa real nueva: con la estructura de una fábrica (sin movimientos) o casi vacía ---------- */
E.vacia = (nombre, estructura, quien) => {
  const t = E.today(), cat = catalogo();
  const s = {
    v: VER, cfg: { empresa: nombre, iva: 19, prefijo: 'JBT', inicio: t, capital: 0 }, seq: {},
    stk: { BP: {} }, pt: {}, kardex: [], planes: [], lotes: [], envios: [], novedades: [], producidos: [], destajo: [],
    ventas: [], compras: [], movs: [], abonos: [], gastos: [], nominas: [], archivos: [], cierres: [], cortes: [], pedidos: [], transferencias: [], log: []
  };
  const yo = { id: 'E01', nombre: quien || 'Gerente', cargo: 'Gerente', loc: null, pago: 'fijo', base: 0, activo: true };
  const mostrador = { id: 'C01', tipo: 'cliente', nombre: 'Venta en mostrador', nit: '222.222.222', ciudad: '', tel: '', cupo: 0, sucs: [] };
  const caja = [{ id: 'caja', nombre: 'Caja general', usuario: 'E01' }];
  if (estructura) {
    Object.assign(s, cat);
    s.mp.forEach(m => { delete m.stock0; });
    const nom = ['Proveedor de sintéticos', 'Proveedor de suelas', 'Proveedor de insumos', 'Proveedor de empaques', 'Proveedor de sublimación y DTF'];
    s.terceros = [mostrador, ...cat.terceros.filter(x => x.tipo === 'proveedor').map((p, i) => ({ ...p, nombre: nom[i] || p.nombre, nit: '', ciudad: '', tel: '', sucs: [] }))];
    s.centros = cat.centros.map(c => ({ ...c, dir: '', resp: 'E01' }));
    autorizar(s);
  } else {
    Object.assign(s, { unidades: cat.unidades, presentaciones: cat.presentaciones, centros: [{ id: 'CT1', nombre: 'Sede principal', dir: '', resp: 'E01' }], locs: [], servicios: cat.servicios.filter(x => x.tipo === 'gasto'), mp: [], lineas: [], refs: [], plantillas: [], pinsumos: [], terceros: [mostrador] });
  }
  Object.assign(s, { empleados: [yo], cajas: caja, bancos: [] });
  s.log.unshift({ f: t, h: E.hora(), mod: 'inicio', txt: `${nombre} empezó a usar Jobbott`, fx: [] });
  return s;
};

/* ---------- simulador: un día real de la fábrica, paso a paso, con las funciones de siempre ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
E.demoDia = async () => {
  if (E.nube && E.nube.on) { if (E.aviso) E.aviso('El simulador es solo para la demostración: en tu empresa real cada movimiento es de verdad.'); return; }
  if (E.demo) return;
  const s = E.S, bts = [...document.querySelectorAll('#demo,#side-demo')];
  const lbl = (b, t) => { (b.querySelector('.bt') || b).textContent = t; };
  E.demo = true; bts.forEach(b => { b.disabled = true; lbl(b, 'Simulando…'); });
  try {
  if (E.current() !== 'inicio') { E.go('inicio'); await wait(500); }
  const oper = l => { const st = sv.estadoLote(l); return st.abierto ? st.abierto.emp : (s.empleados.find(e => e.loc === st.loc.id) || {}).id; };
  const steps = [
    () => { const g = {}; sv.sugerida().forEach(x => { (g[x.prov] = g[x.prov] || []).push(x); }); const e = Object.entries(g)[0]; if (e) sv.compra({ prov: e[0], items: e[1], forma: 'credito', plazo: 30 }); },
    () => {
      const cover = p => p.combs.reduce((a, c) => a + sv.tallas(p.ref).reduce((b, t) => b + sv.stockPT(p.ref, c, t), 0), 0);
      const p = s.plantillas.slice().sort((a, b) => cover(a) - cover(b))[0], combs = [p.combs[0], p.combs[p.combs.length - 1]];
      const req = sv.requerido(p, combs);
      if (req.some(x => x.comprar > 0 && x.pi)) req.filter(x => x.comprar > 0 && x.pi).forEach(x => sv.producirInsumo(x.pi.id, Math.ceil(x.comprar / x.pi.cant)));
      if (req.some(x => x.comprar > 0 && !x.pi)) sv.comprarFaltante(sv.requerido(p, combs).filter(x => !x.pi), null, p.id);
      sv.planear({ pl: p.id, combs, jefe: 'E16' });
    },
    () => { const l = s.lotes.find(x => !x.fin && !sv.estadoLote(x).abierto && sv.estadoLote(x).loc.modo === 'doble'); if (l) sv.escanear(l.id, { emp: oper(l) }); },
    () => { const l = s.lotes.find(x => !x.fin && sv.estadoLote(x).abierto); if (l) sv.escanear(l.id, { emp: oper(l) }); },
    () => { const l = s.lotes.filter(x => !x.fin).sort((a, b) => (b.paso / b.act.length) - (a.paso / a.act.length))[0]; if (l) sv.escanear(l.id, { emp: oper(l) }); },
    () => { const it = []; s.plantillas.slice(0, 3).forEach(p => { const c = p.combs[0], r = sv.ref(p.ref); Object.keys(p.curva).filter(t => sv.stockPT(p.ref, c, t) > 1).slice(0, 3).forEach(t => it.push({ ref: p.ref, comb: c, talla: +t, cant: 2, precio: r.precio })); }); sv.venta({ cli: 'C01', suc: 'La Pisada Centro', items: it, forma: 'credito', plazo: 30 }); },
    () => { const v = s.ventas.find(x => x.saldo > 0); if (v) sv.abono(v.id, Math.round(v.saldo / 2000) * 1000, s.bancos[0].id); },
    () => sv.gasto({ serv: '006', desc: 'Envío urgente a Medellín', valor: 85000, cta: 'caja' })
  ];
  for (const st of steps) { try { st(); E.refresh(); } catch (e) { /* si un paso no aplica hoy, sigue con el siguiente */ } await wait(1700); }
  } finally { E.demo = false; bts.forEach(b => { b.disabled = false; lbl(b, 'Simular un día'); }); }
  if (E.paso) E.paso('demo');
};

/* ---------- ajustes ---------- */
const ajustes = () => { const nube = !!(E.nube && E.nube.on), jefe = !nube || E.nube.yo.rol === 'gerente', ro = jefe ? '' : ' disabled'; return E.modal({
  title: 'Ajustes de la empresa',
  body: `<div class="g2">${E.fld('cf-e', 'Nombre de la empresa', E.inp('cf-e', `value="${E.esc(E.S.cfg.empresa)}"${ro}`))}${E.fld('cf-nit', 'NIT de la empresa', E.inp('cf-nit', `value="${E.esc(E.S.cfg.nit || '')}" placeholder="Ej. 900123456-7" autocomplete="off"${ro}`))}</div><div class="g2">${E.fld('cf-i', 'IVA en ventas, %', E.inp('cf-i', `type="number" min="0" max="30" value="${E.S.cfg.iva}"${ro}`))}${E.fld('cf-p', 'Prefijo de los vales', E.inp('cf-p', `value="${E.esc(E.S.cfg.prefijo)}" maxlength="5"${ro}`))}</div>${jefe ? '' : '<p class="note" style="margin:-4px 0 0">Solo el gerente cambia los datos de la empresa.</p>'}
    <fieldset class="pan" style="display:grid;gap:10px;margin:0"><legend class="eyebrow" style="padding:0 6px">Apariencia</legend><div class="roles">${[['auto', 'Automática', 'La misma de tu equipo'], ['light', 'Clara', 'Cielo y vidrio blanco'], ['dark', 'Oscura', 'Tinta azul, para poca luz']].map(([k, n, d]) => `<label class="rolc"><input type="radio" name="cf-t" value="${k}" ${(E.pref.theme || 'auto') === k ? 'checked' : ''}><span><b>${n}</b><small>${d}</small></span></label>`).join('')}</div></fieldset>
    ${nube ? `<div class="pan" style="display:grid;gap:8px"><b>Tu cuenta y tus datos</b><p class="note" style="margin:0">Todo se guarda en la nube. ${jefe ? 'Desde Mi cuenta manejas las personas, las copias de seguridad y tu contraseña.' : E.nube.yo.rol === 'admin' ? 'Desde Mi cuenta descargas las copias de seguridad y cambias tu contraseña.' : 'Desde Mi cuenta cambias tu contraseña o sales.'}</p><button type="button" class="btn" data-act="nb-cuenta" style="justify-self:start">Abrir Mi cuenta</button></div>` : `<div class="pan" style="display:grid;gap:8px"><b>Datos de ejemplo</b><p class="note">Todo lo que ves son datos de ejemplo de una fábrica de 17 personas con dos sedes, guardados solo en este navegador. Puedes volver a empezar.</p><label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="cf-r" style="width:20px;height:20px"> Borrar mis cambios y generar 35 días nuevos de ejemplo</label></div>`}`,
  onOk: f => {
    const th = (f.querySelector('[name=cf-t]:checked') || {}).value || 'auto';
    if (th === 'auto') delete E.pref.theme; else E.pref.theme = th;
    E.savePref(); E.applyTheme();
    if (f.querySelector('#cf-r') && f.querySelector('#cf-r').checked) { E.reset(); return; }
    if (!jefe) return;
    const n = E.v(f, 'cf-e').trim(), p = E.v(f, 'cf-p').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!n) throw Error('Escribe el nombre de la empresa.');
    if (!p) throw Error('Escribe el prefijo de los vales, por ejemplo JBT.');
    Object.assign(E.S.cfg, { empresa: n, nit: E.v(f, 'cf-nit').trim().slice(0, 20), iva: Math.max(0, Math.min(30, E.nv(f, 'cf-i'))), prefijo: p }); E.save();
  }
}); };

const start = data => {
  const ok = d => d && d.v === VER && Array.isArray(d.lotes) && Array.isArray(d.log);
  /* con la nube, los datos vienen de la empresa: nunca se cambian por los de ejemplo */
  E.S = E.nube && E.nube.on ? data : ok(data) ? data : (ok(E.load()) ? E.load() : E.seed());
  if (!Array.isArray(E.S.pedidos)) E.S.pedidos = [];
  /* la app ahora se llama Jobbott: la fábrica de ejemplo deja el nombre viejo */
  if (E.S.cfg && E.S.cfg.empresa === 'Calzado Aurora') E.S.cfg.empresa = 'Calzado Horizonte';
  E.save();
  E.nav();
  const home = E.ROLES ? E.ROLES[E.rol()].home : 'inicio';
  if (!location.hash && home !== 'inicio') location.hash = home;
  E.refresh();
  document.querySelector('#demo').addEventListener('click', () => E.demoDia());
  document.querySelector('#cfg').addEventListener('click', ajustes);
  document.querySelector('#help').addEventListener('click', () => E.acts.ayuda());
  document.querySelector('#theme').addEventListener('click', () => { E.pref.theme = E.dark() ? 'light' : 'dark'; E.savePref(); E.applyTheme(); });
  document.querySelector('#skip').addEventListener('click', e => { e.preventDefault(); document.querySelector('#view').focus(); });
  if (E.buscar) document.querySelector('#find').addEventListener('click', () => E.buscar());
  if (!E.pref.tour && E.tour) setTimeout(() => { if (!E.pref.tour && !document.querySelector('.tour')) E.tour(); }, 700);
};
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => E.S);
const arrancar = d => (E.nube && E.nube.arranque ? E.nube.arranque(start, d) : start(d));
if (hot && hot.ready) hot.ready(arrancar); else arrancar(hot && hot.data);
}
