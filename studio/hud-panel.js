// Pestaña "HUD" del Coronda Studio: Diseñador de HUD. Cambia colores, fuente, tamaños, posiciones e íconos del HUD
// (el estilo WoW de index.html) y lo muestra al toque en la vista previa. Se guarda en data/tables/hud.json.
// El juego lo aplica con src/ui/hud-tema.js (este panel usa sus mismas listas: ELEMENTOS, ICONOS, FUENTES, COLORES).
//
// opts: root, api(path), quiet (Map), toast(msg, err), win() -> window de la vista previa, verHud() -> saca la vista previa del HUD viejo
import { ELEMENTOS, ICONOS, FUENTES, COLORES, PALETAS, DEFECTO, normalizar } from '/src/ui/hud-tema.js';
import { BOTONES_NOMBRES, TECLA_RE, etiquetaTecla, teclasDelJuego } from '/src/ui/wow-hud.js';

const FILE = 'data/tables/hud.json';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createHudPanel({ root, api, quiet, toast = () => {}, win = () => null, verHud = () => {} }) {
  let esperando = -1; // casillero que está esperando una tecla nueva
  let cfg = normalizar({}), extra = {}, elegido = 'marco', moviendo = false, iconosSvg = [];
  root.innerHTML = `
    <div class="hd-top">
      <p class="note">El HUD se ve en <b>index.html</b> y en <b>dev.html</b> (la vista previa, sin servidor). Los cambios se ven al toque en la vista previa y se guardan solos en <code>${FILE}</code>.</p>
      <div class="mp-row"><button type="button" id="hdVer">👁 Ver el HUD en la vista previa</button><button type="button" id="hdMover" title="Arrastrá cada parte del HUD con el mouse en la vista previa">✥ Mover arrastrando</button><button type="button" id="hdTextos" title="Clic en cualquier texto de la vista previa, escribilo de nuevo y Enter lo guarda">✎ Editar textos</button></div>
      <div id="hdTextosLista"></div>
      <div id="hdEstado" class="k"></div>
    </div>
    <div class="mp-sec"><b>🎨 Paleta de toda la UI</b>
      <span class="k">Una sola paleta para todo el juego: HUD, botones, avisos (E Hablar, E Entrar…), mensajes, mochila, menús, ventanas, tienda, menú de inicio y la caja de diálogo.</span>
      <div class="mp-row" id="hdPaletas">${Object.entries(PALETAS).map(([k, p]) => `<button type="button" data-paleta="${k}" title="Poner esta paleta"><span class="hd-muestra" style="background:linear-gradient(180deg,${p.colores.fondo_arriba},${p.colores.fondo_abajo});border-color:${p.colores.oro}"></span>${esc(p.nombre)}</button>`).join('')}</div>
      <div class="hd-colores" id="hdColores"></div></div>
    <div class="mp-sec"><b>▢ Bordes de toda la UI</b>
      <span class="k">Ventanas, botones, avisos (E Hablar…), casilleros de la mochila, barras y mensajes.</span>
      <label>Redondeo de las esquinas (px) <span class="hd-rango"><input type="range" id="hdRadio" min="0" max="30" step="1"><output id="hdRadioO"></output></span></label>
      <label>Grosor del marco (px) <span class="hd-rango"><input type="range" id="hdGrosor" min="0" max="8" step="0.5"><output id="hdGrosorO"></output></span></label>
    </div>
    <div class="mp-sec"><b>📍 Nombre del lugar</b>
      <span class="k">Va siempre pegado al minimapa, alrededor del círculo: si movés o agrandás el minimapa, lo sigue.</span>
      <label>Mostrarlo <input type="checkbox" id="hdZonaVer"></label>
      <div class="mp-row"><button type="button" data-zang="0">Arriba</button><button type="button" data-zang="90">Derecha</button><button type="button" data-zang="180">Abajo</button><button type="button" data-zang="270">Izquierda</button></div>
      <label>Ángulo alrededor (°; 0 = arriba) <span class="hd-rango"><input type="range" id="hdZonaAng" min="0" max="359" step="1"><output id="hdZonaAngO"></output></span></label>
      <label>Separación del borde (px) <span class="hd-rango"><input type="range" id="hdZonaDist" min="-40" max="80" step="1"><output id="hdZonaDistO"></output></span></label>
      <label>Tamaño de la letra (px) <span class="hd-rango"><input type="range" id="hdZonaTam" min="8" max="40" step="1"><output id="hdZonaTamO"></output></span></label>
    </div>
    <div class="mp-sec"><b>▦ Barra de botones</b>
      <span class="k">Abajo al centro: 3 casilleros al centro y 1 separado a cada lado. Elegí qué va en cada uno y con qué tecla se abre (tocá el botón de la tecla y apretá la que quieras). Un botón que no está en ningún casillero no se ve.</span>
      <div id="hdBarra"></div>
      <label>Esconder los de los costados si están vacíos <input type="checkbox" id="hdOcultar"></label>
    </div>
    <div class="mp-sec"><b>🛠 Modo construcción (casa)</b>
      <span class="k">La barra de opciones de arriba y la de objetos de abajo. Para moverlas o agrandarlas: <i>Partes del HUD</i> > Construcción.</span>
      <div class="mp-row"><button type="button" id="hdConsProbar" title="Entra a una casa de prueba en la vista previa y abre el modo construcción">🛠 Probar en la vista previa</button></div>
      <label>Colores de la paleta de toda la UI <input type="checkbox" data-cons="usar_paleta"></label>
      <div data-cons-colores class="hd-colores"></div>
      <label>Bordes iguales a los de toda la UI <input type="checkbox" data-cons="bordes_iguales"></label>
      <div data-cons-bordes>
        <label>Redondeo (px) <span class="hd-rango"><input type="range" min="0" max="30" step="1" data-cons="radio"><output></output></span></label>
        <label>Grosor del marco (px) <span class="hd-rango"><input type="range" min="0" max="8" step="0.5" data-cons="grosor"><output></output></span></label>
      </div>
      <label>Tamaño de los objetos (px) <span class="hd-rango"><input type="range" min="56" max="180" step="2" data-cons="tarjeta"><output></output></span></label>
      <label>Ancho de la barra de objetos (px) <span class="hd-rango"><input type="range" min="360" max="1800" step="10" data-cons="ancho"><output></output></span></label>
      <label>Letra de las opciones (px) <span class="hd-rango"><input type="range" min="9" max="22" step="0.5" data-cons="letra"><output></output></span></label>
    </div>
    <div class="mp-sec"><b>Letra y tamaño</b>
      <label>Fuente de los títulos <select id="hdFuente">${FUENTES.map((f) => `<option>${esc(f)}</option>`).join('')}</select></label>
      <label>Tamaño de todo el HUD <span class="hd-rango"><input type="range" id="hdEscala" min="0.5" max="2" step="0.05"><output id="hdEscalaO"></output></span></label>
    </div>
    <div class="mp-sec"><b>Partes del HUD</b>
      <div class="hd-elems" id="hdElems"></div>
      <div class="hd-edit" id="hdEdit"></div>
    </div>
    <div class="mp-sec"><b>Íconos del menú</b><span class="k">Un emoji o una imagen de assets/icons (vacío = el de siempre).</span><div id="hdIconos"></div><datalist id="hdSvgs"></datalist></div>
    <div class="mp-sec"><div class="mp-row"><button type="button" id="hdReset">Restablecer todo</button><button type="button" id="hdCodigo">Abrir hud.json</button></div></div>`;
  const $ = (s) => root.querySelector(s);

  // ---- aplicar y guardar ----
  const hud = () => { try { return win()?.corondaHud ?? null; } catch { return null; } };
  function estado() {
    const h = hud();
    $('#hdEstado').textContent = h ? (moviendo ? 'Modo mover: arrastrá las partes en la vista previa.' : 'Vista previa conectada ✓') : 'La vista previa no muestra el HUD: tocá «Ver el HUD en la vista previa».';
  }
  function aplicarVivo() { try { hud()?.aplicar(cfg); } catch { /* la vista previa se está recargando */ } }
  let guardarT = 0;
  function guardar() {
    clearTimeout(guardarT);
    guardarT = setTimeout(async () => {
      quiet.set(FILE, Date.now());
      const body = JSON.stringify({ ...extra, ...cfg }, null, 2) + '\n';
      const r = await fetch(api(FILE), { method: 'PUT', body });
      quiet.set(FILE, Date.now());
      toast(r.ok ? 'HUD guardado ✓' : 'No se pudo guardar el HUD', !r.ok);
    }, 450);
  }
  const cambio = () => { aplicarVivo(); guardar(); };

  // ---- dibujar ----
  function dibujar() {
    $('#hdColores').innerHTML = Object.entries(COLORES).map(([k, n]) => `<label class="hd-color"><input type="color" data-color="${k}" value="${esc(cfg.colores[k])}"><span>${esc(n)}</span>${cfg.colores[k] !== DEFECTO.colores[k] ? `<button type="button" class="hd-x" data-colreset="${k}" title="Volver al de siempre">↺</button>` : ''}</label>`).join('');
    $('#hdFuente').value = FUENTES.includes(cfg.fuente) ? cfg.fuente : FUENTES[0];
    const opciones = (v) => Object.entries(BOTONES_NOMBRES).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
    $('#hdBarra').innerHTML = [...cfg.barra.centro.map((v, i) => [`Centro ${i + 1}`, 'centro', i, v, i + 1]), ...cfg.barra.lado.map((v, i) => [i ? 'Derecha (separado)' : 'Izquierda (separado)', 'lado', i, v, i + 4])]
      .map(([n, g, i, v, num]) => { const code = cfg.barra.teclas[num - 1], ojo = teclasDelJuego()[code];
        return `<label>${esc(n)} <span class="hd-barra-fila"><select data-barra="${g}" data-i="${i}">${opciones(v)}</select><button type="button" class="hd-tecla${esperando === num - 1 ? ' on' : ''}" data-tecla="${num - 1}" title="Tocá y apretá la tecla que quieras">${esperando === num - 1 ? 'Apretá una tecla…' : `⌨ ${esc(etiquetaTecla(code))}`}</button></span></label>${ojo ? `<span class="k" style="color:#f0b54a">⚠ ${esc(etiquetaTecla(code))} ya la usa el juego (${esc(ojo)})</span>` : ''}`; }).join('');
    const zz = cfg.zona; $('#hdZonaVer').checked = zz.visible;
    $('#hdZonaAng').value = ((zz.angulo % 360) + 360) % 360; $('#hdZonaAngO').textContent = `${Math.round(((zz.angulo % 360) + 360) % 360)}°`;
    $('#hdZonaDist').value = zz.distancia; $('#hdZonaDistO').textContent = `${zz.distancia}px`;
    $('#hdZonaTam').value = zz.tamano; $('#hdZonaTamO').textContent = `${zz.tamano}px`;
    $('#hdOcultar').checked = !!cfg.barra.ocultar_vacios;
    { const k = cfg.construccion;
      root.querySelector('[data-cons="usar_paleta"]').checked = k.usar_paleta;
      root.querySelector('[data-cons="bordes_iguales"]').checked = !k.bordes_propios;
      root.querySelector('[data-cons-colores]').hidden = k.usar_paleta; root.querySelector('[data-cons-bordes]').hidden = !k.bordes_propios;
      const NOM = { fondo_arriba: 'Fondo (arriba)', fondo_abajo: 'Fondo (abajo)', oro: 'Marcos', texto: 'Texto', nombres: 'Títulos', acento: 'Botón elegido' };
      root.querySelector('[data-cons-colores]').innerHTML = Object.entries(NOM).map(([n, t]) => `<label class="hd-color"><input type="color" data-cons-color="${n}" value="${esc(k.colores[n])}"><span>${esc(t)}</span></label>`).join('');
      for (const n of ['radio', 'grosor', 'tarjeta', 'ancho', 'letra']) { const i = root.querySelector(`[data-cons="${n}"]`); i.value = k[n]; i.nextElementSibling.textContent = `${k[n]}px`; } }
    $('#hdRadio').value = cfg.bordes.radio; $('#hdRadioO').textContent = `${cfg.bordes.radio}px`;
    $('#hdGrosor').value = cfg.bordes.grosor; $('#hdGrosorO').textContent = `${cfg.bordes.grosor}px`;
    $('#hdEscala').value = cfg.escala; $('#hdEscalaO').textContent = `${Math.round(cfg.escala * 100)}%`;
    $('#hdElems').innerHTML = Object.entries(ELEMENTOS).map(([k, d]) => {
      const e = cfg.elementos[k];
      const tocado = !e.visible || e.x || e.y || e.escala !== 1;
      return `<button type="button" class="hd-el${k === elegido ? ' on' : ''}${e.visible ? '' : ' oculto'}" data-el="${k}">${e.visible ? '' : '🚫 '}${esc(d.nombre)}${tocado ? ' •' : ''}</button>`;
    }).join('');
    const e = cfg.elementos[elegido], d = ELEMENTOS[elegido];
    $('#hdEdit').innerHTML = `<div class="hd-titulo">${esc(d.nombre)}</div>
      <label>Visible <input type="checkbox" data-e="visible" ${e.visible ? 'checked' : ''}></label>
      <label>Mover → (px) <span class="hd-rango"><input type="range" min="-800" max="800" step="1" data-e="x" value="${e.x}"><input type="number" step="1" data-e="x" value="${e.x}"></span></label>
      <label>Mover ↓ (px) <span class="hd-rango"><input type="range" min="-600" max="600" step="1" data-e="y" value="${e.y}"><input type="number" step="1" data-e="y" value="${e.y}"></span></label>
      <label>Tamaño <span class="hd-rango"><input type="range" min="0.3" max="3" step="0.05" data-e="escala" value="${e.escala}"><output>${Math.round(e.escala * 100)}%</output></span></label>
      <div class="mp-row"><button type="button" id="hdElReset">Volver a como estaba</button></div>`;
    $('#hdIconos').innerHTML = Object.entries(ICONOS).map(([k, d]) => {
      const v = cfg.iconos[k];
      const img = /^assets\/[\w/.-]+\.(svg|png|webp)$/i.test(v) ? `<img src="/${esc(v)}" alt="">` : `<span>${esc(v || d.defecto)}</span>`;
      return `<label class="hd-icono"><span class="hd-ico">${img}</span><span class="hd-icn">${esc(d.nombre)}</span><input type="text" list="hdSvgs" data-icono="${k}" value="${esc(v)}" placeholder="${esc(d.defecto)}"></label>`;
    }).join('');
    $('#hdSvgs').innerHTML = ['🎒', '⭐', '👥', '👤', '🎙️', '⚙️', '🗡️', '🛡️', '📜', '🧭', '🏠', '💬', ...iconosSvg].map((v) => `<option value="${esc(v)}">`).join('');
    estado();
  }

  // ---- eventos ----
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.color) { cfg.colores[t.dataset.color] = t.value; cambio(); return; }
    if (t.dataset.consColor) { cfg.construccion.colores[t.dataset.consColor] = t.value; cambio(); return; }
    if (t.dataset.cons && t.type === 'range') { cfg.construccion[t.dataset.cons] = Number(t.value); t.nextElementSibling.textContent = `${t.value}px`; cambio(); return; }
    if (t.id === 'hdZonaAng') { cfg.zona.angulo = Number(t.value); $('#hdZonaAngO').textContent = `${t.value}°`; cambio(); return; }
    if (t.id === 'hdZonaDist') { cfg.zona.distancia = Number(t.value); $('#hdZonaDistO').textContent = `${t.value}px`; cambio(); return; }
    if (t.id === 'hdZonaTam') { cfg.zona.tamano = Number(t.value); $('#hdZonaTamO').textContent = `${t.value}px`; cambio(); return; }
    if (t.id === 'hdRadio') { cfg.bordes.radio = Number(t.value); $('#hdRadioO').textContent = `${t.value}px`; cambio(); return; }
    if (t.id === 'hdGrosor') { cfg.bordes.grosor = Number(t.value); $('#hdGrosorO').textContent = `${t.value}px`; cambio(); return; }
    if (t.id === 'hdEscala') { cfg.escala = Number(t.value); $('#hdEscalaO').textContent = `${Math.round(cfg.escala * 100)}%`; cambio(); return; }
    if (t.dataset.e) {
      const el = cfg.elementos[elegido];
      if (t.dataset.e === 'visible') el.visible = t.checked;
      else { const v = Number(t.value); if (!Number.isFinite(v)) return; el[t.dataset.e] = t.dataset.e === 'escala' ? v : Math.round(v); }
      // los dos controles del mismo valor (barra y número) van juntos
      root.querySelectorAll(`[data-e="${t.dataset.e}"]`).forEach((o) => { if (o !== t && o.type !== 'checkbox') o.value = el[t.dataset.e]; });
      const out = t.parentElement?.querySelector('output'); if (out && t.dataset.e === 'escala') out.textContent = `${Math.round(el.escala * 100)}%`;
      cambio();
      if (t.dataset.e === 'visible') dibujar();
      return;
    }
    if (t.dataset.icono) { cfg.iconos[t.dataset.icono] = t.value.trim(); cambio(); return; }
  });
  root.addEventListener('change', (e) => {
    if (e.target.id === 'hdFuente') { cfg.fuente = e.target.value; cambio(); }
    if (e.target.dataset.barra) {
      const v = e.target.value, g = e.target.dataset.barra, i = Number(e.target.dataset.i);
      // si ese botón ya estaba en otro casillero, se cambian de lugar
      const todos = [...cfg.barra.centro, ...cfg.barra.lado], antes = (g === 'centro' ? cfg.barra.centro : cfg.barra.lado)[i];
      const j = v === 'vacio' ? -1 : todos.indexOf(v);
      if (j >= 0) { if (j < 3) cfg.barra.centro[j] = antes; else cfg.barra.lado[j - 3] = antes; }
      (g === 'centro' ? cfg.barra.centro : cfg.barra.lado)[i] = v;
      cambio(); dibujar();
    }
    if (e.target.dataset.cons === 'usar_paleta') { cfg.construccion.usar_paleta = e.target.checked; cambio(); dibujar(); }
    if (e.target.dataset.cons === 'bordes_iguales') { cfg.construccion.bordes_propios = !e.target.checked; cambio(); dibujar(); }
    if (e.target.id === 'hdZonaVer') { cfg.zona.visible = e.target.checked; cambio(); }
    if (e.target.id === 'hdOcultar') { cfg.barra.ocultar_vacios = e.target.checked; cambio(); }
    if (e.target.dataset.icono) dibujar(); // actualiza la miniatura
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.el) { elegido = b.dataset.el; dibujar(); return; }
    if (b.dataset.tecla !== undefined && b.classList.contains('hd-tecla')) { esperando = esperando === Number(b.dataset.tecla) ? -1 : Number(b.dataset.tecla); dibujar(); return; }
    if (b.id === 'hdConsProbar') { probarConstruccion(); return; }
    if (b.dataset.zang !== undefined) { cfg.zona.angulo = Number(b.dataset.zang); cambio(); dibujar(); return; }
    if (b.dataset.paleta) { Object.assign(cfg.colores, PALETAS[b.dataset.paleta].colores); cambio(); dibujar(); toast(`Paleta: ${PALETAS[b.dataset.paleta].nombre}`); return; }
    if (b.dataset.colreset) { cfg.colores[b.dataset.colreset] = DEFECTO.colores[b.dataset.colreset]; cambio(); dibujar(); return; }
    if (b.id === 'hdElReset') { cfg.elementos[elegido] = { ...DEFECTO.elementos[elegido] }; cambio(); dibujar(); return; }
    if (b.id === 'hdReset') { if (confirm('¿Volver todo el HUD a como era al principio?')) { cfg = normalizar({}); cambio(); dibujar(); } return; }
    if (b.id === 'hdVer') { verHud(); return; }
    if (b.id === 'hdCodigo') { root.dispatchEvent(new CustomEvent('abrir-archivo', { bubbles: true, detail: FILE })); return; }
    if (b.id === 'hdTextos') { editandoTextos = !editandoTextos; b.classList.toggle('on', editandoTextos); if (editandoTextos && moviendo) { moviendo = false; $('#hdMover').classList.remove('on'); modoMover(); } modoTextos(); estado(); return; }
    if (b.dataset.txreset !== undefined) { delete textos[b.dataset.txreset]; guardarTextos(); try { win()?.corondaTextos?.aplicar(textos); } catch { /* nada */ } dibujarTextos(); return; }
    if (b.id === 'hdMover') { moviendo = !moviendo; b.classList.toggle('on', moviendo); modoMover(); estado(); }
  });

  // Modo mover: en la vista previa cada parte del HUD se arrastra con el mouse (ver editar() en hud-tema.js)
  function modoMover() {
    const h = hud(); if (!h) { if (moviendo) toast('Primero abrí el HUD en la vista previa', true); return; }
    h.editar(moviendo, {
      onElegir: (id) => { elegido = id; dibujar(); },
      onMover: (id, x, y) => { cfg.elementos[id].x = x; cfg.elementos[id].y = y; elegido = id; guardar(); dibujar(); },
    });
  }

  // Elegir la tecla de un casillero: la próxima tecla que apretes (Esc cancela)
  addEventListener('keydown', (e) => {
    if (esperando < 0) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') { esperando = -1; dibujar(); return; }
    const code = e.code.replace(/^Numpad(\d)$/, 'Digit$1');
    if (!TECLA_RE.test(code)) { toast(`Esa tecla no se puede usar (${e.code}): probá con un número, una letra o F1…F12`, true); return; }
    const j = cfg.barra.teclas.indexOf(code);
    if (j >= 0 && j !== esperando) cfg.barra.teclas[j] = cfg.barra.teclas[esperando]; // si otro casillero la tenía, se intercambian
    cfg.barra.teclas[esperando] = code;
    esperando = -1; cambio(); dibujar();
  }, true);

  // ---- Textos: clic en un texto de la vista previa, se escribe de nuevo y Enter lo guarda (src/ui/textos.js) ----
  const FILE_TX = 'data/tables/textos.json';
  let textos = {}, editandoTextos = false, txT = 0;
  function guardarTextos() {
    clearTimeout(txT);
    txT = setTimeout(async () => {
      quiet.set(FILE_TX, Date.now());
      const body = JSON.stringify({ _ayuda: 'Textos de la UI cambiados desde el Studio (HUD > ✎ Editar textos): "texto original": "texto nuevo". Ver src/ui/textos.js.', textos }, null, 2) + '\n';
      const r = await fetch(api(FILE_TX), { method: 'PUT', body });
      quiet.set(FILE_TX, Date.now());
      toast(r.ok ? 'Texto guardado ✓' : 'No se pudo guardar el texto', !r.ok);
    }, 300);
  }
  function dibujarTextos() {
    const l = Object.entries(textos);
    $('#hdTextosLista').innerHTML = (editandoTextos ? '<span class="k" style="color:#f0b54a">Modo textos: clic en un texto de la vista previa, escribilo y <b>Enter</b> (Esc cancela).</span>' : '')
      + (l.length ? `<div class="k">Textos cambiados:</div>${l.map(([k, v]) => `<div class="hd-tx"><span title="${esc(k)}">${esc(k)} → <b>${esc(v)}</b></span><button type="button" class="hd-x" data-txreset="${esc(k)}" title="Volver al original">↺</button></div>`).join('')}` : '');
  }
  function modoTextos() {
    const t = (() => { try { return win()?.corondaTextos ?? null; } catch { return null; } })();
    if (!t) { if (editandoTextos) toast('La vista previa todavía no cargó', true); return; }
    t.editar(editandoTextos, { onCambio: (nuevos) => { textos = nuevos; guardarTextos(); dibujarTextos(); } });
    dibujarTextos();
  }
  (async () => { try { const r = await fetch(api(FILE_TX)); if (r.ok) textos = JSON.parse(await r.text()).textos ?? {}; } catch { /* sin archivo */ } dibujarTextos(); })();

  // Abre el modo construcción en la vista previa: entra a tu casa (o adquiere un lote de prueba, jugando solo) y aprieta Diseñar
  async function probarConstruccion() {
    const w = win();
    try {
      const d = w?.corondaDebug; if (!d) { toast('Abrí dev.html en la vista previa', true); return; }
      if (d.casas()?.inside) { d.casas().disenar(true); return; }
      const L = d.lotes(), uid = L.uid;
      let lot = L.list.find((x) => L.record?.(x.key)?.o === uid);
      if (!lot) {
        lot = L.list.find((x) => !L.record?.(x.key)?.o); if (!lot) { toast('No hay lotes libres', true); return; }
        const casa = (await (await fetch('/data/casas.json')).json()).casas?.[0]?.id;
        w.inventario?.add?.('recursos', 'madera', 200);
        L.claim(lot.key, casa);
        await new Promise((r) => setTimeout(r, 1200));
      }
      d.entrarCasa(lot.key);
      toast('Entrando a la casa…');
      for (let i = 0; i < 40 && !d.casas()?.inside; i++) await new Promise((r) => setTimeout(r, 250));
      d.casas()?.disenar(true);
    } catch (e) { toast(`No se pudo: ${e.message}`, true); }
  }

  async function cargar() {
    try {
      const r = await fetch(api(FILE));
      const j = r.ok ? JSON.parse(await r.text()) : {};
      extra = j._ayuda ? { _ayuda: j._ayuda } : {};
      cfg = normalizar(j);
    } catch { cfg = normalizar({}); }
    try { const a = await (await fetch('/__api/assets')).json(); iconosSvg = a.assets.filter((x) => x.tipo === 'iconos').map((x) => x.p); } catch { /* sin lista */ }
    dibujar();
  }
  // Cuando la vista previa se recarga: se le vuelve a aplicar lo que estás diseñando (y el modo mover)
  function alCargarVista() { setTimeout(() => { aplicarVivo(); if (moviendo) modoMover(); if (editandoTextos) modoTextos(); estado(); }, 1500); }
  setInterval(() => { if (!root.closest('[hidden]')) estado(); }, 1500);
  cargar();
  return { refresh: cargar, alCargarVista, salir() {
    if (moviendo) { moviendo = false; $('#hdMover').classList.remove('on'); try { hud()?.editar(false); } catch { /* nada */ } }
    if (editandoTextos) { editandoTextos = false; $('#hdTextos').classList.remove('on'); try { win()?.corondaTextos?.editar(false); } catch { /* nada */ } dibujarTextos(); }
  } };
}
