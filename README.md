# Coronda

Mundo virtual 3D en la web (three.js). El mundo se modela en Blender, se exporta a `.glb` y se carga desde la página.

## Cómo está organizado

Cada tipo de elemento vive en su propia carpeta, al estilo de Ocarina of Time: los **datos** (qué hay en el mundo), los **assets** (modelos, texturas), la **música** y el **código** van por separado.

```
Coronda/
├── index.html              versión final
├── dev.html                modo desarrollador (inspector con mira)
├── css/                    estilos (style.css = común, dev.css = solo modo dev)
├── assets/                 todo lo visual
│   ├── models/worlds/      salas/mundos exportados de Blender (.glb)
│   ├── models/objects/     objetos reutilizables (árboles, cofres, personajes)
│   ├── textures/           texturas sueltas
│   └── skyboxes/           cielos
├── audio/
│   ├── music/              música de cada escena
│   ├── sfx/                efectos de sonido
│   └── ambience/           sonido ambiente (viento, pájaros)
├── data/                   propiedades del mundo (JSON, sin código)
│   ├── tables/
│   │   ├── scenes.json     lista de escenas y cuál arranca
│   │   └── music.json      id de música → archivo
│   ├── scenes/             una escena por archivo (ambiente, spawn, salas, música)
│   ├── dialogues/          conversaciones con opciones de los NPC (un JSON por NPC)
│   └── routes/             recorridos de los NPC
├── blender/                los .blend: blender_mundos/, blender_construcciones/, blender_objetos/, blender_npcs/
│   └── addon/              addon "Coronda Properties" (las Custom Properties del juego con menús)
├── servidor/               el servidor del mundo (Servidor.bat) y el gestor (GESTIONAR SERVIDOR.bat)
├── servidor-ia/            el worker de Cloudflare de la IA de Claude
└── studio/                 el Coronda Studio (CORONDA STUDIO.bat)
└── src/                    código
    ├── main.js             arranque de la versión final
    ├── dev.js              arranque del modo desarrollador
    ├── game.js             motor compartido por los dos
    ├── core/               utilidades base (carga de archivos)
    ├── systems/            cámara, audio, escenas, colisiones, puertas, diálogos, lotes, casas, tienda, bosque, inspector (solo dev)
    ├── actors/             jugador, NPC (animación, rutas, caminos)
    ├── net/                conexión con el servidor
    ├── shared/             reglas que usan el juego y el servidor (reglas.mjs)
    └── ui/                 interfaz
```

## Servidor propio (multijugador)

Desde esta versión el mundo vive en **un servidor que corre en tu PC** (`servidor/`, ver `servidor/README.md`): doble clic en
`Servidor.bat` y entrás en `http://localhost:8080`. Tus amigos entran por la dirección del túnel de Cloudflare.
Con el servidor apagado, `index.html` muestra *"El servidor está apagado"*. `dev.html` (solo en tu PC) sigue andando solo, para modelar.

- **Cuentas:** nombre + contraseña. Cada jugador tiene su id; el nombre no se repite (tampoco con tildes o mayúsculas) y no se puede estar dos veces a la vez.
- **El servidor decide todo lo que vale algo:** mochila, nivel y XP, energía para talar, lotes, casas y muebles, cofres, pedidos, árboles, intercambios.
  El navegador solo guarda el token de la sesión y preferencias de pantalla: editar F12 → Aplicación no cambia nada.
- **Misma hora y mismos pedidos para todos:** salen del reloj del servidor (cada navegador lo sincroniza con su reloj interno, así cambiar la hora de la PC no afecta).
- **Chat:** avisa *"X se ha unido al mundo"* / *"X ha abandonado el mundo"* (un corte de menos de 20 s cuenta como reconexión y no avisa).
- **Mochila:** una sola grilla de **Objetos** (madera, muebles y lo que venga, todo junto) de **3x3 = 9 casilleros**. Cada objeto distinto ocupa un casillero y las cantidades se apilan; con la mochila llena no entra un objeto nuevo (lo que ya tenés sí suma). Lugares y columnas: `data/tables/mochila.json` (más adelante un objeto podrá agrandarla: el servidor ya suma `mochila.extra` de cada cuenta). Lo que vuelve de tu casa o de tus cofres entra igual aunque esté llena.
- **Atajos:** las teclas de los casilleros de la barra de abajo (por defecto 1 Mochila · 2 Nivel y aptitudes · 3 Menú · 4 Jugadores, a la izquierda · 5 Mi perfil, a la derecha; se cambian en el Studio > HUD > Barra de botones) (no andan escribiendo ni en una charla). Las acciones del personaje pasaron a Mayús + número.
- **Mapa en grande:** **M** abre el mapa cuadrado en el centro de la pantalla, con toda la escena (vos, los demás jugadores y los lotes libres/tuyos); **M** otra vez, o **Esc**, vuelve al minimapa de siempre. El mapa no dibuja lo que flota muy arriba (más de 150 m sobre el suelo) ni una caja gigante que envuelva todo (un cielo que no se llama `cielo_…`); la consola (F12) avisa cuáles saltea. Código: `src/ui/minimap.js`.
- **Menú de Esc:** ajustes de voz, Nivel y aptitudes y **🚪 Salir del servidor** (pide confirmar con un segundo toque: guarda dónde estás, te desconecta —los demás dejan de verte— y vuelve al menú de inicio). Jugando solo dice *Salir al menú de inicio*. Código: `src/ui/menu.js`.
- **Aparecer donde te quedaste:** al entrar, si ya jugaste, la pantalla *¿Dónde querés aparecer?* trae primero **📍 Donde te quedaste** (la escena, el punto y hacia dónde mirabas; si estabas adentro de una casa, vuelve a esa casa). El servidor lo guarda en tu cuenta (`ultimoLugar`) con tu estado; jugando solo se guarda en el navegador. Si esa escena ya no existe, la opción no aparece. Código: `ultimoLugar()` en `src/game.js` y `src/ui/spawn-choice.js`.
- **Social:** clic sobre otro jugador → Ver perfil · Dejar una firma · Intercambiar. Foto de perfil en 👤 Mi perfil (se recorta y comprime sola).
- **Cofre:** Claude lo fabrica; ponelo en tu casa y acercate: *E Abrir el cofre*.
- **Casas:** el cartel del frente (Empty `cartel_dueno`) muestra el nombre del dueño actual.
- **Gestor del servidor (en tu PC):** doble clic en `GESTIONAR SERVIDOR.bat` (o abrí `http://localhost:8080/gestion` con el servidor prendido). Solo anda desde esta PC, nunca por el enlace del túnel, y no pide cuenta. Pestañas:
  **Mundo** (hora del mundo y momento del día, tiempo de actividad del servidor, quién está en línea, lotes adquiridos, Carpintería abierta o cerrada, versión del juego) ·
  **Lotes** (cuántos hay adquiridos, de quién es cada uno, y los botones **Sacar al dueño** —el lote queda libre y le devuelve a la mochila los muebles y lo de los cofres— y **Eliminar** —borra la casa—) ·
  **Jugadores** (estado, última conexión, tiempo jugado; clic en uno para ver su **inventario**, nivel y lotes) · **Últimas conexiones** (quién entró y salió, `servidor/datos/conexiones.json`) · **Registro** (lo que hicieron los admins).
  Código: `servidor/gestor/index.html` (página) y `servidor/gestion.mjs` (datos). Los admins también tienen el panel adentro del juego: Esc > *Gestión del servidor*.
- **Admins:** nombres en `servidor/config.json > admins`. Comandos: `/time set 19`, `/time reset`, `/anuncio`, `/madera Nombre 20`, `/resistencia Nombre`, `/expulsar Nombre`, `/lotes` (lista número: dueño), `/lote eliminar 4` (libera el lote número 4: se borra la casa y lo de los cofres vuelve a su dueño, que recibe un aviso) y `/claude reiniciar` (si Claude se bugea: cancela sus trabajos, suelta la charla y lo deja en su ruta en todos los juegos).
- **Consola (F12):** `corondaNet.debug()`, `corondaTienda.pedidos()`, `corondaClaude.state`.

Todo lo que vale algo (cuentas, mochilas, lotes, casas, pedidos) está en `servidor/datos/` (no se sube a GitHub). Jugando solo (sin servidor) se guarda en el navegador.

## Addon de Blender: Coronda · Propiedades

Para no escribir las Custom Properties a mano. Archivo: `blender/addon/coronda_propiedades.py`.

- **Instalar (una vez):** Blender > *Edit > Preferences > Add-ons* > flechita ⌄ > *Install from Disk…* > `blender/addon/coronda_propiedades.py`.
- **Usar:** vista 3D > **N** > pestaña **Coronda** > *Propiedades de Coronda* (también en *Properties > Object*, abajo de todo).
  - **En este objeto:** las propiedades del juego que ya tiene, con su campo para editar, **▾** para elegir de una lista y **✕** para quitarla.
  - **Agregar:** por categoría (Colisión, NPC, Diálogo, Puerta, Teleport, Spawn, Objeto, Sigue al jugador, Lote). **+** la agrega con su valor por defecto y, si tiene opciones, abre la lista.
  - **Listas que salen del proyecto:** diálogos (`data/dialogues`), rutas (`data/routes`), objetos y modelos (`assets/models/objects`), destinos de puertas y teleports (los spawns de este `.blend` y de cada escena: `bosque_coronda:spawn`…) y animaciones (las del `.glb` del NPC y las acciones del `.blend`).
  - **Varios objetos a la vez:** con varios seleccionados, *Aplicar a los N seleccionados* agrega, cambia o quita en todos.
  - **Renombrar como…** (icono AZ): los nombres especiales (`col_`, `spawn_`, `npc_`, `lote_`, `casa_puerta`, `arbol_`…).
  - **Crear un Empty en el cursor:** colisión caja/cilindro, spawn, teleport, NPC, lote u objeto, ya armado.
  - **Arreglar repetidas (.001):** Blender deja `colision_forma.001` al duplicar o pegar propiedades; esto las vuelve a su nombre (o borra la copia).
- **Catálogo:** `blender/addon/coronda_propiedades.json`. El addon lo lee del proyecto (busca la carpeta subiendo desde el `.blend`; si el `.blend` está en otro lado, elegí la carpeta en las preferencias del addon). **Cada propiedad nueva del juego se agrega a ese JSON** y aparece en Blender sin reinstalar (botón ⟳ para recargar).
- **Exportar:** como siempre, glTF Binary con *Include > Custom Properties*. El addon que exporta solo al guardar está en `blender/addon/coronda_glb_autosave.py`.

## Qué tomamos de Ocarina of Time

| En Ocarina of Time | Acá |
|---|---|
| Escena = zona grande; sala = parte de la escena | `data/scenes/*.json` con una lista de `rooms` (cada una es un `.glb`) |
| Cabecera de escena: luz, niebla, cielo, música, punto de inicio | bloque `environment`, `music` y `spawn` del JSON de la escena |
| Tablas centrales (escenas, objetos, actores) | `data/tables/` |
| Objects (modelos y animaciones) separados de los Actors (lógica) | `assets/models/objects/` por un lado, `src/actors/` por el otro |
| Secuencias de música y efectos aparte | `audio/music`, `audio/sfx`, `audio/ambience` |

## Agregar una escena nueva

1. Exportá la sala desde Blender a `assets/models/worlds/mi_sala.glb`.
2. Copiá `data/scenes/coronda_plaza.json` a `data/scenes/mi_escena.json` y ajustá `rooms`, `environment`, `music` y `spawn`.
3. Registrala en `data/tables/scenes.json`.
4. Si tiene música nueva, ponela en `audio/music/` y agregala a `data/tables/music.json`.

## Aspecto sin luces, tono y brillo

Como en las consolas de la época, el mundo **no usa luces dinámicas**: cada superficie muestra su textura tal cual (lo que cargues como *Base Color / diffuse* en Blender). El personaje también.

