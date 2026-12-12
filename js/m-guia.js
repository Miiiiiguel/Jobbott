/* Guía: roles, "cómo funciona" de cada módulo, glosario, recorrido de primera vez, ayuda y modo planta */
{
const E = ERP, sv = ERP.sv, esc = ERP.esc, money = ERP.money;
const sum = (a, f) => a.reduce((x, y) => x + (f ? f(y) : y), 0);

/* ---------- roles: cada persona ve primero lo suyo ---------- */
E.ROLES = {
  gerente: { n: 'Gerente o dueño', d: 'Ve toda la fábrica: producción, ventas, dinero e informes.', mods: null, home: 'inicio' },
  jefe: { n: 'Jefe de producción', d: 'Planea curvas, imprime vales, sigue cada área y repone material.', mods: ['produccion', 'planta', 'productos', 'inventario', 'centros', 'compras', 'nomina', 'igerencial', 'archivos'], home: 'inicio' },
  operario: { n: 'Operario de planta', d: 'Escanea el vale en su área y ve lo que lleva ganado.', mods: ['planta'], home: 'planta' },
  ventas: { n: 'Ventas y despachos', d: 'Factura, mira existencias por talla y cobra a los clientes.', mods: ['ventas', 'terceros', 'inventario', 'cuadres', 'caja', 'archivos'], home: 'inicio' },
  admin: { n: 'Caja y contabilidad', d: 'Lleva caja, bancos, gastos, pagos, nómina y cierres.', mods: ['caja', 'bancos', 'cuadres', 'gastos', 'compras', 'nomina', 'ifinanciero', 'archivos'], home: 'inicio' }
};
E.rol = () => E.ROLES[E.pref.rol] ? E.pref.rol : 'gerente';
E.rolMods = () => E.ROLES[E.rol()].mods;
E.puede = id => { const m = E.rolMods(); return !m || id === 'inicio' || m.includes(id); };
E.rolNav = () => `<div class="rolbox"><span><small>Estás como</small><b>${esc(E.ROLES[E.rol()].n)}</b></span><button type="button" class="rb" data-act="rol-cambiar">Cambiar</button></div>`;
const rolCards = (cur, name = 'rol') => `<div class="roles">${Object.entries(E.ROLES).map(([k, r]) => `<label class="rolc"><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''}><span><b>${esc(r.n)}</b><small>${esc(r.d)}</small></span></label>`).join('')}</div>`;
E.setRol = k => {
  if (!E.ROLES[k]) return;
  E.pref.rol = k; E.savePref(); E.ui.navAll = false; E.nav();
  const home = E.ROLES[k].home;
  if (!E.puede(E.current()) || E.current() === 'inicio' || E.current() === 'planta') E.go(home); else E.refresh();
};
E.acts['rol-cambiar'] = () => E.modal({
  title: '¿Cuál es tu trabajo?', ok: 'Usar este rol',
  body: `<p class="note">El menú muestra primero lo que usas a diario. Nada se oculta para siempre: abajo del menú puedes ver todos los módulos.</p>${rolCards(E.rol())}`,
  onOk: f => { const r = f.querySelector('input[name=rol]:checked'); if (r) E.setRol(r.value); }
});

