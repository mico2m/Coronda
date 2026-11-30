// Pestaña "⌨ Controles" del Coronda Studio: qué tecla hace cada cosa en el juego (data/tables/controles.json).
// Tocás el botón de una acción y apretás la tecla nueva (Esc cancela). Se aplica al toque en la vista previa
// (window.corondaControles, ver src/core/controles.js) y se guarda sola. Las teclas de la barra de botones (1 a 5)
// se cambian en la pestaña 🎨 HUD.
import { ACCIONES, TECLA_OK, RESERVADAS, etiqueta, normalizarControles } from '/src/core/controles.js';

const FILE = 'data/tables/controles.json';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Acciones que pueden compartir tecla porque nunca andan al mismo tiempo
const JUNTAS = [['vista_cenital', 'hablar_voz'], ['grilla', 'administrar_lote']];
const pueden = (a, b) => JUNTAS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export function createControlesPanel({ root, api, quiet, toast = () => {}, win = () => null }) {
  let cfg = normalizarControles({}), extra = {}, esperando = null;
  const juego = () => { try { return win()?.corondaControles ?? null; } catch { return null; } };

  function dibujar() {
    const grupos = {};
    for (const [k, a] of Object.entries(ACCIONES)) (grupos[a.grupo] ??= []).push(k);
    const usadas = {};
    for (const [k, c] of Object.entries(cfg.teclas)) (usadas[c] ??= []).push(k);
    root.innerHTML = `<div class="hd-top"><p class="note">Tocá el botón de una acción y apretá la tecla nueva (Esc cancela). Se ve al toque en la vista previa y se guarda solo en <code>${FILE}</code>. Las teclas de la barra de botones (1 a 5) están en la pestaña 🎨 HUD.</p></div>
      ${Object.entries(grupos).map(([g, ks]) => `<div class="mp-sec"><b>${esc(g)}</b>${ks.map((k) => {
        const c = cfg.teclas[k], choca = (usadas[c] ?? []).filter((o) => o !== k && !pueden(o, k));
        return `<label>${esc(ACCIONES[k].nombre)} <span class="hd-barra-fila"><button type="button" class="hd-tecla${esperando === k ? ' on' : ''}" data-acc="${k}">${esperando === k ? 'Apretá una tecla…' : `⌨ ${esc(etiqueta(c))}`}</button>${c !== ACCIONES[k].defecto ? `<button type="button" class="hd-x" data-reset="${k}" title="Volver a ${esc(etiqueta(ACCIONES[k].defecto))}">↺</button>` : ''}</span></label>
          ${choca.length ? `<span class="k" style="color:#f0b54a">⚠ ${esc(etiqueta(c))} también es: ${choca.map((o) => esc(ACCIONES[o].nombre)).join(', ')}</span>` : ''}`;
      }).join('')}</div>`).join('')}
      <div class="mp-sec"><div class="mp-row"><button type="button" id="ctReset">Volver todas a las de siempre</button></div>
      <span class="k">Fijas: Esc cierra · Enter abre el chat · I, K, P, R, L, C, T son las de depuración del estudio.</span></div>`;
  }
  function vivo() { try { juego()?.aplicar(cfg); } catch { /* la vista previa se está recargando */ } }
  let t = 0;
  function guardar() {
    clearTimeout(t);
    t = setTimeout(async () => {
      quiet.set(FILE, Date.now());
      const r = await fetch(api(FILE), { method: 'PUT', body: JSON.stringify({ ...extra, ...cfg }, null, 2) + '\n' });
      quiet.set(FILE, Date.now());
      toast(r.ok ? 'Controles guardados ✓' : 'No se pudieron guardar los controles', !r.ok);
    }, 300);
  }
  const cambio = () => { vivo(); guardar(); dibujar(); };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.acc) { esperando = esperando === b.dataset.acc ? null : b.dataset.acc; dibujar(); return; }
    if (b.dataset.reset) { cfg.teclas[b.dataset.reset] = ACCIONES[b.dataset.reset].defecto; cambio(); return; }
    if (b.id === 'ctReset') { if (confirm('¿Volver todas las teclas a las de siempre?')) { cfg = normalizarControles({}); cambio(); } }
  });
  addEventListener('keydown', (e) => {
    if (!esperando || root.closest('[hidden]')) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') { esperando = null; dibujar(); return; }
    if (RESERVADAS[e.code]) { toast(`${etiqueta(e.code)} está reservada (${RESERVADAS[e.code]})`, true); return; }
    if (!TECLA_OK.test(e.code)) { toast(`Esa tecla no se puede usar (${e.code})`, true); return; }
    cfg.teclas[esperando] = e.code;
    esperando = null; cambio();
  }, true);

  async function cargar() {
    try {
      const r = await fetch(api(FILE));
      const j = r.ok ? JSON.parse(await r.text()) : {};
      extra = j._ayuda ? { _ayuda: j._ayuda } : {};
      cfg = normalizarControles(j);
    } catch { cfg = normalizarControles({}); }
    dibujar();
  }
  cargar();
  return { refresh: cargar, alCargarVista() { setTimeout(vivo, 1500); } };
}
