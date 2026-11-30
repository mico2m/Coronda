// Sombreado "sin luces" (como las consolas de la época): cada superficie muestra su textura tal cual.
// En lugar de luces dinámicas, cada escena define un TONO y un BRILLO globales (environment.tint / brightness)
// que multiplican el color de todo lo que se ve.
import * as THREE from 'three';

const _tint = new THREE.Color();

// ---- Luces (faroles, lámparas): ver systems/luces.js ----
// El mundo sigue "sin luces" (cada textura tal cual), pero cada material le suma la luz de los faroles cercanos:
// color final = color con tono/brillo + textura sin teñir × luz de los faroles. Así de noche el farol ilumina con su
// color de verdad aunque el resto esté oscuro. Estos uniformes son de TODOS los materiales (luces.js los llena cada cuadro).
export const LZ_MAX = 16;
export const LUCES = {
  uLzNum: { value: 0 },
  uLzPos: { value: Array.from({ length: LZ_MAX }, () => new THREE.Vector4()) },  // xyz = posición · w = alcance (m)
  uLzCol: { value: Array.from({ length: LZ_MAX }, () => new THREE.Vector4()) },  // rgb = color × fuerza · w = cos del cono interior (spot)
  uLzDir: { value: Array.from({ length: LZ_MAX }, () => new THREE.Vector4(0, 0, 0, -2)) }, // xyz = hacia dónde apunta · w = cos del cono (-2 = no es spot)
  uLzShade: { value: new THREE.Vector3(1, 1, 1) }, // tono × brillo actual (para sacar el color de la textura sin teñir)
};
function conLuces(m) {
  if (m.userData.lz) return m;
  m.userData.lz = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    Object.assign(sh.uniforms, LUCES);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLzPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 lzW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lzW = instanceMatrix * lzW;
        #endif
        vLzPos = (modelMatrix * lzW).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        #define LZ_MAX ${LZ_MAX}
        varying vec3 vLzPos;
        uniform int uLzNum;
        uniform vec4 uLzPos[LZ_MAX];
        uniform vec4 uLzCol[LZ_MAX];
        uniform vec4 uLzDir[LZ_MAX];
        uniform vec3 uLzShade;`)
      .replace('#include <opaque_fragment>', `if (uLzNum > 0) {
          vec3 lzN = normalize(cross(dFdx(vLzPos), dFdy(vLzPos))); // normal de la cara (se ve "plano", como en los 90)
          vec3 lzAlb = diffuseColor.rgb / max(uLzShade, vec3(0.02));
          vec3 lzSum = vec3(0.0);
          for (int i = 0; i < LZ_MAX; i++) {
            if (i >= uLzNum) break;
            vec3 L = uLzPos[i].xyz - vLzPos;
            float d = length(L), r = uLzPos[i].w;
            if (d >= r) continue;
            L /= max(d, 1e-4);
            float att = 1.0 - (d * d) / (r * r); att *= att;
            float lam = abs(dot(lzN, L)) * 0.7 + 0.3;
            float spot = 1.0;
            if (uLzDir[i].w > -1.5) spot = smoothstep(uLzDir[i].w, uLzCol[i].w, dot(-L, uLzDir[i].xyz));
            lzSum += uLzCol[i].rgb * att * lam * spot;
          }
          outgoingLight += lzAlb * lzSum;
        }
        #include <opaque_fragment>`);
  };
  const key = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => `${key ? key() : ''}|coronda-luces`;
  m.needsUpdate = true;
  return m;
}

const matsOf = (o) => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);

// Un material cualquiera -> MeshBasicMaterial (no reacciona a la luz) con la misma textura, color y transparencia.
// plano = true (propiedad "solido" de Blender): sin tono/brillo del mundo ni faroles; se ve siempre igual.
function toBasic(m, plano = false) {
  if (plano) {
    const b = m.isMeshBasicMaterial ? m.clone() : toBasic(m);
    b.onBeforeCompile = () => {}; // sin la suma de los faroles
    b.customProgramCacheKey = () => 'coronda-plano';
    b.userData.lz = true; // que nadie le vuelva a poner las luces
    if (b.userData.baseColor) b.color.copy(b.userData.baseColor);
    delete b.userData.baseColor; // setShade no lo toca
    b.userData.plano = true;
    b.needsUpdate = true;
    return b;
  }
  if (m.isMeshBasicMaterial) { m.userData.baseColor ??= m.color.clone(); return conLuces(m); }
  const b = new THREE.MeshBasicMaterial({
    name: m.name,
    color: m.color ? m.color.clone() : new THREE.Color(1, 1, 1),
    map: m.map ?? m.emissiveMap ?? null,
    alphaMap: m.alphaMap ?? null,
    transparent: m.transparent,
    opacity: m.opacity,
    alphaTest: m.alphaTest,
    side: m.side,
    depthWrite: m.depthWrite,
    vertexColors: m.vertexColors,
  });
  b.userData.baseColor = b.color.clone();
  return conLuces(b);
}

// Propiedad "solido" de Blender (en el objeto o en un padre): se ve plano, sin luces ni iluminación del mundo
const SI = /^(?:1|true|si|sí|yes|on)$/i;
export function esPlano(o) {
  for (let p = o; p; p = p.parent) {
    const v = p.userData?.solido;
    if (v !== undefined && v !== null && v !== '') return v === true || (typeof v === 'number' ? v !== 0 : SI.test(String(v).trim()));
  }
  return false;
}

// Convierte todos los materiales debajo de `root`. Devuelve `root`.
export function makeUnlit(root) {
  const cache = new Map(), planos = new Map();
  root.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    const plano = esPlano(o);
    const conv = (m) => {
      if (m.userData?.plano) return m;
      if (plano) {
        if (!planos.has(m)) planos.set(m, toBasic(m, true)); // copia aparte: el mismo material en otro objeto sigue normal
        return planos.get(m);
      }
      if (!cache.has(m)) { const b = toBasic(m); cache.set(m, b); }
      return cache.get(m);
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  // Los materiales originales que se reemplazaron ya no se usan
  const nuevos = new Set([...cache.values(), ...planos.values()]);
  for (const m of new Set([...cache.keys(), ...planos.keys()])) if (!nuevos.has(m)) m.dispose();
  return root;
}

// Aplica tono y brillo: color final = color original × tono × brillo
export function setShade(root, { tint = '#ffffff', brightness = 1 } = {}) {
  _tint.set(tint);
  LUCES.uLzShade.value.set(_tint.r * brightness, _tint.g * brightness, _tint.b * brightness);
  root.traverse((o) => {
    for (const m of matsOf(o)) {
      const base = m.userData?.baseColor;
      if (base) m.color.copy(base).multiply(_tint).multiplyScalar(brightness);
    }
  });
}

// Objetos del cielo: se llaman "cielo..." o "sky..." en Blender
export const isSkyName = (name) => /^(cielo|sky)/i.test(name ?? '');
