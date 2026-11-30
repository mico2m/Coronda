// Interiores de las casas de los lotes: cada casa tiene su propia escena "scene_lote<nro>_<dueño>"
// (ej. scene_lote04_mirko), armada con el modelo base del interior: assets/models/interiores/interior_base.glb.
//
// - Se crea cuando alguien adquiere el lote (vacía) y se borra entera cuando el dueño destruye o cede el lote (ver lotes.js).
//   Cada vez que un lote se adquiere de nuevo la casa tiene otro id (c): un interior viejo nunca reaparece.
// - Se entra desde el menú del lote (E). Todos pueden visitar; solo el dueño puede diseñar.
// - Salida: la puerta del frente ("E Salir"), te deja delante del lote.
//
// El cascarón (piso y paredes):
//   - assets/models/interiores/interior_base.glb (o el "interior" de esa casa en data/casas.json), con su piso
//     sólido (col_… o colision = 1), un Empty "spawn" donde aparecés y un Empty "casa_salida" (o "salida") en la puerta para salir.
//   - Mientras ese archivo no exista, se arma una habitación simple de "tamano": [ancho, largo, alto] metros (10 × 10 × 3,2).
//
// Muebles: data/muebles.json  { "muebles": [{ id, nombre, archivo, caja: [ancho, alto, largo] }] }
//   El .glb va en assets/models/muebles/ (origen en la base del mueble, al centro). Si no existe se muestra una
//   caja de prueba del tamaño de "caja" (así se puede probar antes de modelar). Los col_… del mueble chocan.
//
// Modo diseño (el dueño, adentro, tecla B o el botón 🛠):
//   - elegí un mueble del catálogo y aparece delante tuyo: caminá para llevarlo,
//   - Q / R giran 15°, clic o Enter lo apoya, Supr lo borra, Esc cancela,
//   - clic sobre un mueble ya puesto para agarrarlo y moverlo,
//   - V: vista desde arriba (la cámara mira el cuarto entero y el mueble sigue al mouse) · G: grilla de 25 cm en el piso,
//   - Pósters (cuadrado, rectangular o circular): se pega la dirección https de una imagen; se cuelga en la pared y
//     la imagen se vuelve a pedir cada 5 minutos (si cambia en internet, cambia en la casa).
//
// Música: el dueño pega un enlace de YouTube (🎵 arriba a la izquierda) y suena para todos los que entren.
//   Pausarla, cambiarla o quitarla: solo el dueño, para todos. Volumen y silencio: cada uno el suyo (src/ui/house-music.js).
//
// Cómo se comparte: lo guarda el SERVIDOR (net.rpc('casa.guardar')) y lo manda a todos bajo casa~<lote>.
// Registro: { c: id de la casa, o: dueño, v: versión, items: [{ i, m, p: [x, z], y: grados }], mu: { v: video, l: lista } }.
// El servidor compara los muebles de antes y de después: los que aparecen salen de tu mochila y los que sacás vuelven
// (si no los tenés, no se pueden poner). Así nadie duplica muebles editando el navegador.
// Cofres (mueble "cofre" de data/muebles.json): adentro de tu casa, cerca de un cofre, "E Abrir el cofre" (ver ui/cofre.js).
// Jugando solo (dev.html) se guarda en el navegador (localStorage).
import { es, kbd, letra, tecla, canonico } from '../core/controles.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { loadJSON, loadGLB } from '../core/assets.js';
import { makeUnlit, setShade } from './shading.js';
import { createHouseMusic, cleanMusic } from '../ui/house-music.js';
import { iconoHtml } from './inventario.js';
import { esInteractuar, kbdInteractuar } from './jugador.js';

