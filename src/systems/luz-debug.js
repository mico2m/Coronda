// Solo modo desarrollador (dev.html / vista previa del Studio): muestra las luces de la escena (ver luces.js).
// Cada luz: una bolita de su color, una esfera de alambre con su alcance (luz_radio), el cono si es Spot y una
// etiqueta con su nombre, horario y fuerza. Gris = apagada a esta hora (por su horario). Rayada = prendida pero fuera de
// las 16 más cercanas (no ilumina ahora).
// Se prende y apaga con la tecla L o con el botón "Luces" (al lado de "Rutas"). La elección se recuerda.
import * as THREE from 'three';

const STORE_KEY = 'coronda.dev.luces';
const GRIS = new THREE.Color(0x6b7280);

function etiqueta(text, color) {
  const pad = 10, size = 26;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `600 ${size}px Inter, sans-serif`;
  c.width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  c.height = size + pad * 2;
  ctx.font = `600 ${size}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(15,17,21,0.82)';
  ctx.beginPath(); ctx.roundRect(0, 0, c.width, c.height, 8); ctx.fill();
  ctx.fillStyle = '#' + color.getHexString();
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad, c.height / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const h = 0.3;
  s.scale.set((h * c.width) / c.height, h, 1);
  s.renderOrder = 999;
  return s;
}

function liberar(o) {
  o.traverse((x) => { x.geometry?.dispose?.(); if (x.material) { x.material.map?.dispose?.(); x.material.dispose?.(); } });
}

export function createLuzDebug({ scene, luces }) {
  let visible = true;
  try { visible = localStorage.getItem(STORE_KEY) !== '0'; } catch {}
  const grupo = new THREE.Group();
  grupo.name = 'luz-debug';
  grupo.visible = visible;
  scene.add(grupo);
  const marcas = new Map(); // luz -> { g, clave }

  let btn = document.getElementById('luzToggle');
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'luzToggle';
    btn.type = 'button';
    btn.className = 'inspect-toggle luz-toggle';
    (document.getElementById('inspectToggle')?.parentElement ?? document.body).append(btn);
  }
  function refresh() {
    btn.setAttribute('aria-pressed', String(visible));
    btn.textContent = `Luces: ${visible ? 'visibles' : 'ocultas'} (L)`;
    btn.title = `Bolita = la luz (su color) · esfera = alcance · gris = apagada por su horario · ${marcas.size} luz/luces en la escena`;
  }
  function setVisible(on) {
    visible = !!on;
    grupo.visible = visible;
    try { localStorage.setItem(STORE_KEY, visible ? '1' : '0'); } catch {}
    refresh();
  }
  btn.addEventListener('click', () => { setVisible(!visible); btn.blur(); });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyL' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    setVisible(!visible);
  });
  // A la derecha del botón "Rutas"
  function place() {
    const prev = document.getElementById('routeToggle') ?? document.getElementById('spawnToggle');
    if (!prev || prev.hidden) return;
    const parent = btn.offsetParent ?? btn.parentElement;
    const pr = parent?.getBoundingClientRect?.() ?? { left: 0 };
    btn.style.left = `${Math.round(prev.getBoundingClientRect().right - pr.left + 8)}px`;
  }
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(place); for (const id of ['routeToggle', 'spawnToggle']) { const b = document.getElementById(id); if (b) ro.observe(b); } }
  window.addEventListener('resize', place);
  setTimeout(place, 500);

  function armar(i) {
    const o = i.o;
    const col = o.color.clone();
    const prendida = i.on > 0.001;
    const c = prendida ? col : GRIS;
    const g = new THREE.Group();
    g.name = `luz-debug:${o.name}`;
    const mat = (op, extra = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, ...extra });
    // la luz: bolita con un halo
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), mat(1)));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), mat(0.25, { depthTest: false }));
    halo.renderOrder = 998; g.add(halo);
    // alcance: esfera de alambre (o el cono, si es Spot)
    const lm = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: prendida ? (i.usada ? 0.55 : 0.25) : 0.2, depthWrite: false });
    if (o.isSpotLight) {
      const largo = i.r, rad = Math.tan(o.angle) * largo;
      const cono = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(rad, largo, 24, 1, true), 1), lm);
      cono.geometry.translate(0, -largo / 2, 0); // la punta en la luz
      cono.name = 'cono';
      g.add(cono);
    } else {
      g.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(i.r, 2)), lm));
    }
    const fuerza = i.intensidad !== undefined ? `fuerza ${Number(i.intensidad).toFixed(2).replace(/\.?0+$/, '')}` : `${Math.round((o.userData.lzBase ?? 0) / 54.35)} W`;
    const txt = `💡 ${o.name || 'luz'} · ${Math.round(i.r * 10) / 10} m · ${i.horario} · ${fuerza}${prendida ? (i.usada ? '' : ' · lejos') : ' · apagada'}`;
    const et = etiqueta(txt, prendida ? col.clone().lerp(new THREE.Color(1, 1, 1), 0.4) : GRIS);
    et.position.y = 0.55;
    g.add(et);
    g.traverse((x) => { x.raycast = () => {}; });
    return g;
  }

  let t = 0;
  function update(dt = 0) {
    if (!visible) return;
    if ((t -= dt) > 0) return;
    t = 0.5; // dos veces por segundo alcanza
    const info = luces.info();
    const vivas = new Set();
    for (const i of info) {
      vivas.add(i.o);
      const clave = `${i.r.toFixed(2)}|${i.on > 0.001}|${i.usada}|${i.horario}|${i.intensidad}|${i.o.color.getHex()}|${i.o.name}`;
      let m = marcas.get(i.o);
      if (!m || m.clave !== clave) {
        if (m) { grupo.remove(m.g); liberar(m.g); }
        m = { g: armar(i), clave };
        marcas.set(i.o, m);
        grupo.add(m.g);
      }
      // seguir a la luz (puede moverse con su objeto)
      i.o.getWorldPosition(m.g.position);
      m.g.visible = !!i.o.parent;
      if (i.o.isSpotLight) {
        const cono = m.g.getObjectByName('cono');
        const d = i.o.target.getWorldPosition(new THREE.Vector3()).sub(m.g.position).normalize();
        cono?.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
      }
    }
    for (const [o, m] of marcas) if (!vivas.has(o)) { grupo.remove(m.g); liberar(m.g); marcas.delete(o); }
    refresh();
  }

  refresh();
  return { update, setVisible, get visible() { return visible; } };
}
