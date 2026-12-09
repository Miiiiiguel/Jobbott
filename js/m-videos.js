/* Jobbott explica: un video con voz para cada área.
   El robot de Jobbott habla con su voz grabada (un MP3 por frase, igual en el computador y en el celular),
   pone subtítulos y la pantalla real se mueve sola:
   abre el módulo, resalta cada parte y muestra los formularios. No hay que presentar nada. */
{
const E = ERP, esc = E.esc, $ = s => document.querySelector(s);
const svg = (d, s = 18, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const IC = {
  play: 'M7 5.5v13l11-6.5z', pausa: 'M8.5 5v14M15.5 5v14', sig: 'M5 6l8 6-8 6zM18 6v12', ant: 'M19 6l-8 6 8 6zM6 6v12',
  voz: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19.2 5.8a9 9 0 0 1 0 12.4', mudo: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
  lista: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', otra: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5'
};
const PLAYF = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" fill="currentColor"/></svg>';

/* ---------- el presentador: el robot del logo, con cara que parpadea y boca que habla ---------- */
let nz = 0;
const robot = (cls = '') => {
  const g = 'vdg' + (++nz);
  return `<svg class="vd-bot ${cls}" viewBox="0 0 120 132" aria-hidden="true"><defs><radialGradient id="${g}" cx="42%" cy="30%" r="78%"><stop offset="0" stop-color="#2b46ea"/><stop offset=".55" stop-color="#0a1590"/><stop offset="1" stop-color="#00063f"/></radialGradient></defs>
<ellipse class="vd-sombra" cx="60" cy="126" rx="24" ry="3.4"/>
<g class="vd-flota">
<g class="vd-ondas" fill="none" stroke="#7DF6FF" stroke-width="2.2" stroke-linecap="round"><path d="M100 47a13 13 0 0 1 0 18"/><path d="M106.5 41a22 22 0 0 1 0 30"/></g>
<path class="vd-brazo" d="M39 100q-9 5-11 15" fill="none" stroke="#7DF6FF" stroke-width="2.6" stroke-linecap="round"/>
<g class="vd-brazo vd-mano"><path d="M81 100q9 5 11 15" fill="none" stroke="#7DF6FF" stroke-width="2.6" stroke-linecap="round"/><circle cx="92" cy="115.5" r="2.6" fill="#7DF6FF"/></g>
<path d="M41 95q19-7 38 0l-3 19q-16 6-32 0z" fill="url(#${g})" stroke="#7DF6FF" stroke-width="1.7" stroke-linejoin="round"/>
<circle class="vd-led" cx="60" cy="104" r="3.2" fill="#7DF6FF"/>
<path d="M39.5 31L31.5 23M80.5 31L88.5 23" stroke="#7DF6FF" stroke-width="2.2" stroke-linecap="round"/>
<circle class="vd-ant" cx="30.5" cy="22" r="3.4" fill="#7DF6FF"/><circle class="vd-ant" cx="89.5" cy="22" r="3.4" fill="#7DF6FF"/>
<ellipse cx="60" cy="57" rx="33" ry="34" fill="url(#${g})" stroke="#7DF6FF" stroke-width="2.2"/>
<ellipse cx="60.8" cy="58" rx="36.4" ry="30.6" transform="rotate(11 60.8 58)" fill="none" stroke="#7DF6FF" stroke-width="1.6" opacity=".7"/>
<ellipse cx="49" cy="39" rx="12" ry="5.5" fill="#fff" opacity=".13" transform="rotate(-22 49 39)"/>
<g class="vd-ojos" fill="#7DF6FF"><ellipse cx="47.5" cy="56" rx="4.3" ry="5.2"/><ellipse cx="72.5" cy="56" rx="4.3" ry="5.2"/></g>
<rect class="vd-boca" x="51.5" y="68" width="17" height="4" rx="2" fill="#7DF6FF"/>
</g></svg>`;
};
E.vdRobot = robot;

/* ---------- la voz: la mejor voz en español que tenga el navegador ---------- */
const voz = { ok: 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function', lista: [] };
const puntos = v => {
  const n = v.name.toLowerCase(), l = v.lang.toLowerCase().replace('_', '-');
  let s = l === 'es-co' ? 50 : /^es-(us|mx|419|ar|cl|pe|ve|ec|uy|bo|py|cr|pa|do|gt|hn|ni|sv|pr|cu)$/.test(l) ? 32 : l === 'es-es' ? 20 : 12;
  if (/natural|neural|online|premium|enhanced|mejorad|siri/.test(n)) s += 40;
  if (/google/.test(n)) s += 24;
  if (/eddy|flo\b|grandma|grandpa|abuel|reed|rocko|sandy|shelley|eloquence|bad news|bells|bubbles|jester|organ|superstar|trinoids|whisper|wobble|zarvox|albert|boing|cellos|fred|junior|kathy|ralph/.test(n)) s -= 70;
  return s;
};
const cargar = () => {
  if (!voz.ok) return;
  try { voz.lista = speechSynthesis.getVoices().filter(v => /^es($|[-_])/i.test(v.lang)).sort((a, b) => puntos(b) - puntos(a)); } catch (err) { voz.lista = []; }
  if (hubAbierto()) pintarVoces();
};
if (voz.ok) { cargar(); try { speechSynthesis.addEventListener('voiceschanged', cargar); } catch (err) { speechSynthesis.onvoiceschanged = cargar; } }
const esperarVoces = () => new Promise(res => {
  if (!voz.ok || voz.lista.length) return res();
  let n = 0; const t = setInterval(() => { cargar(); if (voz.lista.length || ++n > 12) { clearInterval(t); res(); } }, 80);
});
const vozActual = () => voz.lista.find(v => v.voiceURI === E.pref.voz) || voz.lista[0] || null;
const navOk = () => voz.ok && !!vozActual();
const vel = () => +E.pref.vvel || 1;
const PAIS = { co: 'Colombia', mx: 'México', us: 'Estados Unidos', es: 'España', ar: 'Argentina', cl: 'Chile', pe: 'Perú', ve: 'Venezuela', 419: 'Latinoamérica', ec: 'Ecuador', uy: 'Uruguay' };
const nombreVoz = v => {
  const p = (v.lang.split(/[-_]/)[1] || '').toLowerCase();
  const n = v.name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*Spanish.*$/i, '').replace(/\s*\(.*?Spanish.*?\)/i, '').trim();
  return `${n}${PAIS[p] ? ' · ' + PAIS[p] : ''}`;
};
/* lo que se dice puede sonar distinto a como se escribe; cada palabra sigue siendo una sola palabra */
const hablado = t => t.replace(/Jobbott/g, 'Yóbot').replace(/\bNIT\b/g, 'Nit').replace(/kardex/gi, 'cárdex');

/* ---------- la voz grabada de Jobbott: un MP3 por frase, que suena igual en el computador, la tablet y el celular ---------- */
const GRAB = (E.vozGrab && E.vozGrab.d) || {};
const hayGrabadas = Object.keys(GRAB).length > 0;
/* cada frase se reconoce por una huella corta de su texto */
const clave = t => { let h = 0x811c9dc5; const x = String(t || '').replace(/\s+/g, ' ').trim(); for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const SIL = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
const grab = { el: null, url: {}, va: {}, fallas: 0, pos: null, env: '', bloq: false };
const audio = () => {
  if (!grab.el) { grab.el = new Audio(); grab.el.preload = 'auto'; grab.el.setAttribute('playsinline', ''); grab.el.setAttribute('aria-hidden', 'true'); }
  return grab.el;
};
/* el celular solo deja sonar si el primer play sale de un toque: se despierta el audio con un silencio */
const desbloquear = () => { const a = audio(); try { a.muted = false; a.src = SIL; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* nada */ } };
const hayGrab = t => grab.fallas < 3 && !!GRAB[clave(t)];
/* de dónde sale la voz: la grabada, la del navegador (si la persona la escoge) o ninguna (solo subtítulos) */
const fuente = () => E.pref.vmudo ? 'mudo' : E.pref.vfuente === 'nav' && navOk() ? 'nav' : hayGrabadas && grab.fallas < 3 ? 'grab' : navOk() ? 'nav' : 'mudo';
/* trae el MP3 completo y lo guarda en memoria, así no hay cortes entre frases */
const traer = k => grab.va[k] || (grab.va[k] = (location.protocol === 'file:' || !window.fetch ? Promise.reject(new Error('local'))
  : fetch(`audio/${k}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => (grab.url[k] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })))))
  .catch(() => (grab.url[k] = `audio/${k}.mp3`)));
const precargar = async lista => { for (const t of lista) { const k = clave(t); if (GRAB[k] && !grab.url[k]) { try { await traer(k); } catch (err) { /* nada */ } } } };
const PRUEBA = 'Hola, soy Jobbott, y así sueno cuando te explico la fábrica.';

/* ---------- los guiones: lo que cuenta Jobbott en cada área ---------- */
const modal = '#modal-root .ov:last-child .dlg';
const tab = m => `.v-${m} > .sec`;
const primerCli = () => { const c = E.S.terceros.find(t => t.tipo === 'cliente'); if (c) E.acts['ter-ver']({ dataset: { id: c.id } }); };
const nav = () => innerWidth <= 600 ? '#tb-menu' : innerWidth <= 900 ? '#menu' : '#nav';

const VID = [
  { id: 'bienvenida', m: 'inicio', t: 'Bienvenida a Jobbott', d: 'Qué es Jobbott y cómo está organizado.', fin: '¡Listo! Ya sabes cómo está organizado Jobbott. Sigue con el panel de inicio.',
    intro: 'Hola, soy Jobbott, el sistema de tu fábrica de calzado. En estos videos te explico cada área, paso a paso, para que la puedas usar desde hoy.',
    esc: [
      { go: 'inicio', sel: '.rz', say: 'En Jobbott todo está conectado. Mira esta ruta: el pedido del cliente se vuelve producción, la producción se vuelve zapatos en bodega, y los zapatos se vuelven factura y plata en el banco.' },
      { go: 'inicio', sel: nav, say: 'En el menú están todas las áreas: operación, comercial, finanzas, personal e informes. Cada persona ve primero lo suyo, según su trabajo.' },
      { go: 'inicio', sel: '#find, #tb-buscar', say: 'Con el buscador encuentras cualquier cosa: un cliente, una factura, una curva, o una tarea como registrar un gasto.' },
      { go: 'inicio', sel: '.hero .ask', say: 'Y aquí le preguntas a Jobbott lo que quieras, escrito como se lo dirías a un compañero. Responde con los datos reales de la fábrica.' },
      { go: 'inicio', sel: () => [...document.querySelectorAll('.v-inicio > .sec')].find(s => s.querySelector('.grp')), say: 'Cada video dura más o menos un minuto. Puedes pausar cuando quieras, y al final lo pruebas tú mismo.' }
    ] },
  { id: 'inicio', m: 'inicio', t: 'El panel de inicio', n: 'el panel de inicio', d: 'La fábrica entera de un vistazo, cada mañana.',
    intro: 'El panel de inicio es lo primero que ves cada mañana: la fábrica entera, de un vistazo.',
    esc: [
      { sel: '.hero', say: 'Arriba, Jobbott te saluda con el resumen del día. El zapato desarmado muestra cuánto trabajo hay en cada parte del proceso.' },
      { sel: '.rz', say: 'La ruta del zapato y del dinero tiene ocho estaciones, del pedido del cliente hasta la plata en el banco. Cada número se abre con un clic, para ver el detalle.' },
      { sel: '.qz', say: 'Este cuadro responde la pregunta de todo dueño: ¿alcanza para la quincena? Suma la caja y los cobros que vienen, y resta los pagos y el destajo. Si está justo, te avisa a tiempo.' },
      { sel: '.hzs', say: 'En la sección Jobbott notó, el sistema cruza los datos solo y te cuenta lo que nadie ve, como el área que frena la producción o la talla que se va a acabar.' },
      { sel: '.pend', say: 'Pendientes de hoy es tu lista de tareas. Tocas uno y te lleva directo a resolverlo.' },
      { sel: '.map', say: 'Y abajo, el mapa de conexiones muestra qué área alimenta a cuál. Así sabes siempre de dónde sale cada número.' }
    ] },
  { id: 'productos', m: 'productos', t: 'Productos', d: 'Líneas, plantillas, referencias, insumos y servicios.',
    intro: 'Productos: aquí vive la receta de cada zapato que fabricas.',
    esc: [
      { ui: ['prod', 'ln'], sel: tab('productos'), say: 'Primero están las líneas. Una línea es una familia de zapatos, como tenis o escolares. Define por qué áreas pasan y cuánto se paga en cada una.' },
      { ui: ['prod', 'pl'], sel: tab('productos'), say: 'Después viene la plantilla: la receta de cada referencia. Lleva la curva de tallas, las combinaciones de colores, los minutos por área y el material que gasta.' },
      { ui: ['prod', 'ref'], sel: '.v-productos > .kpis', say: 'Con esa receta, Jobbott calcula el costo de cada par y el margen de ganancia, sin hacer cuentas a mano.' },
      { ui: ['prod', 'ins'], sel: tab('productos'), say: 'En insumos están los materiales, con su unidad, su precio y el mínimo que debe haber en bodega.' },
      { ui: ['prod', 'srv'], sel: tab('productos'), say: 'Y en servicios, las operaciones que se pagan por par: cortar, guarnecer, montar. De aquí sale el destajo de cada operario.' }
    ] },
  { id: 'compras', m: 'compras', t: 'Compras', d: 'Así entra el material a la fábrica.',
    intro: 'Compras: así entra el material a la fábrica.',
    esc: [
      { sel: '.v-compras > .kpis', say: 'Aquí se registran las compras de insumos a los proveedores, de contado o a crédito. Arriba ves cuánto se compró en el último mes.' },
      { sel: '.v-compras .mhead [data-act="oc-sug"]', say: 'Con compra sugerida, Jobbott propone lo que hace falta: lo que está bajo el mínimo y lo que piden las planeaciones.' },
      { run: () => E.acts['oc-new'](), sel: modal, say: 'Para registrar una compra eliges el proveedor, los insumos y las cantidades, y dices si se paga de contado o a crédito. Al guardar, todo entra a la bodega de producción.' },
      { sel: '.v-compras > .sec', say: 'Las compras quedan en esta lista. Las que son a crédito pasan a cuadres por pagar, para pagarlas a tiempo.' }
    ] },
  { id: 'inventario', m: 'inventario', t: 'Inventario', d: 'Dónde está cada cosa, sin ir a buscarla.',
    intro: 'Inventario: para saber dónde está cada cosa, sin ir a buscarla.',
    esc: [
      { ui: ['inv', 'bp'], sel: '.v-inventario > .kpis', say: 'Arriba están las cifras clave: los pares listos en bodega, los que van en producción y los insumos que se están acabando.' },
      { ui: ['inv', 'bp'], sel: tab('inventario'), say: 'La bodega de producción guarda los insumos comprados. Lo que está por debajo del mínimo sale marcado, y con compra sugerida lo pides en un clic.' },
      { ui: ['inv', 'areas'], sel: tab('inventario'), say: 'Cada área tiene su propia bodega. Al planear, el material se envía al área, y cuando el operario escanea el final de una curva, se descuenta solo.' },
      { ui: ['inv', 'pt'], sel: tab('inventario'), say: 'Producto terminado muestra los pares listos para vender, por referencia, color y talla. Es lo que ventas puede despachar.' },
      { ui: ['inv', 'kdx'], sel: tab('inventario'), say: 'Y el kardex guarda cada entrada y cada salida, con su saldo. Si el conteo físico no coincide, haces un ajuste y queda registrado.' }
    ] },
  { id: 'produccion', m: 'produccion', t: 'Producción', d: 'Planear por curvas y seguir cada una por la planta.',
    intro: 'Producción: aquí se decide qué fabricar, y se sigue cada curva por la planta.',
    esc: [
      { ui: ['prd', 'tab'], sel: '.v-produccion > .kpis', say: 'Una curva es un grupo de pares de la misma referencia y el mismo color, repartidos por tallas. Arriba ves cuántas hay en producción y cuántos escaneos van hoy.' },
      { ui: ['prd', 'plan'], run: () => E.acts['pl-new'](), sel: modal, say: 'Todo empieza al planear. Eliges la referencia, cuántas curvas y el color de cada una. Jobbott calcula el material, lo envía a cada área y propone comprar lo que no alcanza.' },
      { ui: ['prd', 'ped'], sel: tab('produccion'), say: 'En la pestaña para pedidos aparece lo que los clientes encargaron y todavía falta fabricar. Con un clic se planea solo lo que falta, y las curvas quedan marcadas con el pedido.' },
      { ui: ['prd', 'plan'], sel: tab('produccion'), say: 'Cada curva sale con su vale: una hoja con código QR que viaja con los zapatos por toda la planta.' },
      { ui: ['prd', 'tab'], sel: tab('produccion'), say: 'El tablero por área muestra dónde va cada curva y qué área está más cargada. Lo atrasado sale marcado, para que nada se quede quieto.' },
      { ui: ['prd', 'ruta'], sel: tab('produccion'), say: 'En ruta de cada lote ves el viaje completo de una curva: por qué áreas pasó, quién la trabajó y cuánto se demoró en cada una.' },
      { ui: ['prd', 'esc'], sel: tab('produccion'), say: 'Y aquí quedan los escaneos y las novedades de material, con fecha, hora y persona. Si algo se pierde o se daña, el jefe lo repone desde aquí.' }
    ] },
  { id: 'planta', m: 'planta', t: 'Modo planta', n: 'el modo planta', d: 'La pantalla del operario y el televisor de la planta.',
    intro: 'Modo planta: la pantalla del operario, pensada para usarla en el celular.',
    esc: [
      { sel: '.v-planta .pl-hero', say: 'Esta es la pantalla del operario. Arriba elige su nombre y su área, y ve lo que tiene por hacer.' },
      { run: () => { const l = E.S.lotes.find(x => !x.fin); E.acts.esc(l ? { dataset: { id: l.id } } : undefined); }, sel: modal, say: 'Con el botón grande escanea el código QR del vale: una vez al empezar la curva y otra al terminar. Jobbott registra quién la trabajó, cuánto se demoró y cuánto ganó.' },
      { sel: '.v-planta .pl-lotes', say: 'Aquí ve las curvas que están en su área ahora mismo, para saber qué sigue.' },
      { sel: '.v-planta .pl-gana', say: 'Y aquí, lo que lleva ganado en la quincena. Cada escaneo suma su destajo solo: sin papeles y sin reclamos.' },
      { run: () => E.tv && E.tv.abrir(false), sel: '#tv .tv-line', say: 'Para toda la planta está la pantalla del televisor: la meta del día, dónde va cada curva y quién produce más. Cada escaneo la mueve en vivo.' }
    ] },
  { id: 'centros', m: 'centros', t: 'Centros productivos', n: 'los centros productivos', d: 'Las sedes de la fábrica y sus áreas de trabajo.',
    intro: 'Centros productivos: las sedes de la fábrica y sus áreas de trabajo.',
    esc: [
      { sel: '.v-centros > .kpis', say: 'Aquí están las sedes y las áreas de producción. Un área es una estación de trabajo, como corte, guarnición o montado.' },
      { sel: '.v-centros > .sec', say: 'Cada tarjeta es un área, con sus operarios, su capacidad y las curvas que tiene en cola. Así ves de un vistazo dónde se está represando el trabajo.' },
      { sel: '.v-centros .mhead .acts', say: 'Si abres una sede o un área nueva, la creas aquí. Escoges si el escaneo es doble, para medir el tiempo real, o único, cuando basta con uno.' }
    ] },
  { id: 'ventas', m: 'ventas', t: 'Ventas', d: 'Catálogo, pedidos de clientes y facturas.',
    intro: 'Ventas: del pedido del cliente a la factura.',
    esc: [
      { ui: ['ven', 'fac'], sel: '.v-ventas > .kpis', say: 'Aquí están el catálogo, los pedidos y las facturas. Arriba ves cuánto se vendió en los últimos 30 días, en plata y en pares.' },
      { ui: ['ven', 'cat'], sel: '.v-ventas .ct-g', say: 'El catálogo se arma solo: cada zapato dibujado con sus colores, y los pares libres por talla. Con un clic le mandas la disponibilidad al cliente por WhatsApp.' },
      { ui: ['ven', 'ped'], run: () => E.acts['pd-new'](), sel: modal, say: 'Cuando el cliente pide, creas el pedido por referencia, color y talla. Jobbott aparta lo que ya hay en bodega, calcula la fecha que puede cumplir la planta y revisa el cupo de crédito.' },
      { ui: ['ven', 'ped'], sel: tab('ventas'), say: 'Cada pedido muestra cuánto está listo, cuánto va en producción y cuánto falta. Lo que falta se manda a producir con un clic.' },
      { ui: ['ven', 'fac'], sel: tab('ventas'), say: 'Cuando está listo, se factura. La factura descuenta la bodega y cierra el pedido. Si es a crédito, queda en la cartera del cliente.' }
    ] },
  { id: 'terceros', m: 'terceros', t: 'Clientes y proveedores', n: 'las fichas de clientes y proveedores', d: 'Fichas, cupos y estados de cuenta.',
    intro: 'Clientes y proveedores: las fichas de la gente con la que trabajas.',
    esc: [
      { ui: ['ter', 'cliente'], sel: '.v-terceros > .kpis', say: 'Aquí están los clientes y los proveedores. Cada ficha tiene el NIT, la ciudad, el teléfono, las sucursales y el cupo de crédito.' },
      { ui: ['ter', 'cliente'], sel: tab('terceros'), say: 'En la lista ves cuánto debe cada cliente. Tocas un nombre y se abre su ficha.' },
      { run: primerCli, sel: modal, say: 'Así se ve el estado de cuenta: sus facturas, sus abonos y lo que debe. Con un botón se lo mandas por WhatsApp.' }
    ] },
  { id: 'cuadres', m: 'cuadres', t: 'Cuadres', d: 'Lo que te deben y lo que debes.',
    intro: 'Cuadres: lo que te deben y lo que debes, factura por factura.',
    esc: [
      { ui: ['cua', 'cxc'], sel: '.v-cuadres > .kpis', say: 'Esto es la cartera. Arriba ves cuánto le deben los clientes a la fábrica, y cuánto les debe la fábrica a los proveedores.' },
      { ui: ['cua', 'cxc'], sel: '.v-cuadres > .sec > .row', say: 'Edades de cartera muestra cuánto está al día y cuánto está vencido. Al lado, los mayores saldos: así sabes a quién llamar primero.' },
      { ui: ['cua', 'cxc'], sel: () => document.querySelector('.v-cuadres .wa-b') ? $('.v-cuadres .wa-b').closest('.sec') : $('.v-cuadres > .sec > .sec'), say: 'Cuando un cliente paga, tocas recaudar en su factura y el abono queda registrado. Con el botón verde le mandas el estado de cuenta por WhatsApp.' },
      { ui: ['cua', 'cxp'], sel: tab('cuadres'), say: 'En por pagar están las compras y los gastos a crédito, con su fecha, para no quedarle mal a ningún proveedor.' }
    ] },
  { id: 'caja', m: 'caja', t: 'Caja', d: 'El efectivo del día, de cada persona.',
    intro: 'Caja: el efectivo del día, de cada persona.',
    esc: [
      { ui: ['caja', 'caja'], sel: '.v-caja > .kpis', say: 'Cada persona tiene su propia caja. Arriba ves cuánta plata hay en efectivo entre todas las cajas.' },
      { ui: ['caja', 'caja'], sel: '.v-caja .mhead .acts', say: 'Las ventas y los gastos de contado llegan solos. Lo demás lo registras con entrada o salida de dinero, y con transferir pasas plata entre cajas o al banco.' },
      { ui: ['caja', 'caja'], sel: '.v-caja > .sec > .row', say: 'Estas gráficas muestran de dónde entra y a dónde sale la plata, en los últimos 30 días.' },
      { ui: ['caja', 'caja'], run: () => E.acts['cc-new'](), sel: modal, say: 'Al final del día haces el cierre: cuentas el efectivo y Jobbott te dice si sobra o falta. La diferencia queda registrada.' }
    ] },
  { id: 'bancos', m: 'bancos', t: 'Bancos', d: 'Las cuentas de la empresa, al día.',
    intro: 'Bancos: las cuentas de la empresa, al día.',
    esc: [
      { sel: '.v-bancos > .cards3', say: 'Aquí está cada cuenta del banco con su saldo, y el total disponible.' },
      { sel: '.v-bancos > .row', say: 'Estas gráficas muestran de dónde viene la plata y a dónde se va, en los últimos 30 días.' },
      { sel: '.v-bancos > .sec', say: 'Y abajo, los movimientos de cada cuenta: consignaciones, retiros, pagos de nómina y traslados, cada uno conectado con el documento que lo generó.' },
      { sel: '.v-bancos .mhead .acts', say: 'Para registrar una consignación, un retiro o un traslado, usas estos botones.' }
    ] },
  { id: 'gastos', m: 'gastos', t: 'Gastos', d: 'En qué se va la plata de la fábrica.',
    intro: 'Gastos: en qué se va la plata de la fábrica.',
    esc: [
      { sel: '.v-gastos > .kpis', say: 'Aquí se registran el arriendo, los servicios, los fletes y el mantenimiento. Arriba ves cuánto se gastó en el último mes, y cuánto es frente a lo vendido.' },
      { sel: '.v-gastos > .row', say: 'Estas gráficas muestran en qué se va la plata, por rubro y por sede.' },
      { run: () => E.acts['ga-new'](), sel: modal, say: 'Para registrar un gasto eliges el rubro, el valor y si se pagó de contado o queda a crédito. Si es de contado, sale solo de la caja o del banco.' },
      { sel: '.v-gastos > .sec', say: 'Cada gasto queda con su soporte, para tener todo en orden cuando llegue la contabilidad.' }
    ] },
  { id: 'nomina', m: 'nomina', t: 'Nómina', d: 'Salario fijo y destajo, sin sumar a mano.',
    intro: 'Nómina: el pago de la gente, sin sumar a mano.',
    esc: [
      { sel: '.v-nomina > .kpis', say: 'La nómina junta el salario fijo y el destajo. Arriba ves cuánto va acumulado en esta quincena.' },
      { sel: '.v-nomina > .sec', say: 'Esta tabla muestra lo que lleva cada persona. Sale sola de los escaneos de la planta: cada operación y cada par, sin sumar a mano.' },
      { run: () => E.acts['no-new'](), sel: modal, say: 'Para pagar tocas liquidar quincena. Jobbott suma el fijo y el destajo de cada uno, y lo paga desde el banco o la caja.' },
      { sel: () => document.querySelectorAll('.v-nomina > .sec')[1], say: 'Las nóminas pagadas quedan guardadas aquí, con el desprendible de cada persona.' }
    ] },
  { id: 'igerencial', m: 'igerencial', t: 'Informes gerenciales', n: 'los informes gerenciales', d: 'Cómo va la fábrica, en cifras simples.',
    intro: 'Informes gerenciales: cómo va la fábrica, en cifras simples.',
    esc: [
      { ui: ['ige', 'prod'], sel: '.v-igerencial > .kpis', say: 'Aquí están las cifras clave del último mes: los pares terminados, los pares vendidos y el cumplimiento de tiempos.' },
      { ui: ['ige', 'prod'], sel: '.v-igerencial > .sec.pan', say: 'Esta gráfica compara lo que se produce con lo que se vende, día a día. Si la producción se queda corta, lo ves aquí primero.' },
      { ui: ['ige', 'prod'], sel: '.v-igerencial > .row', say: 'Aquí ves dónde está la producción ahora mismo, y lo que más se vende.' },
      { ui: ['ige', 'tiempos'], sel: '.v-igerencial > .sec:not(.pan)', say: 'En tiempos por área se compara el tiempo estimado con el real de cada curva. Así encuentras el área que está frenando.' },
      { ui: ['ige', 'al'], sel: '.v-igerencial > .sec:not(.pan)', say: 'Y las alertas te dicen lo que necesita atención hoy, antes de que se vuelva un problema.' }
    ] },
  { id: 'ifinanciero', m: 'ifinanciero', t: 'Informes financieros', n: 'los informes financieros', d: 'Cuánto se gana: resultados, balance y cierre.',
    intro: 'Informes financieros: la respuesta a la gran pregunta, ¿cuánto estamos ganando?',
    esc: [
      { sel: '.v-ifinanciero > .per', say: 'Primero eliges el periodo: este mes, el mes pasado o desde el último cierre.' },
      { sel: '.v-ifinanciero > .kpis', say: 'Aquí ves la utilidad del periodo y el margen. Todo sale de los datos reales: ventas, compras, gastos y nómina.' },
      { sel: '.v-ifinanciero > .row', say: 'El estado de resultados muestra ventas, costos, gastos y utilidad. Al lado está el balance: lo que tiene la empresa y lo que debe.' },
      { sel: '.v-ifinanciero > .sec:not(.pan)', say: 'También ves qué referencia deja más plata, y qué cliente compra más.' },
      { sel: '.v-ifinanciero [data-act="ctb-close"]', say: 'Y al terminar el mes haces el cierre contable. La utilidad pasa al patrimonio y ese mes queda cerrado.' }
    ] },
  { id: 'archivos', m: 'archivos', t: 'Archivos', d: 'Todos los documentos, en un solo lugar.',
    intro: 'Archivos: todos los documentos de la fábrica, en un solo lugar.',
    esc: [
      { sel: '.v-archivos > .kpis', say: 'Aquí están todos los documentos, y Jobbott los generó solo: facturas, vales, desprendibles de nómina y actas de cierre.' },
      { sel: '.v-archivos > .row', say: 'Puedes ver cuántos hay de cada tipo, y subir fotos o videos de tus referencias.' },
      { sel: '.v-archivos > .sec', say: 'Buscas por número o por cliente. Al abrir un documento ves de dónde viene y qué generó: todo está conectado.' }
    ] },
  { id: 'ia', m: 'inicio', t: 'Lo inteligente de Jobbott', n: 'lo inteligente de Jobbott', d: 'Asistente, hallazgos, WhatsApp y revisiones.',
    intro: 'Y para terminar, lo más inteligente de Jobbott: lo que hace solo, para que tú no tengas que estar encima de todo.',
    esc: [
      { go: 'inicio', run: () => { if (E.asis) { E.asis.open(); E.asis.ask('¿Qué debo atender hoy?'); } }, sel: '#asis', asis: true, say: 'Este es el asistente. Le preguntas lo que quieras y responde con los datos reales. Te lleva al lugar correcto y te deja los formularios listos para revisar.' },
      { go: 'inicio', sel: '.hzs', say: 'Jobbott también nota cosas por su cuenta: el cuello de botella, la talla que se va a acabar o la referencia que más deja. Las muestra en el inicio, con el botón para resolverlas.' },
      { go: 'inicio', run: () => E.wa && E.wa.resumen(), sel: modal, say: 'Con un clic arma el resumen del día para mandarlo por WhatsApp. También el cobro a cada cliente y el estado de su pedido.' },
      { go: 'inicio', run: () => E.acts['cuadra-ver'](), sel: modal, say: 'Y revisa sola que todo cuadre: la bodega con el kardex, las facturas con los cobros y la nómina con los escaneos. Si algo no cuadra, te dice dónde mirar.' },
      { go: 'inicio', sel: '#help', say: 'Si te queda una duda, vuelve a estos videos cuando quieras: están en la guía y en cada área, con el botón de video.' }
    ] }
];
const porId = id => VID.find(v => v.id === id);
const palabras = t => (typeof t === 'string' ? t.split(/\s+/).length : 28);
const finUno = v => v.fin || `¡Listo! Ya conoces ${v.n || v.t}. Ahora pruébalo tú.`;
const FIN_TODO = 'Eso es Jobbott: todo conectado, del pedido del cliente a la plata en el banco. Gracias por ver.';
const decirDe = e => { try { return typeof e.say === 'function' ? e.say() : e.say; } catch (err) { return ''; } };
/* todas las frases de un video, en orden: portada, escenas y cierre */
const frasesDe = (v, fin = finUno(v)) => [...trozos(v.intro), ...v.esc.flatMap(e => trozos(decirDe(e))), ...(fin ? trozos(fin) : [])];
const dur = v => {
  const fs = frasesDe(v), ms = fs.map(t => GRAB[clave(t)]);
  if (ms.every(Boolean)) return Math.round(ms.reduce((a, x) => a + x[0], 0) / 1000 + fs.length * .3 + v.esc.length * 1.5 + 2);
  return Math.round(palabras(v.intro) / 2.4 + v.esc.reduce((a, e) => a + palabras(e.say) / 2.4 + 1.6, 3));
};
const durTxt = s => s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`;
const visibles = () => VID.filter(v => v.id === 'bienvenida' || (v.id === 'ia' ? E.rol() === 'gerente' : E.puede(v.m)));
E.vdTiene = id => !!porId(id);

/* ---------- el reproductor ---------- */
let st = null, tok = 0;
const vivo = n => st && n === st.n;
const dormir = ms => new Promise(r => setTimeout(r, ms));
/* corta un texto en frases cortas para los subtítulos */
const trozos = t => {
  const fr = String(t || '').replace(/\s+/g, ' ').trim().replace(/([.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÑ0-9])/g, '$1\u0001').split('\u0001').filter(Boolean), out = [];
  fr.forEach(f => {
    if (f.length <= 150) return out.push(f);
    const mid = f.length / 2; let best = -1;
    f.replace(/[,:;] /g, (m, i) => { if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i; return m; });
    if (best > 20) out.push(f.slice(0, best + 1), f.slice(best + 2)); else out.push(f);
  });
  return out;
};
const callar = () => {
  tok++; clearTimeout(st && st.wd); clearTimeout(st && st.timer);
  if (voz.ok) { try { speechSynthesis.cancel(); } catch (err) { /* nada */ } }
  if (grab.el) { grab.el.onended = null; grab.el.onerror = null; try { grab.el.pause(); } catch (err) { /* nada */ } }
  grab.env = ''; if (st) st.habla = false;
};
/* dice una frase; avisa cuánto lleva dicho (0 a 1) y cuándo termina */
const decir = (txt, alAvance, alFin) => {
  const mi = ++tok, n = txt.split(/\s+/).length;
  const fin = () => { if (mi !== tok) return; tok++; clearTimeout(st.wd); clearTimeout(st.timer); st.habla = false; grab.env = ''; alAvance(1); alFin(); };
  const f = fuente();
  const otra = () => { if (mi !== tok) return; clearTimeout(st.wd); clearTimeout(st.timer); grab.env = ''; if (!E.pref.vmudo && navOk()) decirNav(txt, mi, n, alAvance, fin); else decirMudo(mi, n, alAvance, fin); };
  if (f === 'grab' && hayGrab(txt)) return decirGrab(txt, mi, alAvance, fin, () => { grab.fallas++; otra(); });
  if (f !== 'mudo' && navOk()) return decirNav(txt, mi, n, alAvance, fin);
  decirMudo(mi, n, alAvance, fin);
};
/* con la voz grabada: el subtítulo y la boca siguen al audio */
const decirGrab = (txt, mi, alAvance, fin, falla) => {
  const k = clave(txt), [ms, env] = GRAB[k], a = audio();
  const arranca = url => {
    if (mi !== tok || !st) return;
    a.onended = null; a.onerror = null;
    if (a.getAttribute('src') !== url) a.src = url;
    try { a.defaultPlaybackRate = vel(); a.playbackRate = vel(); a.preservesPitch = true; } catch (err) { /* nada */ }
    const pos = grab.pos && grab.pos.k === k ? Math.max(0, grab.pos.t - .3) : 0; grab.pos = null;
    try { a.currentTime = pos; } catch (err) { /* nada */ }
    a.onended = fin;
    a.onerror = () => { if (mi === tok) falla(); };
    grab.env = env || ''; st.habla = true;
    let p; try { p = a.play(); } catch (err) { return falla(); }
    if (p && p.then) p.then(() => { grab.bloq = false; grab.fallas = 0; }, err => { if (mi !== tok) return; if (err && err.name === 'NotAllowedError') bloqueado(); else if (!err || err.name !== 'AbortError') falla(); });
    const reloj = () => { if (mi !== tok) return; alAvance(Math.min(.99, a.currentTime * 1000 / ms)); st.timer = setTimeout(reloj, 80); };
    reloj();
    st.wd = setTimeout(() => { if (mi === tok) fin(); }, ms / vel() + 7000);
  };
  if (grab.url[k]) arranca(grab.url[k]);
  else traer(k).then(arranca, () => { if (mi === tok) falla(); });
};
/* el navegador no dejó sonar el audio: se pausa y se pide un toque */
const bloqueado = () => {
  if (!st) return;
  grab.bloq = true; pausar(true);
  const pl = st.el.querySelector('.vd-pl'); if (pl) pl.textContent = 'Toca ▶ para oír la voz';
  if (!st.el.querySelector('.vd-toca')) {
    st.el.insertAdjacentHTML('beforeend', `<button type="button" class="vd-toca" data-v="toggle"><span class="i">${svg(IC.voz, 20)}</span><span>Toca para oír a Jobbott</span></button>`);
    const tc = st.el.querySelector('.vd-toca'), cd = st.el.querySelector('.vd-card');
    if (cd) tc.style.bottom = Math.round(innerHeight - cd.getBoundingClientRect().top + 16) + 'px';
    tc.focus({ preventScroll: true });
  }
};
/* sin voz: los subtítulos avanzan con el reloj */
const decirMudo = (mi, n, alAvance, fin) => {
  const d = Math.max(1900, n * 340 / vel() + 800), t0 = performance.now();
  st.habla = true;
  const paso = () => { if (mi !== tok) return; const f = (performance.now() - t0) / d; alAvance(Math.min(1, f)); if (f >= 1) fin(); else st.timer = setTimeout(paso, 90); };
  paso();
};
/* con la voz del navegador */
const decirNav = (txt, mi, n, alAvance, fin) => {
  const est = n / 2.5 / vel() * 1000 + 300;
  const dicho = hablado(txt), ini = []; dicho.replace(/\S+/g, (m, o) => { ini.push(o); return m; });
  const u = new SpeechSynthesisUtterance(dicho), v = vozActual();
  u.voice = v; u.lang = v.lang; u.rate = vel(); u.pitch = 1.04;
  let bnd = false, t0 = 0;
  u.onstart = () => { if (mi !== tok) return; t0 = performance.now(); st.habla = true; };
  u.onboundary = e => { if (mi !== tok || (e.name && e.name !== 'word')) return; bnd = true; st.pop = performance.now(); const k = ini.filter(o => o <= e.charIndex).length; alAvance(Math.min(1, k / n)); };
  u.onend = fin;
  u.onerror = e => { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; fin(); };
  const reloj = () => { if (mi !== tok) return; if (t0 && !bnd) alAvance(Math.min(.97, (performance.now() - t0) / est)); st.timer = setTimeout(reloj, 120); };
  voz.u = u;
  try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); } catch (err) { /* nada */ }
  setTimeout(() => { if (mi !== tok) return; try { speechSynthesis.speak(u); } catch (err) { fin(); } }, 40);
  st.wd = setTimeout(fin, est * 2.4 + 4500);
  reloj();
};

/* la boca, los ojos y las ondas se mueven con la voz */
const animar = () => {
  if (!st) return;
  const t = performance.now() / 1000, hab = st.habla && !st.pausa;
  const pop = st.pop && performance.now() - st.pop < 140 ? .35 : 0;
  let o = hab ? Math.min(1, .18 + .55 * Math.abs(Math.sin(t * 11.3)) * (.55 + .45 * Math.sin(t * 2.7 + 1)) + pop) : 0;
  /* con la voz grabada, la boca se abre con el volumen real de cada instante */
  if (hab && grab.env && grab.el && !grab.el.paused) { const c = grab.env.charCodeAt(Math.floor(grab.el.currentTime * 25)); o = c >= 48 && c <= 57 ? (c - 48) / 9 : 0; }
  st.boca = st.boca + (o - st.boca) * .45;
  st.el.querySelectorAll('.vd-boca').forEach(b => { b.style.transform = `scale(${1 - st.boca * .22},${1 + st.boca * 2.4})`; });
  st.el.classList.toggle('hablando', hab);
  marco();
  st.raf = requestAnimationFrame(animar);
};
/* el anillo que resalta lo que se está explicando */
const marco = () => {
  const r = st.el.querySelector('.pres-ring'), c = st.el.querySelector('.vd-card'), t = st.target;
  if (!r) return;
  if (t && document.contains(t) && !st.cover) {
    const b = t.getBoundingClientRect(), ch = c ? c.getBoundingClientRect().height + 30 : 0, pad = 8;
    const top = Math.max(techo() - 6, b.top - pad), bot = Math.min(innerHeight - ch, b.bottom + pad);
    const left = Math.max(6, b.left - pad), right = Math.min(innerWidth - 6, b.right + pad);
    if (bot - top > 36 && right - left > 36 && b.right > 0 && b.left < innerWidth) { r.classList.remove('off'); Object.assign(r.style, { left: left + 'px', top: top + 'px', width: right - left + 'px', height: bot - top + 'px' }); return; }
  }
  r.classList.add('off');
};
/* el borde de arriba útil: debajo del encabezado fijo */
const techo = () => { const h = $('.top'); const b = h && getComputedStyle(h).position !== 'static' ? h.getBoundingClientRect().bottom : 0; return Math.max(12, Math.min(150, b)) + 8; };
const buscar = sel => { try { const x = typeof sel === 'function' ? sel() : sel; return !x ? null : typeof x === 'string' ? document.querySelector(x) : x; } catch (err) { return null; } };
const esperar = (sel, ms = 2600) => new Promise(res => {
  if (!sel) return res(null);
  const t0 = performance.now();
  const mira = () => { const el = buscar(sel); if (el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden') res(el); else if (performance.now() - t0 > ms) res(null); else setTimeout(mira, 70); };
  setTimeout(mira, 90);
});
const limpiar = (e = {}) => {
  document.querySelectorAll('#modal-root .ov').forEach(o => o.remove());
  if (!e.tv && E.tv && E.tv.abierta()) E.tv.cerrar();
  if (!e.asis && E.asis && $('#asis') && !$('#asis').hidden) E.asis.close();
};
/* la lista de partes del video actual: portada, escenas y, si no sigue otro, el cierre */
const partes = () => {
  const v = st.lista[st.vi], ult = st.vi === st.lista.length - 1;
  return [{ cover: 'ini' }, ...v.esc, ...(st.modo === 'todo' && !ult ? [] : [{ cover: 'fin' }])];
};
const pintarBarra = (f = 0) => {
  const b = st.el.querySelector('.vd-bar'); if (!b) return;
  const ps = partes();
  if (b.children.length !== ps.length) b.innerHTML = ps.map(() => '<i><b></b></i>').join('');
  [...b.children].forEach((x, j) => { x.firstChild.style.transform = `scaleX(${j < st.i ? 1 : j === st.i ? f : 0})`; });
};
const subtitulo = txt => {
  const s = st.el.querySelector('.vd-sub');
  s.innerHTML = txt.split(/\s+/).map(w => `<span>${esc(w)}</span> `).join('');
  s.classList.remove('nuevo'); void s.offsetWidth; s.classList.add('nuevo');
  st.leyendo = true;
};
const avance = f => {
  if (!st) return;
  const s = st.el.querySelector('.vd-sub'), ws = [...s.children], tot = ws.reduce((a, w) => a + w.textContent.length + 1, 0);
  let acc = 0; ws.forEach(w => { acc += w.textContent.length + 1; w.classList.toggle('d', acc <= f * tot + 2); });
  const fr = st.frases.length ? (st.k + f) / st.frases.length : 1;
  pintarBarra(fr);
};
const cabecera = () => {
  const v = st.lista[st.vi], ps = partes(), n = st.lista.length;
  st.el.querySelector('.vd-num').textContent = n > 1 ? `Video ${st.vi + 1} de ${n}` : 'Video';
  st.el.querySelector('.vd-tit').textContent = v.t;
  st.el.querySelector('.vd-parte').textContent = st.i === 0 ? 'Portada' : ps[st.i].cover ? 'Final' : `Parte ${st.i} de ${v.esc.length}`;
};
const portada = (tipo) => {
  const v = st.lista[st.vi], n = st.lista.length, fin = tipo === 'fin', ultimo = st.vi === n - 1;
  const sig = st.modo === 'uno' ? VID[VID.indexOf(v) + 1] : null;
  const cv = st.el.querySelector('.vd-cover');
  const g = E.meta[v.m] ? E.meta[v.m].g : 'inf';
  cv.innerHTML = `<div class="vd-cv" role="group" aria-label="${esc(v.t)}"><div class="vd-cvb">${robot(fin ? 'feliz' : 'saluda')}</div><div class="vd-cvt">
    <p class="vd-cvk">${fin ? (st.modo === 'todo' ? 'Eso es Jobbott' : 'Video terminado') : `${n > 1 ? `Video ${st.vi + 1} de ${n} · ` : ''}Jobbott te explica`}</p>
    <h2 id="vd-h">${fin && st.modo === 'todo' ? 'Todo <em>conectado</em>' : `${v.id === 'bienvenida' || v.id === 'ia' ? '' : `<span class="tile g-${g}">${E.icon(v.m, 26)}</span>`}${esc(v.t)}`}</h2>
    <p class="vd-cvd">${fin ? (st.modo === 'todo' ? 'Del pedido del cliente a la plata en el banco: cada escaneo mueve el inventario, el destajo y la cartera.' : `${v.fin ? esc(v.fin.replace(/^¡Listo! /, '')) : `Ya conoces ${esc(v.n || v.t)}.`} Todo lo que viste está ahí, listo para usar.`) : esc(v.d)}</p>
    ${fin ? `<div class="vd-cva">${sig ? `<button type="button" class="btn pri" data-v="sigvid">${PLAYF}<span>Siguiente: ${esc(sig.t)}</span></button>` : ''}<button type="button" class="btn ${sig ? '' : 'pri'}" data-v="otra">${svg(IC.otra)}<span>Ver otra vez</span></button><button type="button" class="btn" data-v="lista">${svg(IC.lista)}<span>Todos los videos</span></button><button type="button" class="btn" data-v="exit">${st.modo === 'todo' ? 'Usar Jobbott' : 'Probarlo yo'}</button></div>` : `<p class="vd-cvm">${svg(IC.voz, 16)}${{ grab: 'Con la voz de Jobbott · sube el volumen', nav: `Con voz · ${navOk() ? esc(nombreVoz(vozActual())) : ''}`, mudo: E.pref.vmudo ? 'Sin voz: lee los subtítulos' : 'Sin voz en este navegador: lee los subtítulos' }[fuente()]} · ${durTxt(dur(v))}</p>`}
  </div></div>`;
};
const textoFin = () => {
  const v = st.lista[st.vi];
  return st.modo === 'todo' ? FIN_TODO : finUno(v);
};
const escena = async (i, k = 0) => {
  if (!st) return;
  callar();
  const n = ++st.n, v = st.lista[st.vi], ps = partes(), e = ps[i];
  grab.pos = null;
  st.i = i; st.k = k; st.target = null; st.frases = []; st.leyendo = false;
  cabecera(); pintarBarra(0);
  st.el.classList.toggle('en-cover', !!e.cover); st.cover = !!e.cover;
  const cv = st.el.querySelector('.vd-cover');
  if (e.cover) {
    limpiar();
    portada(e.cover);
    cv.hidden = false;
    if (e.cover === 'ini' && v.m && E.current() !== v.m) location.hash = v.m;
    if (e.cover === 'ini' && fuente() === 'grab') { const sv = st.lista[st.vi + 1]; precargar([...frasesDe(v, st.modo === 'todo' && sv ? '' : textoFin()), ...(sv ? trozos(sv.intro) : [])]); }
    st.frases = trozos(e.cover === 'ini' ? v.intro : textoFin());
    await dormir(e.cover === 'ini' ? 260 : 120);
    if (!vivo(n)) return;
    const b = st.el.querySelector(e.cover === 'fin' ? '.vd-cva .btn' : '[data-v=toggle]'); if (b) b.focus({ preventScroll: true });
    return frase(k, n);
  }
  cv.hidden = true; cv.innerHTML = '';
  if (i === v.esc.length) { E.pref.vv = Object.assign(E.pref.vv || {}, { [v.id]: 1 }); E.savePref(); }
  limpiar(e);
  if (e.ui) E.ui[e.ui[0]] = e.ui[1];
  const go = e.go || v.m, cambia = E.current() !== go;
  if (cambia) location.hash = go; else if (e.ui) E.refresh();
  await dormir(cambia ? 420 : 200);
  if (!vivo(n)) return;
  if (e.run) { try { e.run(); } catch (err) { console.error(err); } }
  const el = await esperar(e.sel);
  if (!vivo(n)) return;
  st.target = el;
  const pp = st.el.querySelector('[data-v=toggle]'); if (pp && !st.el.contains(document.activeElement)) pp.focus({ preventScroll: true });
  if (el && !el.closest('#asis,#modal-root,#tv,.top,#side,.tabbar')) {
    const b = el.getBoundingClientRect(), tt = techo() + 6, y = b.top + scrollY - tt, ch = st.el.querySelector('.vd-card').offsetHeight + 40;
    if (b.top < tt || b.bottom > innerHeight - ch) scrollTo({ top: Math.max(0, y), behavior: E.quieto() ? 'auto' : 'smooth' });
    await dormir(E.quieto() ? 60 : 380);
    if (!vivo(n)) return;
  }
  st.frases = trozos(decirDe(e) || '');
  frase(k, n);
};
/* dice la frase k de la escena; al terminar la última pasa sola a la siguiente parte */
const frase = (k, n) => {
  if (!vivo(n)) return;
  if (k >= st.frases.length) { st.timer = setTimeout(() => { if (vivo(n) && !st.pausa) siguiente(); }, st.cover ? 500 : 750); return; }
  st.k = k; st.hecha = -1; subtitulo(st.frases[k]); avance(0);
  if (st.pausa) return;
  decir(st.frases[k], avance, () => { if (vivo(n)) { st.hecha = k; st.timer = setTimeout(() => frase(k + 1, n), 260); } });
};
const siguiente = () => {
  if (!st) return;
  const ps = partes();
  if (st.i < ps.length - 1) return escena(st.i + 1);
  if (ps[st.i].cover === 'fin') { st.leyendo = false; return; }
  if (st.vi < st.lista.length - 1) { st.vi++; return escena(0); }
};
const ir = d => {
  if (!st) return;
  const ps = partes();
  if (d > 0) {
    if (st.i < ps.length - 1) escena(st.i + 1);
    else if (st.vi < st.lista.length - 1) { st.vi++; escena(0); }
  } else if (st.i > 0) escena(st.i - 1);
  else if (st.vi > 0) { st.vi--; escena(partes().length - 1); }
  else escena(0);
};
const pausar = p => {
  if (!st || st.pausa === p) return;
  st.pausa = p;
  st.el.classList.toggle('pausa', p);
  const b = st.el.querySelector('[data-v=toggle]');
  if (b) { b.innerHTML = p ? PLAYF : svg(IC.pausa, 20, 2.4); b.setAttribute('aria-label', p ? 'Seguir' : 'Pausar'); b.title = p ? 'Seguir (espacio)' : 'Pausar (espacio)'; }
  const fl = st.el.querySelector('.vd-flash'); fl.innerHTML = p ? svg(IC.pausa, 34, 2.6) : PLAYF; fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
  if (p) { if (grab.el && grab.env && !grab.el.paused) grab.pos = { k: grab.el.getAttribute('src') ? clave(st.frases[st.k]) : '', t: grab.el.currentTime }; callar(); return; }
  const pl = st.el.querySelector('.vd-pl'); if (pl) pl.textContent = 'En pausa · puedes tocar la pantalla';
  const tc = st.el.querySelector('.vd-toca'); if (tc) tc.remove();
  if (grab.bloq && fuente() === 'grab') desbloquear();
  /* al seguir: si la persona se movió por la pantalla, se vuelve a armar la escena */
  const ps = partes(), e = ps[st.i], go = e.cover ? null : (e.go || st.lista[st.vi].m);
  if (go && (E.current() !== go || (st.target && !document.contains(st.target)) || (e.sel && e.run && !buscar(e.sel)))) escena(st.i, st.k);
  /* si se pausó en el silencio entre dos frases, sigue con la que viene (no repite) */
  else frase(st.hecha === st.k ? st.k + 1 : st.k, st.n);
};
const cerrar = () => {
  if (!st) return;
  callar(); cancelAnimationFrame(st.raf);
  removeEventListener('keydown', tecla, true); document.removeEventListener('visibilitychange', oculto);
  st.el.remove(); limpiar();
  document.body.classList.remove('presentando', 'videando');
  if (st.rol !== undefined) { if (st.rol) E.pref.rol = st.rol; else delete E.pref.rol; E.nav(); }
  const de = st.de, m = st.lista[st.vi].m, todo = st.modo === 'todo';
  st = null;
  if (todo) E.go('inicio'); else if (E.current() !== m) E.go(m); else E.refresh();
  if (de && document.contains(de)) de.focus({ preventScroll: true });
};
function tecla(e) {
  if (!st) return;
  const a = document.activeElement, escribe = a && (a.tagName === 'SELECT' || (/INPUT|TEXTAREA/.test(a.tagName) && a.value !== '' && !a.closest('#modal-root,#asis')));
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); return; }
  if (escribe) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'k') { if (a && a.tagName === 'BUTTON' && k === ' ' && st.el.contains(a) && a.dataset.v !== 'toggle') return; e.preventDefault(); e.stopPropagation(); pausar(!st.pausa); }
  else if (k === 'arrowright') { e.preventDefault(); e.stopPropagation(); ir(1); }
  else if (k === 'arrowleft') { e.preventDefault(); e.stopPropagation(); ir(-1); }
  else if (k === 'm') { e.preventDefault(); mudo(); }
}
function oculto() { if (document.hidden && st && !st.pausa) pausar(true); }
const mudo = () => {
  E.pref.vmudo = !E.pref.vmudo; E.savePref();
  const b = st && st.el.querySelector('[data-v=mute]');
  if (b) { b.innerHTML = svg(E.pref.vmudo ? IC.mudo : IC.voz, 19); b.setAttribute('aria-label', E.pref.vmudo ? 'Poner la voz' : 'Quitar la voz'); b.classList.toggle('off', !!E.pref.vmudo); }
  if (!E.pref.vmudo && fuente() === 'grab') desbloquear();
  if (st && !st.pausa) { callar(); frase(st.hecha === st.k ? st.k + 1 : st.k, st.n); }
};
const VELS = [.9, 1, 1.15, 1.3];
const velTxt = x => `${String(x).replace('.', ',')}x`;
const cambiarVel = () => {
  const i = VELS.indexOf(vel()); E.pref.vvel = VELS[(i + 1) % VELS.length]; E.savePref();
  const b = st && st.el.querySelector('[data-v=vel]'); if (b) b.textContent = velTxt(vel());
  /* con la voz grabada cambia al instante; entre frases, la siguiente ya sale a la nueva velocidad */
  if (fuente() === 'grab') { if (grab.el) { try { grab.el.playbackRate = vel(); } catch (err) { /* nada */ } } return; }
  if (st && !st.pausa) { callar(); frase(st.k, st.n); }
};
const reproducir = async (lista, modo, vi = 0) => {
  if (!lista.length) return;
  /* iPhone y Safari solo dejan sonar si el primer sonido sale del mismo toque: se "despierta" la voz aquí */
  const f0 = fuente();
  if (f0 === 'grab') desbloquear();
  else if (f0 === 'nav') { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (err) { /* nada */ } }
  if (st) cerrar();
  if (E.presentar && $('.pres')) $('.pres [data-p=exit]') && $('.pres [data-p=exit]').click();
  if (E.side && E.side.abierto()) E.side.close();
  document.querySelectorAll('.tour').forEach(t => t.remove());
  limpiar();
  const el = document.createElement('div'); el.className = 'vd';
  el.innerHTML = `<div class="vd-shield" aria-hidden="true"></div><div class="pres-ring off"></div><div class="vd-cover" hidden></div><div class="vd-flash" aria-hidden="true"></div>
    <div class="vd-card" role="region" aria-label="Video de Jobbott" aria-roledescription="reproductor">
      <div class="vd-av">${robot()}</div>
      <div class="vd-main">
        <p class="vd-k"><span class="vd-num"></span><b class="vd-tit"></b><span class="vd-parte"></span><span class="vd-pl">En pausa · puedes tocar la pantalla</span></p>
        <p class="vd-sub" id="vd-sub"></p>
      </div>
      <div class="vd-ctl">
          <button type="button" class="vd-b vd-pp" data-v="toggle" aria-label="Pausar" title="Pausar (espacio)">${svg(IC.pausa, 20, 2.4)}</button>
          <button type="button" class="vd-b" data-v="prev" aria-label="Parte anterior" title="Parte anterior (←)">${svg(IC.ant, 18)}</button>
          <button type="button" class="vd-b" data-v="next" aria-label="Parte siguiente" title="Parte siguiente (→)">${svg(IC.sig, 18)}</button>
          <div class="vd-bar" aria-hidden="true"></div>
          <button type="button" class="vd-b vd-vel" data-v="vel" title="Velocidad de la voz" aria-label="Cambiar la velocidad">${velTxt(vel())}</button>
          <button type="button" class="vd-b ${E.pref.vmudo ? 'off' : ''}" data-v="mute" aria-label="${E.pref.vmudo ? 'Poner la voz' : 'Quitar la voz'}" title="Voz (M)">${svg(E.pref.vmudo ? IC.mudo : IC.voz, 19)}</button>
          <button type="button" class="vd-b" data-v="lista" aria-label="Todos los videos" title="Todos los videos">${svg(IC.lista, 19)}</button>
      </div>
      <button type="button" class="vd-x" data-v="exit" aria-label="Cerrar el video" title="Cerrar (Esc)">×</button>
    </div>`;
  document.body.append(el);
  document.body.classList.add('presentando', 'videando');
  st = { el, lista, modo, vi, i: 0, k: 0, n: 0, raf: 0, frases: [], boca: 0, pausa: false, habla: false, de: document.activeElement, rol: E.rol() !== 'gerente' ? (E.pref.rol || '') : undefined };
  if (st.rol !== undefined) { E.pref.rol = 'gerente'; E.nav(); }
  el.addEventListener('click', e => {
    if (e.target.classList.contains('vd-shield')) return pausar(!st.pausa);
    const b = e.target.closest('[data-v]'); if (!b) return;
    const a = b.dataset.v;
    if (a === 'toggle') pausar(!st.pausa);
    else if (a === 'next') ir(1);
    else if (a === 'prev') ir(-1);
    else if (a === 'mute') mudo();
    else if (a === 'vel') cambiarVel();
    else if (a === 'otra') { st.pausa = false; el.classList.remove('pausa'); escena(0); }
    else if (a === 'sigvid') { const v = VID[VID.indexOf(st.lista[st.vi]) + 1]; if (v) reproducir([v], 'uno'); }
    else if (a === 'lista') { cerrar(); hub(); }
    else cerrar();
  });
  addEventListener('keydown', tecla, true);
  document.addEventListener('visibilitychange', oculto);
  if (f0 !== 'grab') await esperarVoces();
  if (!st || st.el !== el) return;
  animar();
  escena(0);
};
E.videos = {
  ver: id => { const v = porId(id); if (v) reproducir([v], 'uno'); },
  todo: (todos = false) => reproducir(todos ? VID.slice() : visibles(), 'todo'),
  activo: () => !!st,
  estado: () => st && { id: st.lista[st.vi].id, vi: st.vi, i: st.i, k: st.k, hecha: st.hecha, n: partes().length, target: !!st.target, cover: st.cover, pausa: st.pausa, sub: st.el.querySelector('.vd-sub').textContent.trim() },
  lista: VID,
  /* todas las frases que dice Jobbott, con su huella (sirve para grabar la voz) */
  frases: () => { const fs = new Set([PRUEBA, FIN_TODO]); VID.forEach(v => { frasesDe(v).forEach(t => fs.add(t)); trozos(FIN_TODO).forEach(t => fs.add(t)); }); return [...fs].flatMap(t => trozos(t)).filter((t, i, a) => a.indexOf(t) === i).map(t => ({ k: clave(t), t })); },
  voz: () => ({ fuente: fuente(), grabadas: Object.keys(GRAB).length, fallas: grab.fallas, bloq: grab.bloq, src: grab.el ? grab.el.getAttribute('src') : null, t: grab.el ? grab.el.currentTime : 0, paused: grab.el ? grab.el.paused : null, rate: grab.el ? grab.el.playbackRate : null })
};

/* ---------- la lista de videos ---------- */
function hubAbierto() { return !!$('#modal-root .vd-hub'); }
function pintarVoces() {
  const s = $('#vd-v'), box = $('.vd-voz'); if (!s || !box) return;
  const v = vozActual(), f = fuente(), nav = voz.lista.length ? voz.lista.map(x => `<option value="${esc(x.voiceURI)}" ${f === 'nav' && v && x.voiceURI === v.voiceURI ? 'selected' : ''}>${esc(nombreVoz(x))}</option>`).join('') : '';
  s.innerHTML = hayGrabadas ? `<option value="grab" ${f !== 'nav' ? 'selected' : ''}>Jobbott · voz grabada (recomendada)</option>${nav ? `<optgroup label="Voces de este navegador">${nav}</optgroup>` : ''}` : nav || '<option value="">Sin voz en español</option>';
  s.disabled = !hayGrabadas && !voz.lista.length;
  box.querySelector('#vd-probar').disabled = s.disabled;
  const nat = voz.lista.some(x => /natural|online|neural|premium|enhanced/i.test(x.name));
  const tip = box.parentElement.querySelector('.vd-tip');
  if (tip) tip.innerHTML = f === 'grab' || (hayGrabadas && E.pref.vmudo) ? '<b>La voz de Jobbott ya viene grabada:</b> suena igual en el computador, la tablet y el celular, sin instalar nada. Si no la oyes, sube el volumen del equipo.'
    : !voz.ok || !voz.lista.length ? '<b>Este navegador no trae voz en español.</b> Ábrelo en Google Chrome o en Microsoft Edge para oír a Jobbott. Mientras tanto, los videos salen con subtítulos.'
    : nat ? 'Las voces que dicen <b>Natural</b> u <b>Online</b> son las que suenan más humanas.'
    : 'Consejo: en <b>Microsoft Edge</b> hay voces naturales de Colombia, como Salomé y Gonzalo, que suenan casi humanas.';
}
const hub = () => {
  limpiar();
  const vs = visibles(), vistos = vs.filter(v => (E.pref.vv || {})[v.id]).length, total = vs.reduce((a, v) => a + dur(v), 0);
  E.modal({
    title: 'Videos de Jobbott', ok: '', wide: true, guard: false,
    body: `<div class="vd-hub"><div class="vd-hh"><div class="vd-hbot">${robot('saluda')}</div><div class="vd-ht"><p class="eyebrow">Jobbott te explica</p><h3>Un video con voz para cada área</h3><p>Dale play y Jobbott presenta solo: habla, abre la pantalla real y resalta cada parte. Puedes pausar cuando quieras y seguir donde ibas.</p>
      <div class="vd-hacts"><button type="button" class="btn pri" data-act="vd-todo">${PLAYF}<span>Ver todo seguido · ${vs.length} videos · ${Math.round(total / 60)} min</span></button><span class="vd-cnt">${vistos ? `Has visto ${vistos} de ${vs.length}` : 'Ninguno visto todavía'}</span></div></div></div>
      <div class="vd-voz"><label class="fld" for="vd-v"><span>Voz de Jobbott</span><select id="vd-v"></select></label><label class="fld" for="vd-vel"><span>Velocidad</span><select id="vd-vel">${VELS.map(x => `<option value="${x}" ${x === vel() ? 'selected' : ''}>${x === 1 ? 'Normal' : x < 1 ? 'Más despacio' : x < 1.2 ? 'Un poco más rápido' : 'Rápido'}</option>`).join('')}</select></label><button type="button" class="btn" id="vd-probar">${svg(IC.voz, 17)}<span>Probar la voz</span></button></div>
      <p class="note vd-tip"></p>
      <ol class="vd-g">${vs.map((v, i) => { const g = E.meta[v.m] ? E.meta[v.m].g : 'inf', ok = (E.pref.vv || {})[v.id]; return `<li><button type="button" class="vd-c g-${v.id === 'bienvenida' || v.id === 'ia' ? 'inf' : g}" data-act="vd-ver" data-id="${v.id}"><span class="vd-th">${v.id === 'bienvenida' || v.id === 'ia' ? E.bot(30) : E.icon(v.m, 26)}<i class="vd-thp" aria-hidden="true">${PLAYF}</i></span><span class="vd-ct"><small>${String(i + 1).padStart(2, '0')} · ${durTxt(dur(v))}${ok ? ' · <b class="vd-ok">Visto</b>' : ''}</small><b>${esc(v.t)}</b><span>${esc(v.d)}</span></span></button></li>`; }).join('')}</ol></div>`,
    onOpen: f => {
      pintarVoces();
      f.querySelector('#vd-v').addEventListener('change', e => { const x = e.target.value; if (x === 'grab') E.pref.vfuente = 'grab'; else { E.pref.vfuente = 'nav'; E.pref.voz = x; } E.savePref(); pintarVoces(); });
      f.querySelector('#vd-vel').addEventListener('change', e => { E.pref.vvel = +e.target.value; E.savePref(); });
      if (hayGrabadas) traer(clave(PRUEBA)).catch(() => {});
      f.querySelector('#vd-probar').addEventListener('click', () => {
        if (hayGrab(PRUEBA) && E.pref.vfuente !== 'nav') {
          try { speechSynthesis.cancel(); } catch (err) { /* nada */ }
          const k = clave(PRUEBA), a = audio(), suena = url => { a.onended = null; a.onerror = null; a.src = url; try { a.playbackRate = vel(); } catch (err) { /* nada */ } const p = a.play(); if (p && p.catch) p.catch(() => {}); };
          if (grab.url[k]) suena(grab.url[k]); else { desbloquear(); traer(k).then(suena, () => {}); }
          return;
        }
        const v = vozActual(); if (!v) return;
        try { if (grab.el) grab.el.pause(); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(hablado(PRUEBA)); u.voice = v; u.lang = v.lang; u.rate = vel(); u.pitch = 1.04; speechSynthesis.speak(u); } catch (err) { /* nada */ }
      });
    }
  });
};
E.acts['vd-lista'] = () => hub();
E.acts['vd-todo'] = () => E.videos.todo();
E.acts['vd-ver'] = b => E.videos.ver(b.dataset.id);

/* ---------- dónde se encuentran los videos ---------- */
/* en cada área, junto a sus botones; y en el inicio, debajo de las preguntas */
E.hooks.push(id => {
  if (st) return;
  const v = porId(id);
  const acts = document.querySelector('#view .mhead .acts');
  if (v && acts && !acts.querySelector('.vd-hb')) acts.insertAdjacentHTML('beforeend', `<button type="button" class="btn vd-hb" data-act="vd-ver" data-id="${id}" title="Jobbott explica ${esc(v.t)} con voz">${PLAYF}<span>Ver video</span><small>${durTxt(dur(v))}</small></button>`);
  const ask = id === 'inicio' && document.querySelector('#view .hero .askc');
  if (ask && !document.querySelector('#view .vd-hcta')) ask.insertAdjacentHTML('afterend', `<button type="button" class="vd-hcta" data-act="vd-lista"><span class="vd-hci">${E.bot(22)}</span><span><b>Videos con voz</b><small>Jobbott te explica cada área, solo</small></span>${PLAYF}</button>`);
});
const sx = $('.side-x');
if (sx) {
  const sp = sx.querySelector('#side-pres');
  (sp || sx.firstElementChild || sx).insertAdjacentHTML(sp ? 'afterend' : 'beforebegin', `<button type="button" class="btn" id="side-vd" style="margin-bottom:8px">${PLAYF}<span class="bt">Videos con voz</span></button>`);
  sx.querySelector('#side-vd').addEventListener('click', () => { E.side.close(); hub(); });
}
/* las voces se cargan tarde en algunos navegadores: se piden desde ya */
if (voz.ok) setTimeout(cargar, 400);
}