const SOLO_STORE = 'coronda.casas.solo';
const MAX_ITEMS = 150;
const GRID = 0.25;          // m: los muebles se acomodan en una grilla de 25 cm
const CARRY_DIST = 1.8;     // m delante del jugador mientras lo llevás
const DEFAULT_SIZE = [10, 10, 3.2];
const EXIT_RADIUS = 1.3;    // m: cerca de la puerta aparece "E Salir"
// Categorías del modo construcción (data/muebles.json > categoria). Las que no están en la lista van al final.
export const CATEGORIAS = ['Mesas', 'Asientos', 'Dormitorio', 'Guardado', 'Decoración', 'Pósters', 'Otros'];
const COLORS = [0xc8a27a, 0x8fb3c9, 0xa7c48a, 0xd98c7a, 0xb59ad1, 0xe2c86a];
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? {}; } catch { return {}; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const snap = (v) => Math.round(v / GRID) * GRID;
const beats = (a, b) => !b || a.v > b.v || (a.v === b.v && (a.o ?? '') < (b.o ?? ''));

// Modelo base del interior (una casa vacía). Lo modelás vos: ver el README, "Interiores de las casas".
export const INTERIOR_BASE = 'assets/models/interiores/interior_base.glb';
const norm = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
// "coronda_plaza.lote_04" + dueño "Mirko" -> "scene_lote04_mirko"
export function houseSceneId(loteKey, ownerName) {
  const lot = String(loteKey).replace(/^.*\.lote_?/i, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  return `scene_lote${lot}_${norm(ownerName) || 'casa'}`;
}
async function fileExists(url) { try { return (await fetch(url, { method: 'HEAD' })).ok; } catch { return false; } }

// opts: net, uid, lotes (para saber de quién es cada lote), stage, camera, getPlayer(), getShade(), notify(msg),
//       blocked() (otra cosa usa las teclas), onDesign(on) (para frenar/soltar al jugador), onChange() (rehacer colisiones)
export function createCasas({ net = null, uid, lotes, stage, camera, getPlayer, getShade = () => ({}), notify = () => {}, blocked = () => false, onChange, inventario = null }) {
  const solo = !net;
  const records = new Map(); // loteKey -> registro
  let catalog = new Map();
  let houseDefs = new Map();
  const templates = new Map();
  let inside = null;          // { key, group, items: Map(i -> obj), exit: Vector3, back: spotInfo }
  let design = false;
  let carry = null;           // { obj, item, isNew, before }
  let loadingItem = false;    // bajando el modelo de un mueble (se muestra "Cargando…")
  let topView = false;        // vista desde arriba (cenital) para acomodar muebles con el mouse
  let showGrid = false;       // grilla en el piso (se recuerda)
  try { showGrid = localStorage.getItem('coronda.casas.grilla') === '1'; } catch { /* nada */ }
  let grid = null;
  let catTab = 'Todo';        // pestaña de categorías abierta en el modo construcción
  try { catTab = localStorage.getItem('coronda.casas.cat') || 'Todo'; } catch { /* nada */ }
  let arrastre = null;        // vista cenital: arrastrando un mueble { x, y, nuevo, listo: Promise }
  const mouse = { x: 0, y: 0, in: false };
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const _hit = new THREE.Vector3();

  const ready = Promise.all([
    loadJSON('data/muebles.json').catch(() => ({ muebles: [] })),
    loadJSON('data/casas.json').catch(() => ({ casas: [] })),
  ]).then(([m, c]) => {
    catalog = new Map((m.muebles ?? []).map((x, i) => [x.id, { id: x.id, nombre: x.nombre ?? x.id, icono: x.icono ?? '', categoria: String(x.categoria || 'Otros').slice(0, 30), archivo: x.archivo ?? `assets/models/muebles/${x.id}.glb`, caja: Array.isArray(x.caja) ? x.caja.map(Number) : [1, 1, 1], color: COLORS[i % COLORS.length] }]));
    houseDefs = new Map((c.casas ?? []).map((x) => [x.id, x]));
    if (solo) for (const [k, r] of Object.entries(readJSON(SOLO_STORE))) { const r2 = clean(r); if (r2) records.set(k, r2); }
  });

  // ---------- Estado ----------
  function clean(r) {
    if (!r || typeof r !== 'object') return null;
    const v = Math.floor(Number(r.v));
    if (!(v >= 1)) return null;
    const c = typeof r.c === 'string' ? r.c.slice(0, 24) : null;
    const items = Array.isArray(r.items) ? r.items.slice(0, MAX_ITEMS).map((it) => ({
      i: String(it?.i ?? '').slice(0, 16), m: String(it?.m ?? '').slice(0, 60),
      p: [Number(it?.p?.[0]) || 0, Number(it?.p?.[1]) || 0], y: Number(it?.y) || 0,
      ...(it?.m === 'poster' ? { k: cleanPoster(it.k) } : {}),
    })).filter((it) => it.i && it.m) : [];
    return { c, o: r.o ? String(r.o).slice(0, 40) : null, v, items, mu: cleanMusic(r.mu) };
  }
  // Póster: { f: 'cuadrado' | 'rectangular' | 'circular', u: url https de la imagen }
  function cleanPoster(k) {
    const f = ['cuadrado', 'rectangular', 'circular'].includes(k?.f) ? k.f : 'cuadrado';
    let u = String(k?.u ?? '').trim().slice(0, 500);
    if (!/^https:\/\/[^\s"'<>]+$/i.test(u)) u = '';
    const h = Number.isFinite(Number(k?.h)) ? Math.min(2.6, Math.max(0.6, Math.round(Number(k.h) * 10) / 10)) : 1.6; // altura del centro (m)
    return { f, u, h };
  }
  // El interior vale solo si es de la casa que está hoy en el lote (mismo id c)
  function current(key) {
    const lot = lotes.record(key);
    const r = records.get(key);
    if (!lot?.o || !lot.c || !r || r.c !== lot.c) return { c: lot?.c ?? null, o: lot?.o ?? null, v: r?.v ?? 0, items: [], mu: null };
    return r;
  }
  const delServidor = new Map(); // lo último que confirmó el servidor (para volver atrás si rechaza un cambio)
  function accept(key, rec, force = false) {
    const cur = records.get(key);
    if (!force && cur && !beats(rec, cur)) return false;
    records.set(key, rec);
    if (solo) writeJSON(SOLO_STORE, Object.fromEntries(records));
    if (inside?.key === key && !carry) renderItems();
    if (inside?.key === key) syncMusic();
    return true;
  }
  async function receive(key, r) {
    await ready;
    if (!r && net) { records.delete(key); delServidor.delete(key); if (inside?.key === key) renderItems(); return; }
    const rec = clean(r);
    if (!rec || !/^[a-z0-9_.-]{1,80}$/i.test(key)) return;
    if (net) { delServidor.set(key, rec); accept(key, rec, true); } else accept(key, rec);
  }
  function publish(key, rec) {
    if (solo) return;
    net.casas.send({ k: key, r: rec });
    net.casas.persist(key, rec);
  }
  function save(key, items, mu = current(key).mu ?? null) {
    const lot = lotes.record(key);
    if (lot?.o !== uid) return;
    const cur = records.get(key);
    const rec = { c: lot.c, o: uid, v: (cur?.v ?? 0) + 1, items, mu };
    accept(key, rec); // se ve enseguida; si el servidor no lo acepta, vuelve a como estaba
    if (net) {
      net.rpc('casa.guardar', { k: key, items, mu }).catch((e) => {
        notify(e.message);
        const ok = delServidor.get(key) ?? { c: lot.c, o: uid, v: 0, items: [], mu: null };
        accept(key, ok, true);
        if (inside?.key === key && !carry) renderItems();
        onChange?.();
      });
      return;
    }
    publish(key, rec);
  }

  if (net) {
    const C = net.casas;
    const { messages, saved } = C.take();
    const handle = (d, peerId) => {
      if (!d || typeof d !== 'object') return;
      if (d.ask) { const all = [...records].map(([k, r]) => ({ k, r })); if (all.length) C.send({ all }, peerId); return; }
      if (Array.isArray(d.all)) { for (const x of d.all.slice(0, 200)) if (x?.k) receive(String(x.k), x.r); return; }
      if (d.k) receive(String(d.k), d.r);
    };
    C.onMessage = handle;
    C.onPersisted = (k, r) => receive(k, r);
    messages.forEach(({ data, peerId }) => handle(data, peerId));
    saved.forEach(([k, r]) => receive(k, r));
    C.send({ ask: 1 });
  }

  // ---------- Escena del interior ----------
  // Datos de la escena para el gestor de escenas (scene-manager.js): se registra en la tabla de escenas
  // Escena del interior: scene_lote<nro>_<dueño>. Usa el modelo base (INTERIOR_BASE, o el "interior" de esa casa en
  // data/casas.json); si todavía no existe, una habitación simple para poder probar.
  async function sceneEntry(key, back) {
    await ready;
    const lot = lotes.record(key);
    const def = houseDefs.get(lot?.m) ?? {};
    const [w, d, h] = Array.isArray(def.tamano) ? def.tamano.map(Number) : DEFAULT_SIZE;
    const id = houseSceneId(key, lot?.n);
    const file = def.interior || INTERIOR_BASE;
    const glb = await fileExists(file);
    if (!glb) console.info(`Casas: todavía no existe ${file}; se arma una habitación simple de ${w} × ${d} m.`);
    return {
      id,
      data: {
        id,
        environment: { background: '#1c1815', shading: 'unlit', ciclo: false, tint: getShade()?.tint ?? '#ffffff', brightness: 1 },
        rooms: glb ? [{ id: 'interior', model: file }] : [],
        spawn: { position: [0, 1.7, d / 2 - 2.4], yaw: 0 }, // si el modelo tiene un Empty "spawn", se usa ese
        collision: { default: 'none' },
      },
      build: async (group) => { await buildInterior(group, key, { id, w, d, h, glb, back }); },
    };
  }

  function wallMat(color) { return new THREE.MeshBasicMaterial({ color }); }
  async function buildInterior(group, key, { id, w, d, h, glb, back }) {
    let exit = new THREE.Vector3(0, 0, d / 2 - 0.3);
    if (!glb) { // habitación simple: piso, paredes y techo (todo sólido)
      const shell = new THREE.Group();
      shell.name = 'casa-cascaron';
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), wallMat(0x8b6b4a));
      floor.position.y = -0.1; floor.userData.colision = 1; floor.name = 'piso';
      shell.add(floor);
      const walls = [
        [w, h, 0.2, 0, h / 2, -d / 2], [w, h, 0.2, 0, h / 2, d / 2],
        [0.2, h, d, -w / 2, h / 2, 0], [0.2, h, d, w / 2, h / 2, 0],
      ];
      walls.forEach(([sx, sy, sz, x, y, z], i) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wallMat(i % 2 ? 0xd8cbb3 : 0xe6dac3));
        m.position.set(x, y, z); m.userData.colision = 1; m.name = `pared_${i}`;
        shell.add(m);
      });
      // Sin techo: así la cámara ve todo desde arriba
      // La puerta para salir (un dibujo en la pared del frente)
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.05), wallMat(0x5b3a24));
      door.position.set(0, 1.1, d / 2 - 0.12); door.name = 'salida-puerta';
      shell.add(door);
      group.add(shell);
    } else {
      // La puerta de adentro: Empty "casa_salida" (o "salida", el nombre viejo)
      const s = group.getObjectByName('casa_salida') ?? group.getObjectByName('salida');
      if (s) exit = s.getWorldPosition(new THREE.Vector3());
      // El techo no se ve (la cámara mira desde arriba): todo lo que se llame techo…, roof… o ceiling…
      group.traverse((o) => { if (/^(?:techo|roof|ceiling)/i.test(o.name ?? '')) o.visible = false; });
    }
    if (getShade && group) setShade(group, getShade());
    const items = new THREE.Group();
    items.name = 'casa-muebles';
    group.add(items);
    // Hasta dónde se puede llevar un mueble (en la habitación armada: adentro de las paredes)
    const bounds = glb ? null : { x: w / 2 - 0.35, z: d / 2 - 0.35 };
    // Tamaño del cuarto (para la vista desde arriba y la grilla)
    let room = { cx: 0, cz: 0, w, d };
    if (glb) {
      const box = new THREE.Box3().setFromObject(group);
      if (!box.isEmpty()) room = { cx: (box.min.x + box.max.x) / 2, cz: (box.min.z + box.max.z) / 2, w: box.max.x - box.min.x, d: box.max.z - box.min.z };
    }
    inside = { key, id, group, itemsGroup: items, items: new Map(), exit, back, bounds, room };
    grid = null;
    if (showGrid && design) makeGrid();
    await renderItems();
  }

  // ---------- Muebles ----------
  function template(file) {
    if (!templates.has(file)) templates.set(file, loadGLB(file).then((g) => { makeUnlit(g.scene); return g; }).catch(() => null));
    return templates.get(file);
  }
  const itemName = (it) => (it.m === 'poster' ? `mueble:poster:${it.k?.f}:${it.k?.u}` : `mueble:${it.m}`);
  async function makeItem(item) {
    if (item.m === 'poster') return makePoster(item);
    const def = catalog.get(item.m);
    let obj;
    const g = def ? await template(def.archivo) : null;
    if (g) obj = cloneSkinned(g.scene);
    else { // todavía no existe el modelo: una caja de prueba
      const [bw, bh, bd] = def?.caja ?? [1, 1, 1];
      obj = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), new THREE.MeshBasicMaterial({ color: def?.color ?? 0x999999 }));
      box.position.y = bh / 2; box.userData.colision = 'caja';
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: 0x3b2f25 }));
      edge.position.copy(box.position);
      obj.add(box, edge);
    }
    obj.name = `mueble:${item.m}`;
    obj.userData.mueble = item.i;
    setShade(obj, getShade());
    return obj;
  }
  // ---------- Pósters ----------
  // Una imagen de internet (https) en un marco: cuadrado (1 × 1 m), rectangular (1,2 m de ancho, alto según la
  // imagen) o circular (1 m). Se cuelga a 1,6 m de altura; en la habitación armada se pega sola a la pared más cercana.
  // La imagen se vuelve a pedir cada POSTER_REFRESH: si cambia en internet, cambia en la casa.
  // Si el sitio de la imagen no deja usarla en 3D (CORS), se pide a través de images.weserv.nl (un servicio gratuito).
  const POSTER_Y = 1.6, POSTER_REFRESH = 5 * 60 * 1000;
  const posterLoader = new THREE.TextureLoader();
  posterLoader.setCrossOrigin('anonymous');
  const loadImage = (url) => new Promise((res, rej) => posterLoader.load(url, res, undefined, rej));
  async function posterTexture(u) {
    const bust = `${u.includes('?') ? '&' : '?'}_c=${Math.floor(Date.now() / POSTER_REFRESH)}`;
    try { return await loadImage(u + bust); }
    catch { return loadImage(`https://images.weserv.nl/?url=${encodeURIComponent(u)}&w=1024&_c=${Math.floor(Date.now() / POSTER_REFRESH)}`); }
  }
  function makePoster(item) {
    const k = item.k ?? { f: 'cuadrado', u: '' };
    const g = new THREE.Group();
    g.name = itemName(item);
    g.userData.mueble = item.i;
    g.userData.poster = true;
    const holder = new THREE.Group();
    holder.name = 'poster-cuadro';
    holder.position.y = k.h ?? POSTER_Y;
    g.add(holder);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x2b2118 });
    const picMat = new THREE.MeshBasicMaterial({ color: 0xbfb6a8 });
    let w = 1, h = 1;
    const build = () => {
      holder.clear();
      if (k.f === 'circular') {
        const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.03, 48), frameMat);
        frame.rotation.x = Math.PI / 2;
        const pic = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), picMat);
        pic.position.z = 0.017;
        holder.add(frame, pic);
      } else {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.03), frameMat);
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picMat);
        pic.position.z = 0.017;
        holder.add(frame, pic);
      }
    };
    if (k.f === 'rectangular') { w = 1.2; h = 0.8; }
    build();
    const refresh = async () => {
      if (!k.u || !g.parent) return;
      try {
        const tex = await posterTexture(k.u);
        tex.colorSpace = THREE.SRGBColorSpace;
        if (k.f === 'rectangular' && tex.image?.width) { // el alto sigue la forma de la imagen
          h = Math.min(2, Math.max(0.3, w * (tex.image.height / tex.image.width)));
          build();
        }
        picMat.map?.dispose();
        picMat.map = tex; picMat.color.set(0xffffff); picMat.needsUpdate = true;
      } catch { console.warn(`Casas: no se pudo cargar la imagen del póster (${k.u})`); }
    };
    g.userData.refresh = refresh;
    setTimeout(refresh, 0);
    return g;
  }
  // Cada tanto se vuelven a pedir las imágenes de los pósters de la casa en la que estás
  setInterval(() => { if (inside) for (const obj of inside.items.values()) obj.userData.refresh?.(); }, POSTER_REFRESH);
  // En la habitación armada el póster se pega a la pared más cercana, mirando hacia adentro
  function stickToWall(item) {
    const b = inside?.bounds;
    if (!b) return;
    const [x, z] = item.p;
    const wx = b.x + 0.35 - 0.12, wz = b.z + 0.35 - 0.12; // la cara de adentro de cada pared
    const opts = [
      { d: wz + z, p: [x, -wz], y: 0 },      // pared de atrás (norte): mira hacia +z
      { d: wz - z, p: [x, wz], y: 180 },     // pared del frente
      { d: wx + x, p: [-wx, z], y: 90 },     // izquierda
      { d: wx - x, p: [wx, z], y: 270 },     // derecha
    ];
    const best = opts.reduce((a, o) => (o.d < a.d ? o : a));
    item.p = [THREE.MathUtils.clamp(best.p[0], -b.x, b.x), THREE.MathUtils.clamp(best.p[1], -b.z, b.z)];
    if (best.p[0] !== x) item.p[0] = best.p[0];
    if (best.p[1] !== z) item.p[1] = best.p[1];
    item.y = best.y;
  }

  // Ubica lo que llevás: los muebles en la grilla; los pósters, pegados a la pared (y en la grilla a lo largo de ella)
  function placeCarry() {
    const it = carry.item;
    if (it.m === 'poster' && inside.bounds) {
      stickToWall(it);
      if (it.y === 0 || it.y === 180) it.p[0] = snap(it.p[0]); else it.p[1] = snap(it.p[1]);
    } else it.p = [snap(it.p[0]), snap(it.p[1])];
    carry.obj.position.set(it.p[0], 0, it.p[1]);
    carry.obj.rotation.y = THREE.MathUtils.degToRad(it.y);
    if (it.m === 'poster') { const c = carry.obj.getObjectByName('poster-cuadro'); if (c) c.position.y = it.k?.h ?? POSTER_Y; }
  }
  function posterHeight(delta) {
    if (carry?.item.m !== 'poster') return;
    carry.item.k = cleanPoster({ ...carry.item.k, h: (carry.item.k?.h ?? POSTER_Y) + delta });
    placeCarry();
  }

  function place(obj, item) {
    obj.position.set(item.p[0], 0, item.p[1]);
    obj.rotation.y = THREE.MathUtils.degToRad(item.y);
    if (item.m === 'poster') { const c = obj.getObjectByName('poster-cuadro'); if (c) c.position.y = item.k?.h ?? POSTER_Y; }
  }
  let renderToken = 0;
  async function renderItems() {
    if (!inside) return;
    const my = ++renderToken;
    const want = current(inside.key).items;
    const keep = new Set(want.map((it) => it.i));
    let changed = false;
    for (const [i, obj] of inside.items) if (!keep.has(i)) { obj.removeFromParent(); inside.items.delete(i); changed = true; }
    for (const it of want) {
      let obj = inside.items.get(it.i);
      if (obj && obj.name !== itemName(it)) { obj.removeFromParent(); inside.items.delete(it.i); obj = null; }
      if (!obj) {
        obj = await makeItem(it);
        if (my !== renderToken || !inside) return;
        inside.itemsGroup.add(obj); inside.items.set(it.i, obj); changed = true;
      }
      place(obj, it);
    }
    if (changed) onChange?.();
  }

  // ---------- Modo diseño ----------
  const ui = document.createElement('div');
  ui.className = 'casa-ui';
  ui.hidden = true;
  stage.parentElement.appendChild(ui);
  // Barra de abajo del modo construcción: los objetos ordenados por categoría
  const build = document.createElement('div');
  build.className = 'casa-build';
  build.hidden = true;
  stage.parentElement.appendChild(build);
  for (const el of [ui, build]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
  const exitPrompt = document.createElement('button');
  exitPrompt.type = 'button';
  exitPrompt.className = 'door-prompt';
  exitPrompt.hidden = true;
  const textoSalir = () => { exitPrompt.innerHTML = `${kbdInteractuar()} Salir de la casa`; };
  textoSalir(); addEventListener('coronda-teclas', textoSalir);
  addEventListener('coronda-teclas', () => { if (inside) drawUI(); });
  stage.parentElement.appendChild(exitPrompt);
  let onExit = null;
  exitPrompt.addEventListener('click', () => onExit?.());
  // Cofre cerca (solo el dueño, fuera del modo diseño): "E Abrir el cofre"
  const cofrePrompt = document.createElement('button');
  cofrePrompt.type = 'button'; cofrePrompt.className = 'door-prompt cofre-prompt'; cofrePrompt.hidden = true;
  const textoCofre = () => { cofrePrompt.innerHTML = `${kbdInteractuar()} Abrir el cofre`; };
  textoCofre(); addEventListener('coronda-teclas', textoCofre);
  stage.parentElement.appendChild(cofrePrompt);
  let cofreCerca = null, onCofre = null;
  const abrirCofre = () => { if (cofreCerca && inside) onCofre?.(inside.key, cofreCerca); };
  cofrePrompt.addEventListener('click', abrirCofre);

  // ---------- Música (enlace de YouTube que pone el dueño; ver src/ui/house-music.js) ----------
  const music = createHouseMusic({
    parent: stage.parentElement,
    notify,
    onSet(mu) {
      if (!inside || !isOwner()) return;
      const before = current(inside.key).mu;
      save(inside.key, current(inside.key).items, mu);
      if (!mu) notify('Música quitada');
      else if (before?.v !== mu.v || before?.l !== mu.l) notify('Música puesta: la escuchan todos los que entren');
      else if (mu.r && mu.r !== before?.r) notify('Música de nuevo desde el principio');
      else notify(mu.p ? 'Música en pausa para todos' : 'Música sonando para todos');
    },
  });
  function syncMusic() { if (inside) music.show(current(inside.key).mu, isOwner()); }

  // Grilla del piso: una línea cada 25 cm (la misma grilla en la que se acomodan los muebles), más marcada cada metro
  function makeGrid() {
    if (!inside || grid) return;
    const { cx, cz, w, d } = inside.room;
    const size = Math.ceil(Math.max(w, d));
    grid = new THREE.Group();
    grid.name = 'casa-grilla';
    const fine = new THREE.GridHelper(size, Math.round(size / GRID), 0x2b2b2b, 0x2b2b2b);
    fine.material.transparent = true; fine.material.opacity = 0.28; fine.material.depthWrite = false;
    const coarse = new THREE.GridHelper(size, size, 0x111111, 0x111111);
    coarse.material.transparent = true; coarse.material.opacity = 0.55; coarse.material.depthWrite = false;
    grid.add(fine, coarse);
    grid.position.set(snap(cx), 0.015, snap(cz));
    grid.renderOrder = 2;
    inside.group.add(grid);
  }
  function setGrid(on) {
    showGrid = on;
    try { localStorage.setItem('coronda.casas.grilla', on ? '1' : '0'); } catch { /* nada */ }
    if (grid) { grid.removeFromParent(); grid = null; }
    if (on && design) makeGrid();
    drawUI();
  }
  function setTopView(on) {
    topView = on;
    if (!on) camera.up.set(0, 1, 0);
    drawUI();
  }

  const isOwner = () => inside && lotes.record(inside.key)?.o === uid;
  function drawUI() {
    if (!inside) { ui.hidden = true; build.hidden = true; stage.closest('.app')?.classList.remove('construyendo'); return; }
    const lot = lotes.record(inside.key);
    const own = isOwner();
    if (!design) {
      ui.innerHTML = `<div class="casa-bar"><b>Casa de ${esc(lot?.n || '…')}</b>${own ? `<button type="button" data-a="design">🛠 Diseñar ${kbd('construir')}</button>` : ''}</div>`;
    } else {
      // ---- Modo construcción (tipo Los Sims): arriba las opciones, abajo los objetos por categoría ----
      const posters = current(inside.key).items.filter((it) => it.m === 'poster');
      ui.innerHTML = `<div class="casa-build-top">
          <b class="casa-build-tit">🛠 Modo construcción</b>
          <button type="button" data-a="top" aria-pressed="${topView}" title="Ver el cuarto desde arriba: arrastrá los objetos con el mouse">🗺 Vista cenital ${kbd('vista_cenital')}</button>
          <button type="button" data-a="grid" aria-pressed="${showGrid}">▦ Grilla ${kbd('grilla')}</button>
          ${carry ? `<span class="casa-build-sep"></span>
            <button type="button" data-a="turn" title="Girar">↻ Girar</button>
            ${carry.item.m === 'poster' ? '<button type="button" data-a="up">▲</button><button type="button" data-a="down">▼</button>' : ''}
            <button type="button" data-a="remove" title="Quitar (Supr)">🗑 Quitar</button>
            <button type="button" data-a="cancel" title="Cancelar (Esc)">✕</button>
            ${topView ? '' : '<button type="button" data-a="drop" class="casa-drop">✓ Colocar acá</button>'}` : ''}
          <span class="casa-build-sep"></span>
          <button type="button" data-a="done" class="casa-done">✓ Listo ${kbd('construir')}</button>
        </div>
        ${carry?.item.m === 'poster' ? `<form class="casa-url"><input class="casa-url-in" type="url" inputmode="url" placeholder="https://… dirección de la imagen" value="${esc(carry.item.k?.u ?? '')}" aria-label="Dirección de la imagen del póster"><button type="submit">Usar imagen</button></form>` : ''}
        ${loadingItem ? '<div class="casa-loading" role="status"><span>Cargando mueble…</span><i></i></div>' : ''}
        <p class="casa-help">${carry
          ? (topView ? 'Llevalo con el mouse y soltalo (o hacé clic) donde quieras.' : 'Caminá para llevarlo y tocá <b>Colocar acá</b> (o hacé clic en la pantalla).') + ` ${kbd('girar_izq')}/${kbd('girar_der')} girar${carry.item.m === 'poster' ? ' · <kbd>RePág</kbd>/<kbd>AvPág</kbd> subir/bajar' : ''} · <kbd>Supr</kbd> quitar · <kbd>Esc</kbd> cancelar`
          : topView ? 'Arrastrá un objeto de abajo hasta el cuarto, o agarrá uno puesto y movelo.' : 'Elegí un objeto de abajo, o hacé clic sobre uno puesto para moverlo. Con la <b>Vista cenital</b> los arrastrás con el mouse.'}</p>`;
      // Abajo: pestañas de categorías y las tarjetas de los objetos
      const lista = [...catalog.values()];
      const cats = [...new Set([...CATEGORIAS.filter((c) => c === 'Pósters' || lista.some((m) => m.categoria === c)), ...lista.map((m) => m.categoria)])];
      if (catTab !== 'Todo' && !cats.includes(catTab)) catTab = 'Todo';
      const tarjeta = (attr, ico, nombre, n, off) => `<button type="button" class="casa-obj" ${attr}${off ? ' disabled' : ''} title="${esc(nombre)}"><span class="casa-obj-ico">${ico}</span><b>${esc(nombre)}</b>${n !== null ? `<small>×${n}</small>` : ''}</button>`;
      const muebles = lista.filter((m) => catTab === 'Todo' || m.categoria === catTab)
        .map((m) => { const n = have(m.id); return tarjeta(`data-m="${esc(m.id)}"`, iconoHtml(m.icono || '🪑', m.nombre), m.nombre, inventario ? n : null, n < 1); });
      const pos = catTab === 'Todo' || catTab === 'Pósters'
        ? [['cuadrado', '▢', 'Póster cuadrado'], ['rectangular', '▭', 'Póster rectangular'], ['circular', '◯', 'Póster circular']].map(([f, ico, n]) => tarjeta(`data-poster="${f}"`, `<span class="inv-emoji">${ico}</span>`, n, null, false))
        : [];
      const puestos = !carry && posters.length && (catTab === 'Todo' || catTab === 'Pósters')
        ? posters.map((it, n) => tarjeta(`data-pick="${esc(it.i)}"`, `<span class="inv-emoji">${it.k?.f === 'circular' ? '◯' : it.k?.f === 'rectangular' ? '▭' : '▢'}</span>`, `Mover póster ${n + 1}`, null, false)) : [];
      build.innerHTML = `<div class="casa-build-tabs" role="tablist">${['Todo', ...cats].map((c) => `<button type="button" role="tab" data-cat="${esc(c)}" aria-selected="${c === catTab}">${esc(c)}</button>`).join('')}
          <span class="casa-count">${current(inside.key).items.length} / ${MAX_ITEMS} objetos</span></div>
        <div class="casa-build-objs">${[...muebles, ...pos, ...puestos].join('') || '<p class="casa-hint">No hay objetos en esta categoría.</p>'}
          ${inventario && !lista.some((m) => have(m.id) > 0) && catTab !== 'Pósters' ? '<p class="casa-hint">No tenés muebles. Encargalos en la Carpintería de Claude (con madera del Bosque de Coronda).</p>' : ''}</div>`;
    }
    build.hidden = !design;
    ui.classList.toggle('construyendo', design);
    stage.closest('.app')?.classList.toggle('construyendo', design);
    ui.hidden = false;
  }
  ui.addEventListener('submit', (e) => {
    e.preventDefault();
    setPosterUrl(ui.querySelector('.casa-url-in')?.value ?? '');
  });
  ui.addEventListener('keydown', (e) => { if (e.target.classList?.contains('casa-url-in')) e.stopPropagation(); }); // escribir no mueve al personaje
  const alClic = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.cat) { catTab = b.dataset.cat; try { localStorage.setItem('coronda.casas.cat', catTab); } catch { /* nada */ } drawUI(); return; }
    if (topView && (b.dataset.m || b.dataset.poster) && arrastreClic) { arrastreClic = false; return; } // ya lo agarraste arrastrando
    if (b.dataset.a === 'design') setDesign(true);
    else if (b.dataset.a === 'done') { if (carry) drop(); setDesign(false); } // lo que llevabas queda puesto
    else if (b.dataset.a === 'drop') drop();
    else if (b.dataset.a === 'up') posterHeight(0.1);
    else if (b.dataset.a === 'down') posterHeight(-0.1);
    else if (b.dataset.pick) pickUp(b.dataset.pick);
    else if (b.dataset.a === 'turn') { if (carry) { carry.item.y = (carry.item.y + 345) % 360; placeCarry(); } }
    else if (b.dataset.a === 'remove') removeCarried();
    else if (b.dataset.a === 'cancel') cancelCarry();
    else if (b.dataset.a === 'top') setTopView(!topView);
    else if (b.dataset.a === 'grid') setGrid(!showGrid);
    else if (b.dataset.m) startNew(b.dataset.m);
    else if (b.dataset.poster) startNew('poster', { f: b.dataset.poster, u: '' }).then(() => ui.querySelector('.casa-url-in')?.focus());
    b.blur();
  };
  ui.addEventListener('click', alClic);
  build.addEventListener('click', alClic);

  // ---- Vista cenital: arrastrar y soltar ----
  // Desde la barra de abajo: apretás una tarjeta, la llevás hasta el cuarto y la soltás. Soltarla sobre la barra la cancela.
  let arrastreClic = false;
  const sobreElCuarto = (x, y) => {
    const r = stage.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
    const el = document.elementFromPoint(x, y);
    return !el?.closest?.('.casa-ui, .casa-build');
  };
  build.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button[data-m], button[data-poster]');
    if (!b || b.disabled || !design || !topView || e.button !== 0) return;
    e.preventDefault();
    arrastreClic = true;
    arrastre = { x: e.clientX, y: e.clientY, nuevo: true, listo: b.dataset.m ? startNew(b.dataset.m) : startNew('poster', { f: b.dataset.poster, u: '' }) };
  });
  addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = sobreElCuarto(e.clientX, e.clientY);
  });
  addEventListener('pointerup', async (e) => {
    if (!arrastre) return;
    const a = arrastre; arrastre = null;
    await a.listo;
    if (!carry) return;
    const movio = Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6;
    if (!a.nuevo && !movio) return; // fue un clic sobre un mueble puesto: lo seguís llevando con el mouse
    if (sobreElCuarto(e.clientX, e.clientY)) drop();
    else if (a.nuevo) cancelCarry();
    else cancelCarry(); // un mueble puesto soltado sobre la barra: vuelve a su lugar
  });

  function setDesign(on) {
    if (on && !isOwner()) return;
    if (!on && carry) cancelCarry();
    design = on;
    if (!on) { if (topView) setTopView(false); if (grid) { grid.removeFromParent(); grid = null; } }
    else if (showGrid) makeGrid();
    drawUI();
  }
  // Muebles que tenés en la mochila (los pósters son gratis). Sin mochila (ej. pruebas), infinitos.
  const have = (m) => (inventario ? inventario.count('muebles', m) : Infinity);
  inventario?.onChange((kind) => { if (design && kind === 'muebles') drawUI(); });
  async function startNew(m, k) {
    if (carry) cancelCarry();
    if (m !== 'poster' && have(m) < 1) { notify('No tenés ese mueble: encargalo en la Carpintería de Claude'); return; }
    if (current(inside.key).items.length >= MAX_ITEMS) { notify(`Máximo ${MAX_ITEMS} muebles`); return; }
    const item = { i: Math.random().toString(36).slice(2, 10), m, p: [0, 0], y: 0, ...(m === 'poster' ? { k: cleanPoster(k) } : {}) };
    const slow = setTimeout(() => { loadingItem = true; drawUI(); }, 150); // la primera vez el modelo tiene que bajar
    const obj = await makeItem(item).finally(() => { clearTimeout(slow); if (loadingItem) { loadingItem = false; drawUI(); } });
    if (!inside || !design) return;
    inside.itemsGroup.add(obj);
    carry = { obj, item, isNew: true };
    drawUI();
  }
  function pickUp(i) {
    const it = current(inside.key).items.find((x) => x.i === i);
    const obj = inside.items.get(i);
    if (!it || !obj) return;
    carry = { obj, item: { ...it, p: [...it.p] }, isNew: false, before: { ...it } };
    drawUI();
  }
  // Cambiar la imagen del póster que llevás
  function setPosterUrl(url) {
    if (!carry || carry.item.m !== 'poster') return;
    const k = cleanPoster({ f: carry.item.k?.f, u: url });
    if (url.trim() && !k.u) { notify('La dirección tiene que empezar con https://'); return; }
    carry.item.k = k;
    const old = carry.obj;
    const obj = makePoster(carry.item);
    old.parent?.add(obj);
    old.removeFromParent();
    carry.obj = obj;
    if (!carry.isNew) inside.items.set(carry.item.i, obj);
    placeCarry();
    drawUI();
  }
  function cancelCarry() {
    if (!carry) return;
    if (carry.isNew) carry.obj.removeFromParent();
    else if (carry.item.m === 'poster' && carry.obj.name !== itemName(carry.before)) { // le habías cambiado la imagen
      const obj = makePoster(carry.before);
      carry.obj.parent?.add(obj); carry.obj.removeFromParent();
      inside.items.set(carry.before.i, obj); place(obj, carry.before);
    } else place(carry.obj, carry.before);
    carry = null;
    drawUI();
  }
  function drop() {
    if (!carry) return;
    const sacar = () => (inventario?.remoto ? inventario.count('muebles', carry.item.m) >= 1 : inventario.remove('muebles', carry.item.m, 1)); // (con servidor lo saca él)
    if (carry.isNew && carry.item.m !== 'poster' && inventario && !sacar()) { // sale de la mochila
      notify('Ya no tenés ese mueble en la mochila'); cancelCarry(); return;
    }
    const items = current(inside.key).items.filter((x) => x.i !== carry.item.i);
    items.push({ ...carry.item, p: [...carry.item.p] });
    if (carry.isNew) { inside.items.set(carry.item.i, carry.obj); }
    carry = null;
    save(inside.key, items);
    onChange?.();
    drawUI();
  }
  function removeCarried() {
    if (!carry) return;
    carry.obj.removeFromParent();
    inside.items.delete(carry.item.i);
    const items = current(inside.key).items.filter((x) => x.i !== carry.item.i);
    const wasNew = carry.isNew, m = carry.item.m;
    carry = null;
    if (!wasNew) {
      save(inside.key, items); onChange?.();
      if (m !== 'poster' && inventario) { if (!inventario.remoto) inventario.add('muebles', m, 1); notify('El mueble volvió a tu mochila 🎒'); }
    }
    drawUI();
  }

  // Clic (no arrastre) sobre el mundo: apoyar lo que llevás, o agarrar un mueble
  const ray = new THREE.Raycaster();
  let down = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!design) return;
    // Vista cenital: agarrar un mueble puesto y arrastrarlo
    if (topView && !carry && inside && e.button === 0) {
      const r = stage.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObject(inside.itemsGroup, true)[0];
      let o = hit?.object;
      while (o && o.userData.mueble === undefined) o = o.parent;
      if (o) {
        e.preventDefault(); e.stopPropagation();
        pickUp(o.userData.mueble);
        mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true;
        arrastre = { x: e.clientX, y: e.clientY, nuevo: false, listo: Promise.resolve() };
        down = null;
        return;
      }
    }
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  stage.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true; });
  stage.addEventListener('pointerleave', () => { mouse.in = false; });
  stage.addEventListener('pointerup', (e) => {
    if (!design || !down || !inside) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || performance.now() - down.t > 700;
    down = null;
    if (moved) return; // fue para girar la cámara
    if (carry) { drop(); return; }
    const r = stage.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObject(inside.itemsGroup, true)[0];
    if (!hit) return;
    let o = hit.object;
    while (o && o.userData.mueble === undefined) o = o.parent;
    if (o) pickUp(o.userData.mueble);
  });

  addEventListener('keydown', (e) => {
    if (!inside || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (esInteractuar(e.code) && !e.repeat && !design && !cofrePrompt.hidden && !blocked()) { abrirCofre(); e.preventDefault(); return; }
    if (esInteractuar(e.code) && !e.repeat && !design && !exitPrompt.hidden && !blocked()) { onExit?.(); e.preventDefault(); return; }
    if (es('construir', e.code) && !e.repeat && !blocked()) { setDesign(!design); e.preventDefault(); return; }
    if (design && !e.repeat && es('vista_cenital', e.code)) { setTopView(!topView); e.preventDefault(); return; }
    if (design && !e.repeat && es('grilla', e.code)) { setGrid(!showGrid); e.preventDefault(); return; }
    if (!design || !carry) return;
    if (es('girar_izq', e.code)) { carry.item.y = (carry.item.y + 15) % 360; e.preventDefault(); }
    else if (es('girar_der', e.code)) { carry.item.y = (carry.item.y + 345) % 360; e.preventDefault(); }
    else if (e.code === 'PageUp') { posterHeight(0.1); e.preventDefault(); }
    else if (e.code === 'PageDown') { posterHeight(-0.1); e.preventDefault(); }
    else if (e.code === 'Enter') { drop(); e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.code === 'Delete' || e.code === 'Backspace') { removeCarried(); e.preventDefault(); }
    else if (e.code === 'Escape') { cancelCarry(); e.preventDefault(); }
  }, true); // antes que el chat (Enter)

  // ---------- API ----------
  return {
    sceneEntry,
    // Después de cargar cualquier escena: si no es un interior, se apaga todo lo de las casas
    afterScene(sceneId) {
      if (inside && inside.id !== sceneId) inside = null;
      if (!inside) { design = false; carry = null; topView = false; camera.up.set(0, 1, 0); grid = null; ui.hidden = true; build.hidden = true; stage.closest('.app')?.classList.remove('construyendo'); exitPrompt.hidden = true; cofrePrompt.hidden = true; music.leave(); }
      else { drawUI(); music.enter(isOwner()); syncMusic(); }
    },
    setOnExit(fn) { onExit = fn; },
    setOnCofre(fn) { onCofre = fn; }, // (clave del lote, id del cofre) -> abre la ventana del cofre (ui/cofre.js)
    get inside() { return inside; },
    get designing() { return design; },
    get music() { return music.state; },
    // Un mueble del catálogo listo para poner en el mundo (lo usa la tienda: slots, banco de trabajo, lo que lleva Claude)
    modelo(m) { return makeItem({ m, i: `tienda_${m}` }); },
    // Se destruyó la casa (lotes.js): se borra su interior para todos
    clear(key) {
      if (net) return; // lo borra el servidor al destruir o ceder el lote
      const cur = records.get(key);
      const rec = { c: null, o: null, v: (cur?.v ?? 0) + 1, items: [], mu: null };
      records.set(key, rec);
      if (solo) writeJSON(SOLO_STORE, Object.fromEntries(records));
      publish(key, rec);
    },
    // Cada cuadro (adentro): llevar el mueble y el aviso de salida
    update(focus) {
      if (!inside) return;
      const p = getPlayer();
      // Vista desde arriba: la cámara mira el cuarto entero, derecho hacia abajo (el norte arriba)
      if (topView && design) {
        const { cx, cz, w, d } = inside.room;
        const half = Math.max(w / 2 / Math.max(camera.aspect, 0.1), d / 2) + 1;
        const h = half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        camera.up.set(0, 0, -1);
        camera.position.set(cx, h, cz);
        camera.lookAt(cx, 0, cz);
        camera.updateMatrixWorld();
      }
      if (carry && topView && design && mouse.in) { // el mueble sigue al mouse sobre el piso
        const r = stage.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((mouse.x - r.left) / r.width) * 2 - 1, -((mouse.y - r.top) / r.height) * 2 + 1), camera);
        if (ray.ray.intersectPlane(floorPlane, _hit)) carry.item.p = [_hit.x, _hit.z];
        const b = inside.bounds;
        if (b) carry.item.p = [THREE.MathUtils.clamp(carry.item.p[0], -b.x, b.x), THREE.MathUtils.clamp(carry.item.p[1], -b.z, b.z)];
        placeCarry();
      } else if (carry && p) {
        const f = p.facing;
        carry.item.p = [p.position.x + Math.sin(f) * CARRY_DIST, p.position.z + Math.cos(f) * CARRY_DIST];
        const b = inside.bounds;
        if (b) carry.item.p = [THREE.MathUtils.clamp(carry.item.p[0], -b.x, b.x), THREE.MathUtils.clamp(carry.item.p[1], -b.z, b.z)];
        placeCarry();
      }
      const nearExit = !design && Math.hypot(focus.x - inside.exit.x, focus.z - inside.exit.z) < EXIT_RADIUS;
      if (exitPrompt.hidden === nearExit) exitPrompt.hidden = !nearExit;
      // ¿un cofre cerca? (el más cercano a menos de 1,8 m)
      cofreCerca = null;
      if (!design && isOwner()) {
        let bd = 1.8;
        for (const it of current(inside.key).items) {
          if (it.m !== 'cofre') continue;
          const d = Math.hypot(focus.x - it.p[0], focus.z - it.p[1]);
          if (d < bd) { bd = d; cofreCerca = it.i; }
        }
      }
      const verCofre = !!cofreCerca && !nearExit;
      if (cofrePrompt.hidden === verCofre) cofrePrompt.hidden = !verCofre;
    },
    get nearExit() { return !!inside && !exitPrompt.hidden; },
  };
}