/* ---------- glosario: las palabras del oficio, en simple ---------- */
E.GLOS = {
  curva: ['Curva', 'Un grupo de pares de una misma referencia y combinación, repartidos por tallas (por ejemplo 36·2, 37·3, 38·3). Es lo que viaja por la planta con un solo vale.'],
  combinacion: ['Combinación', 'Los colores de un zapato, por ejemplo NEGRO-BLANCO. Cada curva lleva una sola combinación.'],
  plantilla: ['Plantilla de producción', 'La receta de una referencia: su curva de tallas, sus combinaciones, las áreas por donde pasa (con sus minutos) y los insumos de cada área. Con ella el sistema calcula material y costo.'],
  linea: ['Línea de producción', 'Una familia de zapatos (tenis, botas…) que comparte las áreas, los servicios que se pagan al destajo y los insumos genéricos.'],
  referencia: ['Referencia', 'El código y nombre de un modelo de zapato, con su precio de venta.'],
  vale: ['Vale', 'La hoja con código QR que acompaña cada curva. En cada área se escanea para registrar quién trabajó, cuándo y cuánto ganó.'],
  escaneo: ['Escaneo doble o único', 'En áreas de escaneo doble el operario escanea al empezar y al terminar, así se mide el tiempo real. En las de escaneo único, un solo escaneo inicia y termina.'],
  destajo: ['Destajo', 'Pago por trabajo hecho. Cada servicio (cortar, guarnecer, montar…) tiene una tarifa por par; al escanear el fin, ese valor queda a favor del operario.'],
  novedad: ['Novedad de material', 'Cuando un material se pierde, se daña o no alcanza. El jefe de producción lo repone desde la bodega y el costo se carga al lote.'],
  bp: ['Bodega de producción', 'Donde quedan los insumos comprados antes de repartirlos a las áreas.'],
  bodarea: ['Bodega de área', 'El material que cada área tiene para trabajar. Al planear se le envía; al escanear el fin se descuenta.'],
  pt: ['Producto terminado', 'Los pares listos para vender, contados por referencia, combinación y talla.'],
  generico: ['Insumo genérico', 'Material que llevan todas las referencias de una línea, como pegante o hilo. Se define en la línea.'],
  especifico: ['Insumo específico', 'Material propio de una plantilla y su combinación, como el sintético negro o la suela blanca.'],
  producido: ['Insumo producido', 'Algo que la fábrica hace con otros insumos, como plantillas armadas o cordones teñidos.'],
  kardex: ['Kardex', 'El historial de entradas y salidas de cada artículo, con el saldo después de cada movimiento.'],
  cuadre: ['Cuadre', 'Lo que te deben los clientes (por cobrar) y lo que les debes a los proveedores (por pagar), con sus abonos.'],
  abono: ['Abono', 'Un pago, parcial o total, de una factura a crédito.'],
  pedido: ['Pedido de cliente', 'Lo que un cliente encarga por referencia, combinación y talla, con fecha de entrega. Lo que hay en bodega se le aparta, lo que falta se planea para él y al facturar se descuenta lo entregado.'],
  hilo: ['Hilo del documento', 'El recuadro «Cómo se conecta» de cada documento: de dónde viene (el pedido, la planeación, la compra) y qué generó (vales, facturas, pagos). Cada código se abre con un clic.'],
  cuadra: ['Revisión de conexiones', 'Compara cada conexión del sistema: la bodega con el kardex, las facturas con los recaudos, la nómina con los escaneos. Si algo no cuadra, te dice qué documento revisar.'],
  cierrecaja: ['Cierre de caja', 'Contar el efectivo al final del día y compararlo con lo que el sistema espera. La diferencia queda registrada.'],
  cierre: ['Cierre contable', 'Cerrar un periodo: la utilidad pasa al patrimonio y lo de ese periodo ya no cambia.'],
  periodo: ['Periodo abierto', 'Los días desde el último cierre contable hasta hoy.'],
  estandar: ['Costo estándar', 'Lo que debería costar un par según su plantilla. Si se gastó más o menos, la diferencia aparece como variación de producción.'],
  cumplimiento: ['Cumplimiento', 'Tiempo estimado frente a tiempo real en las áreas. 100 % o más quiere decir que se cumplió.'],
  quincena: ['Quincena', 'El periodo de pago de la nómina: salario fijo más el destajo acumulado.'],
  area: ['Área', 'Una estación de trabajo (Corte, Guarnición, Montado…). Tiene operarios, capacidad y su propia bodega.'],
  centro: ['Centro productivo', 'Una sede de la fábrica con sus áreas.']
};
/* [[texto|clave]] dentro de un texto de ayuda se vuelve una palabra con su explicación */
E.rich = t => esc(t).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, txt, k) => { const key = k || txt.toLowerCase(); return E.GLOS[key] ? `<button type="button" class="term" data-act="glos" data-k="${key}">${txt}</button>` : txt; });
let pop = null;
const closePop = () => { if (pop) { pop.remove(); pop = null; } };
E.acts.glos = b => {
  const g = E.GLOS[b.dataset.k]; if (!g) return;
  const was = pop && pop.dataset.k === b.dataset.k; closePop(); if (was) return;
  pop = document.createElement('div'); pop.className = 'pop'; pop.dataset.k = b.dataset.k; pop.setAttribute('role', 'tooltip');
  pop.innerHTML = `<b>${esc(g[0])}</b><p>${esc(g[1])}</p>`;
  document.body.append(pop);
  const r = b.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  const top = r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8);
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; pop.style.top = top + 'px';
};
document.addEventListener('click', e => { if (pop && !e.target.closest('.pop,.term')) closePop(); }, true);
addEventListener('scroll', closePop, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });

/* ---------- "cómo funciona": tres pasos por módulo, con el botón que hace cada paso ---------- */
const A = (a, l, d = '') => ({ a, l, d }), T = (k, v, l) => ({ k, v, l }), G = (m, l, k, v) => ({ m, l, k, v });
E.GUIA = {
  inicio: { para: 'La fábrica de un vistazo: qué está pasando, qué falta y a dónde ir.', pasos: [] },
  produccion: {
    para: 'Aquí se decide qué zapatos fabricar y se sigue cada [[curva]] por las áreas de la planta.',
    pasos: [['Planea', 'Elige la [[plantilla]], cuántas curvas y la [[combinación]] de cada una, o planea lo que le falta a un [[pedido]] en la pestaña Para pedidos. El sistema calcula el material y lo envía a cada área.', A('pl-new', 'Planear producción')],
      ['Imprime los vales', 'Cada curva sale con un [[vale]] con QR que viaja con los zapatos.', T('prd', 'plan', 'Ver planeaciones')],
      ['Escanea en cada área', 'El operario escanea al empezar y al terminar. Así se descuenta material, se paga el [[destajo]] y el lote pasa a la siguiente área.', A('esc', 'Escanear vale')]],
    conecta: 'Toma las plantillas de Productos y los pedidos de Ventas, descuenta Inventario, paga en Nómina y alimenta los Informes.'
  },
  planta: {
    para: 'La pantalla del operario: escanear el vale, ver qué hay en su área y cuánto lleva ganado.',
    pasos: [['Elige tu nombre', 'Arriba aparece tu área y lo que tienes por hacer.', null],
      ['Escanea el vale', 'Al empezar y al terminar cada curva. Si el área es de escaneo único, basta uno.', A('esc', 'Escanear vale')],
      ['¿Falta material?', 'Si algo se perdió o se dañó, repórtalo: el jefe lo repone desde la bodega.', A('rep-new', 'Reportar novedad')]],
    conecta: 'Cada escaneo mueve Producción, descuenta material del área y suma tu destajo en Nómina.'
  },
  inventario: {
    para: 'Dónde está cada cosa: insumos en la [[bodega de producción|bp]], en la [[bodega de cada área|bodarea]] y los pares terminados por talla.',
    pasos: [['Mira qué falta', 'Los insumos bajo el mínimo salen en rojo. Desde ahí haces la compra sugerida.', A('oc-sug', 'Compra sugerida')],
      ['Revisa el producto terminado', 'Pares listos para vender, por referencia, combinación y talla.', T('inv', 'pt', 'Ver producto terminado')],
      ['Cuenta y ajusta', 'Si el conteo físico no coincide, haz un ajuste; queda en el [[kardex]].', A('inv-aj', 'Ajustar por conteo')]],
    conecta: 'Lo llenan Compras y Producción; lo vacían Producción (al escanear) y Ventas.'
  },
  productos: {
    para: 'El catálogo de la fábrica: [[líneas|linea]], [[plantillas|plantilla]], referencias, insumos y servicios.',
    pasos: [['Crea la línea', 'Define las áreas, los servicios al destajo y los [[insumos genéricos|generico]].', T('prod', 'ln', 'Ver líneas')],
      ['Arma la plantilla', 'Curva de tallas, combinaciones, minutos por área e [[insumos específicos|especifico]].', T('prod', 'pl', 'Ver plantillas')],
      ['Revisa el costo', 'Con la plantilla el sistema calcula el [[costo estándar|estandar]] por par.', T('prod', 'ref', 'Ver referencias')]],
    conecta: 'Producción planea con estas plantillas; Inventario y Compras usan los insumos.'
  },
  centros: {
    para: 'Las sedes de la fábrica y sus [[áreas|area]], con la carga de trabajo de cada una.',
    pasos: [['Mira la carga', 'Cuántas curvas hay en cada área y cuánto tiempo llevan.', null],
      ['Agrega un área', 'Con su modo de [[escaneo]] y su capacidad.', A('ar-ed', 'Nueva área')],
      ['Agrega una sede', 'Un [[centro productivo|centro]] nuevo con su responsable.', A('ct-ed', 'Nueva sede')]],
    conecta: 'Producción mueve cada curva por estas áreas.'
  },
  ventas: {
    para: 'Pedidos de clientes y facturas por referencia, combinación y talla, de contado o a crédito.',
    pasos: [['Recibe el pedido', 'El cliente pide por referencia, [[combinación]] y talla, con fecha de entrega. Lo que ya hay en [[producto terminado|pt]] queda apartado para él.', A('pd-new', 'Nuevo pedido')],
      ['Planea lo que falta', 'Desde el [[pedido]] se manda a producir solo lo que no hay en bodega; las curvas quedan marcadas con el pedido.', T('ven', 'ped', 'Ver pedidos')],
      ['Factura y despacha', 'La factura toma lo listo del pedido. De contado entra a una caja o banco; a crédito queda en Cuadres por cobrar.', A('fv-new', 'Nueva venta')]],
    conecta: 'Aparta lo que hay en Inventario, pide a Producción lo que falta, suma a Caja o Cuadres y llena los Informes.'
  },
  compras: {
    para: 'Compras de insumos de contado o a crédito.',
    pasos: [['Mira lo sugerido', 'El sistema propone comprar lo que está bajo el mínimo.', A('oc-sug', 'Compra sugerida')],
      ['Registra la compra', 'Proveedor, insumos, cantidades y forma de pago.', A('oc-new', 'Nueva compra')],
      ['Paga a tiempo', 'Las compras a crédito quedan en Cuadres por pagar.', G('cuadres', 'Ver por pagar', 'cua', 'cxp')]],
    conecta: 'Entra a la bodega de producción y sale de Caja, Bancos o Cuadres.'
  },
  terceros: {
    para: 'Las fichas de clientes y proveedores, con sucursales, cupos y estado de cuenta.',
    pasos: [['Busca la ficha', 'Toca un nombre para ver sus facturas y lo que debe.', null],
      ['Crea uno nuevo', 'Nombre, NIT, ciudad, teléfono y cupo.', A('ter-ed', 'Nuevo tercero')],
      ['Cobra o paga', 'Los saldos viven en Cuadres.', G('cuadres', 'Ir a Cuadres')]],
    conecta: 'Ventas y Compras usan estas fichas.'
  },
  caja: {
    para: 'Una caja por persona: entradas, salidas, transferencias y [[cierre de caja|cierrecaja]].',
    pasos: [['Registra lo que entra y sale', 'Con su concepto. Las ventas y gastos de contado llegan solos.', A('mv-new', 'Entrada de dinero', 'data-tipo="ingreso"')],
      ['Mueve dinero', 'Entre cajas o al banco. Si va a la caja de otra persona, entra cuando ella la acepta en su equipo.', A('tr-new', 'Transferir')],
      ['Cierra el día', 'Cuenta el efectivo y el sistema muestra si sobra o falta.', A('cc-new', 'Cerrar caja')]],
    conecta: 'Recibe de Ventas, Cuadres y Gastos; pasa a Bancos.'
  },
  bancos: {
    para: 'Las cuentas bancarias: consignaciones, retiros y traslados.',
    pasos: [['Mira los saldos', 'Cada cuenta con sus movimientos.', null],
      ['Registra un movimiento', 'Consignación o retiro con su concepto.', A('mv-new', 'Consignación', 'data-tipo="ingreso" data-cta="B1"')],
      ['Traslada', 'Entre bancos o hacia una caja.', A('tr-new', 'Trasladar', 'data-de="B1"')]],
    conecta: 'Recibe de Cuadres y Caja; paga Compras, Gastos y Nómina.'
  },
  cuadres: {
    para: 'Lo que te deben y lo que debes, factura por factura. Ver [[cuadre]].',
    pasos: [['Por cobrar', 'Facturas de venta a crédito, con su vencimiento.', T('cua', 'cxc', 'Por cobrar')],
      ['Por pagar', 'Compras y gastos a crédito.', T('cua', 'cxp', 'Por pagar')],
      ['Registra el [[abono]]', 'Toca “Recaudar” o “Pagar” en la fila de la factura.', null]],
    conecta: 'El dinero entra o sale por Caja o Bancos.'
  },
  gastos: {
    para: 'Arriendo, servicios, fletes, mantenimiento y demás gastos.',
    pasos: [['Elige el rubro', 'Cada gasto va a un servicio, como Transporte o Energía.', null],
      ['Contado o crédito', 'De contado sale de una caja o banco; a crédito queda por pagar.', A('ga-new', 'Nuevo gasto')],
      ['Mira en qué se va', 'Por rubro y por sede.', null]],
    conecta: 'Sale de Caja o Bancos y resta en el Estado de resultados.'
  },
  nomina: {
    para: 'Salario fijo y [[destajo]] por cada servicio escaneado en la planta.',
    pasos: [['Mira lo acumulado', 'Cada escaneo suma al operario que lo hizo.', null],
      ['Revisa a cada persona', 'Toca un nombre para ver sus lotes y servicios.', null],
      ['Liquida la [[quincena]]', 'Paga fijo más destajo desde un banco o caja.', A('no-new', 'Liquidar quincena')]],
    conecta: 'Lo alimenta Producción y sale por Bancos.'
  },
  igerencial: {
    para: 'Cómo va la fábrica: productividad, tiempos por área, tareas y alertas.',
    pasos: [['Productividad', 'Pares y destajo por persona.', T('ige', 'prod', 'Productividad')],
      ['Tiempos', 'Estimado frente a real en cada área ([[cumplimiento]]).', T('ige', 'tiempos', 'Tiempos por área')],
      ['Alertas', 'Lo que necesita atención hoy.', T('ige', 'al', 'Ver alertas')]],
    conecta: 'Toma datos de Producción, Ventas e Inventario.'
  },
  ifinanciero: {
    para: 'Cuánto se gana: estado de resultados, balance y [[cierre contable|cierre]].',
    pasos: [['Elige el periodo', 'Mes, mes anterior o el [[periodo abierto|periodo]].', null],
      ['Lee los resultados', 'Ventas, costo, gastos y utilidad; y el balance de lo que tiene la empresa.', null],
      ['Cierra el periodo', 'La utilidad pasa al patrimonio.', A('ctb-close', 'Cierre contable')]],
    conecta: 'Suma Ventas, Compras, Gastos, Nómina, Caja y Bancos.'
  },
  archivos: {
    para: 'Todos los documentos que genera el sistema: facturas, vales, desprendibles, actas.',
    pasos: [['Busca', 'Por tipo, módulo o número.', null], ['Abre', 'Toca un documento para verlo o imprimirlo. Cada uno muestra de dónde viene y qué generó.', null], ['Sube', 'Fotos y videos de las referencias.', null]],
    conecta: 'Cada módulo guarda aquí sus documentos.'
  }
};
const stepBtn = s => !s ? '' : s.a ? `<button type="button" class="btn sm" data-act="${s.a}" ${s.d}>${esc(s.l)}</button>`
  : s.m ? `<button type="button" class="btn sm" data-act="ir" data-m="${s.m}" ${s.k ? `data-tk="${s.k}" data-tv="${s.v}"` : ''}>${esc(s.l)}</button>`
  : `<button type="button" class="btn sm" data-tabk="${s.k}" data-tab="${s.v}">${esc(s.l)}</button>`;
