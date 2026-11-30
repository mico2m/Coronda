// Controles del juego: qué tecla hace cada cosa. Se cambian en el Coronda Studio, pestaña ⌨ Controles
// (data/tables/controles.json). Los sistemas preguntan acá en vez de tener la letra fija:
//   es('interactuar', e.code)   ¿esa tecla es la de interactuar?
//   letra('interactuar')        'F' (lo que se ve en los avisos)
//   kbd('interactuar')          '<kbd>F</kbd>'
//   canonico(e.code)            para moverse: traduce la tecla elegida a la de siempre (KeyW, KeyA…), así el personaje y
//                               la cámara libre siguen andando igual
// Cuando cambian (el Studio o al cargar el archivo) se avisa con el evento 'coronda-teclas' para redibujar los avisos.
// Las teclas de depuración del estudio (I inspector, K colisiones, P spawns, R rutas, L luces, C cámara, T energía) no cambian.
// (Sin imports: el Studio también usa este archivo para armar sus controles.)

export const ACCIONES = {
  adelante: { nombre: 'Caminar adelante', grupo: 'Moverse', defecto: 'KeyW' },
  atras: { nombre: 'Caminar atrás', grupo: 'Moverse', defecto: 'KeyS' },
  izquierda: { nombre: 'Caminar a la izquierda', grupo: 'Moverse', defecto: 'KeyA' },
  derecha: { nombre: 'Caminar a la derecha', grupo: 'Moverse', defecto: 'KeyD' },
  correr: { nombre: 'Correr', grupo: 'Moverse', defecto: 'ShiftLeft' },
  centrar_camara: { nombre: 'Centrar la cámara', grupo: 'Moverse', defecto: 'KeyZ' },
  interactuar: { nombre: 'Interactuar (hablar, entrar, talar, cofre…)', grupo: 'Acciones', defecto: 'KeyF' },
  administrar_lote: { nombre: 'Administrar tu lote', grupo: 'Acciones', defecto: 'KeyG' },
  mapa: { nombre: 'Mapa grande', grupo: 'Ventanas', defecto: 'KeyM' },
  mochila: { nombre: 'Mochila', grupo: 'Ventanas', defecto: 'KeyI' },
  nivel: { nombre: 'Nivel y aptitudes', grupo: 'Ventanas', defecto: 'KeyN' },
  jugadores: { nombre: 'Lista de jugadores (mantener)', grupo: 'Ventanas', defecto: 'Tab' },
  hablar_voz: { nombre: 'Hablar por voz (apretar para hablar)', grupo: 'Ventanas', defecto: 'KeyV' },
  construir: { nombre: 'Modo construcción de la casa', grupo: 'Casa', defecto: 'KeyB' },
  vista_cenital: { nombre: 'Vista cenital (construcción)', grupo: 'Casa', defecto: 'KeyV' },
  grilla: { nombre: 'Grilla (construcción)', grupo: 'Casa', defecto: 'KeyG' },
  girar_izq: { nombre: 'Girar el objeto ↺', grupo: 'Casa', defecto: 'KeyQ' },
  girar_der: { nombre: 'Girar el objeto ↻', grupo: 'Casa', defecto: 'KeyR' },
  volar: { nombre: 'Volar (solo en el estudio)', grupo: 'Estudio', defecto: 'KeyE' },
  subir: { nombre: 'Subir volando', grupo: 'Estudio', defecto: 'Space' },
  bajar: { nombre: 'Bajar volando', grupo: 'Estudio', defecto: 'KeyX' },
};
// Teclas que se pueden elegir
export const TECLA_OK = /^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2])|Space|Tab|Enter|ShiftLeft|ShiftRight|ControlLeft|AltLeft|CapsLock|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Arrow(?:Up|Down|Left|Right))$/;
// Las que están fijas (no se eligen): Esc cierra, Enter el chat, 1 a 5 la barra (se cambian en Studio > HUD)
export const RESERVADAS = { Escape: 'cerrar', Enter: 'chat' };

export function normalizarControles(cfg = {}) {
  const t = {};
  for (const [k, a] of Object.entries(ACCIONES)) t[k] = TECLA_OK.test(cfg?.teclas?.[k] ?? '') ? cfg.teclas[k] : a.defecto;
  return { teclas: t };
}

let actual = normalizarControles({});
const alias = (c) => (c === 'ShiftRight' ? 'ShiftLeft' : c === 'ControlRight' ? 'ControlLeft' : c);
export const tecla = (accion) => actual.teclas[accion] ?? ACCIONES[accion]?.defecto ?? '';
export const es = (accion, code) => alias(code) === alias(tecla(accion));
export function etiqueta(code) {
  return String(code ?? '').replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow(\w+)$/, (_, d) => ({ Up: '↑', Down: '↓', Left: '←', Right: '→' }[d]))
    .replace(/^Shift(Left|Right)$/, 'Mayús').replace(/^Control(Left|Right)$/, 'Ctrl').replace(/^Alt(Left|Right)$/, 'Alt').replace('Space', 'Espacio')
    .replace('Backquote', '`').replace('CapsLock', 'Bloq Mayús');
}
export const letra = (accion) => etiqueta(tecla(accion));
export const kbd = (accion) => `<kbd>${letra(accion)}</kbd>`;

// Moverse: la tecla elegida -> la de siempre (lo que esperan actors/player.js y systems/camera.js)
const MOVER = ['adelante', 'atras', 'izquierda', 'derecha', 'correr', 'subir', 'bajar'];
const SIEMPRE = { adelante: 'KeyW', atras: 'KeyS', izquierda: 'KeyA', derecha: 'KeyD', correr: 'ShiftLeft', subir: 'Space', bajar: 'KeyX' };
export function canonico(code) {
  const c = alias(code);
  for (const a of MOVER) if (alias(tecla(a)) === c) return SIEMPRE[a];
  // una tecla de siempre que ahora es de otra acción ya no mueve
  if (Object.values(SIEMPRE).includes(c)) return null;
  return code;
}

export function aplicar(cfg) {
  const antes = JSON.stringify(actual);
  actual = normalizarControles(cfg);
  if (JSON.stringify(actual) !== antes && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('coronda-teclas', { detail: structuredClone(actual) }));
  return actual;
}
export async function cargarControles() {
  try { const r = await fetch('data/tables/controles.json', { cache: 'no-cache' }); if (r.ok) aplicar(await r.json()); } catch { /* sin archivo: las de siempre */ }
  return actual;
}
if (typeof window !== 'undefined') window.corondaControles = { aplicar, get config() { return structuredClone(actual); }, ACCIONES };