En `environment` de cada escena (`data/scenes/*.json`):
- `"shading": "unlit"` (por defecto) o `"lit"` (usa las luces `ambient` y `sun`, por si alguna vez las querés).
- `"tint": "#ffffff"`: el tono. Se multiplica por el color de todo (ej. `"#ffcc88"` = atardecer cálido, `"#8899dd"` = noche).
- `"brightness": 1`: el brillo (0.5 = a media luz, 1.2 = más claro).
- Para dar sombras o relieve, pintá **colores de vértice** en Blender (se exportan y se respetan), como hacía el juego original en vez de luces.

**Cielo:** nombrá el objeto `cielo_…` o `sky_…` (ej. una esfera con la textura). Siempre acompaña a la cámara, no recibe niebla ni tapa a nada, y se ve desde adentro aunque las normales estén invertidas. También le afectan el tono y el brillo.

## Look retro (320x240 a 20 fps)

`index.html` dibuja el mundo a **320×240** y a un máximo de **20 cuadros por segundo**, y escala la imagen a toda la pantalla con píxeles nítidos (manteniendo la proporción 4:3; en pantallas anchas quedan barras negras a los costados). La lógica del juego también avanza a esos 20 fps. La interfaz (avisos, ayuda) se ve a resolución normal.

- Para cambiarlo, editá la línea `startGame({ retro: { width: 320, height: 240, fps: 20 } })` en `src/main.js`. Con `retro: null` se ve a resolución y fps completos.
- `dev.html` no usa el modo retro, para que el inspector sea cómodo.
- `antialias: true` suaviza los bordes dentro de los 320×240 (con `false` quedan dentados, más crudo).

## Personaje (jugador)

El jugador se mueve en tercera persona con la cámara siguiéndolo. Código en `src/actors/player.js`; parámetros en `data/tables/player.json`.

- **Controles:** `W A S D` mover relativo a la cámara · `Shift` correr · `E` interactuar (puertas) · arrastrar para girar la cámara · rueda para el zoom. `Z` centrar la cámara.
- **En celular** (`src/ui/touch-controls.js`):
  - **Joystick** abajo a la izquierda: apoyá el pulgar en cualquier lugar de esa zona y aparece debajo del dedo. Inclinarlo un poco = caminar despacio; llevarlo al borde = correr (el aro se pone turquesa). Va en cualquier dirección, y si el dedo se pasa del borde la base lo sigue.
  - **Un dedo** en el resto de la pantalla gira la cámara · **dos dedos** (pellizcar) = zoom · **doble toque** o el botón **🎥** = centrar la cámara detrás del personaje.
  - En `dev.html`, con la cámara libre, el joystick la mueve y los botones **▲ ▼** suben y bajan.
- **Cámara como en Ocarina:** te sigue de atrás sola mientras caminás · `Z` la pone detrás del personaje · las **flechas** miran alrededor desde la cabeza, un rango corto, y al soltarlas vuelve despacio. Se ajusta en `data/tables/player.json > camera`: `follow` (0 = no te sigue), `lookYaw` y `lookPitch` (grados), `lookSpeed`, `lookReturn`, `recenterTime`.
- **Modelo:** exportá el personaje a `assets/models/objects/personaje.glb` (o cambiá `model` en `player.json`). Hasta que exista se ve una cápsula con una "nariz" que marca el frente.
- **Origen y orientación en Blender:** el origen del personaje en los **pies**; el frente hacia **-Y** de Blender (vista frontal, que es lo normal), que en el juego queda como +Z. Si en el juego camina de espaldas, poné `"yawOffset": 180` en `player.json`.
- **Tamaño:** se respeta el de Blender (1 unidad = 1 m). Si hace falta, `scale` en `player.json`.
- **Suelo y paredes:** el personaje camina sobre las superficies sólidas (escalones y rampas incluidos), cae si no hay suelo y choca con las paredes. Ver **Colisiones** más abajo.
- **Animaciones:** el juego busca en el `.glb` acciones llamadas **`idle`** (quieto), **`walk`** (caminar) y **`run`** (correr con Shift), sin importar mayúsculas ni sufijos (`walk.001` sirve). Cambia entre ellas con una transición de `fade` segundos. Si falta alguna se avisa en pantalla qué clips trae el archivo; si falta `run` se usa `walk`.
  - Si el modelo trae muchos clips con otros nombres (por ejemplo un personaje descargado), indicá cuál usar en `player.json > animation.clips`: `"walk": "nombre_exacto_del_clip"`. La lista completa de clips sale en la consola del navegador (F12).
  - En Blender: una acción por animación (con el escudo *Fake User* activado), el personaje sin avanzar en el lugar, y al exportar glTF: *Animation > Mode: Actions*.
  - Para que los pies no resbalen, en `player.json > animation` poné `walkAnimSpeed` / `runAnimSpeed` = la velocidad (m/s) a la que está animado cada ciclo. Con 0 no se ajusta.
- **Modo dev:** `dev.html` arranca con la cámara libre; la tecla `C` alterna con el personaje. `index.html` arranca directo con el personaje.

## Objetos reutilizables (prefabs)

Un objeto que se modela **una sola vez** en su propio archivo y se usa en todas las escenas que quieras (puertas, cofres, faroles, árboles…). Código: `src/systems/scene-manager.js`.

1. Modelalo (y animalo, si hace falta) en un `.blend` propio y exportalo a `assets/models/objects/<nombre>.glb`, con **Custom Properties** y **Animation** tildados. El origen del archivo es el punto que se apoya en la escena (por ejemplo, el piso en el centro de la puerta).
2. En la escena, poné un **Empty** (*Display As: Plain Axes* o *Arrows*, **escala 1**) donde va el objeto y agregale la Custom Property **`objeto` = `<nombre>`** (ej. `puerta_casa`). El juego carga el archivo y pone una copia ahí, con la posición y el giro del Empty.

- **Lo que va adentro del archivo** viaja con él: su animación, sus colisiones (`col_…`), sus propiedades fijas.
- **Lo que cambia en cada escena va en el Empty.** Por ejemplo, una puerta reutilizable: Empty con `objeto = puerta_casa` + `puerta = scene_casa1`. La animación de abrir que trae `puerta_casa.glb` se reproduce sola al apretar E, y cada copia se abre por separado.
- Si escalás el Empty, el objeto también se escala.
- **Dónde se para Link para abrir una puerta:** dentro de la puerta (en `puerta_casa.blend`), un Empty **`pos_jugador`** en el piso, justo donde estaban los pies de Link cuando animaste los dos juntos, con la **flecha verde** hacia donde mira Link. Al apretar E, Link se desliza ahí, gira, y recién entonces arrancan su animación y la de la puerta, a la vez. Para abrirla desde los dos lados: `pos_jugador_1` y `pos_jugador_2` (usa el más cercano). Sin `pos_jugador`, la abre desde donde esté, girando hacia la puerta.
- **Origen del archivo vs. origen de la puerta:** el objeto se coloca en la escena desde el **0,0,0 del mundo** de su `.blend` (ponelo en el piso, en el centro de la puerta), no desde el origen del objeto. La hoja de la puerta puede tener su origen en la bisagra para girar bien.
- **Para verlo en Blender mientras lo ubicás** (recomendado): guardá la puerta en una colección (ej. `puerta_casa`) de su `.blend`. En la escena, *File > Link* > ese `.blend` > *Collection* > `puerta_casa`, y después *Add > Collection Instance > puerta_casa*. Esa instancia es un Empty que **muestra** la puerta: movela, girala y ponele ahí las Custom Properties (`objeto`, `puerta`). Si cambiás el `.blend` de la puerta, se actualiza en todas las escenas. Si al exportar Blender mete una copia de la puerta adentro del Empty, el juego la reemplaza por la de `puerta_casa.glb`, así no queda duplicada.

## Luces (faroles, lámparas, antorchas)

El mundo sigue sin luces "de verdad" (cada textura se ve tal cual), pero las **luces de Blender** iluminan alrededor: de noche, con todo oscuro por el día/noche, el farol tiñe el piso y las paredes con su color. Código: `src/systems/luces.js` (y el parche de materiales en `src/systems/shading.js`).

1. En Blender: *Add > Light > Point* (farol, lámpara, antorcha) o *Spot* (un foco que apunta). **Las Area y Sun no sirven**: glTF no las tiene y no se exportan (el addon las marca y las convierte en Point con un botón). El **color** y la **potencia** salen de la luz: 1000 W = fuerza 1 (500 W = la mitad). En las Spot también cuentan el ángulo (*Spot Size*) y el *Blend*. El alcance es el *Custom Distance* (si lo activás) o 10 m.
2. Opcional, con el addon *Coronda · Propiedades* (categoría **Luz**), en el objeto de la luz:

| Propiedad | Qué hace |
|---|---|
| `luz_horario` | `siempre` (por defecto), `noche` (de 19 a 7, ver `data/tables/luces.json`), un horario como `19-6`, o `nunca`. Se prende y se apaga con un fundido suave |
| `luz_intensidad` | la fuerza: 1 = normal, 2 = el doble. Si la ponés, manda ella (si no, la potencia: 1000 W = 1) |
| `luz_radio` | alcance en metros |
| `luz_parpadeo` | 0 a 1: tiembla como una antorcha o una vela |

3. Al exportar el `.glb` tildá **Include > Data > Punctual Lights**. El addon *GLB autosave* lo hace solo desde esta versión: si lo tenías instalado de antes, volvé a instalarlo (*Install from Disk…* > `blender/addon/coronda_glb_autosave.py`), porque Blender usa la copia vieja.

- Se usan las **16 luces más cercanas** a la cámara (el resto no gasta nada). Sirve en cualquier `.glb`: el mapa, las casas, la tienda, los objetos reutilizables.
- Config general en `data/tables/luces.json`: el horario de `noche`, la intensidad de todas, cuántas a la vez y el alcance por defecto.
- **Ver las luces** (vista previa del Studio / `dev.html`): tecla **L** o el botón **Luces**. Cada luz es una bolita de su color con una esfera de alambre del tamaño de su alcance (o el cono, si es Spot) y una etiqueta con nombre, alcance, horario y fuerza. Gris = apagada por su horario a esta hora; «lejos» = prendida pero fuera de las 16 más cercanas.
- Consola (F12): `corondaLuces.lista` (las luces que encontró).

### Objetos planos (`solido`)

Custom Property **`solido` = 1** (addon, categoría **Aspecto**) en una malla, o en un Empty o padre (vale para todo lo que cuelga de él): se ve **plano**, con su textura y color tal cual, sin que lo afecten los faroles ni la iluminación del mundo (día, noche, tono, brillo). Sirve para carteles, pantallas, cielos pintados o cosas que tienen que verse siempre iguales.

## Colisiones

Qué objetos son sólidos se decide **en Blender**, con propiedades personalizadas (las mismas que usan las puertas). Código: `src/systems/collision.js`.

**En Blender:** seleccioná el objeto > *Object Properties* > *Custom Properties* > **+** y agregá:

| Propiedad | Valor | Qué hace |
|---|---|---|
| `colision` | `1` o `malla` | Sólido con **su propia malla**, triángulo por triángulo: chocás con su forma real y caminás sobre sus superficies (rampas, escaleras, techos) |
| `colision` | `caja` / `cilindro` | Sólido, pero con su caja envolvente o un cilindro (atajo de `colision = 1` + `colision_forma`) |
| `colision` | `0` | Sin colisión: se ve pero se atraviesa (pasto, carteles, humo) |
| `colision_forma` | `caja` | Usa la caja envolvente en vez de la malla exacta (por defecto `malla`). Ideal para objetos complicados o cóncavos |
| `colision_invisible` | `1` | El objeto no se dibuja pero sí colisiona (paredes invisibles) |

Al exportar el `.glb` tildá **Include > Custom Properties** (igual que con las puertas).

