// Atajos con los números para los apartados del menú (los botones siguen andando igual).
// En la compu (HUD WoW) el número es el del casillero de la barra de abajo (1 a 3 al centro, 4 el de la izquierda y 5 el de la derecha), con lo
// que le hayas puesto en el Studio > HUD > Barra de botones. En el celular quedan como siempre:
//   1  🎒 Mochila
//   2  ⭐ Nivel y aptitudes
//   3  👥 Jugadores
//   4  👤 Mi perfil
//   5  ⚙️ Menú (opciones, voz)
// No hacen nada mientras escribís (chat, formularios, cualquier campo de texto), en una charla con un NPC (ahí los
// números eligen la respuesta) ni con otra ventana abierta que use los números (el menú del lote).
// Las acciones del personaje (saludar, acostarse…) pasaron a Mayús + número (⇧1, ⇧2…), ver actors/player.js.
export const ATAJOS = [
  { tecla: 'Digit1', clase: 'inv-btn', nombre: 'Mochila' },
  { tecla: 'Digit2', clase: 'apt-btn', nombre: 'Nivel y aptitudes' },
  { tecla: 'Digit3', clase: 'players-open', nombre: 'Jugadores' },
  { tecla: 'Digit4', clase: 'perfil-btn', nombre: 'Mi perfil' },
  { tecla: 'Digit5', clase: 'menu-btn', nombre: 'Menú' },
];

export function createAtajos({ app = document.querySelector('.app') ?? document.body, ocupado = () => false } = {}) {
  const escribiendo = (t) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (escribiendo(e.target) || escribiendo(document.activeElement)) return;
    const barra = app.querySelector('.wow-micro');
    let b = null;
    if (barra) { // compu: la tecla que eligió cada casillero en el Studio (Numpad1 vale como Digit1)
      const code = e.code.replace(/^Numpad(\d)$/, 'Digit$1');
      const s = [...barra.querySelectorAll('[data-slot]')].find((x) => x.dataset.code === code);
      if (!s || ocupado()) return;
      b = s.querySelector(':scope > button');
    } else {
      const m = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
      if (!m || ocupado()) return;
      b = app.querySelector(`.${ATAJOS[Number(m[1]) - 1].clase}`);
    }
    if (!b || b.disabled || b.offsetParent === null) return;
    e.preventDefault();
    b.click();
  });
  // El número de cada atajo, chiquito sobre su botón
  const marcar = () => {
    const barra = app.querySelector('.wow-micro');
    if (barra) { // el número del casillero
      for (const s of barra.querySelectorAll('[data-slot]')) {
        const b = s.querySelector(':scope > button');
        const t = s.dataset.label || s.dataset.slot;
        if (b && b.dataset.tecla !== t) { b.dataset.tecla = t; b.title = `${(b.title || '').replace(/\s*\([^)]*\)$/, '') || b.getAttribute('aria-label') || ''} (${t})`; }
      }
      for (const b of app.querySelectorAll('.wow-guardados > button[data-tecla]')) delete b.dataset.tecla;
      return;
    }
    for (const [i, a] of ATAJOS.entries()) {
      const b = app.querySelector(`.${a.clase}`);
      if (b && b.dataset.tecla !== String(i + 1)) { b.dataset.tecla = String(i + 1); b.title = `${b.title || a.nombre} (${i + 1})`.replace(/\s*\(\d\)\s*\((\d)\)$/, ' ($1)'); }
    }
  };
  marcar();
  new MutationObserver(marcar).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-label'] });
}
