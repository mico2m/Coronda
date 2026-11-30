// Ventana de compra de la Carpintería: se abre al elegir "Encargar un mueble" en la charla con Claude.
// Muestra todo lo que vende; cada clic en un mueble suma uno al pedido (− para sacar). Abajo, cuánto sale en recursos
// (y si te alcanza) y el botón Comprar. Comprar manda todo junto (cada tipo de mueble es un pedido con su cantidad).
//
//   const r = await abrirCompra({ catalogo, tengo, maxCantidad, maxTipos, iconos, comprar })
//     catalogo   [{ id, nombre, icono, costo: { madera: 8 }, tiempo_min }]
//     tengo(id)  cuánto tenés de un recurso (madera…)
//     maxCantidad  tope por mueble (data/tables/tienda.json > max_cantidad)
//     maxTipos   cuántos tipos de mueble entran (pedidos que te quedan; null = sin tope)
//     iconos     { madera: 'assets/icons/madera.svg' }   (íconos de los recursos)
//     comprar(items)  -> Promise<texto>  [{ m: id, q }]; tira un Error si no se pudo
//   r = { comprado: true, texto } · { comprado: false } (canceló)
// Los textos del catálogo se ponen con textContent (nunca HTML).

const CSS = `
.tc-fondo { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(0, 0, 0, .45); }
.tc { width: min(760px, 94vw); max-height: 88vh; display: flex; flex-direction: column; color: var(--ui-texto); font: 14px/1.35 var(--font-body, system-ui, sans-serif);
  background: linear-gradient(180deg, var(--ui-fondo-a), var(--ui-fondo-b)); border: var(--ui-grosor, 3px) solid var(--ui-borde); border-radius: var(--ui-radio, 14px);
  box-shadow: var(--ui-marco, 0 18px 50px rgba(0, 0, 0, .6)); } /* bordes y marco: los de toda la UI (Studio > HUD > Bordes) */
.tc-cab { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid color-mix(in srgb, var(--ui-borde) 50%, transparent); }
.tc-cab h2 { margin: 0; flex: 1; font: 700 18px var(--wow-serif, Georgia, serif); color: var(--ui-acento); text-shadow: 0 1px 0 #000; }
.tc-x { background: none; border: 0; color: var(--ui-acento); font-size: 22px; cursor: pointer; line-height: 1; }
.tc-cuerpo { display: grid; grid-template-columns: 1fr 250px; gap: 0; min-height: 0; flex: 1; }
.tc-items { overflow: auto; padding: 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; align-content: start; }
.tc-item { position: relative; display: grid; justify-items: center; gap: 4px; padding: 10px 8px 9px; border-radius: calc(var(--ui-radio, 14px) * 0.7); cursor: pointer; text-align: center;
  background: color-mix(in srgb, var(--ui-fondo-b) 55%, transparent); border: var(--ui-grosor, 2px) solid color-mix(in srgb, var(--ui-borde) 55%, transparent); color: var(--ui-texto); font: inherit; }
.tc-item:hover, .tc-item:focus-visible { border-color: var(--ui-acento); background: color-mix(in srgb, var(--ui-fondo-a) 70%, transparent); outline: none; }
.tc-item img { width: 46px; height: 46px; object-fit: contain; image-rendering: pixelated; }
.tc-item .tc-ico-txt { font-size: 34px; line-height: 46px; }
.tc-item b { font-size: 14px; } .tc-item small { color: var(--ui-texto-suave); font-size: 12px; }
.tc-item.lleno { opacity: .5; cursor: not-allowed; }
.tc-n { position: absolute; top: 6px; right: 6px; min-width: 24px; height: 24px; padding: 0 6px; border-radius: 99px; display: grid; place-items: center;
  background: var(--ui-acento); color: var(--ui-boton-b); font-weight: 800; font-size: 13px; box-shadow: 0 0 0 2px var(--ui-borde-oscuro); }
.tc-menos { position: absolute; top: 6px; left: 6px; width: 24px; height: 24px; border-radius: 50%; border: 0; background: rgba(0, 0, 0, .55); color: var(--ui-texto); font-weight: 800; cursor: pointer; }
.tc-menos:hover { background: #b33; }
.tc-n[hidden], .tc-menos[hidden] { display: none; }
.tc-lado { border-left: 1px solid color-mix(in srgb, var(--ui-borde) 50%, transparent); padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.tc-lado h3 { margin: 0; font: 700 14px var(--wow-serif, Georgia, serif); color: var(--ui-acento); }
.tc-lista { flex: 1; overflow: auto; display: grid; gap: 4px; align-content: start; font-size: 13px; }
.tc-lista div { display: flex; justify-content: space-between; gap: 6px; } .tc-lista .tc-vacio { color: var(--ui-texto-suave); }
.tc-total { border-top: 1px solid color-mix(in srgb, var(--ui-borde) 50%, transparent); padding-top: 8px; display: grid; gap: 4px; font-size: 13px; }
.tc-rec { display: flex; align-items: center; gap: 6px; } .tc-rec img { width: 20px; height: 20px; } .tc-rec b { margin-left: auto; }
.tc-rec.falta b { color: var(--ui-peligro); } .tc-rec.ok b { color: var(--ui-exito); }
.tc-aviso { color: var(--ui-peligro); font-size: 12px; min-height: 16px; }
.tc-botones { display: flex; gap: 8px; }
.tc-botones button { flex: 1; padding: 9px 10px; border-radius: calc(var(--ui-radio, 14px) * 0.7); font: 700 14px var(--font-body, system-ui); cursor: pointer; border: var(--ui-grosor, 2px) solid var(--ui-borde); }
.tc-comprar { background: linear-gradient(180deg, var(--ui-acento), var(--ui-borde)); color: var(--ui-boton-b); }
.tc-comprar:disabled { opacity: .45; cursor: not-allowed; }
.tc-cancelar { background: rgba(0, 0, 0, .35); color: var(--ui-texto); }
@media (max-width: 620px) { .tc-cuerpo { grid-template-columns: 1fr; } .tc-lado { border-left: 0; border-top: 1px solid color-mix(in srgb, var(--ui-borde) 50%, transparent); } .tc-items { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); } }
`;