- **Herencia:** lo que pongas en un objeto padre (ej. un Empty) lo heredan sus hijos, salvo que el hijo tenga su propio valor.
- **Atajo por nombre:** un objeto llamado `col_algo` o `colision_algo` es sólido e invisible.
- **Malla de colisión aparte (como en Ocarina):** para objetos muy detallados, modelá al lado una versión simple (cajas, pocos polígonos) y llamala `col_<nombre>`. El objeto detallado **deja de colisionar solo** si:
  - se llama igual sin el prefijo: `casa` + `col_casa` (o varias piezas `col_casa_1`, `col_casa_2`…), o
  - la malla `col_…` es **hija** del objeto detallado en Blender (*Ctrl+P > Object*).
  Si al detallado le pusiste `colision` a mano, se respeta lo que pusiste. En la consola, `replaced` dice cuántos objetos quedaron reemplazados.
- **Empties como colisión:** un Empty **sin hijos** llamado `col_…` es un bloque sólido e invisible, sin modelar nada.
  - **Caja:** en Blender, *Object Data > Display As: Cube* con *Size = 1*. El tamaño y el giro se los das con Escala (S) y Rotación (R): lo que ves en Blender es lo que choca. Ideal para paredes invisibles, límites del mapa, bloques de escaleras.
  - **Cilindro:** agregale la Custom Property `colision_forma = cilindro` (de guía, *Display As: Circle*, *Size = 1*). Radio = escala X, alto = escala Z (el centro del Empty queda a mitad de altura). Ideal para postes, troncos, columnas.
  - Su parte de arriba es suelo (se puede caminar encima). También cuenta para reemplazar al detallado: un Empty `col_arbol` hace que `arbol` deje de colisionar. En la consola, `empties` dice cuántos encontró.
- **Sin propiedad:** vale el valor por defecto de la escena, en `data/scenes/<escena>.json`. **Por defecto es `"none"`: las mallas que se ven no chocan**, la colisión la hacen solo los `col_…` (mallas o Empties) y lo que tenga `colision = 1`, como en Ocarina. Con `"collision": { "default": "solid" }` todo choca salvo lo marcado con `0`. Los objetos `cielo_…` / `sky_…` nunca colisionan.
- **El suelo también necesita su colisión:** un Empty `col_suelo` (*Display As: Cube*, Size 1) estirado con la escala y con la cara de arriba a la altura del piso, o ponerle `colision = 1` al plano del suelo. Sin suelo el personaje no sube ni baja y los NPC no encuentran camino (la consola avisa).
- **Suelo o pared:** lo decide la pendiente de cada triángulo. Hasta `maxSlope` grados (50 por defecto) es suelo; más empinado es pared; los techos no frenan. Las **normales** tienen que mirar hacia afuera (en Blender: *Overlay > Face Orientation*, todo azul).
- **Escalones:** el personaje sube sin saltar hasta `stepHeight` (0,5 m). Algo más alto es pared.
- **Ajustes del cuerpo** en `data/tables/player.json > collision`: `radius`, `height`, `stepHeight`, `maxSlope`, `gravity`.

**Ver las colisiones:** en `dev.html` la tecla **K** dibuja lo que el juego tomó como colisión (rojo = paredes, verde = suelo), y el inspector (**I**) muestra `Colisión: sí/no` del objeto al que apuntás. En la consola del navegador (F12) aparece un resumen por escena.

Por ahora la cámara en tercera persona no choca con las paredes (atraviesa los muros).

## Acciones interactivas (acostarse, saludar…)

Agregar una acción no requiere tocar el código. En Blender creá la animación (con *Fake User*, en el lugar) y **nombrala `accion_<nombre>`**; al exportar el `.glb` con *Animation > Mode: Actions* el juego la detecta sola, crea un **botón en pantalla** y le asigna una **tecla** (1, 2, 3… en orden alfabético). Moverte la cancela (te levantás).

| Nombre del clip | Comportamiento |
|---|---|
| `accion_acostarse` o `accion_acostarse_quieto` | se reproduce una vez y queda en la última pose hasta que te movés |
| `accion_saludar_vuelve` | se reproduce una vez y vuelve solo a quieto |
| `accion_bailar_loop` | se repite hasta que te movés |

Para cambiar tecla o texto, o para enlazar un clip que ya existe sin renombrarlo, usá `data/tables/player.json > actions`:
```json
"actions": {
  "acostarse": { "key": "KeyL", "label": "Acostarse" },
  "caer": { "clip": "gPlayerAnim_link_normal_back_downA", "label": "Caerse", "hold": true }
}
```
(`loop` y `hold` también se pueden poner ahí.) Si un clip no se encuentra, la consola (F12) avisa. Código: `src/actors/player.js`.

## NPC (personajes con animación)

Un NPC es un modelo `.glb` con su animación, puesto en la escena con un Empty de Blender. Código: `src/actors/npc.js`.

1. Exportá el modelo a `assets/models/objects/vecino.glb` (o `npc_vecino.glb`, también lo encuentra) (origen en los pies, frente hacia -Y de Blender) con una animación en bucle, por ejemplo una acción llamada `idle`.
2. En el `.glb` de la escena poné un **Empty llamado `npc_vecino`** en el suelo, donde va a estar. El NPC mira hacia donde apunta la **flecha verde (eje Y)** del Empty, igual que los spawns. Duplicá el Empty para tener más de uno (`npc_vecino.001` sigue siendo "vecino"; el modelo se descarga una sola vez).
3. Opcional, en *Custom Properties* del Empty (tildá *Include > Custom Properties* al exportar):

| Propiedad | Qué hace |
|---|---|
| `npc_modelo` | otro archivo: `gato` usa `assets/models/objects/gato.glb` (o una ruta completa) |
| `npc_anim` | qué clip es el idle. Si no lo ponés, el motor lo **detecta solo** (ver **Animación idle del NPC**) |
| `npc_escala` | tamaño (1 por defecto) |
| `npc_radio` | ancho para que el jugador no lo atraviese, en metros (0,4 por defecto) |
| `npc_giro` | grados extra de giro |

También se puede ajustar o crear desde `data/scenes/<escena>.json > "actors"`:
```json
"actors": [
  { "empty": "npc_vecino", "animation": "idle", "scale": 1 },
  { "id": "gato", "model": "gato", "position": [3, 0, 5], "yaw": 90 }
]
```
La primera línea ajusta un NPC que viene del `.glb`; la segunda crea uno que no está en el `.glb` (`yaw` en grados). Si un clip no existe, la consola (F12) lista los que trae el archivo. Los NPC están quietos en su lugar y el jugador los rodea. Para hablarles, ver **Diálogos con NPC** (abajo); que caminen es un paso que viene después.

### Animación idle del NPC (detección automática)

El motor lee los clips del `.glb` del NPC y elige el idle solo (`src/actors/npc-anim.js`). Orden de prioridad:

1. **Definido en el NPC:** `npc_anim` en el Empty, o `"animation"` en `data/scenes/<escena>.json > actors`.
2. **Definido por modelo:** `data/tables/npcs.json`, por ejemplo `{ "npc_tokse": { "idle": "idle" } }` (clave = nombre del `.glb` sin extensión; vale para todos los NPC con ese modelo).
3. **Automático:** puntúa los nombres (`idle` > `idle_algo` > `espera`/`reposo`/`respirar` > `wait`/`stand`), descarta transiciones (`walk2wait`), clips de una sola vez (`_vuelve`) y los que Blender crea solos (`Action`, `PlaneAction`…). Si no hay ninguno que parezca idle pero hay un único clip real, usa ese.

Si lo que definiste no existe, usa el automático y avisa. Si no encuentra nada, el NPC queda sin animación y la consola (F12) muestra la lista de clips con su tipo (`idle`, `talk`, `greet`, `walk`, `run`, `junk`, `other`). Para el studio: `npcs.clipsOf(npc)` devuelve esa lista y `npcs.setIdle(npc, "clip")` cambia el idle en vivo.

### Panel de NPC (Studio)

En el **Coronda Studio**, la pestaña **NPC** muestra los NPC de la escena de la vista previa, con todos los clips de su `.glb`: **▶** prueba un clip, **★** lo marca como idle, **💬** como la animación al hablar y **🚶** como la de caminar. Se guarda por modelo en `data/tables/npcs.json` (`{ "npc_claude": { "idle": "idle", "talk": "talk" } }`). Los NPC con `npc_anim` / `npc_anim_hablar` propios (en Blender o en el JSON de la escena) no se tocan: esos mandan.

## Diálogos con NPC

**Editor de diálogos con nodos:** con `node studio/server.js` corriendo, abrí **http://localhost:5173/__dialogos**. A la izquierda los diálogos; al medio los nodos (textos, opciones, condiciones, qué variables cambia cada nodo, animaciones del NPC); **Probar** reproduce la charla ahí mismo (como primera vez o como si ya hablaste, cambiando las variables a mano) y **Variables** lista cada flag, quién lo cambia y quién lo mira. `Ctrl+S` guarda en `data/dialogues/<id>.json`. Código: `studio/dialogos/`. Los recorridos siguen en el Studio clásico (`/__studio`).

Se arma igual que las puertas y las colisiones: con **propiedades personalizadas en Blender**, en el mismo Empty `npc_…` del NPC. Al acercarte (2,5 m por defecto) aparece **"E Hablar"**; al apretar **E** (o tocar el aviso) se abre la caja de texto abajo y el NPC se da vuelta hacia vos. Mientras hablás el personaje no se mueve y las puertas esperan. Código: `src/systems/dialogue.js`.

**La caja de texto es parte de la imagen del juego**, como en Ocarina: se dibuja a la misma resolución (320×240), con letra de píxeles, y se escala y recorta junto con el mundo. Código: `src/ui/textbox.js` (dibujo) y `src/ui/pixel-font.js` (la fuente, Spleen 6×12 con acentos, ñ, ¿ y ¡).
- Los renglones se cortan solos según el ancho de la caja, y si un texto no entra en **4 renglones** sigue en otra caja (no hace falta partirlo a mano). La última caja deja lugar a las opciones.
- Las opciones no aparecen de golpe: después de la pregunta hay una pausita y se escriben letra por letra; recién ahí aparece la flechita para elegir (`E` las completa al instante). La pausa se cambia en `CHOICE_PAUSE`, arriba de `src/systems/dialogue.js`.
- La caja mide lo mismo en proporción a la pantalla aunque el juego corra a otra resolución (ej. 800×600): se dibuja como si la pantalla tuviera 240 de alto. Para agrandarla o achicarla, cambiá `baseHeight` en `STYLE` (menos = más grande).
- **Aspecto:** caja con **fondo azul y marco dorado**, letras blancas, el **nombre del que habla en una placa arriba** y la **foto redonda del NPC a la derecha** (con aro dorado). Las opciones van en dorado con una flechita ▶; **▼** = sigue y **■** = termina.
- **Diseño de la caja:** en el Studio, pestaña **💬 Diálogos**: posición (mover y distancia al borde de abajo), tamaño, ancho, renglones por caja, **fuente** (la de píxeles o una normal: Press Start 2P, VT323, Inter, Cinzel…), colores, opacidad, **bordes** (redondeo de las esquinas y grosor del marco; los bordes son lisos, sin escalones de píxeles), la **foto** (mostrarla o no, tamaño y de qué lado), la **escritura** (letra por letra como máquina de escribir, con su velocidad, o cada página entera de una: por defecto entera), el **nombre del que habla** (debajo de la foto o en una placa arriba de la caja, con o sin fondo y con o sin marco dorado), los **colores** de todo (fondo, marco, texto, sombra, opciones, letras y fondo del nombre, aro de la foto, fondo cuando no hay foto) y la **cámara mientras hablás** (se corre hacia la derecha, sube y se acerca, suave, para que el NPC y la caja entren bien; se puede apagar). Si estabas en primera persona, al empezar la charla la cámara pasa a tercera persona y al terminar vuelve a primera. Con **Fijar la cámara**, mientras dura la charla la cámara queda quieta con eje en el NPC con el que hablás (distancia, altura, ángulo alrededor del NPC y a qué altura lo mira) y el jugador no la puede girar ni hacer zoom. Mientras la pestaña está abierta, la vista previa muestra una caja de ejemplo. Se guarda en `data/tables/dialogo.json`.
- **Foto del NPC:** en el Studio, pestaña **NPC** > *Foto* > **Cargar foto…** (cualquier imagen: se recorta cuadrada y se achica sola). Se guarda en `assets/npc_fotos/<modelo>.png` y en `data/tables/npcs.json` (`"npc_claude": { "foto": "assets/npc_fotos/npc_claude.png" }`), y vale para todos los NPC con ese modelo. Para un NPC puntual: Custom Property `npc_foto` en Blender, `"foto"` en `actors` de la escena, o `"foto"` en el JSON del diálogo (arriba de todo, o en un nodo para que cambie en ese momento). Sin foto se ve la inicial del nombre.
- La caja mide siempre lo mismo (4 renglones); si el texto es corto queda **centrado en el medio**, como en Ocarina.
- Colores, tamaño, renglones por caja y márgenes, y la alineación (`valign`: `center`/`top`; `align`: `left`/`center`) se cambian en `STYLE`, arriba de `src/ui/textbox.js`.
- Las comillas tipográficas, `…` y `—` se cambian solas por `"`, `...` y `-` (la fuente no las tiene).

