// Luces del mundo: faroles, lámparas y antorchas que ponés en Blender con Add > Light (Point o Spot).
// Al exportar el .glb tildá Include > Data > Punctual Lights (el addon "GLB autosave" ya lo hace).
//
// OJO: las luces Area y Sun de Blender NO se exportan al .glb (glTF no las tiene): usá Point o Spot.
//
// El mundo sigue sin luces dinámicas de three.js (todo es MeshBasicMaterial, ver shading.js): cada luz de Blender se
// lee del .glb y se pasa a un "parche" de los materiales, que suma la luz del farol sobre la textura sin teñir. De noche,
// con todo oscuro por el día/noche, el farol ilumina alrededor con su color de verdad.
//
// De la luz de Blender se usa: el color, la potencia (1000 W = fuerza 1; 500 W = 0,5…), el alcance ("Custom Distance",
// si lo activás) y, en las Spot, el ángulo y el "Blend" del cono. Custom Properties del OBJETO de la luz (opcionales,
// las da el addon "Coronda · Propiedades", categoría Luz):
//   luz_horario     "siempre" (por defecto) · "noche" (data/tables/luces.json > noche) · "19-6" (de 19 a 6, horas del juego)
//   luz_intensidad  la fuerza de la luz (1 = normal, 2 = el doble). Si la ponés, manda ella; si no, la potencia en W
//   luz_radio       alcance en metros (si no, el "Custom Distance" de Blender, o 10)
//   luz_parpadeo    0 a 1: tiembla como una antorcha o una vela (0 = quieta)
//   luz_apagada     1 = empieza apagada (por ahora solo sirve para probar)
//
// Se usan las LZ_MAX (16) luces más cercanas a la cámara. Config general en data/tables/luces.json.
import * as THREE from 'three';
import { LUCES, LZ_MAX } from './shading.js';
import { loadJSON } from '../core/assets.js';

const REF = 54351.41; // lo que exporta Blender (glTF, modo "Standard") para 1000 W: esa es la fuerza 1
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Color();

const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
function prop(o, k) { for (let x = o, i = 0; x && i < 3; x = x.parent, i++) if (x.userData?.[k] !== undefined) return x.userData[k]; return undefined; }

// ¿Está prendida a esta hora? horario: "siempre" | "noche" | "19-6"
function horarioOn(horario, h, noche) {
  const s = String(horario ?? 'siempre').trim().toLowerCase();
  if (!s || s === 'siempre' || s === '1') return 1;
  if (s === 'nunca' || s === '0') return 0;
  let desde, hasta;
  if (s === 'noche') ({ desde, hasta } = noche);
  else { const m = /^(\d+(?:[.,]\d+)?)\s*[-a]\s*(\d+(?:[.,]\d+)?)$/.exec(s); if (!m) return 1; desde = parseFloat(m[1].replace(',', '.')); hasta = parseFloat(m[2].replace(',', '.')); }
  if (h == null) return 1;
  // fundido suave en los bordes (media hora del juego)
  const dentro = desde <= hasta ? h >= desde && h < hasta : h >= desde || h < hasta;
  const dist = (a, b) => { const d = Math.abs(a - b) % 24; return Math.min(d, 24 - d); };
  const borde = Math.min(dist(h, desde), dist(h, hasta));
  const k = Math.min(1, borde / Math.max(0.01, noche.fundido ?? 0.5));
  return dentro ? 0.5 + 0.5 * k : 0.5 - 0.5 * k;
}

