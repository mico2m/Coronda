// HUD estilo WoW (solo index.html; el aspecto está en css/wow.css). En la compu acomoda el HUD como un MMO:
//   arriba a la izquierda  marco del jugador: retrato, nombre y la barra de energía (hachazos que quedan hoy)
//   arriba a la derecha    nombre de la zona, minimapa con aro dorado y el reloj debajo
//   abajo al centro        barra de botones: 3 casilleros al centro y 1 separado a cada lado (atajos: 1 a 3 los del centro,
//                          4 el de la izquierda y 5 el de la derecha; ui/atajos.js).
//                          Qué va en cada casillero se elige en el Studio > HUD > Barra de botones (data/tables/hud.json >
//                          barra): 🎒 mochila · ⭐ nivel · 👥 jugadores · 👤 perfil · 🎙️ voz · ⚙️ menú · vacío. Un botón
//                          que no está en ningún casillero no se ve.
//   El retrato muestra tu foto de perfil si tenés (setFoto).
//   abajo a la izquierda   chat
// En el celular no mueve nada (el HUD táctil ya está acomodado para el pulgar): solo cambia el aspecto.
// Los elementos los crean otros sistemas, algunos más tarde (chat, 👥, 🎙️ solo en el servidor): un MutationObserver
// los va metiendo en su lugar cuando aparecen.
import { ACCIONES, tecla } from '../core/controles.js';
// Lo que puede ir en cada casillero de la barra -> clase del botón que lo abre
// Nombre del lugar alrededor del minimapa
export const ZONA_DEFECTO = { visible: true, angulo: 0, distancia: 4, tamano: 13 };
export function normalizarZona(z) {
  const n = (v, d, a, b) => { const x = Number(v); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
  return { visible: z?.visible !== false, angulo: n(z?.angulo, 0, -360, 360), distancia: n(z?.distancia, 4, -60, 120), tamano: n(z?.tamano, 13, 8, 40) };
}
export const BOTONES = { mochila: 'inv-btn', nivel: 'apt-btn', jugadores: 'players-open', perfil: 'perfil-btn', voz: 'voz-btn', menu: 'menu-btn' };
export const BOTONES_NOMBRES = { mochila: '🎒 Mochila', nivel: '⭐ Nivel y aptitudes', jugadores: '👥 Jugadores', perfil: '👤 Mi perfil', voz: '🎙️ Chat de voz', menu: '⚙️ Menú', vacio: '— Vacío —' };
// lado = [el de la izquierda, el de la derecha] · teclas = la tecla de cada casillero (centro 1, 2, 3, izquierda, derecha),
// con el nombre de tecla del navegador (KeyboardEvent.code): Digit1…, KeyQ…, F1…
export const BARRA_DEFECTO = { centro: ['mochila', 'nivel', 'menu'], lado: ['jugadores', 'perfil'], ocultar_vacios: false, teclas: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'] };
export const TECLA_RE = /^(?:Digit[0-9]|Numpad[0-9]|Key[A-Z]|F(?:[1-9]|1[0-2])|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Tab|CapsLock)$/;
// Lo que se ve sobre el botón: Digit1 -> 1, KeyQ -> Q, F2 -> F2
export const etiquetaTecla = (c) => String(c ?? '').replace(/^(?:Digit|Numpad)/, '').replace(/^Key/, '').replace('Backquote', '`').replace('CapsLock', 'Mayús');
// Teclas que ya usa el juego (el Studio avisa si elegís una): las de los Controles y las de depuración del estudio
export function teclasDelJuego() {
  const out = { KeyI: 'inspector (estudio)', KeyK: 'colisiones (estudio)', KeyP: 'spawns (estudio)', KeyR: 'rutas (estudio)', KeyL: 'luces (estudio)', KeyC: 'cámara libre (estudio)', KeyT: 'energía infinita (estudio)' };
  for (const [k, a] of Object.entries(ACCIONES)) out[tecla(k)] = a.nombre.toLowerCase();
  return out;
}
export function normalizarBarra(b = {}) {
  const ok = (x) => (x === 'vacio' || x in BOTONES ? x : 'vacio');
  const lista = (v, d) => d.map((x, i) => (Array.isArray(v) && v[i] !== undefined ? ok(v[i]) : x));
  return { centro: lista(b?.centro, BARRA_DEFECTO.centro), lado: lista(b?.lado, BARRA_DEFECTO.lado), ocultar_vacios: b?.ocultar_vacios === true,
    teclas: BARRA_DEFECTO.teclas.map((d, i) => (TECLA_RE.test(b?.teclas?.[i] ?? '') ? b.teclas[i] : d)) };
}
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const humanizar = (id) => String(id ?? '').replace(/^scene_/, '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// opts: stage, nombre (del jugador), personaje (nombre del personaje elegido), getZona() -> nombre de la escena
export function createWowHud({ stage, nombre = 'Viajero', personaje = '', getZona = () => '', nivel = 1 }) {
  const app = stage?.closest('.app') ?? document.querySelector('.app') ?? document.body;
  app.classList.add('wow');
  const compu = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Nombre de la zona: siempre pegado al minimapa, alrededor del círculo (también en el celular). Dónde va se elige en el
  // Studio > HUD > Nombre del lugar (hud.json > zona: angulo 0 = arriba, 90 = derecha, 180 = abajo; distancia en px).
  // Se acomoda con lo que mide el minimapa en pantalla, así sigue al minimapa aunque lo muevas o lo agrandes.
  const zona = document.createElement('div');
  zona.className = 'wow-zona';
  stage.append(zona);
  let zonaTxt = '';
  let zcfg = normalizarZona(null);
  addEventListener('coronda-hud', (e) => { zcfg = normalizarZona(e.detail?.zona); ubicarZona(); });
  try { if (window.corondaHud?.config?.zona) zcfg = normalizarZona(window.corondaHud.config.zona); } catch { /* nada */ }
  function ubicarZona() {
    const z = getZona() || '';
    if (z !== zonaTxt) { zonaTxt = z; zona.textContent = z; }
    const mapa = app.querySelector('.minimap');
    const ver = !!z && zcfg.visible && !!mapa && !mapa.hidden && mapa.offsetParent !== null;
    zona.hidden = !ver;
    if (!ver) return;
    const r = mapa.getBoundingClientRect(), base = (zona.offsetParent ?? stage).getBoundingClientRect();
    const a = (zcfg.angulo * Math.PI) / 180;
    zona.style.fontSize = `${zcfg.tamano}px`;
    // lo que sobresale el cartel según hacia dónde está (a los costados cuenta su ancho, arriba y abajo su alto)
    const radio = r.width / 2 + zcfg.distancia + Math.abs(Math.sin(a)) * zona.offsetWidth / 2 + Math.abs(Math.cos(a)) * zona.offsetHeight / 2;
    const cx = r.left + r.width / 2 + Math.sin(a) * radio, cy = r.top + r.height / 2 - Math.cos(a) * radio;
    zona.style.left = `${Math.round(cx - base.left)}px`; zona.style.top = `${Math.round(cy - base.top)}px`;
  }
  setInterval(ubicarZona, 150);

  if (!compu) return { compu, setFoto() {} };

  // Marco del jugador
  const marco = document.createElement('div');
  marco.className = 'wow-player';
  const inicial = (String(nombre).trim()[0] ?? '?').toUpperCase();
  marco.innerHTML = `<div class="wow-retrato" aria-hidden="true"><span>${esc(inicial)}</span><b class="wow-nivel" title="Nivel">${esc(nivel)}</b></div>
    <div class="wow-pinfo"><div class="wow-pnombre">${esc(nombre)}</div>${personaje ? `<div class="wow-pclase">${esc(personaje)}</div>` : ''}<div class="wow-pbarras"></div></div>`;
  stage.append(marco);
  const barras = marco.querySelector('.wow-pbarras');

  // Barra de botones: 3 casilleros al centro + 1 separado a cada lado
  const micro = document.createElement('div');
  micro.className = 'wow-micro';
  micro.setAttribute('role', 'toolbar'); micro.setAttribute('aria-label', 'Menú');
  micro.innerHTML = '<div class="wow-grupo izq"></div><div class="wow-grupo centro"></div><div class="wow-grupo der"></div>';
  stage.append(micro);
  const gCentro = micro.querySelector('.centro'), gIzq = micro.querySelector('.izq'), gDer = micro.querySelector('.der');
  const slots = [];
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('div');
    s.className = 'wow-slot'; s.dataset.slot = String(i + 1);
    (i < 3 ? gCentro : i === 3 ? gIzq : gDer).append(s);
    slots.push(s);
  }
  // Escondidos: los botones que no están en ningún casillero
  const guardados = document.createElement('div');
  guardados.hidden = true; guardados.className = 'wow-guardados';
  stage.append(guardados);
  let barra = { ...BARRA_DEFECTO };
  addEventListener('coronda-hud', (e) => { barra = normalizarBarra(e.detail?.barra); acomodar(); });
  try { if (window.corondaHud?.config?.barra) barra = normalizarBarra(window.corondaHud.config.barra); } catch { /* nada */ }
  // Está dentro de #stage: sin esto la cámara se queda con el clic (setPointerCapture) y los botones no responden
  for (const el of [marco, micro]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
  function acomodar() {
    const en = document.querySelector('.energia');
    if (en && en.parentElement !== barras) { en.classList.add('en-marco'); barras.append(en); }
    const ids = [...barra.centro, ...barra.lado];
    gIzq.hidden = barra.lado[0] === 'vacio' && barra.ocultar_vacios;
    gDer.hidden = barra.lado[1] === 'vacio' && barra.ocultar_vacios;
    for (const [id, cls] of Object.entries(BOTONES)) {
      const b = app.querySelector(`.${cls}`);
      if (!b) continue;
      const i = ids.indexOf(id);
      const dest = i >= 0 ? slots[i] : guardados;
      if (b.parentElement !== dest) dest.append(b);
    }
    slots.forEach((s, i) => { s.classList.toggle('vacio', !s.querySelector('button')); s.dataset.id = ids[i]; s.dataset.code = barra.teclas[i]; s.dataset.label = etiquetaTecla(barra.teclas[i]); });
  }
  acomodar();
  new MutationObserver(acomodar).observe(app, { childList: true, subtree: true });

  const retrato = marco.querySelector('.wow-retrato');
  function setFoto(url) {
    retrato.style.backgroundImage = url ? `url("${String(url).replace(/"/g, '')}")` : '';
    retrato.classList.toggle('con-foto', !!url);
  }
  return { compu, marco, micro, setFoto };
}