**En Blender:** seleccioná el Empty del NPC (ej. `npc_prueba`) > *Object Properties* > *Custom Properties* > **+** y agregá lo que necesites. Al exportar el `.glb` tildá **Include > Custom Properties** (como siempre).

| Propiedad | Ejemplo | Qué hace |
|---|---|---|
| `npc_texto` | `Hola, vecino.\|¿Cómo andás?` | Frases sueltas. Cada `\|` es una página nueva; un `\n` es un salto de línea. Es lo más rápido para un NPC que solo habla |
| `npc_dialogo` | `tokse` | Conversación con opciones: usa `data/dialogues/tokse.json` (formato abajo) |
| `npc_nombre` | `Don Tokse` | Nombre que se ve arriba de la caja. Si falta: el del archivo de diálogo o el del Empty (`npc_prueba` → "Prueba") |
| `npc_hablar_radio` | `3` | Metros a los que aparece el aviso (2,5 por defecto) |
| `npc_hablar_texto` | `Charlar` | Lo que dice el aviso (por defecto "Hablar") |
| `npc_mirar` | `0` | `0` = el NPC no se da vuelta hacia vos (por defecto sí) |
| `npc_anim_hablar` | `hablar` | Animación del NPC mientras dura la charla (ver **Animaciones del NPC al hablar**) |
| `npc_foto` | `assets/npc_fotos/tokse.png` | Foto redonda a la derecha de la caja (más fácil: cargarla en el Studio, pestaña NPC) |

Si tiene `npc_texto` y `npc_dialogo`, manda `npc_dialogo`; si ese archivo no se puede leer, se usa `npc_texto` y la consola (F12) avisa. Un NPC sin ninguna de las dos no tiene aviso y se comporta como antes.

**Controles:** `E` / `Espacio` / `Enter` o tocar la pantalla: avanzar (si el texto se está escribiendo, lo completa) · `1`–`9` o click/toque: elegir una opción · `↑` `↓` (o `W` `S`) y `E`: elegir con teclado · `Esc`: cerrar. Con "reducir movimiento" activado en el sistema, el texto aparece de una vez.

### Conversaciones con opciones (`data/dialogues/<id>.json`)

Es un conjunto de **nodos**; cada nodo es lo que dice el NPC y a dónde va después:

```json
{
  "speaker": "Tokse",
  "start": "inicio",
  "nodes": {
    "inicio": { "text": ["¡Hola!", "¿Primera vez por acá?"], "next": "menu" },
    "menu": {
      "text": "¿Necesitás algo?",
      "choices": [
        { "text": "¿Qué hay para hacer?", "next": "que_hacer" },
        { "text": "Nada, gracias.", "next": "chau" }
      ]
    },
    "que_hacer": { "text": "Caminá y mirá todo.", "next": "menu" },
    "chau": { "text": "¡Nos vemos!" }
  }
}
```

- `text`: un texto, o una lista (cada elemento es una página).
- `choices`: opciones que aparecen al terminar de leer. Una opción sin `next` cierra la charla.
- `next`: nodo al que sigue al terminar de leer. Sin `next` ni `choices`, la charla termina.
- `speaker`: nombre del que habla (arriba del archivo para todos los nodos, o en un nodo para ese solo).
- `anim`: clip del NPC que se reproduce al llegar a ese nodo (ver abajo).
- `start`: nodo inicial (por defecto, el primero).
- Hay un ejemplo completo en `data/dialogues/claude.json`.

También se puede definir desde `data/scenes/<escena>.json > "actors"` (pisa lo que venga de Blender): `"dialogue"`, `"text"` (texto o lista), `"speaker"`, `"talkRadius"`, `"talkLabel"`, `"look"`, `"talkAnim"`:
```json
"actors": [ { "empty": "npc_prueba", "dialogue": "tokse", "speaker": "Tokse" } ]
```

Si el NPC y una puerta están cerca a la vez, gana el NPC; al alejarte vuelve el aviso de la puerta.

### Animaciones del NPC al hablar

Cualquier animación que ya esté dentro del `.glb` del NPC se puede usar, sin tocar código. Lo mismo que con el jugador: una acción por animación en Blender (con *Fake User*) y al exportar *Animation > Mode: Actions*. El nombre se escribe como se llama el clip (sin importar mayúsculas; sirve que empiece igual, `hablar` encuentra `hablar.001`).

- **Durante toda la charla:** propiedad `npc_anim_hablar` = `hablar` en el Empty. Al abrir el diálogo el NPC pasa de su `npc_anim` (idle) a ese clip, en bucle, con transición. Al cerrar la charla (o con `Esc`) vuelve al idle.
- **En una frase puntual, desde Blender:** escribí el clip entre llaves dentro de `npc_texto`, pegado a la frase donde querés que ocurra. Las llaves no se ven en pantalla y `{}` vuelve al idle:
  `¡Hola!{saludar_vuelve}|¿Cómo andás?|Bueno, chau.{}`
  (en la primera página saluda una vez; la segunda sigue en idle; la tercera vuelve a idle). Una marca vale desde esa página hasta que otra la cambie.
- **En un momento puntual, desde el JSON:** `"anim"` en un nodo del JSON de diálogo. Se reproduce al llegar a ese nodo y sigue hasta que otro nodo la cambie. `"anim": ""` vuelve al idle.
  ```json
  "inicio": { "text": "¡Hola!", "anim": "saludar_vuelve", "next": "menu" },
  "menu":   { "text": "¿Necesitás algo?", "anim": "", "choices": [ ... ] }
  ```
- **Una sola vez:** si el nombre del clip termina en `_vuelve` (como `saludar_vuelve`), se reproduce una vez y el NPC regresa solo al idle. Sin ese sufijo, el clip se repite.
- Las llaves `{clip}` también funcionan dentro de los textos de un JSON de diálogo.
Si el clip no existe, la consola (F12) lista los que trae el archivo y el NPC sigue como estaba.

## Objetos que siguen al jugador

Un objeto que gira para mirarte: un cartel, la cabeza de una estatua, un girasol o una torreta. Se configura **en Blender** con propiedades personalizadas, en el objeto (o en el Empty de un `objeto`, y entonces gira la copia entera). Código: `src/systems/followers.js`.

**En Blender**: seleccioná el objeto > *Object Properties* > *Custom Properties* y agregá

| Propiedad | Valor | Por defecto |
|---|---|---|
| `seguir` | eje local sobre el que gira: `x`, `y` o `z`. Con dos o tres (`xz`, `todos`) te apunta de lleno, sin ladearse | `1` = `z` (gira de costado) |
| `seguir_frente` | lado del objeto que te mira: `x`, `-x`, `y`, `-y`, `z`, `-z` | `-y` (el frente de Blender, vista *Front*) |
| `seguir_velocidad` | `0` = al instante; más alto = más rápido (3 a 8 queda suave) | `0` |
| `seguir_distancia` | metros: solo te sigue si estás más cerca; si te alejás vuelve a como estaba | `0` = siempre |
| `seguir_giro` | grados extra, por si el modelo quedó torcido | `0` |

Los ejes son los **locales del objeto, como los ves en Blender**: el juego los convierte solo. Si el objeto está rotado, gira sobre su propio eje (por ejemplo, un cartel inclinado gira sobre su eje inclinado).

Ejemplos:
- Cartel que siempre te da la cara: `seguir` = `z`.
- Cabeza que te mira, también hacia arriba y hacia abajo: `seguir` = `todos`, `seguir_velocidad` = `5`, `seguir_distancia` = `8`.
- Rueda o tapa que se inclina hacia vos: `seguir` = `x`.

En modo libre (`C` en `dev.html`) siguen a la cámara. Las colisiones del objeto no giran con él.

Al exportar el `.glb` tildá **Include > Custom Properties**.

## Menú de inicio

`index.html` arranca con un menú: elegís **personaje** y entrás **al servidor** (con tu cuenta) o **solo**. En `dev.html` no aparece (agregá `?menu` a la dirección para verlo).

- **Personajes:** el de siempre (`data/tables/player.json`) y **todos los NPC del juego**. Se buscan solos en los `.glb` de todas las escenas (los Empties `npc_…`, con su `npc_nombre`, `npc_modelo`, `npc_escala`, `npc_giro` y `npc_anim`) y en los `actors` del JSON de cada escena. Si el NPC no tiene animación de caminar, camina con su idle.
- **Qué se comparte en el servidor:** posición, hacia dónde mirás, la animación, el personaje, el nombre y la escena. Ves a los que están en tu misma escena, con su nombre arriba.
- Si tenés casa, al entrar te pregunta **¿Dónde querés aparecer?** (ver *Servidor propio*).
- Código: `src/ui/start-menu.js` (menú), `src/net/servidor.js` (conexión) y `src/net/multiplayer.js` (jugadores remotos).

## Puertas y teleports

Un objeto normal y visible (o un Empty) que te lleva a otro punto: de la **misma escena** o de **otra escena** (otro `.glb`). Siempre con fundido a negro. El código no oculta ni modifica el objeto.

Hay dos modos:
- **`auto`**: se activa solo al entrar en la zona, sin apretar nada (una baldosa, un portal, el borde de un camino).
- **`E`**: al acercarte aparece **"E Entrar"** y viajás al apretar **E** (o tocar el aviso en celular).

**En Blender**: seleccioná el objeto > *Object Properties* > *Custom Properties* y agregá

| Propiedad | Valor | Por defecto |
|---|---|---|
| `teleport` | destino (ver abajo) | modo `auto`; en un Empty se activa al entrar en su cubo, en un objeto visible a 1 m |
| `puerta` | destino (ver abajo) | modo `E`, radio 3 m |
| `teleport_modo` / `puerta_modo` | `auto` o `E` | |
| `teleport_radio` / `puerta_radio` | metros | |
| `teleport_texto` / `puerta_texto` | texto del aviso (solo modo `E`) | `Entrar` |

El **destino** es el nombre de un Empty spawn (ver la sección siguiente):
- `spawn_muelle` → el `spawn_muelle` de la **misma escena**. Te mueve ahí sin recargar nada.
- `spawn` → el spawn base de la misma escena.
- `scene_casa1:spawn_cocina` → otra escena (registrada en `data/tables/scenes.json`), en su `spawn_cocina`.
- `scene_casa1:spawn` → otra escena, en su spawn base.
- `scene_casa1` → otra escena, en su spawn normal (`spawn_<origen>` si existe, si no `spawn`).

Al exportar el `.glb` tildá **Include > Custom Properties**.

Ejemplos:
- Teleport automático en la plaza: Empty `tp_fuente` con `teleport` = `spawn_techo`, y un Empty `spawn_techo` donde querés aparecer.
- Interactuar con un objeto para ir a otro punto: el cartel con `teleport` = `spawn_muelle` y `teleport_modo` = `E`.
- Interactuar para cambiar de escena: la puerta con `puerta` = `scene_casa1:spawn`.