export function createLuces({ scene, camera, getHora = () => null }) {
  let cfg = { noche: { desde: 19, hasta: 7, fundido: 0.5 }, intensidad: 1, maximo: LZ_MAX, radio: 10 };
  loadJSON('data/tables/luces.json').then((j) => { cfg = { ...cfg, ...j, noche: { ...cfg.noche, ...(j?.noche ?? {}) } }; }).catch(() => {});
  let lista = [];   // [{ o (la luz de three), spot, fase }]
  let buscadoT = 0;

  // Busca las luces de la escena (las que trae cada .glb). Se apagan para three.js: las dibuja el parche de shading.js.
  function buscar() {
    const nuevas = [];
    scene.traverse((o) => {
      if (!(o.isPointLight || o.isSpotLight) || o.userData.lzIgnorar) return;
      const prev = lista.find((l) => l.o === o);
      if (prev) { nuevas.push(prev); return; }
      o.userData.lzBase ??= o.intensity;
      o.intensity = 0; // three no la usa (todo es sin luces); si algún material la usara, no se suma dos veces
      nuevas.push({ o, spot: !!o.isSpotLight, fase: Math.random() * 100 });
    });
    lista = nuevas;
  }

  let t = 0;
  function update(dt = 0) {
    t += dt;
    if ((buscadoT -= dt) <= 0) { buscar(); buscadoT = 1; } // cada segundo (aparecen casas, objetos, se cambia de escena)
    const h = getHora();
    camera.getWorldPosition(_p);
    const activas = [];
    for (const l of lista) {
      const o = l.o;
      l.on = 0; l.usada = false;
      if (!o.parent || !o.visible) continue;
      let vis = o.parent; let ok = true; while (vis) { if (!vis.visible) { ok = false; break; } vis = vis.parent; } // dentro de algo oculto
      if (!ok || num(prop(o, 'luz_apagada'), 0)) continue;
      const on = horarioOn(prop(o, 'luz_horario'), h, cfg.noche);
      const r = Math.max(0.1, num(prop(o, 'luz_radio'), o.distance > 0 ? o.distance : cfg.radio));
      l.on = on; l.r = r;
      if (on <= 0.001) continue;
      o.getWorldPosition(_t);
      const d = _t.distanceTo(_p);
      activas.push({ l, on, r, d: d - r, x: _t.x, y: _t.y, z: _t.z });
    }
    activas.sort((a, b) => a.d - b.d);
    const n = Math.min(activas.length, cfg.maximo ?? LZ_MAX, LZ_MAX);
    for (let i = 0; i < n; i++) {
      const a = activas[i], o = a.l.o;
      a.l.usada = true;
      const parp = Math.min(1, Math.max(0, num(prop(o, 'luz_parpadeo'), 0)));
      const tiembla = parp ? 1 - parp * 0.35 * (0.5 + 0.5 * Math.sin(t * 13 + a.l.fase) * Math.sin(t * 7.3 + a.l.fase * 1.7)) : 1;
      // luz_intensidad manda si la pusiste (1 = normal); si no, la potencia de Blender (1000 W = 1)
      const propia = num(prop(o, 'luz_intensidad'), NaN);
      const base = Number.isFinite(propia) ? propia : (o.userData.lzBase ?? REF) / REF;
      const fuerza = base * (cfg.intensidad ?? 1) * a.on * tiembla;
      _c.copy(o.color).multiplyScalar(fuerza);
      LUCES.uLzPos.value[i].set(a.x, a.y, a.z, a.r);
      if (a.l.spot) {
        o.target.getWorldPosition(_t);
        _t.sub(LUCES.uLzPos.value[i]).normalize();
        const outer = Math.cos(o.angle), inner = Math.cos(o.angle * (1 - (o.penumbra ?? 0)));
        LUCES.uLzDir.value[i].set(_t.x, _t.y, _t.z, outer);
        LUCES.uLzCol.value[i].set(_c.r, _c.g, _c.b, Math.max(inner, outer + 1e-3));
      } else {
        LUCES.uLzDir.value[i].set(0, 0, 0, -2);
        LUCES.uLzCol.value[i].set(_c.r, _c.g, _c.b, 1);
      }
    }
    LUCES.uLzNum.value = n;
  }

  return {
    update,
    get lista() { return lista.map((l) => l.o); },
    // Para el visor de luces (luz-debug.js): cada luz con su alcance, cuánto está prendida (0 a 1) y si entra entre las 16
    info() { return lista.map((l) => ({ o: l.o, r: l.r ?? Math.max(0.1, num(prop(l.o, 'luz_radio'), l.o.distance > 0 ? l.o.distance : cfg.radio)), on: l.on ?? 0, usada: !!l.usada, horario: String(prop(l.o, 'luz_horario') ?? 'siempre'), intensidad: prop(l.o, 'luz_intensidad') })); },
    setConfig(c) { cfg = { ...cfg, ...c, noche: { ...cfg.noche, ...(c?.noche ?? {}) } }; },
    get config() { return cfg; },
  };
}
