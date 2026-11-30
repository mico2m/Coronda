// Tema del HUD (estilo WoW): colores, fuente, tamaño, posición e íconos, leídos de data/tables/hud.json.
// Se edita con el Diseñador de HUD del Coronda Studio (studio/hud-panel.js), que llama a window.corondaHud en la vista previa:
//   corondaHud.aplicar(cfg)                  cambia todo al toque (sin guardar)
//   corondaHud.editar(true, { onMover })     modo "mover": cada parte del HUD se puede arrastrar con el mouse
//   corondaHud.ELEMENTOS / FUENTES / ICONOS  lo que se puede cambiar (el Studio arma sus controles con esto)
// No cambia el acomodo de wow-hud.js ni de wow.css: suma un <style id="hud-tema"> con lo que difiera de lo de siempre.
// Posición = corrimiento (x, y en píxeles) desde donde el HUD pone cada cosa; así sigue andando en cualquier pantalla.
// (Sin imports: el Studio también usa este archivo para armar sus controles.)

export const ELEMENTOS = {
  marco: { nombre: 'Marco del jugador', sel: '.wow-player', origen: 'top left' },
  menu: { nombre: 'Barra de botones', sel: '.wow-micro', origen: 'bottom center' },
  minimapa: { nombre: 'Minimapa', sel: '.minimap', origen: 'top right' },
  reloj: { nombre: 'Reloj', sel: '.reloj', origen: 'top right' },
  chat: { nombre: 'Chat', sel: '.chat', origen: 'bottom left' },
  acciones: { nombre: 'Barra de acciones', sel: '.actions', origen: 'bottom center' },
  xp: { nombre: 'Barra de experiencia', sel: '.xp-bar', origen: 'bottom center' },
  avisos: { nombre: 'Avisos (E Hablar…)', sel: ':is(.door-prompt, .talk-prompt)', origen: 'center' },
  mensajes: { nombre: 'Mensajes de estado', sel: '.loading', origen: 'top center' },
  casa: { nombre: 'Casa: barra de arriba (Casa de…, Diseñar)', sel: '.casa-bar', origen: 'top center' },
  musica: { nombre: 'Casa: música', sel: '.casa-music', origen: 'top left' },
  construccion: { nombre: 'Construcción: opciones (arriba)', sel: '.casa-build-top', origen: 'top center' },
  objetos: { nombre: 'Construcción: objetos (abajo)', sel: '.casa-build', origen: 'bottom center' },
};
export const ICONOS = {
  mochila: { nombre: 'Mochila', sel: '.inv-btn', defecto: '🎒' },
  nivel: { nombre: 'Nivel y aptitudes', sel: '.apt-btn', defecto: '⭐' },
  jugadores: { nombre: 'Jugadores', sel: '.players-open', defecto: '👥' },
  perfil: { nombre: 'Mi perfil', sel: '.perfil-btn', defecto: '👤' },
  voz: { nombre: 'Chat de voz', sel: '.voz-btn', defecto: '🎙️' },
  menu: { nombre: 'Menú (Esc)', sel: '.menu-btn', defecto: '⚙️' },
};
// Fuentes para los títulos (las de Google se bajan la primera vez que se eligen)
export const FUENTES = ['Cinzel', 'Cormorant Garamond', 'MedievalSharp', 'Uncial Antiqua', 'Pirata One', 'Press Start 2P', 'VT323', 'Space Grotesk', 'Inter', 'Georgia', 'Times New Roman'];
const SISTEMA = new Set(['Georgia', 'Times New Roman']);
// Paleta de TODA la UI (HUD, ventanas, botones, avisos, mensajes, menú de inicio y caja de diálogo): ver css/tema.css
export const COLORES = {
  fondo_arriba: 'Fondo (arriba)', fondo_abajo: 'Fondo (abajo)', oro: 'Marcos', oro_claro: 'Marcos al pasar el mouse', oro_oscuro: 'Marco de afuera y separadores',
  texto: 'Texto', texto_suave: 'Texto secundario', nombres: 'Nombres y títulos', acento: 'Opciones y botón principal',
  exito: 'Bien / alcanza', peligro: 'Error / falta', energia: 'Barra de energía', xp: 'Barra de experiencia',
};
// Paletas listas para arrancar (el Studio las ofrece con un botón)
export const PALETAS = {
  azul: { nombre: 'Azul y dorado', colores: { fondo_arriba: '#284eaa', fondo_abajo: '#0c2060', oro: '#d4af37', oro_claro: '#f3d78a', oro_oscuro: '#6e5220', texto: '#ffffff', texto_suave: '#c9d6ff', nombres: '#ffd100', acento: '#ffe28a', exito: '#9ff0a8', peligro: '#ff8f8f' } },
  marron: { nombre: 'Marrón y dorado (WoW)', colores: { fondo_arriba: '#221a10', fondo_abajo: '#0e0b07', oro: '#d4af37', oro_claro: '#f3d78a', oro_oscuro: '#6e5220', texto: '#f4e7c8', texto_suave: '#bfa979', nombres: '#ffd100', acento: '#ffe28a', exito: '#7dfc9a', peligro: '#ff8f8f' } },
  verde: { nombre: 'Verde bosque', colores: { fondo_arriba: '#23452c', fondo_abajo: '#0b1d10', oro: '#c8b26a', oro_claro: '#efe1a6', oro_oscuro: '#4f4420', texto: '#f1f5e9', texto_suave: '#b9c9a8', nombres: '#f6d860', acento: '#e9f5a0', exito: '#9ff0a8', peligro: '#ff8f8f' } },
  noche: { nombre: 'Noche y plata', colores: { fondo_arriba: '#2a2f3d', fondo_abajo: '#0d0f15', oro: '#b8c0cc', oro_claro: '#e6ebf2', oro_oscuro: '#4a5160', texto: '#eef1f6', texto_suave: '#a7b0bf', nombres: '#9fd3ff', acento: '#cfe6ff', exito: '#9ff0a8', peligro: '#ff8f8f' } },
};
export const DEFECTO = {
  colores: { oro: '#d4af37', oro_claro: '#f3d78a', oro_oscuro: '#6e5220', texto: '#f4e7c8', texto_suave: '#bfa979', nombres: '#ffd100', acento: '#ffe28a',
    fondo_arriba: '#221a10', fondo_abajo: '#0e0b07', energia: '#ffd100', xp: '#8b5cf6', exito: '#7dfc9a', peligro: '#ff8f8f' },
  fuente: 'Cinzel', escala: 1,
  // Bordes de toda la UI (ventanas, botones, avisos, casilleros): redondeo de las esquinas y grosor del marco, en px
  bordes: { radio: 6, grosor: 1 },
  // Nombre del lugar alrededor del minimapa (ver ui/wow-hud.js): angulo 0 = arriba, 90 = derecha, 180 = abajo, 270 = izquierda
  zona: { visible: true, angulo: 0, distancia: 4, tamano: 13 },
  // Modo construcción de la casa: colores (los de la paleta o propios), bordes (los de la UI o propios) y tamaños
  construccion: { usar_paleta: true, colores: { fondo_arriba: '#221a10', fondo_abajo: '#0e0b07', oro: '#d4af37', texto: '#f4e7c8', nombres: '#ffd100', acento: '#ffe28a' },
    bordes_propios: false, radio: 6, grosor: 1, tarjeta: 92, ancho: 980, letra: 13 },
  // Barra de botones de abajo: 3 casilleros al centro + 1 a cada lado (lado = [izquierda, derecha]; ver ui/wow-hud.js)
  barra: { centro: ['mochila', 'nivel', 'menu'], lado: ['jugadores', 'perfil'], ocultar_vacios: false, teclas: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'] },
  elementos: Object.fromEntries(Object.keys(ELEMENTOS).map((k) => [k, { visible: true, x: 0, y: 0, escala: 1 }])),
  iconos: Object.fromEntries(Object.keys(ICONOS).map((k) => [k, ''])),
};

const COLOR_RE = /^#[0-9a-f]{3,8}$/i;
const ICONO_IMG_RE = /^assets\/[\w/.-]+\.(svg|png|webp)$/i;
const num = (v, d, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const cssStr = (t) => `"${String(t).replace(/["\\\n\r]/g, '')}"`;

// Mezcla lo que venga del JSON con los valores de siempre (lo que falte o esté mal, queda como estaba)
export function normalizar(cfg = {}) {
  const c = structuredClone(DEFECTO);
  for (const k of Object.keys(c.colores)) if (COLOR_RE.test(cfg.colores?.[k] ?? '')) c.colores[k] = cfg.colores[k];
  if (typeof cfg.fuente === 'string' && /^[\w ]{1,40}$/.test(cfg.fuente)) c.fuente = cfg.fuente;
  c.escala = num(cfg.escala, 1, 0.5, 2);
  { const OK = ['mochila', 'nivel', 'jugadores', 'perfil', 'voz', 'menu', 'vacio'], b = cfg.barra ?? {}, D = DEFECTO.barra;
    const lista = (v, d) => d.map((x, i) => (Array.isArray(v) && OK.includes(v[i]) ? v[i] : x));
    c.barra = { centro: lista(b.centro, D.centro), lado: lista(b.lado, D.lado), ocultar_vacios: b.ocultar_vacios === true,
      teclas: D.teclas.map((d, i) => (/^(?:Digit[0-9]|Numpad[0-9]|Key[A-Z]|F(?:[1-9]|1[0-2])|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Tab|CapsLock)$/.test(b.teclas?.[i] ?? '') ? b.teclas[i] : d)) }; }
  { const z = cfg.zona ?? {}; c.zona = { visible: z.visible !== false, angulo: num(z.angulo, 0, -360, 360), distancia: num(z.distancia, 4, -60, 120), tamano: num(z.tamano, 13, 8, 40) }; }
  { const k = cfg.construccion ?? {}, D = DEFECTO.construccion;
    c.construccion = { usar_paleta: k.usar_paleta !== false, colores: { ...D.colores }, bordes_propios: k.bordes_propios === true,
      radio: num(k.radio, D.radio, 0, 30), grosor: num(k.grosor, D.grosor, 0, 8), tarjeta: Math.round(num(k.tarjeta, D.tarjeta, 56, 180)),
      ancho: Math.round(num(k.ancho, D.ancho, 360, 1800)), letra: num(k.letra, D.letra, 9, 22) };
    for (const n of Object.keys(D.colores)) if (COLOR_RE.test(k.colores?.[n] ?? '')) c.construccion.colores[n] = k.colores[n]; }
  c.bordes = { radio: num(cfg.bordes?.radio, 6, 0, 30), grosor: num(cfg.bordes?.grosor, 1, 0, 8) };
  for (const k of Object.keys(ELEMENTOS)) {
    const e = cfg.elementos?.[k] ?? {};
    c.elementos[k] = { visible: e.visible !== false, x: Math.round(num(e.x, 0, -3000, 3000)), y: Math.round(num(e.y, 0, -3000, 3000)), escala: num(e.escala, 1, 0.3, 3) };
  }
  for (const k of Object.keys(ICONOS)) { const v = String(cfg.iconos?.[k] ?? '').trim(); c.iconos[k] = v.length <= 40 ? v : ''; }
  return c;
}

export function css(cfg) {
  const c = normalizar(cfg);
  const col = c.colores, out = [];
  const fuente = SISTEMA.has(c.fuente) ? `"${c.fuente}", serif` : `"${c.fuente}", "Cinzel", Georgia, serif`;
  // La paleta va en :root: la usan el HUD, las ventanas, los botones, los avisos, el menú de inicio (css/tema.css)
  out.push(`html:root { --wow-serif: ${fuente}; --ui-fuente-titulos: ${fuente}; }`); // también para lo que está fuera del HUD (ventana de compra…)
  out.push(`html:root { --ui-fondo-a: ${col.fondo_arriba}; --ui-fondo-b: ${col.fondo_abajo}; --ui-borde: ${col.oro}; --ui-borde-claro: ${col.oro_claro};
    --ui-borde-oscuro: ${col.oro_oscuro}; --ui-texto: ${col.texto}; --ui-texto-suave: ${col.texto_suave}; --ui-titulos: ${col.nombres}; --ui-acento: ${col.acento};
    --ui-radio: ${c.bordes.radio}px; --ui-grosor: ${c.bordes.grosor}px;
    --ui-exito: ${col.exito}; --ui-peligro: ${col.peligro}; }`);
  // Modo construcción: tamaños, y colores/bordes propios si los pediste
  { const k = c.construccion, sel = 'body .app.wow :is(.casa-build, .casa-ui.construyendo)';
    out.push(`${sel} { --cons-tarjeta: ${k.tarjeta}px; --cons-ancho: ${k.ancho}px; --cons-letra: ${k.letra}px; }`);
    const deriv = '--ui-fondo: linear-gradient(180deg, var(--ui-fondo-a) 0%, var(--ui-fondo-b) 100%); --ui-boton-a: color-mix(in srgb, var(--ui-fondo-a) 82%, white); --ui-boton-b: color-mix(in srgb, var(--ui-fondo-b) 90%, black); --ui-panel: color-mix(in srgb, var(--ui-fondo-b) 92%, transparent); --ui-marco: 0 0 0 calc(var(--ui-grosor) * 1) #000, 0 0 0 calc(var(--ui-grosor) * 2.5) var(--ui-borde-oscuro), 0 0 0 calc(var(--ui-grosor) * 3) #000, 0 8px 22px rgba(0, 0, 0, 0.55);';
    let v = '';
    if (!k.usar_paleta) { const q = k.colores; v += `--ui-fondo-a: ${q.fondo_arriba}; --ui-fondo-b: ${q.fondo_abajo}; --ui-borde: ${q.oro}; --ui-borde-claro: color-mix(in srgb, ${q.oro} 55%, white); --ui-borde-oscuro: color-mix(in srgb, ${q.oro} 45%, black); --ui-texto: ${q.texto}; --ui-texto-suave: color-mix(in srgb, ${q.texto} 70%, ${q.fondo_abajo}); --ui-titulos: ${q.nombres}; --ui-acento: ${q.acento}; `; }
    if (k.bordes_propios) v += `--ui-radio: ${k.radio}px; --ui-grosor: ${k.grosor}px; `;
    if (v) out.push(`${sel} { ${v}${deriv} }`); }
  out.push(`body .app.wow { --wow-oro: ${col.oro}; --wow-oro-claro: ${col.oro_claro}; --wow-oro-osc: ${col.oro_oscuro}; --wow-texto: ${col.texto}; --wow-amarillo: ${col.nombres};
    --wow-bg-solido: linear-gradient(180deg, ${col.fondo_arriba} 0%, ${col.fondo_abajo} 100%); --wow-serif: ${fuente}; }`);
  if (col.energia !== DEFECTO.colores.energia) out.push(`body .app.wow .energia-bar i { background: linear-gradient(180deg, color-mix(in srgb, ${col.energia} 55%, white) 0%, ${col.energia} 45%, color-mix(in srgb, ${col.energia} 65%, black) 100%); }`);
  if (col.xp !== DEFECTO.colores.xp) out.push(`body .app.wow .xp-bar i { background: linear-gradient(180deg, color-mix(in srgb, ${col.xp} 45%, white) 0%, ${col.xp} 45%, color-mix(in srgb, ${col.xp} 55%, black) 100%); }`);
  for (const [k, def] of Object.entries(ELEMENTOS)) {
    const e = c.elementos[k];
    if (!e.visible) { out.push(`body .app.wow ${def.sel} { display: none !important; }`); continue; }
    const s = Math.round(e.escala * c.escala * 1000) / 1000;
    if (e.x || e.y || s !== 1) out.push(`body .app.wow ${def.sel} { translate: ${e.x}px ${e.y}px; scale: ${s}; transform-origin: ${def.origen}; }`);
  }
  for (const [k, def] of Object.entries(ICONOS)) {
    const v = c.iconos[k];
    if (!v) continue;
    const antes = ICONO_IMG_RE.test(v)
      ? `content: ""; display: block; width: 24px; height: 24px; background: url(${cssStr(v)}) center / contain no-repeat;`
      : `content: ${cssStr(v)}; font-size: 19px; line-height: 1;`;
    out.push(`body .app.wow ${def.sel} { font-size: 0 !important; } body .app.wow ${def.sel}::before { ${antes} }`);
  }
  return out.join('\n');
}

let actual = normalizar({});
const fuentesPedidas = new Set(['Cinzel', 'Inter', 'Space Grotesk']);
function pedirFuente(f) {
  if (SISTEMA.has(f) || fuentesPedidas.has(f)) return;
  fuentesPedidas.add(f);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}&display=swap`;
  document.head.append(l);
}
export function aplicar(cfg) {
  actual = normalizar(cfg);
  pedirFuente(actual.fuente);
  let st = document.getElementById('hud-tema');
  if (!st) { st = document.createElement('style'); st.id = 'hud-tema'; document.head.append(st); }
  st.textContent = css(actual);
  // La caja de diálogo (un lienzo, no CSS) toma la paleta de acá: ver src/ui/textbox.js > usar_paleta
  try { window.dispatchEvent(new CustomEvent('coronda-hud', { detail: structuredClone(actual) })); } catch { /* sin ventana */ }
  try { window.corondaPaleta = { ...actual.colores }; window.dispatchEvent(new CustomEvent('coronda-paleta', { detail: window.corondaPaleta })); } catch { /* sin ventana */ }
  return actual;
}

// ---- Modo "mover" (solo desde el Studio): arrastrar las partes del HUD ----
let edicion = null;
function elementoDe(target) {
  for (const [id, def] of Object.entries(ELEMENTOS)) { const el = target.closest?.(def.sel); if (el) return { id, el }; }
  return null;
}
export function editar(on, { onMover = () => {}, onElegir = () => {} } = {}) {
  if (edicion) {
    for (const [t, f] of edicion.oyentes) document.removeEventListener(t, f, true);
    edicion.estilo.remove();
    edicion = null;
  }
  if (!on) return;
  const estilo = document.createElement('style');
  estilo.textContent = `${Object.values(ELEMENTOS).map((d) => `body .app.wow ${d.sel}`).join(', ')} { outline: 2px dashed #4f9cf9 !important; outline-offset: 2px; cursor: move !important; pointer-events: auto !important; }
    body .app.wow .hud-elegido { outline: 2px solid #f0b54a !important; }`;
  document.head.append(estilo);
  let arr = null;
  const abajo = (e) => {
    const hit = elementoDe(e.target);
    if (!hit) { if (e.target?.closest?.('.app') && !e.target.closest('canvas') && e.target.id !== 'stage') { e.preventDefault(); e.stopPropagation(); } return; }
    e.preventDefault(); e.stopPropagation();
    document.querySelectorAll('.hud-elegido').forEach((x) => x.classList.remove('hud-elegido'));
    hit.el.classList.add('hud-elegido');
    onElegir(hit.id);
    const el = actual.elementos[hit.id];
    arr = { id: hit.id, x0: e.clientX, y0: e.clientY, ex: el.x, ey: el.y };
  };
  const mover = (e) => {
    if (!arr) return;
    e.preventDefault(); e.stopPropagation();
    const el = actual.elementos[arr.id];
    el.x = Math.round(arr.ex + e.clientX - arr.x0); el.y = Math.round(arr.ey + e.clientY - arr.y0);
    aplicar(actual);
  };
  const arriba = (e) => {
    if (!arr) return;
    e.preventDefault(); e.stopPropagation();
    const { id } = arr; arr = null;
    onMover(id, actual.elementos[id].x, actual.elementos[id].y);
  };
  // Mientras movés, ningún botón del HUD se activa (ni la mochila, ni el menú, ni "Poner música"…): solo el mundo 3D recibe clics
  const enHud = (t) => !!t?.closest?.('.app') && !t.closest('canvas') && t !== document.querySelector('#stage');
  const tragar = (e) => { if (elementoDe(e.target) || enHud(e.target)) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); } };
  edicion = { estilo, oyentes: [['pointerdown', abajo], ['pointermove', mover], ['pointerup', arriba], ['click', tragar], ['mousedown', tragar], ['mouseup', tragar], ['dblclick', tragar], ['submit', tragar], ['keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') tragar(e); }]] };
  for (const [t, f] of edicion.oyentes) document.addEventListener(t, f, true);
}

// Al arrancar: lee data/tables/hud.json y lo aplica (si no existe, queda el HUD de siempre)
export async function cargarHud() {
  let cfg = {};
  try { const r = await fetch('data/tables/hud.json', { cache: 'no-cache' }); if (r.ok) cfg = await r.json(); } catch { /* sin archivo: el de siempre */ }
  aplicar(cfg);
  return actual;
}

if (typeof window !== 'undefined') {
  window.corondaHud = { aplicar, editar, css, normalizar, get config() { return structuredClone(actual); }, ELEMENTOS, ICONOS, FUENTES, COLORES, PALETAS, DEFECTO };
}