**Zona de un Empty:** en Blender usá *Display As = Cube* con *Size = 1* y escalalo: ese cubo es la zona (la misma regla que los Empties `col_`). **No le pongas `col_` a un teleport**: `col_` lo vuelve una pared sólida e invisible y nunca vas a poder entrar. Usá otro nombre, por ejemplo `tp_montana`.

**Ida y vuelta:** el spawn destino puede estar dentro de otro teleport automático. Después de cada viaje (y al entrar a una escena) los automáticos esperan a que salgas de su zona, así que no rebotás.

**Por nombre** (atajo): un objeto llamado `puerta_casa1` o `empty_puerta_casa1` lleva a `scene_casa1` (`puerta_X` → `scene_X`) con modo `E`.

**Ajustes en el JSON** de la escena (pisan lo de Blender):
```json
"doors": [
  { "empty": "puerta_casa1", "target": "scene_casa1:spawn_entrada", "mode": "E", "radius": 2,
    "spawn": { "position": [0, 1.7, 4], "yaw": 0 } }
]
```
`spawn` fija el punto exacto de llegada (a la altura de los ojos) y gana sobre el spawn del destino. `position` sirve si el objeto todavía no está en el `.glb`. La distancia se mide hasta la superficie del objeto; un Empty cuenta como una columna de 2 m desde el suelo. En `dev.html` cada uno muestra su zona: **verde agua** = con E, **naranja** = automático. La consola (F12) lista todos los de la escena con su destino.

Código: `src/systems/doors.js`, `src/systems/fade.js` y `src/game.js`.

## Puntos de aparición (spawns)

Todos los lugares donde puede aparecer el jugador siguen la misma regla: son **Empties en el suelo** (la cámara se ubica 1,7 m más arriba) y el jugador mira hacia su **flecha verde (eje Y)**. Rotalo sobre Z para girar la vista.

| Nombre del Empty | Para qué |
|---|---|
| `spawn` | el spawn base de la escena (aparecés ahí al empezar o si no se pide otro) |
| `spawn_muelle`, `spawn_techo`, … | otros puntos, para teleports y puertas: `teleport` = `spawn_muelle` |
| `spawn_casa1` | (opcional) se usa solo cuando llegás **desde** `scene_casa1` sin pedir un spawn, para reaparecer afuera de la puerta correcta |

- El prefijo `empty_` es opcional: `empty_spawn` y `empty_spawn_casa1` siguen funcionando.
- **Por propiedad** (si no querés depender del nombre del objeto): a cualquier Empty agregale `spawn` = `spawn_muelle`. Con `spawn` = `1` (o vacío) es el spawn base.

Orden de prioridad al llegar a una escena: `spawn` de la puerta en el JSON → spawn pedido por el teleport (`scene_x:spawn_cocina` o `scene_x:spawn`) → `spawn_<origen>` → `spawn` → `spawn` del JSON de la escena (respaldo si el `.glb` no tiene ningún empty).

Código: `src/systems/spawns.js`.

**Ver los spawns** (solo `dev.html`): botón **Spawns** o tecla **P**. Cada spawn es un poste de la altura del jugador con una flecha en el suelo hacia donde vas a mirar y su nombre encima (se ve a través de las paredes). Amarillo = `spawn` base · celeste = los demás · gris = el `spawn` de respaldo del JSON. Las líneas naranjas unen cada teleport con el spawn al que lleva; los que van a otra escena muestran su destino en una etiqueta. Con el **inspector**, apuntá a un poste para ver su objeto de Blender, posición, hacia dónde mira y cómo escribirlo en un `teleport`. Código: `src/systems/spawn-debug.js`.

## Versión final y modo desarrollador

- `index.html`: la versión final, limpia y sin herramientas.
- `dev.html`: el mismo mundo con un **inspector**. Hay una mira en el centro y, al apuntar a un objeto, muestra su nombre, archivo de origen, tamaño en metros, texturas, triángulos y distancia. Se activa y desactiva con la tecla **I**.

Los dos usan el mismo motor (`src/game.js`). La versión final no descarga el código del inspector.

## Studio: editar y ver al instante

Con `node studio/server.js` corriendo (o doble clic en `CORONDA STUDIO.bat`), abrí **http://localhost:5173/__studio**. A la izquierda, **pestañas verticales** con cada parte del proyecto; al lado, el panel de esa pestaña; al medio el editor (código, o nodos para diálogos y rutas) y a la derecha el juego.

- **Pestañas:** 📁 Archivos · 📦 Assets · 🧍 NPC · 📡 En vivo · 🕒 Tiempo · 🧍‍♂️ Jugador · 🌲 Bosque · ⭐ Niveles · 🪚 Carpintería · 🏡 Lotes · 🎨 HUD · ⇪ GitHub. Tocar la pestaña que ya está abierta esconde el panel (más lugar para el editor y el juego).
- **Pantalla completa:** **F2** (o el botón **⛶** arriba de la vista previa) pone el juego en pantalla completa; **F2** o **Esc** vuelve. Anda aunque estés jugando adentro de la vista previa.
- **Tamaños:** los bordes entre el panel, el editor y la vista previa se arrastran (se recuerdan). Si la ventana es chica, el Studio no se aplasta: aparece la barra de desplazamiento y cada panel se desplaza por su cuenta.
- **La vista previa solo se recarga por archivos del juego** (`src/`, `css/`, `data/`, `assets/`, `audio/`, `index.html`, `dev.html`). Antes se reiniciaba sola cuando el servidor del juego guardaba `servidor/datos/` o al guardar un `.blend` (y su `.blend1`) adentro del proyecto.

- **Cada vez que guardás** (`Ctrl+S`, o con *Autoguardar*), el juego se actualiza solo **y seguís donde estabas**: misma escena, mismo lugar, mirando para el mismo lado (no vuelve a empezar). Los estilos (`.css`) y los diálogos se cambian sin recargar siquiera; los `.glb` que exportás desde Blender rearman el mundo sin recargar la página (`src/systems/live.js`).
- **Desde el inicio** (arriba de la vista previa) arranca de nuevo desde el spawn de la escena inicial.
- **Pestaña GitHub:** muestra qué archivos cambiaron y con **Enviar a GitHub** los sube: guarda todo en un commit (con el mensaje que escribas), trae lo que haya en GitHub y lo sube. **Traer** baja lo que haya en GitHub que todavía no tenés. Usa el git de tu PC (o el de GitHub Desktop) con tu usuario de siempre; si GitHub no acepta el usuario desde ahí, el commit igual queda hecho y lo subís con *Push origin* en GitHub Desktop.

## Probar en local

Los módulos y los `.glb` no cargan abriendo el `index.html` con doble clic. Usá un servidor local:

```
npx serve
```
o la extensión Live Server de VS Code. Después abrí `/` para la versión final o `/dev.html` para el modo desarrollador.


## Lotes (terrenos que adquieren los jugadores)

Los Empties `lote_01`, `lote_03`… del `.glb` del mapa son terrenos. Al entrar a uno libre aparece **E Adquirir lote**; el jugador elige
una casa y esa casa se levanta en el centro del Empty, con su giro, y la ven todos los del servidor. Código: `src/systems/lotes.js`.

**En Blender:** Empty con `Display As = Cube`, `Size = 1`, escalado al tamaño del terreno (ese cubo es la zona; la escala NO se le aplica a la casa).
Girá el Empty para orientar la casa. Un nombre distinto sirve si le ponés la Custom Property `lote = 1`.

**Flecha:** sobre cada lote libre flota una flecha que sube y baja; aparece solo cuando el jugador está a menos de 30 m y desaparece al alejarse o al adquirirse el lote. En el Empty: `lote_aviso_radio` (m; 0 = sin flecha) y `lote_flecha_altura` (m).

**Casas:** `data/casas.json` (`maxPorJugador` + lista `{ id, nombre, archivo }`). Los modelos van en `assets/models/objects/`
(`casa_model01.glb`, `casa_model02.glb`). El origen del modelo es el centro del lote a nivel del suelo. Si el archivo no existe se muestra una
caja de prueba. Los `col_…` del modelo hacen que la casa choque; un modelo con animaciones o con `puerta_casa` adentro funciona igual que en el resto del juego.

**Cómo se guarda:** el servidor es el dueño de los lotes (`servidor/datos/`): cada lote es `{ o: id del dueño, n: nombre, m: modelo de casa, v: versión }` y lo ven todos al toque. Jugando solo se guarda en el navegador. Los admins los manejan desde el **Gestor del servidor** (ver más abajo).

**Cómo se configura un lote (paso a paso):** el Empty que hace que el jugador pueda comprar es el `lote_<número>` del `.glb` del **mapa** (no el de la casa: mientras el lote está libre no hay casa, así que esa zona no puede vivir adentro del `.glb` de la casa).
1. En Blender: *Add > Empty > Cube*. Nombralo `lote_05` (el número es el que usan los comandos `/lote eliminar 5`).
2. Ponelo en el suelo, en el centro del terreno, y escalá el cubo al tamaño del lote: al entrar en ese cubo aparece **E Adquirir lote**.
3. Rotalo en Z para que el frente de la casa mire a donde querés. Escala siempre positiva (nada de espejos).
4. Opcional (Custom Properties del Empty): `lote_aviso_radio` y `lote_flecha_altura`.
5. Exportá el mapa. Lo que sí va **adentro del `.glb` de la casa** es: `casa_centro` (punto que se apoya en el Empty del lote), `casa_entrada` (por dónde sale el jugador) y `cartel_dueno`.

**Costo del lote:** `data/casas.json` > cada casa tiene `"costo": { "madera": 50 }` (0 o sin la clave = gratis). Se cobra una sola vez, al adquirir el lote, y el botón de cada casa muestra su precio. Con servidor lo cobra el servidor (que recarga la tabla solo); jugando solo, el juego. Se edita en el Studio: panel **Mundo > Lotes y casas**, junto con el máximo de lotes por jugador.

**Vender un lote:** en tu lote, **E** > *Vender lote*. Escribís el nombre de otro jugador (conectado) y un precio en madera (1 a 999). A él le aparece un cartel *Comprar / Rechazar* que vence a los 60 s. Si compra, el servidor pasa la madera y el lote de una vez (o no pasa nada): la casa queda nueva y vacía para el comprador, y lo que había en tus cofres vuelve a tu mochila. No se vende si el comprador ya tiene el máximo de lotes, no le alcanza la madera o a vos no te entra más en la mochila. Solo con servidor. Código: `lote.vender` y `lote.responder` en `servidor/coronda-server.mjs`, y `src/systems/lotes.js`.

**Entrar, ceder y destruir:** en tu lote, **E** abre el menú: *Entrar a la casa*, *Ceder lote* o *Destruir casa* (las dos últimas avisan antes: se borra todo lo de adentro). En el lote de otro, **E** > *Visitar la casa*.

**Modo dev (`dev.html`):** cada lote muestra su zona (verde libre · celeste tuyo · rojo de otro). Para borrar el estado de prueba jugando solo: `localStorage.removeItem('coronda.lotes.solo')`.


## Interiores de las casas (diseño)

Cuando alguien adquiere un lote se crea la escena **`scene_lote<nro>_<dueño>`** (ej. `scene_lote04_mirko`) con el interior vacío. Si el dueño **destruye** la casa o **cede** el lote a otro jugador, todo lo que tenía esa escena se borra (avisa antes). El modelo de casa queda fijo: para cambiarlo hay que destruirla y volver a adquirir el lote. Código: `src/systems/casas.js`.

- **Entrar:** desde el menú del lote (**F**). Todos pueden visitar; solo el dueño diseña. Para salir, la puerta (**F Salir de la casa**): aparecés delante del lote.
- **Adentro** no se ve el techo y la cámara arranca con el zoom lo más cerca del personaje (como al hacer scroll hacia adelante afuera); después se ajusta con la rueda.
- **Ceder:** en tu lote, *Ceder lote* > escribís el nombre del jugador. Pasa a ser suyo con una casa nueva (vacía).

