// Caja de texto DENTRO del juego, como en Ocarina of Time: se dibuja en un lienzo chico (la misma resolución
// del juego, ej. 320x240) con letra de píxeles, y ese lienzo se pinta encima del mundo 3D en el mismo cuadro.
// Así queda pixelada, escalada y recortada igual que el resto de la imagen (no flota encima como una página web).
//
// La usa systems/dialogue.js (la lógica de la charla); acá solo se dibuja:
//   paginate(texto, lineasReservadas)  -> parte un texto en páginas que entran en la caja (salto de línea automático)
//   show({ name, page, shown, choices, sel, more })  -> qué dibujar ("more": 'next' = triángulo, 'end' = cuadrado)
//   hide(), render(renderer) (después de dibujar el mundo), pick(clientX, clientY) -> qué se tocó
//
// Para ajustar el aspecto: data/tables/dialogo.json (lo edita el Studio, pestaña 💬 Diálogos, y se ve al toque):
// posición, tamaño, ancho, renglones, fuente (la de píxeles o una normal), colores y la foto (mostrar, tamaño, lado).
// window.corondaDialogo.aplicar(cfg) lo cambia en vivo; .muestra(true) deja una caja de ejemplo en pantalla.
import * as THREE from 'three';
import { GLYPHS, FONT_HEIGHT, FONT_BASELINE } from './pixel-font.js';

export const STYLE = {
  lines: 4,              // renglones por caja (Ocarina usa 4). La caja mide siempre esto, aunque el texto sea corto
  valign: 'center',      // 'center' = el texto corto queda en el medio de la caja · 'top' = arriba
  align: 'left',         // 'left' = alineado a la izquierda · 'center' = cada renglón centrado
  lineHeight: 13,        // píxeles entre renglones
  maxWidth: 300,         // ancho máximo de la caja (con la foto a la derecha)
  padX: 12, padY: 9,     // margen interno
  padBottom: 10,         // margen de abajo (ahí va el triángulo, sin pisar el texto)
  bottom: 30,            // distancia al borde de abajo (arriba de la barra del HUD)
  radius: 8,             // esquinas redondeadas (px)
  borde: 2,              // grosor del marco dorado (px)
  space: 3,              // ancho del espacio
  // Caja: fondo azul con marco dorado
  fondoArriba: 'rgba(40, 78, 170, 0.95)',
  fondoAbajo: 'rgba(12, 32, 96, 0.95)',
  oro: '#d4af37', oroClaro: '#f6dc8c', oroOscuro: '#5e4416',
  text: '#ffffff',
  shadow: 'rgba(0, 0, 0, 0.75)',
  name: '#ffffff',       // nombre del que habla (en una placa arriba de la caja)
  choice: '#ffe28a',     // opciones (doradas)
  cursor: '#ffd34d',     // flechita de la opción elegida
  more: '#ffd34d',       // triángulo "sigue" / cuadrado "terminó"
  // Foto redonda del NPC a la derecha (data/tables/npcs.json > foto, npc_foto en Blender o "foto" en el diálogo)
  foto: 50,              // diámetro en píxeles
  fotoMargen: 10,        // espacio entre el texto y la foto, y entre la foto y el borde
  fotoFondo: '#0a1a4a',  // si el NPC no tiene foto: círculo con la inicial de su nombre
  fotoMostrar: true,     // false = sin foto (el texto usa todo el ancho)
  fotoLado: 'derecha',   // 'derecha' | 'izquierda'
  aro: '#d4af37',        // aro de la foto
  nombreLugar: 'foto',   // 'foto' = el nombre va debajo de la foto · 'arriba' = en una placa arriba de la caja
  nombrePlaca: true,     // el nombre dentro de una placa (fondo)
  nombreMarco: true,     // la placa del nombre con marco dorado
  nombreCol: 56,         // ancho mínimo de la columna foto + nombre (px)
  placaArriba: 'rgba(12, 32, 96, 0.95)', placaAbajo: 'rgba(12, 32, 96, 0.95)', // fondo de la placa del nombre
  offsetX: 0,            // corrimiento de la caja hacia la derecha (píxeles de la caja)
  fuente: 'pixel',       // 'pixel' = la letra de píxeles (Spleen) · o una fuente normal: 'Inter', 'Press Start 2P'…
  letra: 10,             // tamaño de la letra cuando es una fuente normal
  baseHeight: 240,       // la caja se dibuja como si la pantalla tuviera este alto, sea cual sea la resolución del juego.
                         // Más chico = caja y letra más grandes (ej. 200); más grande = más chicas (ej. 300)
};

