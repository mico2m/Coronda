// Pestaña "💬 Diálogos" del Coronda Studio: diseño de la caja de diálogo (posición, tamaño, fuente, colores y foto).
// Mientras la pestaña está abierta, la vista previa muestra una caja de ejemplo; cada cambio se ve al toque
// (window.corondaDialogo en el juego, ver src/ui/textbox.js) y se guarda solo en data/tables/dialogo.json.
// La foto de cada NPC se carga en la pestaña NPC (este panel decide si se ve, de qué tamaño y de qué lado).
//
// opts: root, api(path), quiet (Map), toast(msg, err), win() -> window de la vista previa, irANpc() -> abre la pestaña NPC
const FILE = 'data/tables/dialogo.json';
const FUENTES = ['pixel', 'Press Start 2P', 'VT323', 'Pixelify Sans', 'Silkscreen', 'Inter', 'Nunito', 'Cinzel', 'MedievalSharp', 'Georgia'];
const COLORES = { fondo_arriba: 'Fondo (arriba)', fondo_abajo: 'Fondo (abajo)', oro: 'Marco', texto: 'Texto', sombra: 'Sombra del texto', opciones: 'Opciones y flechita',
  nombre: 'Letras del nombre', placa: 'Fondo del nombre', aro: 'Aro de la foto', foto_fondo: 'Fondo sin foto' };