### El interior base (lo modelás vos)

Guardalo en **`assets/models/interiores/interior_base.glb`**. Ya hay uno para arrancar, igual a la habitación de prueba (10 × 10 × 3,2 m): su `.blend` es **`blender/blender_construcciones/interior_base.blend`** (piso y paredes con `colision` = `malla`, puerta, Empty `spawn` mirando hacia adentro y Empty `casa_salida` en la puerta). Abrilo, modelalo a tu gusto y al guardar el autoguardado lo exporta solo a ese `.glb`. Es la casa vacía que se usa para todos los lotes (si querés uno distinto para cada modelo de casa, poné `"interior": "assets/models/interiores/otro.glb"` en esa casa de `data/casas.json`).

En Blender:
- **Origen** (0, 0, 0) en el centro del piso. Metros reales.
- **Piso sólido:** un objeto `col_piso` (o tu piso con la Custom Property `colision` = `malla`). Lo mismo para las paredes (`col_pared…` o `colision`).
- **Techo:** llamalo `techo` (o `techo_…`): el juego lo oculta para que la cámara vea desde arriba.
- **Empty `spawn`:** donde aparece el jugador al entrar (la flecha verde = hacia dónde mira).
- **Empty `casa_salida`** (o `salida`): en la puerta; ahí aparece *E Salir de la casa*.
- **Empty `casa_centro`** (en el `.glb` de la casa de afuera): en el suelo, en el medio de la casa. Ese punto es el que se coloca sobre el Empty del lote, con su giro en vertical (hacia dónde mira el frente), así el origen del modelo no importa. Sin él se usa el origen del modelo.
- **Empty `casa_entrada`** (en el `.glb` de la casa de afuera, ver `casas.json`): en el suelo, delante de la puerta. Es por donde aparece el jugador al salir; su frente (el mismo que el de `cartel_dueno`) marca hacia dónde mira. Sin él se usa el punto de siempre: delante del lote.
- Exportá como siempre (glTF Binary, +Y Up, con Custom Properties). Mientras el archivo no exista se arma una habitación de prueba de 10 × 10 m.

### Los muebles (también los modelás vos)

Cada mueble es un `.glb` aparte en **`assets/models/muebles/`** y se anota en **`data/muebles.json`**:

```json
{ "muebles": [
  { "id": "mesa", "nombre": "Mesa", "archivo": "assets/models/muebles/mesa.glb", "caja": [1.4, 0.75, 0.8] }
] }
```

- `id`: un nombre corto sin espacios (no lo cambies después: los muebles ya puestos lo usan).
- `nombre`: lo que se lee en el catálogo del modo diseño.
- `caja`: ancho, alto y largo en metros. Solo se usa mientras el `.glb` no existe (se ve una caja de ese tamaño).
- En Blender: **origen en la base del mueble, al centro** (que apoye en el piso en Z = 0), metros reales, el frente mirando hacia **-Y**. Un solo objeto o una colección; si querés que choque, agregale un `col_…` (una caja simple) o la Custom Property `colision` = `caja`.
- Exportá cada mueble a su archivo: *File → Export → glTF 2.0*, formato **glTF Binary (.glb)**, *Include → Selected Objects*, *+Y Up*. O con el addon GLB autosave: abrí el `.blend` del mueble y en "Otro" elegí `assets/models/muebles/mesa.glb`.

### Modo diseño

