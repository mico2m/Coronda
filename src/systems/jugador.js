// Configuración del jugador (data/tables/jugador.json, se edita en el Studio > pestaña 🧍‍♂️ Jugador):
//   stamina      energía del personaje (por ahora la única skill): base = energía máxima con la que arranca todo jugador
//                (después se le suma la aptitud Energía de los niveles), correr_por_seg = lo que gasta correr,
//                recupera_quieto_por_seg / recupera_caminando_por_seg = lo que recupera. Cada hachazo gasta 1.
//   interaccion  solo_de_frente = solo podés hablar con un NPC o tocar a otro jugador si lo estás mirando;
//                angulo = ancho del cono de frente en grados (90 = 45° a cada lado de hacia donde mira el personaje)
//                tecla = la tecla para interactuar (hablar, entrar, talar, abrir el cofre…): KeyF por defecto
// La lee el juego (systems/bosque.js usa la stamina) y el servidor (servidor/coronda-server.mjs, la energía vale allá).
export const JUGADOR_DEFECTO = {
  stamina: { base: 30, correr_por_seg: 1, recupera_quieto_por_seg: 2, recupera_caminando_por_seg: 0.5 },
  interaccion: { solo_de_frente: true, angulo: 100, tecla: 'KeyF' },
};
const num = (v, d, a, b) => { const x = Number(v); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
export function normalizarJugador(j = {}) {
  const s = j.stamina ?? {}, i = j.interaccion ?? {}, D = JUGADOR_DEFECTO;
  return {
    stamina: {
      base: Math.round(num(s.base, D.stamina.base, 0, 9999)),
      correr_por_seg: num(s.correr_por_seg, D.stamina.correr_por_seg, 0, 100),
      recupera_quieto_por_seg: num(s.recupera_quieto_por_seg, D.stamina.recupera_quieto_por_seg, 0, 100),
      recupera_caminando_por_seg: num(s.recupera_caminando_por_seg, D.stamina.recupera_caminando_por_seg, 0, 100),
    },
    interaccion: { solo_de_frente: i.solo_de_frente !== false, angulo: num(i.angulo, D.interaccion.angulo, 10, 360), tecla: /^(?:Key[A-Z]|Digit[0-9]|Space|Enter)$/.test(i.tecla ?? '') ? i.tecla : D.interaccion.tecla },
  };
}
// stamina -> nombres de bosque.json (así bosque.js y el servidor no cambian)
export const staminaABosque = (j) => {
  const s = normalizarJugador(j).stamina;
  return { resistencia_por_dia: s.base, energia_correr_por_seg: s.correr_por_seg, recupera_quieto_por_seg: s.recupera_quieto_por_seg, recupera_caminando_por_seg: s.recupera_caminando_por_seg };
};

// ---- ¿Está de frente? ----
let interaccion = { ...JUGADOR_DEFECTO.interaccion };
export function setInteraccion(c) {
  const antes = interaccion.tecla;
  interaccion = normalizarJugador({ interaccion: c }).interaccion;
  if (antes !== interaccion.tecla && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('coronda-teclas', { detail: { interactuar: interaccion.tecla } }));
}
// ---- Tecla para interactuar (jugador.json > interaccion.tecla) ----
export const teclaInteractuar = () => interaccion.tecla;
export const esInteractuar = (code) => code === interaccion.tecla;
// Lo que se ve en los avisos: KeyF -> F
export const letraInteractuar = () => interaccion.tecla.replace(/^Key/, '').replace(/^Digit/, '').replace('Space', 'Espacio');
export const kbdInteractuar = () => `<kbd>${letraInteractuar()}</kbd>`;
// Volar (solo en el estudio): la E, salvo que la E sea la de interactuar (ahí, la F)
export const teclaVolar = () => (interaccion.tecla === 'KeyE' ? 'KeyF' : 'KeyE');
// player: el personaje (position + facing, ver actors/player.js) · x, z: dónde está el NPC u otro jugador
export function deFrente(player, x, z) {
  if (!interaccion.solo_de_frente || !player || interaccion.angulo >= 360) return true;
  const dx = x - player.position.x, dz = z - player.position.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.35) return true; // pegados: vale
  const f = player.facing ?? 0;
  const cos = (Math.sin(f) * dx + Math.cos(f) * dz) / d; // hacia donde mira: (sin f, cos f)
  return cos >= Math.cos((interaccion.angulo / 2) * Math.PI / 180);
}
