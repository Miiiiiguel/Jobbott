/* Jobbott: mensajes listos para WhatsApp. El resumen del día para el dueño, el cobro a un cliente y el estado de un pedido */
{
const E = ERP, sv = E.sv, esc = E.esc, money = E.money;
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
const WA = 'M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9.5c.3 2 1.8 3.8 4 4.6l1.2-1.1 2 .8c-.3 1.3-1.4 2-2.7 1.8C10.8 15 8.8 13 8.2 10.4 8 9.1 8.8 8 10 7.8l.8 2z';
E.waIcon = (s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${WA}"/></svg>`;
const corta = f => E.flong(f).replace(/ de \d{4}$/, '');
/* un celular colombiano (3xx xxx xxxx) se puede abrir directo; si no, WhatsApp deja escoger el chat */
const celular = tel => { const d = String(tel || '').replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, ''); return /^3\d{9}$/.test(d) ? '57' + d : ''; };
const md = t => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>').replace(/\n/g, '<br>');

/* la ventana: vista previa como en el chat, el texto editable, copiar y abrir WhatsApp */
E.wa = (titulo, para, texto, tel) => {
  const num = celular(tel);
  E.modal({
    title: titulo, ok: 'Copiar mensaje', wide: true, guard: false,
    body: `<div class="wa">
      <div class="wa-chat" aria-hidden="true"><div class="wa-top"><span class="wa-av">${esc((para || '?').trim().charAt(0).toUpperCase())}</span><div><b>${esc(para)}</b><small>${num ? '+' + num.replace(/^57(\d{3})(\d{3})(\d{4})$/, '57 $1 $2 $3') : 'escoges el chat al abrir WhatsApp'}</small></div></div>
        <div class="wa-fondo"><div class="wa-bub"><div id="wa-prev"></div><small class="wa-h">${E.hora ? esc(E.hora()) : ''} ✓✓</small></div></div></div>
      <div class="wa-ed">${E.fld('wa-t', 'El mensaje: puedes cambiar lo que quieras', `<textarea id="wa-t" class="inp" rows="13" spellcheck="true"></textarea>`)}
        <p class="note">Lo que va entre *asteriscos* sale en negrita en WhatsApp.</p>
        <a class="btn wa-go" id="wa-go" target="_blank" rel="noopener">${E.waIcon(18)}Abrir en WhatsApp</a></div></div>`,
    onOpen: form => {
      const t = form.querySelector('#wa-t'), pv = form.querySelector('#wa-prev'), go = form.querySelector('#wa-go');
      const pinta = () => { pv.innerHTML = md(t.value); go.href = `https://wa.me/${num}?text=${encodeURIComponent(t.value)}`; };
      t.value = texto; pinta(); t.addEventListener('input', pinta);
      /* que se lea desde el principio; en el celular no se abre el teclado solo */
      setTimeout(() => { t.setSelectionRange(0, 0); t.scrollTop = 0; const bd = form.closest('.dlg'); bd.querySelectorAll('.wa-fondo, form, .body').forEach(x => { x.scrollTop = 0; }); if (matchMedia('(pointer: coarse)').matches) t.blur(); }, 90);
    },
    onOk: form => {
      const b = form.querySelector('button[type=submit]'), txt = form.querySelector('#wa-t').value;
      const listo = ok => { if (!b) return; const o = b.textContent; b.textContent = ok ? '¡Copiado!' : 'No se pudo copiar'; setTimeout(() => { b.textContent = o; }, 1800); };
      (E.copiar ? E.copiar(txt) : navigator.clipboard.writeText(txt)).then(() => { listo(true); if (E.aviso) E.aviso('Mensaje copiado. Pégalo en el chat de WhatsApp.'); }).catch(() => listo(false));
      return false;
    }
  });
};

/* ---------- 1. el resumen del día para el dueño ---------- */
E.wa.resumenTxt = () => {
  const s = E.S, hoy = E.today(), st = sv.stats(), act = s.lotes.filter(l => !l.fin);
  const finHoy = sum(s.lotes.filter(l => l.fin === hoy), l => l.pares);
  const vendido = sum(s.ventas.filter(v => v.f === hoy), v => v.total), recaudo = sum(s.abonos.filter(a => a.f === hoy && a.tipo === 'cxc'), a => a.valor);
  const cov = sv.cobertura(), peds = s.pedidos.filter(p => p.estado === 'abierto').sort((a, b) => a.entrega.localeCompare(b.entrega));
  const al = E.alertas ? E.alertas() : [];
  let q = null; try { q = sv.quincena(); } catch (err) { /* sin proyección */ }
  const meta = E.ritmo ? Math.ceil(E.ritmo() / 12) * 12 + 12 : 0;
  const L = [`*${E.S.cfg.empresa} · resumen de Jobbott*`, `_${E.flong(hoy).replace(/^./, c => c.toUpperCase())}_`, '',
    '🏭 *Producción*',
    `• ${finHoy} pares terminados hoy${meta ? ` (meta ${meta})` : ''}`,
    `• ${act.length} curvas en proceso, ${E.int(sum(act, l => l.pares))} pares`,
    `• ${E.int(st.ptPares)} pares en bodega listos para vender`, '',
    '💰 *Dinero*',
    `• Vendido hoy: ${money(vendido)}`,
    ...(recaudo ? [`• Recaudado hoy: ${money(recaudo)}`] : []),
    `• En cajas y bancos: ${money(st.caja + st.bancos)}`,
    `• Por cobrar: ${money(st.cxc)}${st.vencCxc ? ` (vencido ${money(st.vencCxc)})` : ', nada vencido'}`];
  if (q) L.push(`• Quincena del ${E.fdate(q.pago)}: ${q.ok ? `alcanza, sobran ${money(q.saldo)}` : `*no alcanza*, faltan ${money(-q.saldo)}`}`);
  if (peds.length) { L.push('', '📦 *Pedidos de clientes*'); peds.slice(0, 5).forEach(p => { const c = cov[p.id] || { listo: 0, pend: 1 }; L.push(`• ${p.id} ${(sv.ter(p.cli) || {}).nombre || ''}: ${c.listo >= c.pend ? 'listo para despachar' : `${Math.round(c.listo / Math.max(1, c.pend) * 100)}% listo`}, entrega ${E.fdate(p.entrega)}`); }); }
  if (al.length) { L.push('', `⚠️ *Para atender (${al.length})*`); al.slice(0, 4).forEach(a => L.push(`• ${a[2]}`)); }
  const h = E.hallazgos ? E.hallazgos()[0] : null;
  if (h) L.push('', `💡 *Jobbott notó:* ${h.t}. ${h.d}`);
  return L.join('\n');
};
E.wa.resumen = () => E.wa('Resumen del día por WhatsApp', 'Dueño o socios', E.wa.resumenTxt(), '');

/* ---------- 2. recordar a un cliente lo que debe ---------- */
E.wa.cobro = cli => {
  const s = E.S, t = sv.ter(cli); if (!t) return;
  const hoy = E.today(), docs = s.ventas.filter(v => v.cli === cli && v.saldo > 0).sort((a, b) => a.venc.localeCompare(b.venc));
  const total = sum(docs, d => d.saldo), venc = docs.filter(d => d.venc < hoy), bco = s.bancos[0];
  const L = [`Hola, *${t.nombre}*. Le saludamos de ${E.S.cfg.empresa} 👋`, ''];
  if (!docs.length) L.push('Le confirmamos que su cuenta está al día. ¡Muchas gracias por su pago puntual!');
  else {
    L.push(venc.length ? `Le recordamos con cariño que tiene ${venc.length === 1 ? 'una factura vencida' : `${venc.length} facturas vencidas`}. Este es su estado de cuenta:` : 'Le compartimos su estado de cuenta:', '');
    docs.forEach(d => { const x = E.diff(d.venc, hoy); L.push(`• *${d.id}* del ${E.fdate(d.f)}: ${money(d.saldo)} — ${x > 0 ? `vencida hace ${x} día${x === 1 ? '' : 's'}` : x === 0 ? 'vence hoy' : `vence el ${E.fdate(d.venc)}`}`); });
    L.push('', `*Total: ${money(total)}*`);
    if (bco) L.push('', `Puede consignar en ${bco.banco}, cuenta de ${String(bco.tipo || '').toLowerCase()} terminada en ${String(bco.numero).replace(/\D/g, '').slice(-4)}, a nombre de ${E.S.cfg.empresa}. Al pagar, envíenos el comprobante por aquí.`);
  }
  L.push('', '¡Gracias por confiar en nosotros!');
  E.wa(`Cobrar a ${t.nombre} por WhatsApp`, t.nombre, L.join('\n'), t.tel);
};

/* ---------- 3. contarle al cliente cómo va su pedido ---------- */
E.wa.pedido = id => {
  const p = sv.pedido(id); if (!p) return;
  const t = sv.ter(p.cli) || {}, cov = p.estado === 'abierto' ? sv.cobertura()[p.id] : null, ent = sum(p.items, i => i.ent || 0);
  const L = [`Hola, *${t.nombre || ''}*. Le escribimos de ${E.S.cfg.empresa} para contarle cómo va su pedido *${p.id}* 👟`, ''];
  if (!cov) L.push(ent ? `Su pedido ya fue entregado: ${ent} pares. ¡Gracias por su compra!` : 'Este pedido quedó cerrado.');
  else {
    const prom = cov.falta + cov.prod > 0 ? sv.promesa(cov.falta + cov.prod, p.id) : null;
    if (cov.listo >= cov.pend) L.push(`✅ Los *${cov.pend} pares* están listos en bodega. Podemos despacharlo ${p.suc ? `a ${p.suc} ` : ''}cuando usted nos diga.`);
    else {
      L.push(`✅ Listos en bodega: *${cov.listo}* de ${cov.pend} pares`);
      if (cov.prod) L.push(`🛠️ En producción: *${cov.prod}* pares`);
      if (cov.falta) L.push(`⏳ Por fabricar: *${cov.falta}* pares`);
      L.push('', `📅 Fecha de entrega acordada: *${corta(p.entrega)}*`);
      if (prom) L.push(prom.fecha <= p.entrega ? 'Vamos a tiempo para cumplirle.' : `Para cumplirle con calidad, calculamos tenerlo completo el ${corta(prom.fecha)}. Si lo necesita antes, podemos enviarle primero lo que ya está listo.`);
    }
  }
  L.push('', 'Cualquier inquietud, con gusto le atendemos por aquí.');
  E.wa(`Contarle a ${t.nombre || 'el cliente'} cómo va ${p.id}`, t.nombre || '', L.join('\n'), t.tel);
};

E.acts['wa-resumen'] = () => E.wa.resumen();
E.acts['wa-cobro'] = b => E.wa.cobro(b.dataset.cli);
E.acts['wa-pedido'] = b => E.wa.pedido(b.dataset.id);

/* botones de WhatsApp donde hacen falta: en la cartera por cobrar, en el estado de cuenta y en el pedido */
const btn = (act, data, label, aria) => `<button type="button" class="btn sm wa-b" data-act="${act}" ${data} ${aria ? `aria-label="${esc(aria)}" title="${esc(aria)}"` : ''}>${E.waIcon(16)}${label ? `<span>${esc(label)}</span>` : ''}</button>`;
E.hooks.push(id => {
  if (id !== 'cuadres' || E.ui.cua === 'cxp') return;
  document.querySelectorAll('#view button[data-act="abono"]').forEach(b => {
    const v = E.S.ventas.find(x => x.id === b.dataset.id); if (!v || b.previousElementSibling) return;
    const t = sv.ter(v.cli) || {};
    b.insertAdjacentHTML('beforebegin', btn('wa-cobro', `data-cli="${esc(v.cli)}"`, '', `Recordarle a ${t.nombre || 'el cliente'} por WhatsApp`));
    b.parentElement.classList.add('wa-cel');
  });
});
/* los visores se abren como ventanas: se miran cuando aparecen */
new MutationObserver(() => {
  document.querySelectorAll('#modal-root .dlg:not([data-wa])').forEach(d => {
    d.dataset.wa = '1';
    const tit = d.getAttribute('aria-label') || '';
    let m = tit.match(/^Pedido (PD-\d+)/);
    if (m) {
      const acts = d.querySelector('.doc .acts') || d.querySelector('.doc');
      if (acts) acts.insertAdjacentHTML(acts.classList.contains('acts') ? 'afterbegin' : 'beforeend', btn('wa-pedido', `data-id="${m[1]}"`, 'Contarle al cliente', `Contarle al cliente cómo va ${m[1]} por WhatsApp`));
      return;
    }
    if (tit === 'Estado de cuenta') {
      const h4 = d.querySelector('.doc header h4'), t = h4 && E.S.terceros.find(x => x.nombre === h4.textContent.trim() && x.tipo === 'cliente');
      if (t) d.querySelector('.doc header').insertAdjacentHTML('afterend', `<div class="acts" style="justify-content:flex-end">${btn('wa-cobro', `data-cli="${esc(t.id)}"`, 'Enviar estado de cuenta por WhatsApp')}</div>`);
    }
  });
}).observe(document.querySelector('#modal-root'), { childList: true });
}