Adentro de tu casa: **B** o el botón 🛠. Elegí un mueble y aparece delante tuyo; caminá para llevarlo y tocá **Colocar acá** (o clic en la pantalla / **Enter**). Mientras lo llevás también están **Girar**, **Quitar** y **Cancelar** (atajos **Q**/**R**, **Supr**, **Esc**). Clic sobre un mueble puesto para moverlo. **Todo listo** cierra el modo diseño (si llevabas algo, queda puesto). **V** = vista desde arriba (la cámara mira el cuarto entero y el mueble sigue al mouse) · **G** = muestra la grilla de 25 cm en el piso (se recuerda). Los muebles se acomodan en esa grilla. **Pósters:** botones *Cuadrado*, *Rectangular* (el alto sigue la forma de la imagen) o *Circular*; pegás la dirección `https://…` de una imagen y *Usar imagen*. Se cuelgan a 1,6 m (con **Subir**/**Bajar** o **RePág**/**AvPág** cambiás la altura) y en la habitación de prueba se pegan solos a la pared más cercana. Para mover uno ya puesto: *Mover un póster* en el panel (o clic sobre él).

**Música:** adentro de tu casa, arriba a la izquierda, **🎵 Poner música** → pegá un enlace de YouTube (video, short o lista) y tocá **Poner**. Suena una vez (sin repetirse) para todos los que estén en la casa; al terminar dice *Terminó* y el dueño puede ponerla de nuevo con **↺**. Al salir de la casa se corta; no se ve ningún video, solo *♪ Sonando: título de la canción* y **⋯** con las opciones: **🔊/🔇** silencio y volumen (cada uno el suyo; se recuerda). Solo el dueño ve **⏸/▶** (pausa para todos), **Cambiar música** y **Quitar música**. Si el navegador no deja que arranque sola, aparece *▶ Tocá para escuchar*. Algunos videos no se pueden reproducir fuera de YouTube (lo bloquea su dueño): ahí avisa.

## Servidor: jugadores, nombres, minimapa e inactividad

- **Tab** (mantener apretado): lista de jugadores con su personaje, dónde están, su **ping** y su **última conexión** (los que ya se fueron también aparecen). En celular, el botón 👥.
- **Nombres únicos:** cada cuenta tiene su nombre (no se repite, tampoco con tildes o mayúsculas). Los lotes son del id de la cuenta, así que nadie se queda con tu lote cambiándose el nombre.
- **Minimapa:** arriba a la derecha, el mapa visto desde arriba en baja resolución (norte arriba). Vos sos la flecha amarilla, los otros jugadores los puntos celestes, los lotes libres cuadraditos amarillos y los tuyos celestes. **M** lo abre en grande (ver *Mapa en grande*). En `dev.html` aparece con `?minimapa`. Código: `src/ui/minimap.js`.
- **Inactividad:** 5 minutos sin tocar nada → "¿Seguís ahí?". Si no respondés en 1 minuto, te desconecta del servidor (botón para volver a conectar). Código: `src/ui/afk.js`.
- **Aviso de actualización:** cada vez que apretás *Enviar a GitHub* en el Studio se escribe `version.json` con una versión nueva (y tu mensaje). Los que tienen el juego abierto lo revisan cada minuto y les aparece *¡Hay una nueva actualización de Coronda!* con el botón *Actualizar*. Código: `src/ui/update-notice.js`.
- **Movimiento de los demás:** cada posición viaja con su hora; los otros jugadores se dibujan 0,14 s "atrás", interpolando entre dos posiciones, así se mueven parejo aunque los mensajes lleguen a los saltos.
- **Probar con dos jugadores en una PC:** abrí `http://localhost:8080` en una ventana normal y otra de incógnito, con dos cuentas.

## Guardado en el dispositivo (carga rápida)

`sw.js` (un *service worker*) guarda en el navegador de cada jugador lo que el juego baja: modelos, texturas, código, datos, three.js y las fuentes. La segunda vez que entran, todo sale de ahí y la pantalla de carga dura un instante.

- **Actualizaciones:** cada vez que se abre el juego se lee `version.json` (el Studio lo cambia al **Enviar**). Si cambió, cada archivo se vuelve a confirmar con el servidor la próxima vez que se usa: si no cambió no se baja de nuevo, si cambió se baja solo ese. Igual, cada archivo se reconfirma como mucho cada 6 horas.
- **No se guarda:** `version.json`, lotes, casas, jugadores, chat, pósters, la música de YouTube, audio ni nada de otros sitios.
- **En tu PC (localhost) y en `dev.html` no se activa**, así mientras modelás ves siempre lo último.

## Claude, el vecino de la plaza

Un NPC propio: `assets/models/objects/npc_claude.glb` (modelo y animaciones *idle*, *walk* y *talk*; el archivo de Blender es `blender/blender_npcs/npc_claude.blend`). Está puesto en `data/scenes/coronda_plaza.json > actors` con su posición, así que no hace falta un Empty en el `.glb` de la plaza.

- **Diálogo:** `data/dialogues/claude.json`, más de 220 frases: la primera vez se presenta y después saluda distinto cada vez. Tiene un menú: *Contame algo* (155 charlas), *Dame un consejo del juego* (26), *Contame un chiste* (21) y *Chau*.
- **Al azar sin repetir:** un nodo con `"random": ["a", "b", …]` salta a uno de esos nodos; salen como de una bolsa (no se repite ninguno hasta que salieron todos, y la bolsa se recuerda en el navegador). Sirve para cualquier diálogo.
- **Uno solo para todo el servidor:** lo mueve un solo jugador (el de id más chico de los que están en la plaza) y los demás lo ven igual. Si ese jugador se va, lo toma otro. Código: `src/systems/claude-npc.js`.
- **Charla de a uno:** mientras alguien le habla, a los demás les aparece *Claude está charlando con …*.
- **IA (opcional):** *Decile algo (escribile)* en su menú: le escribís y contesta una IA, y puede seguirte, ir a tu casa (o a la de otro), ir a un lugar de la plaza, quedarse o volver a pasear. Se configura una sola vez: ver `servidor-ia/README.md`. Si la IA no está configurada, esa opción no aparece; si se agota, dice *¡Me abrumaste jajaja! ¿En un rato seguimos, querés?* y por 10 minutos usa sus frases.
- **Escribirle a cualquier NPC:** un nodo `{ "ask": true, "back": "menu", "bye": "despedida" }` abre un campo de texto (lo usa la IA de Claude).


## La tienda de Claude (Carpintería)

Claude trabaja en su tienda, que está en la plaza (por ahora en `[30, 0, -22]`, mirando hacia +Z; se mueve cambiando `position` en `data/scenes/coronda_plaza.json > objects`).

- **Modelo:** `assets/models/objects/tienda.glb` (Blender: `blender/blender_construcciones/tienda.blend`). Sala de ventas con mostrador y taller con la grilla de fabricación. Si lo rehacés, conservá los nombres de los Empties:
  `pos_mostrador` (Claude detrás del mostrador) · `pos_cliente` y `cola_1…cola_5` (dónde espera el jugador) · `pos_taller` (Claude trabajando) · `banco_obra` (acá se verá el mueble en construcción) · `pos_entrada` / `pos_afuera` · `slot_01…slot_50` (grilla de 5 × 10 de pedidos, 1 m de separación). Las colisiones son los `col_…` (invisibles) o las paredes con la propiedad `colision` (se ven y chocan; Claude también las esquiva), y el techo se llama `techo`: se ve siempre (para que desaparezca al entrar, `"ocultar_techo": true` en `data/tables/tienda.json`).
- **Colocación sin Empty:** `data/scenes/*.json > objects` acepta `{ "id", "objeto", "position": [x,y,z], "yaw", "scale" }` y carga ese `assets/models/objects/<objeto>.glb` ahí (igual que un Empty con `objeto`).
- **Suelo de la plaza:** `suelo_plaza.glb` (una caja invisible con la cara de arriba en y = 0) le da suelo sólido al mapa. Si algún día el `.glb` de la plaza trae su propio `col_suelo`, borrá ese objeto del JSON.
- **Ruta de Claude:** `data/routes/claude.json` (mostrador ↔ taller). Las paradas de la plaza quedan como lugares a los que la IA puede mandarlo; desde ahí vuelve a la tienda.
- **Código:** `src/systems/tienda.js` (techo y puntos del edificio en coordenadas del mundo: `tienda.point('pos_mostrador')`, `tienda.slots()`). Config en `data/tables/tienda.json`.

## Inventario del jugador

Mochila con **recursos** (madera; se definen en `data/tables/recursos.json`) y **muebles** (los de `data/muebles.json` que retiró de la tienda). Se abre con **I** o con el botón 🎒 (en `dev.html` la I es del inspector: ahí, solo el botón). Con servidor la mochila la guarda y la valida el servidor; jugando solo, el navegador (`coronda.inventario`). Código: `src/systems/inventario.js`.

```js
inv.add('recursos', 'madera', 3)      // suma (respeta el "max" del recurso)
inv.has({ madera: 5 })                // ¿alcanza?
inv.pay({ madera: 5 })                // descuenta todo junto, o nada
inv.add('muebles', 'mesa', 1)         // un mueble retirado
inv.remove('muebles', 'mesa', 1)      // lo pone en la casa
inv.onChange((tipo, id, delta, total) => …)
```
En `dev.html` está en la consola como `inventario` (ej. `inventario.add('recursos','madera',20)`), y el Studio lo ve con `iframe.contentWindow.coronda.getInventario()`.

## Hora del juego y día/noche

`src/systems/tiempo.js` · configuración en `data/tables/tiempo.json` (y en el Studio).

- **Misma hora para todos:** sale del reloj de cada compu, así no hace falta mandarla por la red. Un día entero dura `dia_minutos` minutos reales (24 = 1 minuto real por hora del juego). `desfase_horas` corre el reloj.
- **Reloj** arriba a la izquierda: hora y momento del día (Mañana, Tarde, Atardecer, Noche…).
- **Cómo se ve:** cada `momento` tiene `tinte` y `brillo` (multiplican los colores de todo) y `fondo` (cielo y niebla; `null` = el de la escena). Se mezcla de uno al siguiente. Adentro de las casas no cambia (`environment.ciclo = false`).
- **Horario de la tienda:** `tienda.abre` / `tienda.cierra`.
- Desde la consola del juego: `corondaTiempo.texto()`, `corondaTiempo.abierta()`, `corondaTiempo.setConfig({ desfase_horas: 6 })`.

## Bosque de Coronda (talar madera)

- **Cómo se llega:** en la plaza, el cartel del oeste (`[-32, 0, -6]`, objeto `cartel_bosque` + puerta en `data/scenes/coronda_plaza.json`) → **E Ir al Bosque de Coronda**. En el bosque, el cartel al lado de la llegada vuelve a la plaza.
- **Escena:** `data/scenes/bosque_coronda.json` + `assets/models/worlds/Bosque_Coronda.glb`. Blender: `blender/blender_mundos/bosque_coronda.blend`. Conservá los nombres: `arbol_001`, `arbol_002`… (cada árbol; adentro, lo que se llame `*_tocon` queda al talarlo y el resto desaparece), `col_arbol_…` (colisión del tronco), `spawn`, `cartel_volver`, `col_suelo`.
- **Resistencia:** cada jugador puede dar `resistencia_por_dia` hachazos (30) por día del juego; se recupera a las 00:00 del juego. El botón 🪓 muestra los que te quedan (⚡). Se cambia en `data/tables/bosque.json` o en el Studio (pestaña Mundo).
- **Talar:** acercate a un árbol → **🪓 E Talar** (en el celular aparece un botón redondo 🪓 con el progreso del árbol abajo, ej. 1/3; se toca para cada hachazo). El personaje hace su clip `talar` (si no lo tiene, el árbol igual se sacude). Cada 3 golpes da 2 de madera; después de 3 tandas el árbol se cae y vuelve a crecer a los 5 minutos. Los árboles caídos son los mismos para todo el servidor.
- **Configuración:** `data/tables/bosque.json` (`golpes_por_tanda`, `madera_por_tanda`, `tandas_por_arbol`, `rebrote_minutos`, `animacion`, `radio`). Código: `src/systems/bosque.js`. Sirve en cualquier escena que tenga objetos `arbol_…`.

## La Carpintería: pedidos de muebles

Claude atiende la tienda y fabrica muebles a cambio de madera. Código: `src/systems/tienda.js` (+ `claude-npc.js` para moverlo).

- **Encargar:** hablale en el mostrador → *Encargar o retirar muebles* → *Encargar un mueble* → se abre la **ventana de compra** con todo lo que hace Claude: cada clic en un mueble suma uno (− o clic derecho saca uno), a la derecha se ve tu pedido y **cuánto te sale** en recursos (en verde si te alcanza, en rojo si no) y **Comprar** encarga todo junto (cada tipo de mueble es un pedido con su cantidad; Esc o Cancelar vuelve a la charla). Código: `src/ui/tienda-compra.js`. Precio y tiempo de cada mueble: `data/muebles.json` (`costo`, `tiempo_min`).
- **Fila:** se fabrica por orden de pedido, de a uno. Cada pedido ocupa un lugar de la grilla del taller (`slot_01…50`) con una caja, el nombre del cliente, el mueble y una barra de progreso; cuando está listo aparece el mueble. El que se está haciendo se ve en `banco_obra`, creciendo, y Claude martillando al lado (animación `work`) si nadie lo espera en el mostrador.
- **Mismos pedidos para todos:** se guardan como los lotes (`tienda~<id>`) y el progreso sale del reloj, así no depende de quién esté conectado.
- **Retirar:** *Retirar mis pedidos* → uno o **todos**. Claude va al slot de cada uno, lo trae en brazos (animación `carry`) y te lo da: pasa a tu mochila. Mientras, nadie más le puede hablar.
- **Encargale hablando:** en *Decile algo*, pedile como quieras, incluso en rol: *"Che, estamos recién mudados, somos 7 en la familia y necesito 7 mesas y 4 sillas, ¿cuánto tardás?"*. Las cuentas las hace el juego (`tienda.encargoIA`), no la IA: entiende los nombres (también en plural), respeta el límite de `max_pedidos_por_jugador` (5: lo que no entra te lo dice), mira si te alcanza la madera (y para cuántos te alcanza si no) y calcula la hora de entrega con la fila y el horario. Claudito te lo cuenta y lo confirmás diciéndole *"dale"* o con el botón **✅ Confirmar**.
- **Horario del taller:** fabrica solo con la Carpintería abierta (`data/tables/tiempo.json > tienda`, 8 a 20). La hora de entrega es todo lo que ya está en la fila más lo nuevo, saltando la noche: un pedido de 10 minutos (del juego) hecho a las 19:59 sale **mañana a las 08:09**. Con `dia_minutos: 24`, 1 minuto real = 1 hora del juego, y `tiempo_min` de `data/muebles.json` son minutos reales.
- **Retirar en el mostrador:** hay que estar parado en la zona de entrega (Empty `zona_entrega` de `tienda.glb`, una caja frente al mostrador). Si te alejás mientras Claudito te trae el mueble, te espera un minuto y lo devuelve a su lugar.
- **Caminos:** adentro de la tienda Claudito esquiva paredes, mostrador y muebles (A* sobre las `col_…` de la tienda). Si le hablás mientras trabaja en el taller, te contesta desde ahí.
- **Preguntale por tus cosas:** en *Decile algo* podés escribirle lo que quieras, ej. *"cheee, ¿para cuándo están mis cosas?"* o *"¿ya está mi mesa?"*. El juego le pasa a la IA tus pedidos (qué está listo, qué se está fabricando, lo que espera en la fila y a qué hora termina: `tienda.resumenIA()`) y si la Carpintería está abierta; solo los tuyos, y nunca en los comentarios del chat. El worker los arma como texto en `carpinteriaTexto` (`servidor-ia/worker.js`).
- **Charla de a uno:** si otro le habla, aparece *Claude está hablando con …*. Si no avanzás la charla en `inactividad_seg` (20 s), se corta y tenés que esperar `espera_seg` (5 s). Config: `data/tables/tienda.json`.
- **Horario:** `data/tables/tiempo.json > tienda` (de 8 a 20). Cerrada, Claude no toma pedidos. Al cerrar sale a dejar una nota en el buzón (`lote_X_buzon`, o delante del lote) de cada dueño con pedidos listos, durante `reparto_horas`; si no le alcanza, sigue al día siguiente. En tu buzón: **E Leer la nota**. Sin casa no hay nota: hay que pasar a preguntar.
- **Diálogos armados en el momento:** un nodo `{ "dinamico": "tienda_menu" }` le pide los nodos a la tienda (catálogo con tu madera, tus pedidos, etc.). Sirve para cualquier sistema (ver `hooks.dynamic` en `dialogue.js`).
- **Modo diseño con la mochila:** en tu casa solo podés poner los muebles que tenés en la mochila (los retirados de la tienda); al colocarlos salen de la mochila y si quitás uno ya puesto vuelve a la mochila. Los pósters siguen siendo gratis.
- **Consola:** `corondaClaude.state`, `coronda.getTienda().pedidos()` (en `dev.html`).

## Niveles y aptitudes

- Ganás **XP** talando (por hachazo y al voltear un árbol) y retirando muebles de la Carpintería. Al juntar la XP necesaria subís de nivel y recibís **puntos de aptitud**.
- **N** (o ⭐ en la barra de ítems, o ⚙️ → *Nivel y aptitudes*; en el celular también tocando la barra de XP) abre la ventana de aptitudes. Por ahora hay una: **Energía** (+5 de energía máxima por punto, hasta 10 puntos). La energía se gasta talando (1 por hachazo) y corriendo, y se recupera quieto (rápido) o caminando (más lento): `data/tables/bosque.json` o Studio → Mundo → *Talar árboles y energía*.
- Se configura en `data/tables/niveles.json` o en el Studio (panel Mundo → *Niveles y aptitudes*, con botones para sumar XP y reiniciar el nivel de la vista previa). XP para pasar del nivel n al n+1 = `xp_base × n^xp_exponente`.
- Se guarda en el navegador (`coronda.niveles`), como la mochila. Código: `src/systems/niveles.js`.

## HUD estilo WoW

`index.html` usa un HUD inspirado en los MMO de fantasía (`css/wow.css` y `src/ui/wow-hud.js`): marcos oscuros con borde dorado y letras Cinzel. En la compu: marco del jugador con su energía arriba a la izquierda, nombre de la zona + minimapa + reloj arriba a la derecha, barra de acciones abajo al centro, micro-menú (🎒 👥 🎙️ ⚙️) arriba al centro y el chat abajo a la izquierda. La mochila es una bolsa con casilleros. En el celular solo cambia el aspecto (los botones quedan donde estaban). `dev.html` (la vista previa del Studio) usa el mismo HUD; `dev.html?hudviejo` muestra el HUD simple de antes. Colores, íconos, tamaños y posiciones se cambian con el **Diseñador de HUD** del Studio.

## Primera persona

- **Primera persona:** con la cámara ya lo más cerca posible, seguí girando la rueda hacia adelante (o pellizcá en el celular) y la vista pasa a los ojos del personaje; alejá la rueda para volver. Adentro de las casas (cámara fija) no se activa. Altura de los ojos: `camera.eyes` en `data/tables/player.json`.

- **Borde al apuntar:** en primera persona, si la mira apunta a un NPC o a otro jugador (a menos de 12 m), aparece un contorno amarillo simple alrededor (una cápsula un poco más grande que el personaje, que mira siempre a la cámara; no copia su malla). Se ajusta arriba de `src/systems/mira-borde.js` (`COLOR`, `MARGEN`, `THICK_PX`, `MAX_DIST`).

## Chat de voz por proximidad y menú de Esc

- **Esc** abre el menú (en el celular, el botón ⚙️). Si hay otra cosa abierta (una charla, la mochila, el chat), Esc cierra esa cosa primero.
- En **Chat de voz** elegís tu micrófono: *Apagado*, *Apretar para hablar* (mantener la **V** o el botón 🎙️) o *Micrófono abierto* (🎙️ silencia). También se puede dejar de escuchar a los demás y cambiar el volumen. Se recuerda en el navegador.
- Se escucha a los jugadores de la misma escena que estén a menos de **15 m**: al volumen completo hasta 3 m y cada vez más bajo hasta 15 m, del lado donde está cada uno. Arriba del que habla aparece 🔊.
- El audio va directo entre navegadores (WebRTC); las señales para armar cada llamada viajan por el canal `voz` del multijugador. Código: `src/systems/voz.js` y `src/ui/menu.js`. Para revisar desde la consola: `corondaVoz.debug()`.
- En algunas redes (datos móviles, redes de facultad) la conexión directa no se arma. Para eso hace falta un servidor de relevo (TURN): se agrega en `ICE_SERVERS` de `voz.js`.

## Buzones

Cada casa tiene un buzón: un objeto (malla o Empty) llamado `buzon` dentro del `.glb` de la casa (si la casa no trae uno, se pone `assets/models/objects/buzon.glb` al frente). El juego lo renombra `lote_<número>_buzon` y ahí Claude deja la nota de los pedidos listos (ver *La Carpintería*).

## Studio: volar y energía infinita

Solo en `dev.html` (la vista previa del Studio), con el personaje (tecla **C** alterna con la cámara libre):

- **F:** flotar libremente. Sin gravedad: **Espacio** sube, **X** baja, **Shift** va más rápido. Las paredes siguen chocando. Apretá F otra vez y el personaje cae al suelo.
- **T:** energía infinita (talar y correr no gastan; la barra ⚡ muestra ∞). Vale también con la cámara libre.
- Desde el Studio: `iframe.contentWindow.coronda.setFlying(true)` y `.setInfiniteStamina(true)`.
- Con servidor propio, el servidor sigue validando la energía al talar. Código: `src/actors/player.js` (`setFlying`) y `src/systems/bosque.js` (`infinita`).

## Studio: Assets

Pestaña **📦 Assets**: todos los archivos del juego **ordenados por tipo** (Mundos, Objetos, Muebles, Interiores, Texturas, Cielos, Íconos, Música, Sonidos y los `.blend`). Cada uno muestra su **nombre de archivo** (ej. `tienda.glb`) y su **ubicación** (`assets/models/objects/`); el botón **📂** abre la carpeta del archivo en el Explorador con el archivo marcado. Con un clic se ve el tamaño, la fecha, en qué archivos de `data/` se usa (clic para abrirlos), *Copiar ruta* e *Ir a la ubicación*.

- **Carpetas:** *+ Carpeta* crea una; **arrastrá** cualquier asset adentro (drag and drop). ✎ renombra, ✕ la borra (los assets vuelven a su tipo). Arrastrar un asset afuera de la carpeta (a cualquier tipo) o *Sacar de la carpeta* lo devuelve.
- Las carpetas son del Studio (`studio/carpetas-assets.json`): **no mueven el archivo**, así el juego y Blender lo siguen encontrando donde está.
- Código: `studio/assets-panel.js` (y `/__api/assets`, `/__api/revelar` en `studio/server.js`).

## Studio: Diseñador de HUD

Pestaña **🎨 HUD**: cambia el HUD estilo WoW de `index.html` y lo muestra al toque en la vista previa (`dev.html` tiene el mismo HUD sin necesitar el servidor). Se guarda solo en `data/tables/hud.json`.

- **🎨 Paleta de toda la UI:** una sola paleta para todo el juego: HUD, botones, avisos (*E Hablar*, *E Entrar*…), mensajes y alertas, chat, mochila, menú de Esc, nivel, jugadores, perfil e intercambios, cofre, tienda (ventana de compra), lotes y casa, menú de inicio, panel de gestión y la **caja de diálogo**. Colores: fondo (degradé), marcos (y sus tonos claro y oscuro), texto, texto secundario, nombres y títulos, opciones y botón principal, bien / error, barra de energía y de experiencia. Botones para arrancar de una paleta lista (**Azul y dorado**, **Marrón y dorado (WoW)**, **Verde bosque**, **Noche y plata**). ↺ vuelve al color de siempre. Cómo funciona: `src/ui/hud-tema.js` pone la paleta en variables CSS (`--ui-…`, ver `css/tema.css`) que usan todos los `.css`; la caja de diálogo la toma si `data/tables/dialogo.json` > `usar_paleta` es `true` (casilla en la pestaña 💬 Diálogos).
- **✎ Editar textos:** con el botón prendido, hacés clic en cualquier texto del HUD en la vista previa (nombres, botones, avisos, ventanas, mensajes), lo escribís de nuevo y **Enter** lo guarda (Esc cancela). Vale para ese texto en todo el juego, también donde aparece después. Se guarda en `data/tables/textos.json` ("original": "nuevo"); abajo del botón está la lista de los cambiados, con ↺ para volver al original. Coincide letra por letra: un texto con partes que cambian (un nombre o un número) se cambia tal cual se ve. Los diálogos de los NPC se editan en sus archivos (`data/dialogues`).
- **▢ Bordes de toda la UI:** redondeo de las esquinas y grosor del marco (px) de ventanas, botones, avisos, casilleros de la mochila, barras y mensajes (`hud.json` > `bordes`). La caja de diálogo tiene los suyos en la pestaña 💬 Diálogos.
- **📍 Nombre del lugar:** va siempre pegado al minimapa, alrededor del círculo, y lo sigue si movés o agrandás el minimapa. Se elige el ángulo (0° arriba, 90° derecha, 180° abajo, 270° izquierda, con botones rápidos), la separación del borde y el tamaño de la letra, o esconderlo (`hud.json` > `zona`).
- **🛠 Modo construcción (casa):** **Probar en la vista previa** entra a una casa (jugando solo, adquiere un lote de prueba) y abre el modo construcción. Colores: los de la paleta de toda la UI o propios (fondo, marcos, texto, títulos, botón elegido); bordes: los de toda la UI o propios (redondeo y grosor); tamaño de los objetos, ancho de la barra de objetos y letra de las opciones (`hud.json` > `construccion`). Posición y tamaño de cada barra: *Partes del HUD* > Construcción.
- **▦ Barra de botones:** la barra de abajo tiene 3 casilleros al centro y 1 separado a cada lado. En cada uno elegís qué va: 🎒 Mochila, ⭐ Nivel, 👥 Jugadores, 👤 Perfil, 🎙️ Voz, ⚙️ Menú o vacío; si elegís uno que ya estaba en otro casillero, se cambian de lugar. Cada casillero tiene su **tecla**: tocá el botón ⌨ al lado y apretá la que quieras (un número, una letra o F1…F12; Esc cancela). Si otro casillero la tenía, se intercambian, y si la tecla ya la usa el juego (W, E, M…) te avisa. Por defecto: 1 a 3 al centro, 4 el de la izquierda, 5 el de la derecha (`barra.teclas`). Un botón que no está en ningún casillero no se ve (`hud.json` > `barra`).
- **Letra y tamaño:** la fuente de los títulos (Cinzel, MedievalSharp, Press Start 2P…) y el tamaño de todo el HUD.
- **Partes del HUD:** marco del jugador, menú de botones, minimapa, reloj, chat, barra de acciones, barra de experiencia, avisos y mensajes: para cada una, visible o no, mover (px) y tamaño. **✥ Mover arrastrando** te deja agarrar cada parte con el mouse en la vista previa.
- **Íconos del menú:** mochila, nivel, jugadores, perfil, voz y menú: un emoji o una imagen de `assets/icons/`.
- Código: `src/ui/hud-tema.js` (lo aplica el juego al arrancar) y `studio/hud-panel.js`.

## Studio: Controles

Pestaña **⌨ Controles** (`data/tables/controles.json`, código en `src/core/controles.js`): qué tecla hace cada cosa. Tocás el botón de la acción y apretás la tecla nueva (Esc cancela); se ve al toque en la vista previa y avisa si dos acciones quedan con la misma tecla. ↺ vuelve a la de siempre.

- **Moverse:** adelante, atrás, izquierda, derecha, correr, centrar la cámara.
- **Acciones:** interactuar (F: hablar, entrar, talar, cofre, nota, lote) y administrar tu lote.
- **Ventanas:** mapa grande, mochila, nivel, lista de jugadores, hablar por voz.
- **Casa:** modo construcción, vista cenital, grilla, girar el objeto.
- **Estudio:** volar, subir y bajar.
- Fijas: Esc (cerrar), Enter (chat) y las de depuración del estudio (I, K, P, R, L, C, T). Las de la barra de botones (1 a 5) se cambian en 🎨 HUD.

**Ocultar el editor de código:** botón **⇤ Ocultar editor** arriba de la vista previa (o **Ctrl+E**): el panel y el juego ocupan todo el ancho. Se recuerda.

## Casa: modo construcción

Adentro de tu casa, **🛠 Diseñar** (o **B**) pasa al **modo construcción**, tipo *Los Sims*: el HUD de siempre se esconde, **arriba** quedan las opciones (🗺 **Vista cenital** con **V**, ▦ **Grilla** con **G**, y mientras llevás algo: girar, quitar, cancelar; sin carteles de ayuda) y **abajo** los objetos de tu mochila **ordenados por categoría** (pestañas: Todo, Mesas, Asientos, Dormitorio, Guardado, Decoración, Pósters, Otros; la categoría de cada mueble está en `data/muebles.json` > `categoria` y se cambia en el Studio > Carpintería). **✓ Listo** (o **B**) vuelve al juego. Adentro de una casa no hay minimapa (vuelve al salir).

- **En la vista cenital** se **arrastra y suelta**: apretá un objeto de abajo, llevalo hasta el cuarto y soltalo; para mover uno puesto, agarralo y arrastralo. Soltarlo sobre la barra de abajo lo cancela. Un clic sin arrastrar lo agarra y lo seguís llevando con el mouse hasta el próximo clic.
- **Sin la vista cenital**, como antes: elegís un objeto y lo llevás caminando.
- Todo lo de la casa usa la **paleta y los bordes de toda la UI** (Studio > HUD), y en *Partes del HUD* se pueden mover y agrandar: la barra de la casa, la música, las opciones y los objetos del modo construcción.

## Studio: pestaña Jugador

Pestaña **🧍‍♂️ Jugador** (`data/tables/jugador.json`, código en `src/systems/jugador.js`; la lee también el servidor):

- **⚡ Stamina** (por ahora la única skill): **valor base** = energía máxima con la que arranca cada jugador (después se le suma la aptitud *Energía* de los niveles; 0 = sin límite), cuánto gasta correr por segundo y cuánto recupera quieto o caminando. Cada hachazo gasta 1. Antes estaba en `bosque.json`.
- **⌨ Tecla para interactuar:** **F** por defecto (hablar, entrar por las puertas, talar, abrir el cofre, leer la nota, adquirir un lote…; los avisos muestran la tecla elegida). Se cambia en la pestaña ⌨ Controles. En el estudio, volar pasó a la **E**.
- **🤝 Interacción:** **solo de frente** = solo podés hablar con un NPC (aparece *E Hablar*) o tocar a otro jugador (su menú) si tu personaje lo está mirando; **ancho del frente** en grados (100 = 50° a cada lado). Con la cámara libre del estudio no se pide.

## Studio: pestañas del juego

En el Coronda Studio, las pestañas **📡 En vivo · 🕒 Tiempo · 🌲 Bosque · ⭐ Niveles · 🪚 Carpintería · 🏡 Lotes** (antes todo junto en *Mundo*):

- **En vivo:** hora del juego y momento del día, si la tienda está abierta, qué está haciendo Claude (y con quién habla) y el stock del taller (listos sin retirar, fabricándose, en fila, slots libres).
- **Pedidos:** tabla en tiempo real (slot, jugador, mueble, progreso con hora de fin, nota dejada) con ✕ para sacar uno.
- **Configuración** (se aplica al toque en la vista previa y se guarda en su JSON): día/noche y horario de la tienda (`tiempo.json`, con botones para saltar a una hora), talar (`bosque.json`), Carpintería (`tienda.json`) y precio/tiempo de cada mueble (`muebles.json`).
- **Mochila de la vista previa:** lo que tenés, **+10 madera** y **Vaciar** para probar.

La vista en vivo necesita `dev.html` en la vista previa. Código: `studio/mundo-panel.js` (cada pestaña muestra su grupo con `mostrar()`).
