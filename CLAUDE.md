# Coronda: reglas para trabajar en este repo

- Todo en español rioplatense (textos del juego, comentarios, README y mensajes de commit).
- Cada vez que el juego lea una **Custom Property nueva de Blender** (`node.userData.<algo>`), agregala a
  `blender/addon/coronda_propiedades.json` (categoría, tipo, valores, defecto y ayuda). El addon
  `blender/addon/coronda_propiedades.py` la muestra sola. Si es un nombre especial de objeto (prefijo como `col_`), va en `nombres`.
- Si un cambio agrega algo que se configura en el HUD, sumalo a `data/tables/hud.json` y al diseñador de HUD del Studio.
- Datos privados del servidor (`servidor/datos/`) nunca se suben a GitHub.
- Después de cambiar el servidor, correr `node servidor/pruebas/prueba-multijugador.mjs`.