const DEF = {
  x: 0, y: 30, escala: 1, ancho: 300, renglones: 4, fuente: 'pixel', letra: 10,
  colores: { fondo_arriba: '#284eaa', fondo_abajo: '#0c2060', oro: '#d4af37', texto: '#ffffff', nombre: '#ffffff', opciones: '#ffe28a',
    placa: '#0c2060', aro: '#d4af37', foto_fondo: '#081643', sombra: '#000000' },
  opacidad: 0.95, radio: 8, borde: 2, foto: { mostrar: true, tamano: 50, lado: 'derecha' },
  nombre: { lugar: 'foto', placa: true, marco: true, ancho: 56 },
  escritura: { letra_a_letra: false, velocidad: 45 }, usar_paleta: true,
  camara: { activa: true, derecha: 1.2, arriba: 0.2, acercar: 0.8, fija: false, distancia: 3.5, altura: 1.8, angulo: 35, mirar: 1.4 },
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createDialogoPanel({ root, api, quiet, toast = () => {}, win = () => null, irANpc = () => {} }) {
  let cfg = structuredClone(DEF), extra = {}, abierto = false;
  const rango = (k, min, max, step, label, sufijo = '') => `<label>${label} <span class="hd-rango"><input type="range" min="${min}" max="${max}" step="${step}" data-k="${k}"><input type="number" min="${min}" max="${max}" step="${step}" data-k="${k}">${sufijo}</span></label>`;
  root.innerHTML = `
    <div class="hd-top"><p class="note">Mientras esta pestaña está abierta, la vista previa muestra una caja de ejemplo. Los cambios se guardan solos en <code>${FILE}</code>.</p></div>
    <div class="mp-sec"><b>Posición</b>
      ${rango('x', -400, 400, 1, 'Mover → (px)')}
      ${rango('y', -20, 200, 1, 'Distancia al borde de abajo (px)')}
      <div class="mp-row"><button type="button" data-pos="abajo">Abajo</button><button type="button" data-pos="medio">Al medio</button><button type="button" data-pos="arriba">Arriba</button><button type="button" data-pos="centro">Centrar →</button></div>
    </div>
    <div class="mp-sec"><b>Colores</b>
      <label title="Los colores de la caja salen de la paleta de toda la UI (pestaña 🎨 HUD)">Usar la paleta de toda la UI (pestaña HUD) <input type="checkbox" data-k="usar_paleta"></label>
      <div data-solo-propios><div class="hd-colores" id="dgColores"></div></div>
      <span class="k" data-solo-paleta>Los colores se cambian en la pestaña <b>🎨 HUD > Paleta de toda la UI</b>, igual para todo el juego.</span>
      ${rango('opacidad', 0.2, 1, 0.05, 'Opacidad del fondo')}
    </div>
    <div class="mp-sec"><b>Nombre del que habla</b>
      <label>Dónde va <select data-k="nombre.lugar"><option value="foto">Debajo de la foto</option><option value="arriba">Arriba de la caja (placa)</option></select></label>
      <label>Con fondo <input type="checkbox" data-k="nombre.placa"></label>
      <label>Con marco dorado <input type="checkbox" data-k="nombre.marco"></label>
      <div data-solo-bajo>${rango('nombre.ancho', 20, 160, 1, 'Ancho de la columna foto + nombre (px)')}</div>
      <span class="k">Si la foto está apagada, el nombre va arriba de la caja.</span>
    </div>
    <div class="mp-sec"><b>Escritura</b>
      <label>Letra por letra (máquina de escribir) <input type="checkbox" data-k="escritura.letra_a_letra"></label>
      <div data-solo-letra>${rango('escritura.velocidad', 5, 200, 1, 'Letras por segundo')}</div>
      <span class="k">Apagado: cada página del diálogo aparece entera de una.</span>
    </div>
    <div class="mp-sec"><b>Tamaño</b>
      ${rango('escala', 0.5, 2.5, 0.05, 'Tamaño de todo', '')}
      ${rango('ancho', 160, 600, 2, 'Ancho máximo (px)')}
      ${rango('renglones', 2, 8, 1, 'Renglones por caja')}
    </div>
    <div class="mp-sec"><b>Bordes</b>
      ${rango('radio', 0, 40, 0.5, 'Redondeo de las esquinas (px)')}
      ${rango('borde', 0.5, 8, 0.25, 'Grosor del marco dorado (px)')}
    </div>
    <div class="mp-sec"><b>Cámara mientras hablás</b>
      <span class="k">Con el personaje (no con la cámara libre). Se ve en la vista previa mientras esta pestaña está abierta.</span>
      <label>Mover la cámara <input type="checkbox" data-k="camara.activa"></label>
      ${rango('camara.derecha', -5, 5, 0.05, 'Hacia la derecha (m)')}
      ${rango('camara.arriba', -3, 3, 0.05, 'Hacia arriba (m)')}
      <div data-solo-libre>${rango('camara.acercar', -5, 5, 0.05, 'Acercar (m)')}</div>
      <label title="La cámara se queda quieta mirando al NPC con el que hablás: el jugador no la puede girar ni hacer zoom">Fijar la cámara (eje: el NPC) <input type="checkbox" data-k="camara.fija"></label>
      <div data-solo-fija>
        ${rango('camara.distancia', 0.5, 15, 0.1, 'Distancia al NPC (m)')}
        ${rango('camara.altura', -2, 10, 0.05, 'Altura de la cámara (m)')}
        ${rango('camara.angulo', -180, 180, 1, 'Ángulo alrededor del NPC (°)')}
        ${rango('camara.mirar', 0, 4, 0.05, 'Mira al NPC a la altura (m)')}
        <span class="k">0° = la cámara sale del NPC hacia el jugador (detrás del jugador); se gira con el ángulo.</span>
      </div>
    </div>
    <div class="mp-sec"><b>Fuente</b>
      <label>Letra <select data-k="fuente">${FUENTES.map((f) => `<option value="${esc(f)}">${f === 'pixel' ? 'De píxeles (la de siempre)' : esc(f)}</option>`).join('')}</select></label>
      <div data-solo-normal>${rango('letra', 6, 24, 0.5, 'Tamaño de la letra')}</div>
    </div>
    <div class="mp-sec"><b>Foto del NPC</b>
      <label>Mostrar la foto <input type="checkbox" data-k="foto.mostrar"></label>
      ${rango('foto.tamano', 20, 120, 1, 'Tamaño (px)')}
      <label>Lado <select data-k="foto.lado"><option value="derecha">Derecha</option><option value="izquierda">Izquierda</option></select></label>
      <div class="mp-row"><button type="button" id="dgNpc">🧍 Cargar la foto de un NPC…</button></div>
    </div>
    <div class="mp-sec"><div class="mp-row"><button type="button" id="dgReset">Restablecer todo</button></div><div id="dgEstado" class="k"></div></div>`;
  const $ = (s) => root.querySelector(s);
  const get = (k) => k.split('.').reduce((a, p) => a?.[p], cfg);
  const set = (k, v) => { const ps = k.split('.'); let a = cfg; ps.slice(0, -1).forEach((p) => { a[p] ??= {}; a = a[p]; }); a[ps.at(-1)] = v; };
  const juego = () => { try { return win()?.corondaDialogo ?? null; } catch { return null; } };

  function dibujar() {
    root.querySelectorAll('[data-k]').forEach((i) => {
      const v = get(i.dataset.k);
      if (i.type === 'checkbox') i.checked = v !== false; else i.value = v ?? '';
    });
    $('[data-solo-normal]').hidden = cfg.fuente === 'pixel';
    $('[data-solo-fija]').hidden = !cfg.camara.fija; $('[data-solo-libre]').hidden = !!cfg.camara.fija;
    $('[data-solo-bajo]').hidden = cfg.nombre.lugar !== 'foto';
    $('[data-solo-letra]').hidden = !cfg.escritura.letra_a_letra;
    $('[data-solo-propios]').hidden = cfg.usar_paleta !== false; $('[data-solo-paleta]').hidden = cfg.usar_paleta === false;
    $('#dgColores').innerHTML = Object.entries(COLORES).map(([k, n]) => `<label class="hd-color"><input type="color" data-color="${k}" value="${esc(cfg.colores[k])}"><span>${esc(n)}</span>${cfg.colores[k] !== DEF.colores[k] ? `<button type="button" class="hd-x" data-colreset="${k}" title="Volver al de siempre">↺</button>` : ''}</label>`).join('');
    estado();
  }
  function estado() { $('#dgEstado').textContent = juego() ? 'Vista previa conectada ✓' : 'Esperando la vista previa…'; }
  function vivo() {
    const j = juego(); if (!j) return;
    try {
      // foto de ejemplo: la del primer NPC que tenga una
      const lista = win()?.coronda?.npcs?.list ?? [];
      j.fotoEjemplo = lista.find((n) => n.talk?.foto)?.talk.foto ?? null;
      j.aplicar(cfg);
      if (abierto) j.muestra(true);
    } catch { /* la vista previa se está recargando */ }
  }
  let t = 0;
  function guardar() {
    clearTimeout(t);
    t = setTimeout(async () => {
      quiet.set(FILE, Date.now());
      const r = await fetch(api(FILE), { method: 'PUT', body: JSON.stringify({ ...extra, ...cfg }, null, 2) + '\n' });
      quiet.set(FILE, Date.now());
      toast(r.ok ? 'Diálogo guardado ✓' : 'No se pudo guardar el diálogo', !r.ok);
    }, 450);
  }
  const cambio = () => { vivo(); guardar(); };

  root.addEventListener('input', (e) => {
    const i = e.target;
    if (i.dataset.color) { cfg.colores[i.dataset.color] = i.value; cambio(); return; }
    if (!i.dataset.k) return;
    let v = i.type === 'checkbox' ? i.checked : i.type === 'number' || i.type === 'range' ? Number(i.value) : i.value;
    if (typeof v === 'number' && !Number.isFinite(v)) return;
    set(i.dataset.k, v);
    root.querySelectorAll(`[data-k="${i.dataset.k}"]`).forEach((o) => { if (o !== i && o.type !== 'checkbox') o.value = v; });
    if (i.dataset.k === 'fuente') $('[data-solo-normal]').hidden = v === 'pixel';
    if (i.dataset.k === 'usar_paleta') { $('[data-solo-propios]').hidden = !!v; $('[data-solo-paleta]').hidden = !v; }
    if (i.dataset.k === 'escritura.letra_a_letra') $('[data-solo-letra]').hidden = !v;
    if (i.dataset.k === 'nombre.lugar') $('[data-solo-bajo]').hidden = v !== 'foto';
    if (i.dataset.k === 'camara.fija') { $('[data-solo-fija]').hidden = !v; $('[data-solo-libre]').hidden = !!v; }
    cambio();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.colreset) { cfg.colores[b.dataset.colreset] = DEF.colores[b.dataset.colreset]; cambio(); dibujar(); return; }
    if (b.dataset.pos) {
      if (b.dataset.pos === 'abajo') cfg.y = 30;
      if (b.dataset.pos === 'medio') cfg.y = 85;
      if (b.dataset.pos === 'arriba') cfg.y = 150;
      if (b.dataset.pos === 'centro') cfg.x = 0;
      dibujar(); cambio(); return;
    }
    if (b.id === 'dgReset') { if (confirm('¿Volver la caja de diálogo a como era?')) { cfg = structuredClone(DEF); dibujar(); cambio(); } return; }
    if (b.id === 'dgNpc') irANpc();
  });

  async function cargar() {
    try {
      const r = await fetch(api(FILE));
      const j = r.ok ? JSON.parse(await r.text()) : {};
      extra = j._ayuda ? { _ayuda: j._ayuda } : {};
      cfg = structuredClone(DEF);
      for (const k of ['x', 'y', 'escala', 'ancho', 'renglones', 'fuente', 'letra', 'opacidad', 'radio', 'borde', 'usar_paleta']) if (j[k] !== undefined) cfg[k] = j[k];
      Object.assign(cfg.colores, j.colores ?? {}); Object.assign(cfg.foto, j.foto ?? {}); Object.assign(cfg.camara, j.camara ?? {}); Object.assign(cfg.nombre, j.nombre ?? {}); Object.assign(cfg.escritura, j.escritura ?? {});
    } catch { cfg = structuredClone(DEF); }
    dibujar();
    if (abierto) vivo();
  }
  setInterval(() => { if (!root.closest('[hidden]')) estado(); }, 1500);
  cargar();
  return {
    refresh: cargar,
    abrir() { abierto = true; vivo(); },
    cerrar() { abierto = false; try { juego()?.muestra(false); } catch { /* nada */ } },
    alCargarVista() { setTimeout(() => { if (abierto) vivo(); }, 1800); },
  };
}
