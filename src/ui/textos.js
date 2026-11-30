// Textos de la UI cambiados desde el Studio (data/tables/textos.json: { "textos": { "texto original": "texto nuevo" } }).
// Cualquier texto del HUD, ventanas, botones y avisos que coincida EXACTO con un original se muestra con el nuevo, también
// los que aparecen después (un MutationObserver los va cambiando). Lo que tiene partes que cambian (un nombre, un número)
// solo coincide si es igual letra por letra.
// Studio > 🎨 HUD > ✎ Editar textos: en la vista previa hacés clic en un texto, lo escribís de nuevo y Enter lo guarda
// (Esc cancela). corondaTextos.editar(true, { onCambio(textos) }) lo usa el Studio.
// La caja de diálogo es un dibujo (no texto de la página): sus textos están en data/dialogues.

let textos = {};                         // original -> nuevo
const original = new WeakMap();          // nodo de texto -> { orig: su texto original, puesto: lo que le pusimos }
let cambiando = false;
const raiz = () => document.querySelector('.app') ?? document.body;

function aplicarNodo(n) {
  if (n.nodeType !== 3 || !n.parentElement || n.parentElement.closest('script, style, textarea')) return;
  const actual = n.nodeValue;
  const t = actual.trim();
  if (!t) return;
  // ¿ya lo cambiamos nosotros? Si el texto es el que le pusimos, su original sigue siendo el mismo; si el juego lo
  // cambió por otro, ese es el original nuevo
  const m = original.get(n);
  const orig = m && (m.puesto === t || m.orig === t) ? m.orig : t;
  const nuevo = textos[orig] ?? orig;
  original.set(n, { orig, puesto: nuevo });
  if (nuevo !== t) { cambiando = true; n.nodeValue = actual.replace(t, nuevo); cambiando = false; }
}
function aplicarTodo(el = raiz()) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) aplicarNodo(n);
}
let obs = null;
function observar() {
  obs?.disconnect();
  obs = new MutationObserver((ms) => {
    if (cambiando) return;
    for (const m of ms) {
      if (m.type === 'characterData') aplicarNodo(m.target);
      else for (const n of m.addedNodes) { if (n.nodeType === 3) aplicarNodo(n); else if (n.nodeType === 1) aplicarTodo(n); }
    }
  });
  obs.observe(document.body, { childList: true, characterData: true, subtree: true });
}

export function aplicar(map) {
  textos = {};
  for (const [k, v] of Object.entries(map ?? {})) if (typeof k === 'string' && typeof v === 'string' && k.trim() && k.length <= 300 && v.length <= 300) textos[k.trim()] = v;
  aplicarTodo(document.body);
  if (!obs) observar();
}
export async function cargarTextos() {
  try { const r = await fetch('data/tables/textos.json', { cache: 'no-cache' }); if (r.ok) aplicar((await r.json()).textos); else aplicar({}); } catch { aplicar({}); }
}

// ---- Modo editar (Studio): clic en un texto, se escribe ahí mismo, Enter guarda ----
let edicion = null;
// El texto que está debajo del mouse. Primero lo que diga el navegador; dentro de un botón eso no anda, así que si no,
// se busca el texto del elemento que está debajo cuyo rectángulo contiene el punto (o el más cercano).
const util = (n) => n?.nodeType === 3 && n.nodeValue.trim() && !n.parentElement?.closest('canvas, script, style, .texto-editando');
function textoEn(x, y) {
  const pos = document.caretPositionFromPoint?.(x, y);
  const n = pos ? pos.offsetNode : document.caretRangeFromPoint?.(x, y)?.startContainer;
  if (util(n)) return n;
  const el = document.elementFromPoint(x, y);
  if (!el || el.closest('canvas')) return null;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let mejor = null, md = Infinity;
  const r = document.createRange();
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    if (!util(t)) continue;
    r.selectNodeContents(t);
    for (const b of r.getClientRects()) {
      const d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
      if (d < md) { md = d; mejor = t; }
    }
  }
  return md < 40 ? mejor : null;
}
export function editar(on, { onCambio = () => {} } = {}) {
  if (edicion) {
    for (const [t, f] of edicion.oyentes) document.removeEventListener(t, f, true);
    edicion.estilo.remove(); edicion.cerrar?.(); edicion = null;
  }
  if (!on) return;
  const estilo = document.createElement('style');
  estilo.textContent = `body.editando-textos .app * { cursor: text !important; pointer-events: auto !important; } /* así se pueden tocar también los textos que normalmente dejan pasar el clic */
    .texto-editando { outline: 2px solid #f0b54a !important; background: rgba(0,0,0,.75) !important; color: #fff !important; border: 0; padding: 0 3px; border-radius: 3px; font: inherit; pointer-events: auto !important; }`;
  document.head.append(estilo);
  document.body.classList.add('editando-textos');
  edicion = { estilo, oyentes: [] };
  const abajo = (e) => {
    if (e.target.closest?.('.texto-editando')) return;
    const n = textoEn(e.clientX, e.clientY);
    if (!n || !raiz().contains(n)) { if (enHud(e.target)) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); } return; }
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.();
    edicion.cerrar?.();
    const orig = original.get(n)?.orig ?? n.nodeValue.trim();
    const actual = n.nodeValue.trim();
    // Un <input> en el lugar del texto: así ninguna tecla del juego (moverse, M, N…) se dispara mientras escribís
    const inp = document.createElement('input');
    inp.className = 'texto-editando';
    inp.value = actual;
    inp.style.width = `${Math.max(4, actual.length + 2)}ch`;
    const antes = n.nodeValue;
    n.replaceWith(inp);
    inp.focus(); inp.select();
    inp.addEventListener('input', () => { inp.style.width = `${Math.max(4, inp.value.length + 2)}ch`; });
    let listo = false;
    const terminar = (guardar) => {
      if (listo) return; listo = true;
      const nuevo = inp.value.replace(/\s+/g, ' ').trim();
      const t = document.createTextNode(guardar && nuevo ? antes.replace(actual, nuevo) : antes);
      original.set(t, { orig, puesto: (guardar && nuevo) || actual });
      cambiando = true; inp.replaceWith(t); cambiando = false;
      if (edicion) edicion.cerrar = null;
      if (guardar && nuevo && nuevo !== actual) {
        if (nuevo === orig) delete textos[orig]; else textos[orig] = nuevo;
        aplicarTodo(document.body); // el mismo texto en otros lugares también
        onCambio({ ...textos });
      }
    };
    inp.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') { ev.preventDefault(); terminar(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); terminar(false); }
    });
    inp.addEventListener('blur', () => terminar(true));
    edicion.cerrar = () => terminar(true);
  };
  // Mientras editás textos ningún botón del HUD se activa (ni "Poner música", ni la mochila…): solo se edita
  const enHud = (t) => !!t?.closest?.('.app') && !t.closest('canvas') && t.id !== 'stage';
  const tragar = (e) => { if (!e.target.closest?.('.texto-editando') && (enHud(e.target) || textoEn(e.clientX, e.clientY))) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); } };
  edicion.oyentes = [['pointerdown', abajo], ['click', tragar], ['mousedown', tragar], ['mouseup', tragar], ['pointerup', tragar], ['dblclick', tragar], ['submit', tragar]];
  for (const [t, f] of edicion.oyentes) document.addEventListener(t, f, true);
  const viejo = edicion.estilo;
  edicion.estilo = { remove() { viejo.remove(); document.body.classList.remove('editando-textos'); } };
}

if (typeof window !== 'undefined') window.corondaTextos = { aplicar, editar, get textos() { return { ...textos }; } };