const ICONO_RE = /^assets\/[\w/.-]+\.(svg|png|webp)$/i;
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function icono(src, alt = '') {
  if (src && ICONO_RE.test(src)) { const i = document.createElement('img'); i.src = src; i.alt = alt; return i; }
  return el('span', 'tc-ico-txt', '📦');
}

export function abrirCompra({ catalogo = [], tengo = () => 0, maxCantidad = 20, maxTipos = null, iconos = {}, comprar }) {
  if (!document.getElementById('tc-css')) { const st = document.createElement('style'); st.id = 'tc-css'; st.textContent = CSS; document.head.append(st); }
  return new Promise((resolve) => {
    const carrito = new Map(); // id -> cantidad
    const fondo = el('div', 'tc-fondo');
    const caja = el('div', 'tc'); caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Encargar muebles');
    const cab = el('div', 'tc-cab'); const x = el('button', 'tc-x', '×'); x.type = 'button'; x.title = 'Cerrar (Esc)';
    cab.append(el('h2', null, '🪚 Carpintería · Encargar muebles'), x);
    const items = el('div', 'tc-items');
    const lado = el('div', 'tc-lado');
    const lista = el('div', 'tc-lista'); const total = el('div', 'tc-total'); const aviso = el('div', 'tc-aviso');
    const botones = el('div', 'tc-botones');
    const bCancel = el('button', 'tc-cancelar', 'Cancelar'); bCancel.type = 'button';
    const bComprar = el('button', 'tc-comprar', 'Comprar'); bComprar.type = 'button';
    botones.append(bCancel, bComprar);
    lado.append(el('h3', null, 'Tu pedido'), lista, total, aviso, botones);
    const cuerpo = el('div', 'tc-cuerpo'); cuerpo.append(items, lado);
    caja.append(cab, cuerpo); fondo.append(caja); document.body.append(fondo);

    const costoTotal = () => {
      const c = {};
      for (const [id, q] of carrito) for (const [k, v] of Object.entries(catalogo.find((m) => m.id === id)?.costo ?? {})) c[k] = (c[k] ?? 0) + v * q;
      return c;
    };
    const tarjetas = new Map();
    for (const m of catalogo) {
      const b = el('button', 'tc-item'); b.type = 'button';
      b.title = 'Clic: sumar uno · clic derecho: sacar uno';
      const costo = Object.entries(m.costo ?? {}).map(([k, v]) => `${v} ${k}`).join(' + ');
      b.append(icono(m.icono, m.nombre), el('b', null, m.nombre), el('small', null, `${costo} · ${m.tiempo_min ?? '?'} min c/u`));
      const n = el('span', 'tc-n'); n.hidden = true;
      const menos = el('button', 'tc-menos', '−'); menos.type = 'button'; menos.hidden = true; menos.title = 'Sacar uno';
      b.append(n, menos);
      b.addEventListener('click', (e) => { if (e.target === menos) return; sumar(m.id, 1); });
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); sumar(m.id, -1); });
      menos.addEventListener('click', (e) => { e.stopPropagation(); sumar(m.id, -1); });
      items.append(b);
      tarjetas.set(m.id, { b, n, menos });
    }

    function sumar(id, d) {
      const q = (carrito.get(id) ?? 0) + d;
      if (d > 0 && !carrito.has(id) && maxTipos != null && carrito.size >= maxTipos) { aviso.textContent = maxTipos ? `Podés encargar ${maxTipos} tipo${maxTipos > 1 ? 's' : ''} de mueble más (cada uno es un pedido).` : 'Ya tenés el máximo de pedidos: retirá alguno primero.'; return; }
      if (q > maxCantidad) { aviso.textContent = `Hasta ${maxCantidad} de cada mueble por pedido.`; return; }
      if (q <= 0) carrito.delete(id); else carrito.set(id, q);
      aviso.textContent = '';
      dibujar();
    }
    function dibujar() {
      for (const [id, t] of tarjetas) {
        const q = carrito.get(id) ?? 0;
        t.n.hidden = !q; t.n.textContent = String(q); t.menos.hidden = !q;
        t.b.classList.toggle('lleno', !q && maxTipos != null && carrito.size >= maxTipos);
      }
      lista.replaceChildren();
      if (!carrito.size) lista.append(el('div', 'tc-vacio', 'Tocá un mueble para sumarlo.'));
      for (const [id, q] of carrito) { const m = catalogo.find((x) => x.id === id); const d = el('div'); d.append(el('span', null, `${q} × ${m?.nombre ?? id}`), el('span', null, `${Math.round((m?.tiempo_min ?? 0) * q)} min`)); lista.append(d); }
      total.replaceChildren(el('div', null, 'Te sale:'));
      const c = costoTotal();
      let alcanza = true;
      for (const [k, v] of Object.entries(c)) {
        const t = tengo(k), ok = t >= v; if (!ok) alcanza = false;
        const r = el('div', `tc-rec ${ok ? 'ok' : 'falta'}`);
        r.append(iconos[k] && ICONO_RE.test(iconos[k]) ? icono(iconos[k], k) : el('span', null, '•'), el('span', null, `${v} de ${k}`), el('b', null, `tenés ${t}`));
        total.append(r);
      }
      if (!Object.keys(c).length) total.append(el('div', 'tc-vacio', '—'));
      bComprar.disabled = !carrito.size || !alcanza;
      bComprar.textContent = carrito.size && !alcanza ? 'No te alcanza' : 'Comprar';
    }

    function cerrar(r) {
      removeEventListener('keydown', teclas, true);
      fondo.remove();
      resolve(r);
    }
    // Mientras está abierta, las teclas son de la ventana (que E o Espacio no avancen la charla de atrás)
    function teclas(e) {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); cerrar({ comprado: false }); }
      if (e.key === 'Enter' && !bComprar.disabled && document.activeElement !== bCancel) { e.preventDefault(); bComprar.click(); }
    }
    addEventListener('keydown', teclas, true);
    for (const t of ['pointerdown', 'pointerup', 'click', 'wheel']) fondo.addEventListener(t, (e) => e.stopPropagation());
    fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar({ comprado: false }); });
    x.onclick = bCancel.onclick = () => cerrar({ comprado: false });
    bComprar.onclick = async () => {
      if (bComprar.disabled) return;
      bComprar.disabled = true; bComprar.textContent = 'Comprando…';
      try {
        const texto = await comprar([...carrito].map(([m, q]) => ({ m, q })));
        cerrar({ comprado: true, texto });
      } catch (e) {
        aviso.textContent = e?.message || 'No se pudo comprar.';
        dibujar();
      }
    };
    dibujar();
    setTimeout(() => items.querySelector('.tc-item')?.focus(), 0);
  });
}