// ---- Configuración desde data/tables/dialogo.json (y el Studio en vivo) ----
export const DIALOGO_DEFECTO = {
  x: 0, y: 30, escala: 1, ancho: 300, renglones: 4, fuente: 'pixel', letra: 10,
  colores: { fondo_arriba: '#284eaa', fondo_abajo: '#0c2060', oro: '#d4af37', texto: '#ffffff', nombre: '#ffffff', opciones: '#ffe28a',
    placa: '#0c2060', aro: '#d4af37', foto_fondo: '#081643', sombra: '#000000' },
  opacidad: 0.95, radio: 8, borde: 2,
  foto: { mostrar: true, tamano: 50, lado: 'derecha' },
  // Nombre del que habla: lugar 'foto' (debajo de la foto) o 'arriba' (placa arriba de la caja); placa = con fondo y marco
  nombre: { lugar: 'foto', placa: true, marco: true, ancho: 56 },
  // Escritura: letra_a_letra = el texto se escribe de a una letra (máquina de escribir) a "velocidad" letras por segundo;
  // false = cada página aparece entera de una
  escritura: { letra_a_letra: false, velocidad: 45 },
  // usar_paleta = los colores salen de la paleta de toda la UI (Studio > HUD, data/tables/hud.json); false = los de "colores"
  usar_paleta: true,
  // Cámara mientras hablás: se corre a la derecha (m), sube (m) y se acerca (m), así el NPC y la caja entran bien
  // fija = la cámara se queda quieta mirando al NPC (no se gira ni se hace zoom): distancia, altura y ángulo desde el NPC
  camara: { activa: true, derecha: 1.2, arriba: 0.2, acercar: 0.8, fija: false, distancia: 3.5, altura: 1.8, angulo: 35, mirar: 1.4 },
};
export const FUENTES_DIALOGO = ['pixel', 'Press Start 2P', 'VT323', 'Pixelify Sans', 'Silkscreen', 'Inter', 'Nunito', 'Cinzel', 'MedievalSharp', 'Georgia'];
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const num = (v, d, a, b) => { const x = Number(v); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;
const aclarar = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) + (255 - parseInt(hex.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('');
const oscurecer = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');
export function normalizarDialogo(cfg = {}) {
  const c = structuredClone(DIALOGO_DEFECTO);
  c.x = Math.round(num(cfg.x, 0, -600, 600)); c.y = Math.round(num(cfg.y, 30, -40, 230));
  c.escala = num(cfg.escala, 1, 0.5, 2.5); c.ancho = Math.round(num(cfg.ancho, 300, 160, 600));
  c.renglones = Math.round(num(cfg.renglones, 4, 2, 8)); c.letra = num(cfg.letra, 10, 6, 24);
  if (typeof cfg.fuente === 'string' && /^[\w ]{1,40}$/.test(cfg.fuente)) c.fuente = cfg.fuente;
  for (const k of Object.keys(c.colores)) if (COLOR_RE.test(cfg.colores?.[k] ?? '')) c.colores[k] = cfg.colores[k];
  c.opacidad = num(cfg.opacidad, 0.95, 0.2, 1);
  c.radio = num(cfg.radio, 8, 0, 40); c.borde = num(cfg.borde, 2, 0.5, 8);
  const cc = cfg.camara ?? {};
  c.camara = { activa: cc.activa !== false, derecha: num(cc.derecha, 1.2, -5, 5), arriba: num(cc.arriba, 0.2, -3, 3), acercar: num(cc.acercar, 0.8, -5, 5),
    fija: cc.fija === true, distancia: num(cc.distancia, 3.5, 0.5, 15), altura: num(cc.altura, 1.8, -2, 10), angulo: num(cc.angulo, 35, -180, 180), mirar: num(cc.mirar, 1.4, 0, 4) };
  c.usar_paleta = cfg.usar_paleta !== false;
  c.escritura = { letra_a_letra: cfg.escritura?.letra_a_letra === true, velocidad: Math.round(num(cfg.escritura?.velocidad, 45, 5, 200)) };
  c.nombre = { lugar: cfg.nombre?.lugar === 'arriba' ? 'arriba' : 'foto', placa: cfg.nombre?.placa !== false, marco: cfg.nombre?.marco !== false, ancho: Math.round(num(cfg.nombre?.ancho, 56, 20, 160)) };
  c.foto = { mostrar: cfg.foto?.mostrar !== false, tamano: Math.round(num(cfg.foto?.tamano, 50, 20, 120)), lado: cfg.foto?.lado === 'izquierda' ? 'izquierda' : 'derecha' };
  return c;
}
const fuentesPedidas = new Set(['pixel', 'Georgia', 'Inter']);
// Paleta de toda la UI -> colores de la caja (la manda src/ui/hud-tema.js)
function deLaPaleta(c) {
  const p = typeof window !== 'undefined' ? window.corondaPaleta : null;
  if (!c.usar_paleta || !p) return;
  const ok = (v) => COLOR_RE.test(v ?? '');
  const m = { fondo_arriba: p.fondo_arriba, fondo_abajo: p.fondo_abajo, oro: p.oro, texto: p.texto, nombre: p.nombres, opciones: p.acento,
    placa: p.fondo_abajo, aro: p.oro, foto_fondo: ok(p.fondo_abajo) ? oscurecer(p.fondo_abajo, 0.3) : null };
  for (const [k, v] of Object.entries(m)) if (ok(v)) c.colores[k] = v;
}
function aplicarDialogo(cfg) {
  const c = normalizarDialogo(cfg);
  deLaPaleta(c);
  Object.assign(STYLE, {
    offsetX: c.x, bottom: c.y, baseHeight: Math.round(240 / c.escala), maxWidth: c.ancho, lines: c.renglones,
    fuente: c.fuente, letra: c.letra, lineHeight: c.fuente === 'pixel' ? 13 : Math.round(c.letra * 1.3),
    fondoArriba: rgba(c.colores.fondo_arriba, c.opacidad), fondoAbajo: rgba(c.colores.fondo_abajo, c.opacidad),
    oro: c.colores.oro, oroClaro: aclarar(c.colores.oro, 0.5), oroOscuro: oscurecer(c.colores.oro, 0.55),
    text: c.colores.texto, name: c.colores.nombre, choice: c.colores.opciones, cursor: c.colores.opciones, more: c.colores.opciones,
    radius: c.radio, borde: c.borde, camara: c.camara, escritura: c.escritura,
    fotoMostrar: c.foto.mostrar, foto: c.foto.tamano, fotoLado: c.foto.lado,
    fotoFondo: c.colores.foto_fondo, aro: c.colores.aro, shadow: rgba(c.colores.sombra, 0.75),
    placaArriba: rgba(c.colores.placa, Math.max(c.opacidad, 0.85)), placaAbajo: rgba(oscurecer(c.colores.placa, 0.25), Math.max(c.opacidad, 0.85)),
    nombreLugar: c.nombre.lugar, nombrePlaca: c.nombre.placa, nombreMarco: c.nombre.marco, nombreCol: c.nombre.ancho,
  });
  if (!fuentesPedidas.has(c.fuente) && typeof document !== 'undefined') {
    fuentesPedidas.add(c.fuente);
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(c.fuente).replace(/%20/g, '+')}&display=swap`;
    document.head.append(l);
  }
  return c;
}

// Letras que la fuente no tiene: se reemplazan por parecidas
const SUBS = { '“': '"', '”': '"', '«': '"', '»': '"', '‘': "'", '’': "'", '…': '...', '—': '-', '–': '-', '\t': ' ' };

const glyphCache = new Map();
function glyph(ch) {
  let g = glyphCache.get(ch);
  if (g) return g;
  const code = GLYPHS[ch] ?? GLYPHS['?'];
  const rows = [];
  for (let i = 0; i < FONT_HEIGHT; i++) rows.push(parseInt(code.slice(1 + i * 2, 3 + i * 2), 16));
  g = { w: parseInt(code[0], 16), rows };
  glyphCache.set(ch, g);
  return g;
}
const esPixel = () => STYLE.fuente === 'pixel';
const fuenteCss = () => `${STYLE.letra}px "${STYLE.fuente}", system-ui, sans-serif`;
const medidor = document.createElement('canvas').getContext('2d');
const anchos = new Map(); // fuente -> Map(letra -> ancho)
function advance(ch) {
  if (esPixel()) return ch === ' ' ? STYLE.space : glyph(ch).w + 1;
  const f = fuenteCss();
  let m = anchos.get(f);
  if (!m) { m = new Map(); anchos.set(f, m); }
  let w = m.get(ch);
  if (w === undefined) { medidor.font = f; w = medidor.measureText(ch).width; m.set(ch, w); }
  return w;
}
const altoLetra = () => (esPixel() ? FONT_HEIGHT : Math.round(STYLE.letra * 1.15));

function normalizeText(t) {
  let out = '';
  for (const ch of String(t).replace(/\r/g, '').replace(/\\n/g, '\n')) out += SUBS[ch] ?? ch;
  return out;
}

// Lugar que ocupa la foto a la derecha del texto (siempre se reserva: si el NPC no tiene foto va su inicial)
// Con el nombre debajo de la foto, la columna es al menos tan ancha como STYLE.nombreCol
const nombreBajo = () => STYLE.fotoMostrar && STYLE.nombreLugar === 'foto';
const colFoto = () => (nombreBajo() ? Math.max(STYLE.foto, STYLE.nombreCol) : STYLE.foto);
const fotoEspacio = () => (STYLE.fotoMostrar ? colFoto() + STYLE.fotoMargen * 2 - STYLE.padX : 0);
const fotoIzq = () => STYLE.fotoMostrar && STYLE.fotoLado === 'izquierda';

// Fotos de los NPC: se cargan una vez y la caja se vuelve a dibujar cuando llegan
const fotos = new Map(); // url -> { img, ok }

// Medidas de la caja para una pantalla de W x H
function boxGeom(W, H, lineCount) {
  const w = Math.min(STYLE.maxWidth, W - 16);
  const h = STYLE.padY + Math.max(STYLE.lines, lineCount) * STYLE.lineHeight + STYLE.padBottom;
  return { x: Math.round((W - w) / 2 + STYLE.offsetX), y: H - STYLE.bottom - h, w, h };
}

export function createTextbox({ renderer, retro = null, onMuestra = () => {} }) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  const hudScene = new THREE.Scene();
  const hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  hudScene.add(quad);

  let W = 0, H = 0;
  let state = null;     // lo que se está mostrando (null = caja cerrada)
  let dirty = false;
  let blink = 0;        // reloj para el triángulo que rebota
  let hits = [];        // zonas de las opciones, para el mouse / toque
  let boxRect = null;
  const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Resolución de la caja: siempre STYLE.baseHeight (240) de alto y el ancho que corresponda a la pantalla, sin importar
  // a qué resolución corre el juego (320x240, 800x600 o pantalla completa). Así la caja y la letra miden siempre lo mismo
  // en proporción a la pantalla, como en Ocarina. Después se estira a la imagen del juego con píxeles nítidos.
  // Con una fuente normal (no la de píxeles) el lienzo se dibuja K veces más grande, así las letras salen nítidas;
  // todas las medidas siguen en "píxeles de la caja" (ctx.setTransform hace la cuenta).
  let K = 1;
  function fit() {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()); // con retro también: la imagen toma la forma de la ventana (ver resize en game.js)
    // Si la pantalla es angosta (ej. la vista previa del Studio o un celular parado) también se achica para que entre
    // de ancho: el lienzo virtual mide al menos baseHeight × 4/3 de ancho.
    const esc = Math.min(size.y / STYLE.baseHeight, size.x / (STYLE.baseHeight * 4 / 3)) || 1;
    const h = Math.max(1, Math.round(size.y / esc));
    const w = Math.max(1, Math.round(size.x / esc));
    const k = 3; // siempre 3× más grande: bordes y curvas lisos (la letra de píxeles igual se ve en bloques nítidos)
    if (w !== W || h !== H || k !== K) {
      W = w; H = h; K = k;
      canvas.width = w * k; canvas.height = h * k;
      const filtro = THREE.LinearFilter;
      texture.magFilter = filtro; texture.minFilter = filtro;
      texture.dispose(); // el lienzo cambió de tamaño: three.js tiene que volver a crear la textura
      dirty = true;
    }
  }

  // ---- Armado de páginas ----
  // Devuelve una lista de páginas; cada una es { lines: [[{ ch, x }]], count, text } donde count = letras a escribir.
  // `reserve`: renglones que quedan libres en la última página (para las opciones).
  function paginate(text, reserve = 0) {
    fit();
    const inner = boxGeom(W, H, 0).w - STYLE.padX * 2 - fotoEspacio();
    const lines = [];
    for (const para of normalizeText(text).split('\n')) {
      let line = [], x = 0;
      const words = para.split(/( +)/).filter((p) => p !== '');
      if (!words.length) { lines.push([]); continue; }
      for (const word of words) {
        const ww = [...word].reduce((a, ch) => a + advance(ch), 0);
        if (word.trim() === '') { // espacios: se ponen solo si no empiezan un renglón
          if (line.length) { for (const ch of word) { line.push({ ch, x }); x += advance(ch); } }
          continue;
        }
        if (x + ww > inner && line.length) { // no entra: renglón nuevo (sin los espacios del final)
          while (line.length && line[line.length - 1].ch === ' ') line.pop();
          lines.push(line); line = []; x = 0;
        }
        for (const ch of word) { // palabra más larga que la caja: se corta donde haga falta
          if (x + advance(ch) - 1 > inner && line.length) { lines.push(line); line = []; x = 0; }
          line.push({ ch, x }); x += advance(ch);
        }
      }
      while (line.length && line[line.length - 1].ch === ' ') line.pop();
      lines.push(line);
    }
    // Repartir en cajas de STYLE.lines renglones; la última deja lugar a las opciones (si no entran, va una caja más)
    const per = STYLE.lines;
    const pages = [];
    for (let i = 0; i < lines.length; i += per) pages.push(lines.slice(i, i + per));
    const keep = Math.max(1, per - reserve);
    if (reserve && pages[pages.length - 1].length > keep) {
      const last = pages.pop();
      pages.push(last.slice(0, last.length - keep), last.slice(last.length - keep));
    }
    return pages.map((pl) => ({
      lines: pl,
      count: pl.reduce((a, l) => a + l.length, 0),
      text: pl.map((l) => l.map((g) => g.ch).join('')).join('\n'),
    }));
  }

  // ---- Dibujo ----
  function px(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }

  // Rectángulo con esquinas redondeadas, fila por fila (sin suavizado, y sin pisar el semitransparente)
  function roundRect(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    for (let row = 0; row < h; row++) {
      const d = row < r ? r - row : row >= h - r ? row - (h - r) + 1 : 0;
      const inset = d ? Math.round(r - Math.sqrt(Math.max(0, r * r - d * d))) : 0;
      ctx.fillRect(x + inset, y + row, w - inset * 2, 1);
    }
  }

  // Caja azul con marco dorado: borde oscuro, dorado (más claro arriba), filete oscuro adentro y esquinas con un rombo
  // Caja azul con marco dorado, con bordes suaves (sin escalones de píxeles) y esquinas redondeadas (STYLE.radius).
  // STYLE.borde = grosor del marco dorado. Se dibuja con trazos de verdad: el lienzo va K veces más grande, así queda liso.
  function camino(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  }
  function marco(x, y, w, h, r = STYLE.radius, fondo = null) {
    const bd = Math.max(0.5, STYLE.borde);
    ctx.save();
    // contorno oscuro + marco dorado (degradé de claro arriba a dorado abajo)
    camino(x, y, w, h, r); ctx.fillStyle = STYLE.oroOscuro; ctx.fill();
    const go = ctx.createLinearGradient(0, y, 0, y + h);
    go.addColorStop(0, STYLE.oroClaro); go.addColorStop(0.35, STYLE.oro); go.addColorStop(1, STYLE.oro);
    camino(x + 0.6, y + 0.6, w - 1.2, h - 1.2, Math.max(0, r - 0.6)); ctx.fillStyle = go; ctx.fill();
    // fondo azul
    const i = 0.6 + bd;
    const g = ctx.createLinearGradient(0, y + i, 0, y + h - i);
    g.addColorStop(0, fondo?.[0] ?? STYLE.fondoArriba); g.addColorStop(1, fondo?.[1] ?? STYLE.fondoAbajo);
    camino(x + i, y + i, w - i * 2, h - i * 2, Math.max(0, r - i));
    ctx.save(); ctx.clip(); ctx.clearRect(x, y, w, h); ctx.restore(); // que la opacidad del fondo deje ver el juego
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 0.6; ctx.strokeStyle = STYLE.oroOscuro; ctx.stroke(); // filete oscuro adentro del dorado
    ctx.restore();
  }

  // Alto de la placa del nombre
  const altoPlaca = () => altoLetra() + (STYLE.nombrePlaca ? 6 : 2);
  // Foto redonda del NPC a la derecha, con aro dorado. Sin foto: la inicial de su nombre.
  // Con el nombre debajo: foto + nombre van centrados juntos en la columna. Devuelve dónde quedó la foto.
  function dibujarFoto(b, url, nombre) {
    if (!STYLE.fotoMostrar) return null;
    const d = STYLE.foto, rad = d / 2, col = colFoto();
    const cx = fotoIzq() ? b.x + STYLE.fotoMargen + col / 2 : b.x + b.w - STYLE.fotoMargen - col / 2;
    const grupo = d + (nombreBajo() && nombre ? 4 + altoPlaca() : 0);
    const cy = Math.round(b.y + (b.h - grupo) / 2 + rad);
    let f = url ? fotos.get(url) : null;
    if (url && !f) {
      f = { img: new Image(), ok: false };
      f.img.onload = () => { f.ok = true; dirty = true; };
      f.img.onerror = () => { console.warn(`Diálogo: no se pudo cargar la foto ${url}`); };
      f.img.src = url;
      fotos.set(url, f);
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, rad + 2, 0, Math.PI * 2); ctx.fillStyle = STYLE.oroOscuro; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, rad + 1, 0, Math.PI * 2); ctx.fillStyle = STYLE.aro; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, rad - 1, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    if (f?.ok) {
      // recorte cuadrado del centro de la imagen, para que no se deforme
      const iw = f.img.naturalWidth, ih = f.img.naturalHeight, lado = Math.min(iw, ih);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(f.img, (iw - lado) / 2, (ih - lado) / 2, lado, lado, cx - rad, cy - rad, d, d);
    } else {
      ctx.fillStyle = STYLE.fotoFondo; ctx.fillRect(cx - rad, cy - rad, d, d);
    }
    ctx.restore();
    if (!f?.ok && nombre) { // la inicial, con letra de píxeles al doble de tamaño
      const ch = normalizeText(String(nombre).trim()[0] ?? '?').toUpperCase();
      const g = glyph(ch);
      const s2 = 2, gx = Math.round(cx - (g.w * s2) / 2), gy = Math.round(cy - (FONT_HEIGHT * s2) / 2);
      ctx.fillStyle = STYLE.oroClaro;
      for (let r = 0; r < FONT_HEIGHT; r++) for (let c = 0; c < g.w; c++) if (g.rows[r] >> c & 1) ctx.fillRect(gx + c * s2, gy + r * s2, s2, s2);
    }
    return { cx, cy, rad };
  }
  // Nombre del que habla: debajo de la foto (centrado) o en una placa arriba a la izquierda de la caja
  function dibujarNombre(b, nombre, f) {
    const n = layoutLine(nombre);
    const bajo = !!(f && nombreBajo());
    const conPlaca = STYLE.nombrePlaca || !bajo; // arriba de la caja siempre va en placa
    const th = altoLetra() + (conPlaca ? 6 : 2), pad = conPlaca ? 7 : 0;
    const tw = Math.round(n.w + pad * 2);
    let nx, ny;
    if (bajo) {
      nx = Math.round(f.cx - tw / 2); ny = Math.round(f.cy + f.rad + 4);
      nx = Math.max(b.x + 4, Math.min(nx, b.x + b.w - 4 - tw)); // que no se salga de la caja
    } else { nx = b.x + 10; ny = b.y - th + 2; }
    const rr = Math.min(STYLE.radius, th / 2);
    if (conPlaca && STYLE.nombreMarco) marco(nx, ny, tw, th, rr, [STYLE.placaArriba, STYLE.placaAbajo]);
    else if (conPlaca) { // solo el fondo, sin marco dorado
      ctx.save();
      const g = ctx.createLinearGradient(0, ny, 0, ny + th);
      g.addColorStop(0, STYLE.placaArriba); g.addColorStop(1, STYLE.placaAbajo);
      camino(nx, ny, tw, th, rr); ctx.fillStyle = g; ctx.fill();
      ctx.restore();
    }
    drawRun(n.chars, nx + pad, ny + (conPlaca ? 3 : 1), STYLE.name);
  }

  function drawGlyph(ch, x, y, color) {
    if (ch === ' ') return;
    if (!esPixel()) { ctx.font = fuenteCss(); ctx.textBaseline = 'top'; ctx.fillStyle = color; ctx.fillText(ch, x, y + 1); return; }
    const g = glyph(ch);
    ctx.fillStyle = color;
    for (let r = 0; r < FONT_HEIGHT; r++) {
      const bits = g.rows[r];
      if (!bits) continue;
      for (let c = 0; c < g.w; c++) if (bits >> c & 1) ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
  function drawRun(chars, x, y, color, limit = Infinity) {
    let n = 0;
    for (const g of chars) { if (n++ >= limit) break; drawGlyph(g.ch, x + g.x + 1, y + 1, STYLE.shadow); }
    n = 0;
    for (const g of chars) { if (n++ >= limit) break; drawGlyph(g.ch, x + g.x, y, color); }
  }
  function layoutLine(str) {
    let x = 0; const out = [];
    for (const ch of normalizeText(str)) { out.push({ ch, x }); x += advance(ch); }
    return { chars: out, w: x };
  }

  let oculta = false; // una ventana (la de compra de la carpintería) tapa el diálogo: la caja no se dibuja
  function draw() {
    dirty = false;
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.clearRect(0, 0, W, H);
    hits = [];
    boxRect = null;
    if (!state || oculta) return;
    const { page, choices = [] } = state;
    // Renglones que ocupa esta caja: el texto + las opciones (aunque todavía no se vean, así el texto no salta)
    const lineCount = page.lines.length + Math.max(state.reserve ?? 0, state.choicesVisible ? choices.length : 0);
    const b = boxGeom(W, H, lineCount);
    const boxLines = Math.max(STYLE.lines, lineCount);
    const top = b.y + STYLE.padY + (STYLE.valign === 'center' ? Math.floor(((boxLines - lineCount) * STYLE.lineHeight) / 2) : 0);
    const inner = b.w - STYLE.padX * 2 - fotoEspacio();
    const tx = b.x + STYLE.padX + (fotoIzq() ? fotoEspacio() : 0); // donde empieza el texto
    const offsetX = (chars) => { // para align 'center'
      if (STYLE.align !== 'center' || !chars.length) return 0;
      const last = chars[chars.length - 1];
      return Math.floor((inner - (last.x + advance(last.ch) - 1)) / 2);
    };
    boxRect = b;
    marco(b.x, b.y, b.w, b.h);
    const f = dibujarFoto(b, state.foto, state.name);
    if (state.name) dibujarNombre(b, state.name, f);

    // Texto (solo las letras ya "escritas")
    let left = state.shown;
    let y = top;
    for (const line of page.lines) {
      if (left > 0) drawRun(line, tx + offsetX(line), y, STYLE.text, left);
      left -= line.length;
      y += STYLE.lineHeight;
    }

    // Opciones
    if (state.choicesVisible) {
      let budget = state.choiceShown ?? Infinity; // letras ya escritas de las opciones
      const picking = state.picking ?? true;
      choices.forEach((c, i) => {
        const l = layoutLine(c);
        const cx = tx + 12;
        if (budget > 0) drawRun(l.chars, cx, y, STYLE.choice, budget);
        budget -= l.chars.length;
        if (picking) hits.push({ i, x: b.x, y: y - 1, w: b.w, h: STYLE.lineHeight });
        if (picking && i === state.sel) { // flechita ►
          const ax = tx + (reduceMotion() ? 0 : Math.round(Math.sin(blink * 8) + 1) - 1);
          for (let k = 0; k < 4; k++) px(ax + k, y + 2 + k, 1, 7 - k * 2, STYLE.cursor);
        }
        y += STYLE.lineHeight;
      });
    }

    // Indicador abajo a la derecha: ▼ (sigue) o ■ (terminó)
    if (state.more) {
      const bx = b.x + b.w - (fotoIzq() ? 0 : fotoEspacio()) - 16;
      const bounce = reduceMotion() ? 0 : Math.round((Math.sin(blink * 7) + 1) * 1);
      const by = b.y + b.h - 8 + bounce - 1;
      if (state.more === 'next') {
        for (let k = 0; k < 4; k++) px(bx + k, by + k, 7 - k * 2, 1, STYLE.more);
        px(bx - 1, by - 1, 9, 1, 'rgba(0,0,0,0.5)');
      } else {
        px(bx + 1, by, 5, 5, STYLE.more);
      }
    }
  }

  // Pantalla -> coordenadas del lienzo virtual (el canvas del juego puede estar escalado con barras negras)
  function toVirtual(clientX, clientY) {
    const el = renderer.domElement;
    const r = el.getBoundingClientRect();
    const bw = el.width, bh = el.height;
    const s = Math.min(r.width / bw, r.height / bh);
    const cw = bw * s, ch = bh * s;
    const ox = r.left + (r.width - cw) / 2, oy = r.top + (r.height - ch) / 2;
    return { x: ((clientX - ox) / cw) * W, y: ((clientY - oy) / ch) * H };
  }

  // Configuración: data/tables/dialogo.json al arrancar; el Studio la cambia en vivo con window.corondaDialogo
  let ejemplo = false;
  let ultimaCfg = {};
  function aplicar(cfg) {
    ultimaCfg = cfg ?? {};
    const c = aplicarDialogo(cfg);
    anchos.clear(); dirty = true;
    if (!esPixel() && document.fonts?.load) document.fonts.load(fuenteCss()).then(() => { anchos.clear(); if (ejemplo) muestra(true); dirty = true; }).catch(() => {});
    if (ejemplo) { muestra(true); try { onMuestra(true); } catch { /* nada */ } } // la cámara de ejemplo toma lo nuevo
    return c;
  }
  function muestra(on) {
    const antes = ejemplo;
    ejemplo = !!on;
    if (antes !== ejemplo) { try { onMuestra(ejemplo); } catch { /* nada */ } }
    if (!on) { state = null; dirty = true; return; }
    const pages = paginate('¡Hola! Así se ve la caja de diálogo. Cambiá la posición, el tamaño, la fuente y la foto desde el Studio.', 2);
    state = { name: 'Claude', foto: null, page: pages[pages.length - 1], shown: 9999, choices: ['Encargar un mueble', 'Nada, gracias'],
      choicesVisible: true, choiceShown: Infinity, picking: true, sel: 0, more: null, reserve: 2 };
    try { state.foto = window.corondaDialogo?.fotoEjemplo ?? null; } catch { /* nada */ }
    dirty = true;
  }
  fetch('data/tables/dialogo.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).then(aplicar).catch(() => aplicar({}));
  addEventListener('coronda-paleta', () => aplicar(ultimaCfg)); // cambió la paleta de la UI: la caja también
  window.corondaDialogo = { aplicar, muestra, normalizar: normalizarDialogo, DEFECTO: DIALOGO_DEFECTO, FUENTES: FUENTES_DIALOGO, fotoEjemplo: null, get estado() { return state; } };

  return {
    STYLE,
    get escritura() { return STYLE.escritura ?? DIALOGO_DEFECTO.escritura; }, // letra por letra o entera
    get camara() { return STYLE.camara ?? DIALOGO_DEFECTO.camara; }, // cómo se corre la cámara mientras hablás
    paginate,
    show(next) { ejemplo = false; state = next; dirty = true; },
    hide() { state = null; dirty = true; },
    get visible() { return !!state; },
    ocultar(on) { oculta = !!on; dirty = true; draw(); }, // esconde la caja mientras hay otra ventana encima
    // { choice: i } si se tocó una opción, { box: true } si se tocó la caja, null si fue afuera
    pick(clientX, clientY) {
      if (!state) return null;
      const p = toVirtual(clientX, clientY);
      for (const h of hits) if (p.x >= h.x && p.x < h.x + h.w && p.y >= h.y && p.y < h.y + h.h) return { choice: h.i };
      if (boxRect && p.x >= boxRect.x && p.x < boxRect.x + boxRect.w && p.y >= boxRect.y - 14 && p.y < boxRect.y + boxRect.h) return { box: true };
      return null;
    },
    update(dt) {
      if (!state) return;
      blink += dt;
      if (!reduceMotion() && (state.more || state.choicesVisible)) dirty = true; // el triángulo y la flechita se mueven
    },
    // Llamar después de renderer.render(mundo): pinta la caja encima, en el mismo cuadro
    render() {
      fit();
      if (dirty) { draw(); texture.needsUpdate = true; }
      if (!state) return;
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(hudScene, hudCam);
      renderer.autoClear = auto;
    },
  };
}