E.acts.ir = b => { if (b.dataset.tk) E.ui[b.dataset.tk] = b.dataset.tv; E.go(b.dataset.m); };
E.pasos = id => { const g = E.GUIA[id]; return g && g.pasos.length ? `<ol class="gpasos">${g.pasos.map(([t, x, s], i) => `<li><i>${String(i + 1).padStart(2, '0')}</i><div><b>${esc(t)}</b><p>${E.rich(x)}</p>${stepBtn(s)}</div></li>`).join('')}</ol>` : ''; };
E.guia = id => {
  const g = E.GUIA[id]; if (!g || !g.pasos.length) return '';
  const closed = (E.pref.gc || {})[id];
  return `<details class="guia" data-m="${id}" ${closed ? '' : 'open'}><summary>${E.icon('ayuda', 18)}<b>Cómo funciona</b><span class="gs">${E.rich(g.para)}</span><span class="gt" aria-hidden="true"></span></summary>${E.pasos(id)}<p class="gcon"><span>${esc(g.conecta)}</span>${E.vdTiene && E.vdTiene(id) ? `<button type="button" class="lk" data-act="vd-ver" data-id="${id}">Ver el video con voz</button>` : ''}<button type="button" class="lk" data-act="asis-abrir" data-q="Explícame cómo se usa ${esc(E.meta[id].t)}">¿Dudas? Pregúntale al asistente</button></p></details>`;
};
document.addEventListener('click', e => {
  const s = e.target.closest('.guia>summary'); if (!s || e.target.closest('.term')) return;
  const d = s.parentElement;
  setTimeout(() => { E.pref.gc = E.pref.gc || {}; if (d.open) delete E.pref.gc[d.dataset.m]; else E.pref.gc[d.dataset.m] = 1; E.savePref(); });
});

