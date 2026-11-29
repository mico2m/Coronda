// Borde amarillo al apuntar con la mira (la cruceta del centro de la pantalla, en primera persona).
// Si en el centro hay un NPC o un jugador (a menos de MAX_DIST metros), se le dibuja un contorno amarillo alrededor.
//
// Cómo funciona:
//   - Cada cuadro se tira un rayo desde el centro de la cámara y se prueba contra una cápsula invisible alrededor de cada
//     personaje (barato: no se recorren los triángulos del modelo). Gana el que esté más cerca.
//   - El contorno NO copia la malla del personaje: es una sola forma simple (una cápsula, como una pastilla parada) que
//     mira siempre a la cámara, un poco más grande que el personaje (MARGEN metros de aire alrededor), y se dibuja encima
//     de todo. Se mide una vez con la caja del modelo; si el modelo cambia de tamaño (otro personaje), se vuelve a medir.
//   - El grosor se mide en píxeles de la imagen del juego (con el modo retro son los píxeles grandes), no en metros.
//
// Uso (ver game.js):
//   const borde = createMiraBorde({ scene, renderer, camera, getTargets, isActive });
//   borde.update();   // una vez por cuadro, antes de renderer.render
// getTargets() devuelve [{ id, root }]: los grupos 3D de los NPC y de los jugadores remotos.
import * as THREE from 'three';

const MAX_DIST = 12;      // m: más lejos que esto no se resalta
const COLOR = 0xffd23f;   // el mismo amarillo de la flecha de los lotes
const THICK_PX = 1.5;     // grosor del borde, en píxeles de una imagen de 240 de alto (la del modo retro); a más resolución, proporcional
const MARGEN = 0.18;      // m de aire entre el personaje y el borde
const SEGS = 20;          // segmentos de cada media vuelta de la cápsula
const DEFAULT_H = 1.8;    // m: alto de la cápsula si no se puede medir el modelo
const DEFAULT_R = 0.5;    // m: radio de la cápsula si no se puede medir el modelo

// Distancia entre un rayo (origen o, dirección d unitaria) y un segmento vertical que sube h metros desde a.
// Devuelve { dist, s }: dist = qué tan cerca pasa el rayo del segmento · s = a cuántos metros, sobre el rayo, está lo más cercano.
const _w = new THREE.Vector3();
export function rayVsVertical(o, d, a, h) {
  _w.copy(o).sub(a);
  const b = d.y * h, c = h * h, dd = d.dot(_w), e = _w.y * h;
  const den = c - b * b; // (a·a = 1 porque d es unitario)
  // t = parámetro del segmento (0 = pie, 1 = cabeza); se recorta a [0, 1]
  let t = den > 1e-6 ? (e - b * dd) / den : (c > 0 ? e / c : 0);
  t = Math.min(1, Math.max(0, t));
  const s = Math.max(0, b * t - dd); // punto más cercano sobre el rayo (nunca detrás de la cámara)
  const px = o.x + d.x * s - a.x, py = o.y + d.y * s - (a.y + h * t), pz = o.z + d.z * s - a.z;
  return { dist: Math.hypot(px, py, pz), s };
}

