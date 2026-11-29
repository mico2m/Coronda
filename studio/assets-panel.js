// Pestaña "Assets" del Coronda Studio: todos los archivos del juego ordenados por tipo (mundos, objetos, muebles, texturas,
// íconos, música, .blend…), con su nombre, su ubicación y un botón para abrir la carpeta donde está.
// Se pueden crear carpetas y arrastrar los assets adentro (drag and drop). Las carpetas son del Studio
// (studio/carpetas-assets.json): NO mueven el archivo de lugar, así el juego y Blender lo siguen encontrando.
//
// opts: root (elemento), api(path) -> url de /__api/file, toast(msg, err), openFile(path) (abre un .json en el editor)
const CARPETAS = 'studio/carpetas-assets.json';
const ICO = { mundos: '🗺️', objetos: '📦', muebles: '🪑', interiores: '🏠', modelos: '🧊', texturas: '🖼️', cielos: '🌌', iconos: '🔖', imagenes: '🖼️', musica: '🎵', sonidos: '🔊', blender: '🟠' };
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`);
const fecha = (t) => new Date(t).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const esImagen = (p) => /\.(png|jpe?g|webp|gif|svg)$/i.test(p);

export function createAssetsPanel({ root, api, toast = () => {}, openFile = () => {} }) {
  let tipos = [], assets = [], carpetas = [], abiertos = new Set(JSON.parse(localStorage.getItem('studio:assets:abiertos') || '["mundos","objetos","muebles"]')), elegido = null, filtro = '';
  root.innerHTML = `
    <div class="as-bar"><input type="search" id="asQ" placeholder="Buscar asset…"><button type="button" id="asNueva" title="Carpeta nueva">+ Carpeta</button><button type="button" id="asRef" title="Actualizar">⟳</button></div>
    <div class="as-lista" id="asLista"></div>
    <div class="as-pie">Arrastrá un asset a una carpeta para ordenarlo. Las carpetas son del Studio: el archivo no se mueve de lugar.</div>`;
  const $ = (s) => root.querySelector(s);
  const guardarAbiertos = () => localStorage.setItem('studio:assets:abiertos', JSON.stringify([...abiertos]));

  async function cargar() {
    try { ({ tipos, assets } = await (await fetch('/__api/assets')).json()); } catch { toast('No se pudo leer la lista de assets', true); }
    try { const r = await fetch(api(CARPETAS)); carpetas = r.ok ? (JSON.parse(await r.text()).carpetas ?? []) : []; } catch { carpetas = []; }
    dibujar();
  }
  let guardarT = 0;
  function guardar() {
    clearTimeout(guardarT);
    guardarT = setTimeout(async () => {
      const r = await fetch(api(CARPETAS), { method: 'PUT', body: JSON.stringify({ _ayuda: 'Carpetas de la pestaña Assets del Studio. No mueven los archivos.', carpetas }, null, 2) + '\n' });
      if (!r.ok) toast('No se pudieron guardar las carpetas', true);
    }, 300);
  }
  const enCarpeta = (p) => carpetas.find((c) => c.archivos.includes(p));
  const coincide = (a) => !filtro || a.p.toLowerCase().includes(filtro);

  function fila(a) {
    const usos = a.usos?.length ? `usado en ${a.usos.length} archivo${a.usos.length > 1 ? 's' : ''}` : 'sin referencias en data/';
    const mini = esImagen(a.p) ? `<img src="/${esc(a.p)}?v=${Math.round(a.mtime)}" alt="" loading="lazy">` : `<span>${ICO[a.tipo] ?? '📄'}</span>`;
    return `<div class="as-item${elegido === a.p ? ' on' : ''}" draggable="true" data-p="${esc(a.p)}" title="${esc(a.p)}">
      <div class="as-ico">${mini}</div>
      <div class="as-txt"><b>${esc(a.nombre)}</b><span class="as-dir">${esc(a.dir)}/</span></div>
      <button type="button" class="as-btn" data-revelar="${esc(a.p)}" title="Abrir la ubicación del archivo">📂</button>
      ${elegido === a.p ? `<div class="as-det"><span>${peso(a.bytes)} · cambiado ${fecha(a.mtime)} · ${usos}</span>
        ${(a.usos ?? []).map((u) => `<button type="button" class="as-uso" data-abrir="${esc(u)}">${esc(u)}</button>`).join('')}
        <div class="as-acc"><button type="button" data-copiar="${esc(a.p)}">Copiar ruta</button><button type="button" data-revelar="${esc(a.p)}">📂 Ir a la ubicación</button>${enCarpeta(a.p) ? `<button type="button" data-sacar="${esc(a.p)}">Sacar de la carpeta</button>` : ''}</div></div>` : ''}
    </div>`;
  }
  function grupo({ id, titulo, ico, lista, carpeta }) {
    const abierto = abiertos.has(id) || !!filtro;
    return `<div class="as-grupo${carpeta ? ' as-carpeta' : ''}" data-grupo="${esc(id)}" ${carpeta ? `data-carpeta="${esc(carpeta.id)}"` : 'data-tipo="1"'}>
      <div class="as-cab" data-plegar="${esc(id)}"><span class="as-fl">${abierto ? '▾' : '▸'}</span><span>${ico}</span><b>${esc(titulo)}</b><span class="as-n">${lista.length}</span>
        ${carpeta ? `<button type="button" class="as-mini" data-renombrar="${esc(carpeta.id)}" title="Renombrar">✎</button><button type="button" class="as-mini" data-borrar="${esc(carpeta.id)}" title="Borrar la carpeta (los assets vuelven a su tipo)">✕</button>` : ''}</div>
      ${abierto ? `<div class="as-items">${lista.map(fila).join('') || `<div class="as-vacio">${carpeta ? 'Arrastrá assets acá' : 'Vacío'}</div>`}</div>` : ''}
    </div>`;
  }
  function dibujar() {
    const lista = $('#asLista');
    const scroll = lista.scrollTop;
    const porP = new Map(assets.map((a) => [a.p, a]));
    let html = '';
    if (carpetas.length) {
      html += '<div class="as-sec">Mis carpetas</div>';
      for (const c of carpetas) html += grupo({ id: 'c:' + c.id, titulo: c.nombre, ico: '📁', carpeta: c, lista: c.archivos.map((p) => porP.get(p)).filter(Boolean).filter(coincide) });
    }
    html += '<div class="as-sec">Por tipo</div>';
    for (const t of tipos) {
      const l = assets.filter((a) => a.tipo === t.id && !enCarpeta(a.p) && coincide(a));
      if (!l.length && filtro) continue;
      if (!l.length && !assets.some((a) => a.tipo === t.id)) continue;
      html += grupo({ id: t.id, titulo: t.nombre, ico: ICO[t.id] ?? '📄', lista: l });
    }
    lista.innerHTML = html || '<div class="as-vacio">No hay assets.</div>';
    lista.scrollTop = scroll;
  }

  // ---- clics ----
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('button, .as-cab, .as-item');
    if (!t) return;
    if (t.dataset.revelar) {
      e.stopPropagation();
      try {
        const r = await (await fetch('/__api/revelar?p=' + encodeURIComponent(t.dataset.revelar), { method: 'POST', headers: { 'X-Studio': '1' } })).json();
        r.ok ? toast('Abriendo la carpeta…') : toast(r.error || 'No se pudo abrir', true);
      } catch { toast('Sin servidor del Studio', true); }
      return;
    }
    if (t.dataset.copiar) { e.stopPropagation(); try { await navigator.clipboard.writeText(t.dataset.copiar); toast('Ruta copiada'); } catch { toast(t.dataset.copiar); } return; }
    if (t.dataset.abrir) { e.stopPropagation(); openFile(t.dataset.abrir); return; }
    if (t.dataset.sacar) { e.stopPropagation(); for (const c of carpetas) c.archivos = c.archivos.filter((x) => x !== t.dataset.sacar); guardar(); dibujar(); return; }
    if (t.dataset.borrar) {
      e.stopPropagation();
      const c = carpetas.find((x) => x.id === t.dataset.borrar);
      if (c && confirm(`¿Borrar la carpeta «${c.nombre}»? Los assets vuelven a su tipo (los archivos no se tocan).`)) { carpetas = carpetas.filter((x) => x !== c); guardar(); dibujar(); }
      return;
    }
    if (t.dataset.renombrar) {
      e.stopPropagation();
      const c = carpetas.find((x) => x.id === t.dataset.renombrar);
      const n = c && prompt('Nombre de la carpeta', c.nombre)?.trim();
      if (n) { c.nombre = n.slice(0, 60); guardar(); dibujar(); }
      return;
    }
    if (t.dataset.plegar) { const id = t.dataset.plegar; abiertos.has(id) ? abiertos.delete(id) : abiertos.add(id); guardarAbiertos(); dibujar(); return; }
    if (t.classList.contains('as-item')) { elegido = elegido === t.dataset.p ? null : t.dataset.p; dibujar(); }
  });
  $('#asQ').addEventListener('input', () => { filtro = $('#asQ').value.trim().toLowerCase(); dibujar(); });
  $('#asRef').onclick = cargar;
  $('#asNueva').onclick = () => {
    const n = prompt('Nombre de la carpeta nueva (ej: Casas, Plaza, NPC)')?.trim();
    if (!n) return;
    const c = { id: Date.now().toString(36), nombre: n.slice(0, 60), archivos: [] };
    carpetas.push(c); abiertos.add('c:' + c.id); guardarAbiertos(); guardar(); dibujar();
  };

  // ---- drag and drop ----
  root.addEventListener('dragstart', (e) => {
    const it = e.target.closest('.as-item'); if (!it) return;
    e.dataTransfer.setData('text/x-coronda-asset', it.dataset.p);
    e.dataTransfer.setData('text/plain', it.dataset.p);
    e.dataTransfer.effectAllowed = 'move';
    it.classList.add('arrastrando');
  });
  root.addEventListener('dragend', (e) => e.target.closest?.('.as-item')?.classList.remove('arrastrando'));
  root.addEventListener('dragover', (e) => {
    const g = e.target.closest('.as-grupo'); if (!g || !e.dataTransfer.types.includes('text/x-coronda-asset')) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    root.querySelectorAll('.as-grupo.sobre').forEach((x) => x !== g && x.classList.remove('sobre'));
    g.classList.add('sobre');
  });
  root.addEventListener('dragleave', (e) => { const g = e.target.closest('.as-grupo'); if (g && !g.contains(e.relatedTarget)) g.classList.remove('sobre'); });
  root.addEventListener('drop', (e) => {
    const g = e.target.closest('.as-grupo'); if (!g) return;
    const p = e.dataTransfer.getData('text/x-coronda-asset'); if (!p) return;
    e.preventDefault();
    g.classList.remove('sobre');
    for (const c of carpetas) c.archivos = c.archivos.filter((x) => x !== p);
    const destino = carpetas.find((c) => c.id === g.dataset.carpeta);
    if (destino) { destino.archivos.push(p); abiertos.add('c:' + destino.id); toast(`${p.split('/').pop()} → ${destino.nombre}`); }
    guardar(); dibujar();
  });

  cargar();
  return { refresh: cargar };
}