/* ---------- ayuda: recorrido, rol, cómo funciona y glosario ---------- */
const FLUJO = [['productos', 'Productos', 'Arma la plantilla de cada referencia.'], ['compras', 'Compras', 'Compra los insumos; entran a bodega.'], ['produccion', 'Producción', 'Planea curvas e imprime los vales.'],
  ['planta', 'Planta', 'Cada área escanea: material, destajo y avance.'], ['ventas', 'Ventas', 'Factura desde producto terminado.'], ['caja', 'Dinero', 'Cobros, pagos, caja, bancos y nómina.'], ['ifinanciero', 'Informes', 'Cuánto se produjo, vendió y ganó.']];
E.flujo = () => `<ol class="flujo">${FLUJO.map(([m, t, x], i) => `<li><button type="button" class="fl g-${E.meta[m].g}" data-go="${m}">${E.tile(m, 34)}<span><b>${i + 1}. ${esc(t)}</b><small>${esc(x)}</small></span></button></li>`).join('')}</ol>`;
E.acts.ayuda = () => {
  const id = E.current(), g = E.GUIA[id];
  E.modal({
    title: 'Guía', ok: '', wide: true,
    body: `<div class="hgrid">${E.videos ? `<button type="button" class="hb1 hb-vd" data-act="vd-lista">${E.bot(24)}<span><b>Videos con voz</b><small>Jobbott te explica cada área, solo</small></span></button>` : ''}<button type="button" class="hb1" data-act="ar-recorrido">${E.icon('produccion', 22)}<span><b>Recorrido por la fábrica</b><small>Módulo por módulo, cómo se trabaja cada día</small></span></button>${E.rol() === 'gerente' || E.rol() === 'jefe' ? `<button type="button" class="hb1" data-act="arranque">${E.icon('productos', 22)}<span><b>Paso a paso: carga tus datos</b><small>Empresa nueva: qué llenar, con ejemplos y listas de Excel</small></span></button>` : ''}<button type="button" class="hb1" data-act="tour">${E.icon('inicio', 22)}<span><b>Repetir el recorrido de la pantalla</b><small>Un minuto: menú, buscar y asistente</small></span></button>
      <button type="button" class="hb1" data-act="rol-cambiar">${E.icon('terceros', 22)}<span><b>Cambiar de rol</b><small>Estás como ${esc(E.ROLES[E.rol()].n)}</small></span></button>
      <button type="button" class="hb1" data-act="asis-abrir">${E.icon('ia', 22)}<span><b>Preguntar al asistente</b><small>Responde y te lleva a la tarea</small></span></button>${E.pref.pasosOff && E.rol() !== 'operario' ? `<button type="button" class="hb1" data-act="pasos-on">${E.icon('igerencial', 22)}<span><b>Ver los primeros pasos</b><small>Cinco cosas para aprender haciendo</small></span></button>` : ''}</div>
      ${g && g.pasos.length ? `<section><h3 class="h3">Cómo funciona ${esc(E.meta[id].t)}</h3><p class="note" style="margin:4px 0 10px">${E.rich(g.para)}</p>${E.pasos(id)}</section>` : ''}
      <section><h3 class="h3">La fábrica en 7 pasos</h3><p class="note" style="margin:4px 0 10px">Así viaja el zapato y así se mueve el dinero. Toca un paso para ir.</p>${E.flujo()}</section>
      <section><h3 class="h3">Palabras del oficio</h3><input class="inp" id="gl-q" placeholder="Buscar una palabra, por ejemplo curva" style="margin:8px 0" aria-label="Buscar en el glosario"><dl class="glos">${Object.values(E.GLOS).map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></section>
      <label class="note" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="gl-show" ${Object.keys(E.pref.gc || {}).length ? '' : 'checked'} style="width:18px;height:18px"> Mostrar “Cómo funciona” abierto en todos los módulos</label>`,
    onOpen: f => {
      const q = f.querySelector('#gl-q'), norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      q.addEventListener('input', () => { const x = norm(q.value); f.querySelectorAll('.glos>div').forEach(d => { d.hidden = x && !norm(d.textContent).includes(x); }); });
      f.querySelector('#gl-show').addEventListener('change', e => { E.pref.gc = e.target.checked ? {} : Object.fromEntries(Object.keys(E.GUIA).map(k => [k, 1])); E.savePref(); E.refresh(); });
    }
  });
};