export function createMiraBorde({ scene, renderer, camera, getTargets, isActive = () => true }) {
  const material = new THREE.MeshBasicMaterial({ color: COLOR, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  const N = (SEGS + 1) * 2; // puntos del camino (dos medias vueltas)
  const pos = new Float32Array(N * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx = [];
  for (let i = 0; i < N; i++) { const a = i * 2, b = ((i + 1) % N) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  geo.setIndex(idx);
  const borde = new THREE.Mesh(geo, material);
  borde.name = 'mira-borde';
  borde.frustumCulled = false;
  borde.renderOrder = 999;
  borde.raycast = () => {};
  borde.visible = false;
  borde.userData.miraBorde = true;
  (scene ?? camera).add(borde);

  // Camino de una cápsula de ancho w y alto h (centrada en 0,0), con un ancho de línea t hacia afuera
  const _pt = [];
  function capsula(w, h, t) {
    const r = Math.min(w, h) / 2, cy = Math.max(0, h / 2 - r);
    _pt.length = 0;
    for (let i = 0; i <= SEGS; i++) { const a = (i / SEGS) * Math.PI; _pt.push([Math.cos(a) * r, cy + Math.sin(a) * r]); }        // arriba
    for (let i = 0; i <= SEGS; i++) { const a = Math.PI + (i / SEGS) * Math.PI; _pt.push([Math.cos(a) * r, -cy + Math.sin(a) * r]); } // abajo
    for (let i = 0; i < N; i++) {
      const [x, y] = _pt[i];
      const k = (r + t) / r; // el borde de afuera: la misma forma un poco más grande (los tramos rectos quedan paralelos)
      const ox = x * k, oy = y > 0 ? cy + (y - cy) * k : -cy + (y + cy) * k;
      pos.set([x, y, 0, ox, oy, 0], i * 6);
    }
    geo.attributes.position.needsUpdate = true;
  }

  const shapes = new WeakMap();   // root -> { h, r, y0 } (medido cuando el modelo ya cargó)
  const box = new THREE.Box3(), size = new THREE.Vector3(), _rp = new THREE.Vector3();
  function shapeOf(root) {
    let s = shapes.get(root);
    if (s) return s;
    s = { h: DEFAULT_H, r: DEFAULT_R, y0: 0 };
    root.updateWorldMatrix(true, true);
    box.makeEmpty();
    root.traverse((o) => { if (o.isMesh && !o.userData.miraBorde && o.visible && o.geometry) box.expandByObject(o); });
    if (!box.isEmpty()) {
      box.getSize(size);
      if (size.y > 0.5 && size.y < 6) {
        root.getWorldPosition(_rp);
        s = { h: size.y, r: Math.min(0.7, Math.max(0.3, Math.max(size.x, size.z) * 0.3)), y0: box.min.y - _rp.y };
        shapes.set(root, s); // solo se guarda si la medida es creíble (si el modelo todavía no cargó, se vuelve a medir)
      }
    }
    return s;
  }

  const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _a = new THREE.Vector3(), _sz = new THREE.Vector2();
  const _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion();
  function pick() {
    camera.getWorldPosition(_o);
    camera.getWorldDirection(_d);
    let best = null, bestS = Infinity;
    for (const t of getTargets() ?? []) {
      const root = t?.root;
      if (!root || !root.parent || !root.visible) continue;
      root.getWorldPosition(_a);
      if (_a.distanceToSquared(_o) > (MAX_DIST + 2) ** 2) continue;
      const { h, r } = shapeOf(root);
      const { dist, s } = rayVsVertical(_o, _d, _a, h);
      if (s > MAX_DIST || dist > r + MARGEN || s >= bestS) continue;
      best = root; bestS = s;
    }
    return best;
  }

  let current = null;
  function colocar(root) {
    const { h, r, y0 } = shapeOf(root);
    root.getWorldPosition(_c);
    _c.y += y0 + h / 2;
    camera.getWorldPosition(_o);
    // grosor: THICK_PX píxeles de la imagen, a la distancia del personaje
    renderer.getDrawingBufferSize(_sz);
    const dist = Math.max(0.3, _o.distanceTo(_c));
    const mPorPx = camera.isPerspectiveCamera ? (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, _sz.y) : 0.01;
    capsula(2 * (r + MARGEN), h + 2 * MARGEN, THICK_PX * Math.max(1, _sz.y / 240) * mPorPx);
    // mirando a la cámara, en el sistema del padre del borde
    const parent = borde.parent;
    parent.updateWorldMatrix(true, false);
    borde.position.copy(parent.worldToLocal(_c));
    camera.getWorldQuaternion(_q);
    parent.getWorldQuaternion(_pq);
    borde.quaternion.copy(_pq.invert().multiply(_q));
    borde.visible = true;
  }
  function clear() { current = null; borde.visible = false; }

  return {
    update() {
      const target = isActive() ? pick() : null;
      if (!target) { if (current) clear(); return; }
      if (target !== current) { current = target; shapes.delete(target); } // se vuelve a medir (pudo cambiar de modelo)
      colocar(target);
    },
    clear,
    get target() { return current; },
  };
}