/* ---------- recorrido de primera vez ---------- */
const STEPS = {
  base: [
    { t: 'Tu menú', x: 'Aquí están tus módulos. Según tu rol ves primero los que usas; al final del menú puedes ver todos.', el: () => innerWidth <= 600 ? '#tb-menu' : innerWidth <= 900 ? '#menu' : '#nav' },
    { t: 'Pregunta o pide', x: 'Escribe aquí lo que necesitas, como se lo dirías a un compañero. El zapato desarmado muestra en qué parte va la producción de hoy: toca una lectura para ir al tablero.', el: '.hero' },
    { t: 'Encuentra cualquier cosa', x: () => innerWidth <= 600 ? 'Un lote, un cliente, una referencia o una acción como “registrar gasto”: toca aquí y escríbelo. Con el botón Crear, al lado, haces las tareas más comunes.' : 'Un lote, un cliente, una referencia o una acción como “registrar gasto”: escríbelo aquí o pulsa Ctrl K desde cualquier pantalla.', el: '#find, #tb-buscar' },
    { t: 'La ruta del zapato y del dinero', x: 'Todo el sistema en una línea: del insumo al zapato, del zapato a la venta y de la venta al dinero. Cada estación muestra su cifra de hoy; tócala para entrar.', el: '.rz' },
    { t: 'Pendientes de hoy', x: 'Lo que necesita tu atención, con el botón para resolverlo ahí mismo.', el: '.pend' },
    { t: 'Tu asistente', x: 'Escríbele como le hablarías a un compañero: “¿cuántos pares hay en bodega?” o “registra un flete de 85 mil”. Responde con los datos reales, te lleva al módulo o te deja el formulario lleno para que solo revises.', el: '#asis-fab, #tb-asis' },
    { t: 'Míralo en movimiento', x: 'Simula un día de la fábrica y mira cómo cada acción mueve los demás módulos.', el: '#demo' },
    { t: 'Siempre hay ayuda', x: 'Cada módulo tiene arriba un “Cómo funciona” con tres pasos, y las palabras subrayadas como [[curva]] te dicen qué significan. Aquí repites este recorrido, cambias de rol o abres el glosario.', el: '#help' }
  ],
  operario: [
    { t: 'Tu pantalla', x: 'Aquí trabajas tú: tu área, lo que tienes por hacer y lo que llevas ganado.', el: '.pl-hero' },
    { t: 'Escanea el vale', x: 'Al empezar y al terminar cada curva. Con eso se descuenta el material y se suma tu destajo.', el: '#pl-scan' },
    { t: 'Lo que hay en tu área', x: 'Cada curva con su botón. El que está en proceso dice “Marcar fin”.', el: '.pl-lotes' },
    { t: 'Lo que llevas ganado', x: 'Tu destajo de esta quincena, lote por lote.', el: '.pl-gana' },
    { t: 'Tu asistente', x: 'Pregúntale “¿cuánto llevo ganado?” o “se me dañó el material”. Te ayuda a hacerlo.', el: '#asis-fab, #tb-asis' },
    { t: 'Ayuda', x: 'Aquí repites este recorrido o cambias de rol.', el: '#help' }
  ]
};
const wait = ms => new Promise(r => setTimeout(r, ms));
let tourEl = null;
const endTour = () => { if (!tourEl) return; tourEl.remove(); tourEl = null; E.pref.tour = 1; E.savePref(); removeEventListener('resize', tourPlace); removeEventListener('scroll', tourPlace, true); document.removeEventListener('keydown', tourKey); };
let tourPlace = () => {}, tourKey = () => {};
E.acts.tour = () => { document.querySelectorAll('.ov').forEach(o => o.remove()); E.tour(); };
E.tour = () => {
  if (tourEl) endTour();
  tourEl = document.createElement('div'); tourEl.className = 'tour';
  tourEl.innerHTML = `<div class="tour-bg"></div><div class="tip welcome" role="dialog" aria-modal="true" aria-labelledby="tw-h"><div class="tw-top">${E.logo(56, 'tw-logo')}<div><h2 id="tw-h">Bienvenido a Jobbott</h2><p>El sistema de ${esc(E.S.cfg.empresa)}. Te muestro cómo funciona en un minuto.</p></div></div>
    <p class="tw-q">¿Cuál es tu trabajo? Así te mostramos primero lo tuyo.</p>${rolCards(E.rol(), 'trol')}
    <div class="tip-f"><button type="button" class="btn" data-t="skip">Ahora no</button><button type="button" class="btn pri" data-t="go">Empezar el recorrido</button></div></div>`;
  document.body.append(tourEl);
  setTimeout(() => { const b = tourEl && tourEl.querySelector('[data-t=go]'); if (b) b.focus(); }, 50);
  tourKey = e => { if (e.key === 'Escape') endTour(); };
  document.addEventListener('keydown', tourKey);
  tourEl.addEventListener('click', async e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'skip') return endTour();
    if (b.dataset.t !== 'go') return;
    const r = tourEl.querySelector('input[name=trol]:checked');
    if (r) { E.pref.rol = r.value; E.savePref(); E.ui.navAll = false; E.nav(); }
    const home = E.ROLES[E.rol()].home;
    E.go(home); await wait(380);
    runSteps(E.rol() === 'operario' ? STEPS.operario : STEPS.base);
  });
};
/* recorrido con pasos en distintos módulos: cada paso puede llevar a su módulo (go) antes de señalar */
E.recorrer = steps => {
  if (tourEl) endTour();
  tourEl = document.createElement('div'); tourEl.className = 'tour';
  document.body.append(tourEl);
  runSteps(steps);
};
function runSteps(steps) {
  if (!tourEl) return;
  tourEl.innerHTML = `<div class="spot"></div><div class="tip" role="dialog" aria-modal="true" aria-live="polite"><p class="tip-n"></p><h3></h3><p class="tip-x"></p><div class="tip-f"><button type="button" class="lk" data-t="skip">Saltar</button><span style="flex:1"></span><button type="button" class="btn sm" data-t="prev">Atrás</button><button type="button" class="btn sm pri" data-t="next">Siguiente</button></div></div>`;
  const spot = tourEl.querySelector('.spot'), tip = tourEl.querySelector('.tip');
  const vis = st => [...document.querySelectorAll(typeof st.el === 'function' ? st.el() : st.el)].find(el => el.getClientRects().length) || null;
  const list = steps.filter(st => st.go || vis(st));
  let i = 0, el = null;
  tourPlace = () => {
    if (!el || !tourEl) return;
    const r = el.getBoundingClientRect(), p = 6, W = innerWidth, H = innerHeight;
    const L = Math.max(4, r.left - p), T0 = Math.max(4, r.top - p), R = Math.min(W - 4, r.right + p), B = Math.min(H - 4, r.bottom + p);
    Object.assign(spot.style, { left: L + 'px', top: T0 + 'px', width: Math.max(0, R - L) + 'px', height: Math.max(0, B - T0) + 'px' });
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x, y;
    if (r.height > H * .55 && W - R > tw + 24) { x = R + 14; y = Math.min(H - th - 12, Math.max(12, r.top + 40)); }
    else if (H - B > th + 18) { y = B + 12; x = r.left + r.width / 2 - tw / 2; }
    else if (T0 > th + 18) { y = T0 - th - 12; x = r.left + r.width / 2 - tw / 2; }
    else { y = Math.max(12, H - th - 12); x = W - tw - 12; }
    tip.style.left = Math.max(12, Math.min(W - tw - 12, x)) + 'px'; tip.style.top = Math.max(12, y) + 'px';
  };
  const show = async () => {
    const st = list[i];
    if (st.go && E.current() !== st.go) { E.go(st.go); await wait(480); if (!tourEl) return; }
    el = vis(st) || (st.go ? [...document.querySelectorAll('#view .mhead, #view')].find(x => x.getClientRects().length) : null);
    if (!el) { i++; return i < list.length ? show() : endTour(); }
    const top = el.closest('.top'), fixed = getComputedStyle(el).position === 'fixed' || el.closest('#side,.tabbar') || (top && getComputedStyle(top).position === 'sticky');
    if (!fixed) { el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); await wait(420); }
    tip.querySelector('.tip-n').textContent = `Paso ${String(i + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    tip.querySelector('h3').textContent = st.t;
    tip.querySelector('.tip-x').innerHTML = E.rich(typeof st.x === 'function' ? st.x() : st.x);
    tip.querySelector('[data-t=prev]').style.visibility = i ? '' : 'hidden';
    tip.querySelector('[data-t=next]').textContent = i === list.length - 1 ? 'Terminar' : 'Siguiente';
    tourPlace();
    tip.querySelector('[data-t=next]').focus({ preventScroll: true });
  };
  tourEl.onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'skip') return endTour();
    if (b.dataset.t === 'prev' && i > 0) { i--; show(); }
    if (b.dataset.t === 'next') { if (i < list.length - 1) { i++; show(); } else { endTour(); if (E.paso) E.paso('tour'); if (E.asisHint) E.asisHint(); } }
  };
  addEventListener('resize', tourPlace); addEventListener('scroll', tourPlace, true);
  document.removeEventListener('keydown', tourKey);
  tourKey = e => { if (e.key === 'Escape') endTour(); if (e.key === 'ArrowRight') tourEl.querySelector('[data-t=next]').click(); if (e.key === 'ArrowLeft' && i) { i--; show(); } };
  document.addEventListener('keydown', tourKey);
  if (!list.length) return endTour();
  show();
}

/* ---------- modo planta: la pantalla del operario ---------- */
const refN = id => (sv.ref(id) || {}).nombre || id;
E.mods.planta = v => {
  const s = E.S, ops = s.empleados.filter(e => e.activo !== false && e.loc && !(sv.loc(e.loc) || {}).bod);
  const emp = ops.find(e => e.id === E.pref.operario) || ops[0];
  if (!emp) { v.innerHTML = E.head('planta') + '<div class="empty">No hay operarios con área asignada. Asígnalos en Nómina.</div>'; return; }
  const loc = sv.loc(emp.loc), act = s.lotes.filter(l => !l.fin);
  const aqui = act.filter(l => l.act[l.paso].loc === loc.id).map(l => ({ l, st: sv.estadoLote(l) })).sort((a, b) => (b.st.abierto ? 1 : 0) - (a.st.abierto ? 1 : 0));
  const vienen = act.filter(l => l.act[l.paso + 1] && l.act[l.paso + 1].loc === loc.id);
  const des = s.destajo.filter(d => d.emp === emp.id && !d.pagado).sort((a, b) => (a.f < b.f ? 1 : -1)), hoy = E.today();
  const ganado = sum(des, d => d.valor), hoyV = sum(des.filter(d => d.f === hoy), d => d.valor), pares = sum(des, d => d.pares);
  const btnL = ({ l, st }) => { const ini = loc.modo === 'doble' && !st.abierto; return `<button type="button" class="btn ${st.abierto ? 'pri' : ''}" data-act="esc" data-id="${esc(l.id)}" data-emp="${emp.id}">${ini ? 'Marcar inicio' : st.abierto ? 'Marcar fin' : 'Registrar'}</button>`; };
  v.innerHTML = E.head('planta')
    + `<section class="pl-hero"><div class="ph-who"><label class="fld"><span>¿Quién eres?</span>${E.sel('pl-op', ops.map(e => [e.id, `${e.nombre} · ${sv.loc(e.loc).n}`]), emp.id)}</label>
      <p class="ph-area">${E.icon('centros', 18)} Tu área: <b>${esc(loc.n)}</b> · escaneo ${loc.modo === 'doble' ? 'doble (al empezar y al terminar)' : 'único'}</p></div>
      <button type="button" class="scanbig" id="pl-scan" data-act="esc" data-emp="${emp.id}">${E.icon('planta', 40)}<b>Escanear vale</b><small>Apunta la cámara al QR o escribe el código</small></button></section>`
    + `<div class="row"><section class="pan pl-lotes"><h3>En tu área ahora <span class="tag">${aqui.length}</span></h3>${aqui.length ? `<ul class="plist">${aqui.map(x => `<li class="${x.st.abierto ? 'on' : ''}"><div><b><button type="button" class="lk" data-act="lote-ver" data-id="${esc(x.l.id)}">${esc(x.l.id)}</button> · ${esc(refN(x.l.ref))}</b>${E.comb(x.l.comb, true)}<small>${x.l.pares} pares · ${x.st.abierto ? 'en proceso desde ' + E.fts(x.st.abierto.ini) : 'esperando desde ' + E.fts(x.st.llegada)}</small></div>${btnL(x)}</li>`).join('')}</ul>` : '<div class="empty">No hay curvas en tu área. Mira abajo lo que viene en camino.</div>'}
      ${vienen.length ? `<h4 class="h4">Vienen en camino</h4><ul class="plist mut">${vienen.map(l => `<li><div><b>${esc(l.id)} · ${esc(refN(l.ref))}</b><small>${l.pares} pares · ahora en ${esc(sv.estadoLote(l).loc.n)}</small></div></li>`).join('')}</ul>` : ''}</section>
      <section class="pan pl-gana"><h3>Lo que llevas ganado</h3><div class="gana"><b>${money(ganado)}</b><span>esta quincena · ${E.int(pares)} pares${hoyV ? ` · hoy ${money(hoyV)}` : ''}</span></div>
      ${des.length ? `<ul class="plist">${des.slice(0, 7).map(d => `<li><div><b>${esc(d.lote)}</b><small>${E.fdate(d.f)} · ${esc((sv.serv(d.serv) || {}).n || d.serv)} · ${d.pares} pares</small></div><b class="n">${money(d.valor)}</b></li>`).join('')}</ul>` : '<div class="empty">Aún no hay destajo en esta quincena.</div>'}
      <button type="button" class="btn" style="width:100%;margin-top:12px" data-act="rep-new" ${aqui[0] ? `data-lote="${esc(aqui[0].l.id)}"` : ''}>¿Falta o se dañó material? Reportar novedad</button></section></div>`;
  v.querySelector('#pl-op').addEventListener('change', e => { E.pref.operario = e.target.value; E.savePref(); E.refresh(); });
};
}
