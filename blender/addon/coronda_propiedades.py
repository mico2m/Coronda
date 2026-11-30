"""
Coronda · Propiedades
Todas las Custom Properties de Coronda con botones y listas, para no escribirlas a mano.

Instalar: Edit > Preferences > Add-ons > (flechita ⌄) Install from Disk… > este archivo.
Usar:     vista 3D > N > pestaña "Coronda" > "Propiedades de Coronda"
          (también en Properties > Object, abajo de todo).

El catálogo de propiedades NO está acá adentro: se lee de blender/addon/coronda_propiedades.json del proyecto
(se busca solo subiendo desde la carpeta del .blend; si no lo encuentra, elegí la carpeta de Coronda en las
preferencias del addon). Si el juego suma una propiedad nueva, se agrega a ese JSON y aparece acá sin reinstalar.

Las listas (diálogos, rutas, objetos, escenas, spawns, animaciones) salen del proyecto y del .blend abierto.
Los valores se guardan como Custom Properties normales: exportá el .glb con Include > Custom Properties.
"""

bl_info = {
    "name": "Coronda · Propiedades",
    "author": "Coronda",
    "version": (1, 0, 0),
    "blender": (3, 6, 0),
    "location": "Vista 3D > N > Coronda  ·  Properties > Object",
    "description": "Agrega y edita las Custom Properties de Coronda con listas de valores",
    "category": "Object",
}

import json
import os
import re
import struct
import time

import bpy
from bpy.props import BoolProperty, EnumProperty, StringProperty

CATALOGO_REL = os.path.join("blender", "addon", "coronda_propiedades.json")
MARCA_PROYECTO = os.path.join("data", "tables", "scenes.json")

# ---------------------------------------------------------------------------------------------------------------------
# Proyecto y catálogo
# ---------------------------------------------------------------------------------------------------------------------
_cache = {"root": None, "root_t": 0.0, "root_from": None, "cat": None, "cat_mtime": None, "cat_err": ""}


def _prefs():
    try:
        return bpy.context.preferences.addons[__name__].preferences
    except (KeyError, AttributeError):
        return None


def proyecto():
    """Carpeta de Coronda: la de las preferencias o, si no, subiendo desde el .blend hasta encontrar data/tables/scenes.json."""
    p = _prefs()
    manual = bpy.path.abspath(p.carpeta) if p and p.carpeta else ""
    desde = manual or bpy.data.filepath
    if _cache["root_from"] == desde and time.time() - _cache["root_t"] < 3:
        return _cache["root"]
    root = None
    if manual and os.path.isfile(os.path.join(manual, MARCA_PROYECTO)):
        root = os.path.normpath(manual)
    elif bpy.data.filepath:
        d = os.path.dirname(bpy.data.filepath)
        for _ in range(8):
            if os.path.isfile(os.path.join(d, MARCA_PROYECTO)):
                root = d
                break
            up = os.path.dirname(d)
            if up == d:
                break
            d = up
    _cache.update(root=root, root_t=time.time(), root_from=desde)
    return root


def catalogo():
    """El JSON del catálogo (se vuelve a leer si cambió). Devuelve None si no se encuentra."""
    root = proyecto()
    path = os.path.join(root, CATALOGO_REL) if root else None
    if not path or not os.path.isfile(path):
        _cache.update(cat=None, cat_err="No encuentro la carpeta de Coronda.")
        return None
    mt = os.path.getmtime(path)
    if _cache["cat"] is not None and _cache["cat_mtime"] == (path, mt):
        return _cache["cat"]
    try:
        with open(path, encoding="utf-8") as f:
            cat = json.load(f)
        _cache.update(cat=cat, cat_mtime=(path, mt), cat_err="")
    except (OSError, ValueError) as e:
        _cache.update(cat=None, cat_err=f"El catálogo tiene un error: {e}")
    return _cache["cat"]


def definiciones():
    """{clave: (categoría, propiedad)} de todo el catálogo."""
    cat = catalogo() or {}
    out = {}
    for c in cat.get("categorias", []):
        for p in c.get("propiedades", []):
            out[p["clave"]] = (c, p)
    return out


# ---------------------------------------------------------------------------------------------------------------------
# Listas de valores (del proyecto y del .blend)
# ---------------------------------------------------------------------------------------------------------------------
def _archivos(rel, ext):
    root = proyecto()
    if not root:
        return []
    d = os.path.join(root, rel)
    try:
        return sorted(os.path.splitext(n)[0] for n in os.listdir(d) if n.lower().endswith(ext))
    except OSError:
        return []


_glb_cache = {}


def glb_json(path):
    """Solo la cabecera JSON de un .glb (nombres de nodos, animaciones, extras). Rápido: no lee el modelo."""
    try:
        mt = os.path.getmtime(path)
    except OSError:
        return None
    hit = _glb_cache.get(path)
    if hit and hit[0] == mt:
        return hit[1]
    data = None
    try:
        with open(path, "rb") as f:
            head = f.read(20)
            if len(head) == 20 and head[:4] == b"glTF" and head[16:20] == b"JSON":
                n = struct.unpack("<I", head[12:16])[0]
                if 0 < n < 16 * 1024 * 1024:
                    data = json.loads(f.read(n).decode("utf-8"))
    except (OSError, ValueError):
        data = None
    _glb_cache[path] = (mt, data)
    return data


def escenas():
    """[(id, [modelos .glb de sus salas])] de data/tables/scenes.json."""
    root = proyecto()
    if not root:
        return []
    try:
        with open(os.path.join(root, MARCA_PROYECTO), encoding="utf-8") as f:
            tabla = json.load(f)
    except (OSError, ValueError):
        return []
    out = []
    for sid, ent in tabla.items():
        if not isinstance(ent, dict):
            continue
        rooms = []
        try:
            with open(os.path.join(root, ent.get("file", "")), encoding="utf-8") as f:
                esc = json.load(f)
            sid = esc.get("id", sid)
            rooms = [r.get("model") for r in esc.get("rooms", []) if isinstance(r, dict) and r.get("model")]
        except (OSError, ValueError):
            pass
        out.append((sid, rooms))
    return out


SPAWN_RE = re.compile(r"^(?:empty_)?spawn(?:[_.](.+))?$")


def _spawn_de(nombre, extras):
    v = (extras or {}).get("spawn")
    if v not in (None, 0, False, ""):
        s = str(v).strip()
        if s and not re.match(r"^(?:[\d.]+|true)$", s, re.I):
            return s if s.startswith("spawn") else "spawn_" + s
        return "spawn"
    m = SPAWN_RE.match(nombre or "")
    if not m:
        return None
    return "spawn_" + m.group(1) if m.group(1) else "spawn"


def destinos():
    """Spawns de este .blend + cada escena (y sus spawns, leídos de los .glb)."""
    out = []
    vistos = set()

    def add(v, txt):
        if v not in vistos:
            vistos.add(v)
            out.append((v, txt))

    for o in bpy.data.objects:
        s = _spawn_de(o.name, {"spawn": o.get("spawn")} if "spawn" in o.keys() else None)
        if s:
            add(s, f"{s}  (esta escena)")
    root = proyecto()
    for sid, rooms in escenas():
        add(sid, f"{sid}  (otra escena, su spawn normal)")
        add(f"{sid}:spawn", f"{sid}:spawn  (spawn base)")
        for rel in rooms:
            g = glb_json(os.path.join(root, rel)) if root else None
            for n in (g or {}).get("nodes", []):
                s = _spawn_de(n.get("name", "").replace(".", ""), n.get("extras"))
                if s and s != "spawn":
                    add(f"{sid}:{s}", f"{sid}:{s}")
    return out


def clips(obj):
    """Animaciones: las del .glb del modelo del NPC (npc_modelo o el nombre del Empty) y las acciones de este .blend."""
    out, vistos = [], set()
    root = proyecto()
    if root and obj is not None:
        base = str(obj.get("npc_modelo") or "").strip()
        if not base:
            m = re.match(r"^npc_(.+?)(?:\.\d+)?$", obj.name, re.I)
            base = m.group(1) if m else ""
        cands = []
        if base:
            cands = [base] if base.lower().endswith(".glb") or "/" in base else [
                f"assets/models/objects/{base}.glb", f"assets/models/objects/npc_{base}.glb"]
        for rel in cands:
            g = glb_json(os.path.join(root, rel))
            if g:
                for a in g.get("animations", []):
                    n = a.get("name")
                    if n and n not in vistos:
                        vistos.add(n)
                        out.append((n, f"{n}  ({os.path.basename(rel)})"))
                break
    for a in bpy.data.actions:
        if a.name not in vistos:
            vistos.add(a.name)
            out.append((a.name, f"{a.name}  (acción de este .blend)"))
    return out


def opciones_de(prop, obj):
    """[(valor, texto)] para la propiedad, o [] si es de texto libre."""
    t = prop.get("tipo")
    if t == "opciones":
        return [(str(v), str(txt)) for v, txt in prop.get("valores", [])]
    if t == "si_no":
        return [("1", "Sí"), ("0", "No")]
    if t == "dialogo":
        return [(n, n) for n in _archivos(os.path.join("data", "dialogues"), ".json")]
    if t == "ruta":
        return [(n, n) for n in _archivos(os.path.join("data", "routes"), ".json")]
    if t in ("objeto", "modelo_npc"):
        return [(n, n) for n in _archivos(os.path.join("assets", "models", "objects"), ".glb")]
    if t == "foto":
        rel = os.path.join("assets", "npc_fotos")
        root = proyecto()
        try:
            nombres = sorted(n for n in os.listdir(os.path.join(root, rel)) if n.lower().endswith((".png", ".jpg", ".jpeg", ".webp"))) if root else []
        except OSError:
            nombres = []
        return [(f"assets/npc_fotos/{n}", n) for n in nombres]
    if t == "destino":
        return destinos()
    if t == "clip":
        return clips(obj)
    return []


# ---------------------------------------------------------------------------------------------------------------------
# Leer y escribir valores
# ---------------------------------------------------------------------------------------------------------------------
def convertir(prop, valor):
    """El valor con el tipo que espera el juego (número, 0/1 o texto)."""
    t = prop.get("tipo")
    if t in ("si_no", "entero"):
        try:
            return int(float(valor))
        except (TypeError, ValueError):
            return 0
    if t == "numero":
        try:
            return float(valor)
        except (TypeError, ValueError):
            return float(prop.get("defecto") or 0)
    s = "" if valor is None else str(valor)
    if t == "opciones" and re.fullmatch(r"-?\d+", s):
        return int(s)  # "1" / "0" se guardan como número (lo que entiende colision = 1)
    return s


def valor_inicial(prop):
    d = prop.get("defecto")
    if d is None:
        t = prop.get("tipo")
        d = 0 if t in ("numero", "entero") else (1 if t == "si_no" else "")
        if t == "opciones" and prop.get("valores"):
            d = prop["valores"][0][0]
    return convertir(prop, d)


def poner(obj, prop, valor):
    clave = prop["clave"]
    obj[clave] = convertir(prop, valor)
    try:  # descripción (tooltip) y límites en el campo de Blender
        ui = obj.id_properties_ui(clave)
        kw = {"description": prop.get("ayuda", prop.get("nombre", ""))}
        if prop.get("tipo") in ("numero", "entero", "si_no") and isinstance(obj[clave], (int, float)):
            if prop.get("tipo") == "si_no":
                kw.update(min=0, max=1)
            elif "min" in prop:
                kw["min"] = prop["min"]
        ui.update(**kw)
    except (TypeError, AttributeError):
        pass


def objetivos(context):
    """El objeto activo y, si está tildado, también el resto de los seleccionados."""
    act = context.active_object
    if act is None:
        return []
    if context.window_manager.coronda_todos:
        sel = [o for o in context.selected_objects if o != act]
        return [act] + sel
    return [act]


# Propiedades que pone Blender o algún addon y no son de Coronda
AJENAS = re.compile(r"^(?:_RNA_UI|cycles.*|ant_landscape.*|rigify.*|MhxRig.*|glTF2ExportSettings|io_import_.*)$")


def extra_ajena(k):
    return bool(AJENAS.match(k))


# ---------------------------------------------------------------------------------------------------------------------
# Operadores
# ---------------------------------------------------------------------------------------------------------------------
_items_vivos = []  # Blender necesita que las listas de un EnumProperty dinámico sigan vivas


def _items_valor(self, context):
    defs = definiciones()
    par = defs.get(self.clave)
    obj = context.active_object
    items = opciones_de(par[1], obj) if par else []
    res = [(str(v)[:63], txt, str(v)) for v, txt in items] or [("__nada__", "(no hay opciones)", "")]
    _items_vivos[:] = res
    return res


class COR_OT_agregar(bpy.types.Operator):
    """Agregar esta propiedad (con su valor por defecto)"""
    bl_idname = "coronda.agregar"
    bl_label = "Agregar propiedad"
    bl_options = {"REGISTER", "UNDO"}
    clave: StringProperty()

    @classmethod
    def description(cls, context, props):
        par = definiciones().get(props.clave)
        return (par[1].get("ayuda") or par[1].get("nombre")) if par else props.clave

    def execute(self, context):
        par = definiciones().get(self.clave)
        if not par:
            self.report({"ERROR"}, f"{self.clave} no está en el catálogo")
            return {"CANCELLED"}
        prop = par[1]
        obs = objetivos(context)
        for o in obs:
            if self.clave not in o.keys():
                poner(o, prop, valor_inicial(prop))
        # si tiene una lista de valores, se abre para elegir
        if opciones_de(prop, context.active_object) and prop.get("tipo") not in ("si_no", "numero", "entero"):
            bpy.ops.coronda.elegir("INVOKE_DEFAULT", clave=self.clave)
        _redibujar(context)
        return {"FINISHED"}


class COR_OT_elegir(bpy.types.Operator):
    """Elegir un valor de la lista"""
    bl_idname = "coronda.elegir"
    bl_label = "Elegir valor"
    bl_options = {"REGISTER", "UNDO"}
    bl_property = "valor"
    clave: StringProperty()
    valor: EnumProperty(items=_items_valor)

    def invoke(self, context, event):
        context.window_manager.invoke_search_popup(self)
        return {"RUNNING_MODAL"}

    def execute(self, context):
        if self.valor == "__nada__":
            return {"CANCELLED"}
        par = definiciones().get(self.clave)
        if not par:
            return {"CANCELLED"}
        # el identificador puede estar recortado: el valor completo va en la descripción del item
        completo = next((it[2] for it in _items_vivos if it[0] == self.valor), self.valor)
        for o in objetivos(context):
            poner(o, par[1], completo)
        _redibujar(context)
        return {"FINISHED"}


class COR_OT_quitar(bpy.types.Operator):
    """Quitar esta propiedad"""
    bl_idname = "coronda.quitar"
    bl_label = "Quitar propiedad"
    bl_options = {"REGISTER", "UNDO"}
    clave: StringProperty()

    def execute(self, context):
        for o in objetivos(context):
            if self.clave in o.keys():
                del o[self.clave]
        _redibujar(context)
        return {"FINISHED"}


DUP_RE = re.compile(r"^(.+)\.\d{3}$")


class COR_OT_limpiar(bpy.types.Operator):
    """Arregla las propiedades repetidas que Blender deja al duplicar o pegar (colision_forma.001 → colision_forma)"""
    bl_idname = "coronda.limpiar"
    bl_label = "Arreglar propiedades repetidas"
    bl_options = {"REGISTER", "UNDO"}
    todas: BoolProperty(name="En todos los objetos del archivo", default=False)

    def execute(self, context):
        obs = bpy.data.objects if self.todas else objetivos(context)
        n = 0
        for o in obs:
            for k in list(o.keys()):
                m = DUP_RE.match(k)
                if not m:
                    continue
                base = m.group(1)
                if base not in o.keys():
                    o[base] = o[k]
                del o[k]
                n += 1
        self.report({"INFO"}, f"Arregladas {n} propiedades repetidas")
        _redibujar(context)
        return {"FINISHED"}


def _items_nombres(self, context):
    cat = catalogo() or {}
    res = []
    for g in cat.get("nombres", {}).get("grupos", []):
        for v, txt in g.get("items", []):
            res.append((v, f"{v}   ·  {txt}", g.get("nombre", "")))
    _items_vivos[:] = res or [("__nada__", "(sin catálogo)", "")]
    return _items_vivos


class COR_OT_renombrar(bpy.types.Operator):
    """Ponerle al objeto uno de los nombres especiales que reconoce el juego (col_, spawn_, npc_, lote_…)"""
    bl_idname = "coronda.renombrar"
    bl_label = "Renombrar como…"
    bl_options = {"REGISTER", "UNDO"}
    bl_property = "nombre"
    nombre: EnumProperty(items=_items_nombres)

    def invoke(self, context, event):
        context.window_manager.invoke_search_popup(self)
        return {"RUNNING_MODAL"}

    def execute(self, context):
        if self.nombre == "__nada__" or context.active_object is None:
            return {"CANCELLED"}
        if self.nombre.endswith("_") or self.nombre.startswith("_"):
            bpy.ops.coronda.renombrar_resto("INVOKE_DEFAULT", patron=self.nombre)
        else:
            context.active_object.name = self.nombre
        return {"FINISHED"}


class COR_OT_renombrar_resto(bpy.types.Operator):
    """Completar el nombre"""
    bl_idname = "coronda.renombrar_resto"
    bl_label = "Completar el nombre"
    bl_options = {"REGISTER", "UNDO"}
    patron: StringProperty()
    resto: StringProperty(name="Nombre")

    def invoke(self, context, event):
        o = context.active_object
        # sugerencia: el nombre actual sin el prefijo/sufijo
        base = re.sub(r"^(?:col|spawn|npc|lote|puerta|tp|ruta|arbol|slot|cielo)_", "", o.name) if o else ""
        self.resto = base.replace("_tocon", "")
        return context.window_manager.invoke_props_dialog(self)

    def draw(self, context):
        lay = self.layout
        if self.patron:
            lay.label(text=f"{self.patron}…" if self.patron.endswith("_") else f"…{self.patron}")
        lay.prop(self, "resto")

    def execute(self, context):
        r = re.sub(r"\s+", "_", self.resto.strip())
        if not r or context.active_object is None:
            return {"CANCELLED"}
        context.active_object.name = self.patron + r if (self.patron.endswith("_") or not self.patron) else r + self.patron
        return {"FINISHED"}


PLANTILLAS = {
    "col_caja": ("col_pared", "CUBE", {}, "Colisión caja (Empty col_)"),
    "col_cilindro": ("col_poste", "CIRCLE", {"colision_forma": "cilindro"}, "Colisión cilindro (Empty col_)"),
    "spawn": ("spawn_nuevo", "SINGLE_ARROW", {}, "Spawn"),
    "teleport": ("tp_nuevo", "CUBE", {"teleport": "spawn"}, "Zona de teleport"),
    "puerta": ("puerta_nueva", "CUBE", {"puerta": "", "puerta_modo": "E"}, "Puerta / cartel (con E)"),
    "npc": ("npc_nuevo", "SINGLE_ARROW", {"npc_nombre": "Nuevo"}, "NPC"),
    "lote": ("lote_99", "CUBE", {}, "Lote"),
    "objeto": ("objeto_nuevo", "ARROWS", {"objeto": ""}, "Objeto reutilizable"),
}


class COR_OT_plantilla(bpy.types.Operator):
    """Crear un Empty listo para usar, en el cursor 3D"""
    bl_idname = "coronda.plantilla"
    bl_label = "Crear desde plantilla"
    bl_options = {"REGISTER", "UNDO"}
    tipo: EnumProperty(items=[(k, v[3], "") for k, v in PLANTILLAS.items()])

    def execute(self, context):
        nombre, display, props, _ = PLANTILLAS[self.tipo]
        e = bpy.data.objects.new(nombre, None)
        e.empty_display_type = display
        e.empty_display_size = 1
        e.location = context.scene.cursor.location
        (context.collection or context.scene.collection).objects.link(e)
        defs = definiciones()
        for k, v in props.items():
            if k in defs:
                poner(e, defs[k][1], v)
            else:
                e[k] = v
        for o in context.selected_objects:
            o.select_set(False)
        e.select_set(True)
        context.view_layer.objects.active = e
        if self.tipo == "objeto":
            bpy.ops.coronda.elegir("INVOKE_DEFAULT", clave="objeto")
        else:
            bpy.ops.coronda.renombrar_resto("INVOKE_DEFAULT", patron={"col_caja": "col_", "col_cilindro": "col_", "spawn": "spawn_",
                                                                       "npc": "npc_", "lote": "lote_", "teleport": "tp_", "puerta": "puerta_"}[self.tipo])
        return {"FINISHED"}


class COR_OT_luz_point(bpy.types.Operator):
    """Convierte las luces seleccionadas (Area o Sun) en Point, que es lo que se exporta al .glb"""
    bl_idname = "coronda.luz_point"
    bl_label = "Convertir en Point"
    bl_options = {"REGISTER", "UNDO"}

    def execute(self, context):
        n = 0
        for o in objetivos(context):
            if o.type == "LIGHT" and o.data.type not in ("POINT", "SPOT"):
                o.data.type = "POINT"
                n += 1
        self.report({"INFO"}, f"{n} luces convertidas en Point")
        _redibujar(context)
        return {"FINISHED"}


class COR_OT_plegar(bpy.types.Operator):
    """Mostrar u ocultar esta categoría"""
    bl_idname = "coronda.plegar"
    bl_label = "Mostrar/ocultar"
    cat: StringProperty()

    def execute(self, context):
        wm = context.window_manager
        abiertas = set(filter(None, wm.coronda_abiertas.split(",")))
        abiertas ^= {self.cat}
        wm.coronda_abiertas = ",".join(sorted(abiertas))
        return {"FINISHED"}


class COR_OT_recargar(bpy.types.Operator):
    """Volver a leer el catálogo y las listas del proyecto"""
    bl_idname = "coronda.recargar"
    bl_label = "Recargar catálogo"

    def execute(self, context):
        _cache.update(root=None, root_t=0.0, root_from=None, cat=None, cat_mtime=None)
        _glb_cache.clear()
        catalogo()
        _redibujar(context)
        return {"FINISHED"}


def _redibujar(context):
    for w in context.window_manager.windows:
        for a in w.screen.areas:
            if a.type in ("VIEW_3D", "PROPERTIES"):
                a.tag_redraw()


# ---------------------------------------------------------------------------------------------------------------------
# Panel
# ---------------------------------------------------------------------------------------------------------------------
def dibujar(layout, context):
    obj = context.active_object
    cat = catalogo()
    root = proyecto()
    if cat is None:
        col = layout.column()
        col.alert = True
        col.label(text=_cache["cat_err"] or "No encuentro el catálogo.", icon="ERROR")
        col.alert = False
        col.label(text="Guardá el .blend dentro de la carpeta de Coronda")
        col.label(text="o elegí la carpeta en las preferencias del addon.")
        col.operator("coronda.recargar", icon="FILE_REFRESH")
        return
    if obj is None:
        layout.label(text="Seleccioná un objeto.", icon="INFO")
        _dibujar_plantillas(layout)
        return

    wm = context.window_manager
    head = layout.row(align=True)
    head.label(text=obj.name, icon="EMPTY_DATA" if obj.type == "EMPTY" else "LIGHT" if obj.type == "LIGHT" else "OBJECT_DATA")
    head.operator("coronda.renombrar", text="", icon="SORTALPHA")
    head.operator("coronda.recargar", text="", icon="FILE_REFRESH")
    if obj.type == "MESH" and re.match(r"^(?:col|colision)_", obj.name, re.I) and any(s.material for s in obj.material_slots):
        av = layout.box().column(align=True)
        av.alert = True
        av.label(text="Los col_… NO se ven en el juego (son colisión invisible).", icon="ERROR")
        av.alert = False
        av.label(text="Si querés que se vea y choque: sacale el col_ al nombre")
        av.label(text="y dejale la propiedad colision.")
        quitar = av.operator("coronda.renombrar_resto", text="Sacarle el col_ al nombre", icon="SORTALPHA")
        quitar.patron = ""
    if obj.type == "LIGHT" and obj.data.type not in ("POINT", "SPOT"):
        av = layout.box().column(align=True)
        av.alert = True
        av.label(text=f"Las luces {obj.data.type.title()} NO se exportan al .glb.", icon="ERROR")
        av.alert = False
        av.label(text="Coronda usa Point (farol, lámpara) o Spot (foco).")
        av.operator("coronda.luz_point", text="Convertir en Point", icon="LIGHT_POINT")
    n_sel = len(context.selected_objects)
    if n_sel > 1:
        layout.prop(wm, "coronda_todos", text=f"Aplicar a los {n_sel} seleccionados")

    defs = definiciones()
    claves = [k for k in obj.keys() if not extra_ajena(k)]
    propias = [k for k in claves if k in defs]
    otras = [k for k in claves if k not in defs]

    # ---- Lo que ya tiene ----
    box = layout.box()
    box.label(text="En este objeto", icon="PROPERTIES")
    if not propias:
        box.label(text="Ninguna propiedad de Coronda todavía.")
    for k in propias:
        c, p = defs[k]
        row = box.row(align=True)
        row.label(text=p.get("nombre", k), icon=c.get("icono", "DOT"))
        sub = row.row(align=True)
        sub.scale_x = 1.6
        sub.prop(obj, f'["{k}"]', text="")
        if p.get("tipo") not in ("numero", "entero", "texto"):
            row.operator("coronda.elegir", text="", icon="DOWNARROW_HLT").clave = k
        row.operator("coronda.quitar", text="", icon="X").clave = k
    dups = [k for k in otras if DUP_RE.match(k)]
    if otras:
        sub = box.column(align=True)
        sub.label(text="Otras (no son del juego):", icon="QUESTION")
        for k in otras:
            r = sub.row(align=True)
            r.alert = k in dups
            r.label(text=f"{k} = {obj[k]!s}"[:60])
            r.operator("coronda.quitar", text="", icon="X").clave = k
        if dups:
            sub.operator("coronda.limpiar", icon="BRUSH_DATA", text=f"Arreglar {len(dups)} repetidas (.001)")

    # ---- Agregar ----
    abiertas = set(filter(None, wm.coronda_abiertas.split(",")))
    layout.label(text="Agregar", icon="ADD")
    for c in cat.get("categorias", []):
        cb = layout.box()
        abierta = c["id"] in abiertas
        r = cb.row(align=True)
        op = r.operator("coronda.plegar", text=c.get("nombre", c["id"]), icon="DOWNARROW_HLT" if abierta else "RIGHTARROW", emboss=False)
        op.cat = c["id"]
        tiene = sum(1 for p in c.get("propiedades", []) if p["clave"] in obj.keys())
        if tiene:
            r.label(text=f"{tiene}", icon="CHECKMARK")
        if not abierta:
            continue
        if c.get("ayuda"):
            for linea in _partir(c["ayuda"], 46):
                cb.label(text=linea)
        grid = cb.column(align=True)
        for p in c.get("propiedades", []):
            rr = grid.row(align=True)
            ya = p["clave"] in obj.keys()
            rr.enabled = not ya
            rr.operator("coronda.agregar", text=("✓ " if ya else "+ ") + p.get("nombre", p["clave"]) + f"  ({p['clave']})").clave = p["clave"]

    _dibujar_plantillas(layout)
    foot = layout.column(align=True)
    foot.label(text="Exportá con Include > Custom Properties.", icon="EXPORT")
    if obj.type == "LIGHT":
        foot.label(text="Luces: tildá también Include > Punctual Lights.", icon="LIGHT")
    if root:
        foot.label(text=f"Proyecto: {os.path.basename(root)}", icon="FILE_FOLDER")


def _dibujar_plantillas(layout):
    box = layout.box()
    box.label(text="Crear un Empty en el cursor", icon="EMPTY_AXIS")
    grid = box.grid_flow(columns=2, align=True)
    for k, v in PLANTILLAS.items():
        grid.operator("coronda.plantilla", text=v[3]).tipo = k
    box.operator("coronda.limpiar", text="Arreglar repetidas (.001) en todo el archivo", icon="BRUSH_DATA").todas = True


def _partir(t, n):
    out, line = [], ""
    for w in t.split():
        if len(line) + len(w) + 1 > n:
            out.append(line)
            line = w
        else:
            line = f"{line} {w}".strip()
    if line:
        out.append(line)
    return out


class COR_PT_vista3d(bpy.types.Panel):
    bl_label = "Propiedades de Coronda"
    bl_idname = "COR_PT_propiedades_3d"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Coronda"

    def draw(self, context):
        dibujar(self.layout, context)


class COR_PT_objeto(bpy.types.Panel):
    bl_label = "Coronda"
    bl_idname = "COR_PT_propiedades_obj"
    bl_space_type = "PROPERTIES"
    bl_region_type = "WINDOW"
    bl_context = "object"
    bl_options = {"DEFAULT_CLOSED"}

    def draw(self, context):
        dibujar(self.layout, context)


class COR_Preferencias(bpy.types.AddonPreferences):
    bl_idname = __name__
    carpeta: StringProperty(name="Carpeta de Coronda", subtype="DIR_PATH",
                            description="Solo si el .blend está fuera de la carpeta del proyecto (ej. C:\\Users\\vos\\Documents\\GitHub\\Coronda)")

    def draw(self, context):
        self.layout.prop(self, "carpeta")
        r = proyecto()
        self.layout.label(text=f"Proyecto encontrado: {r}" if r else "Sin proyecto: guardá el .blend adentro de Coronda o elegí la carpeta.")


CLASES = (COR_Preferencias, COR_OT_agregar, COR_OT_elegir, COR_OT_quitar, COR_OT_limpiar, COR_OT_renombrar,
          COR_OT_renombrar_resto, COR_OT_plantilla, COR_OT_luz_point, COR_OT_plegar, COR_OT_recargar, COR_PT_vista3d, COR_PT_objeto)


def register():
    for c in CLASES:
        bpy.utils.register_class(c)
    bpy.types.WindowManager.coronda_todos = BoolProperty(name="Aplicar a todos los seleccionados", default=True)
    bpy.types.WindowManager.coronda_abiertas = StringProperty(default="")


def unregister():
    del bpy.types.WindowManager.coronda_abiertas
    del bpy.types.WindowManager.coronda_todos
    for c in reversed(CLASES):
        bpy.utils.unregister_class(c)


if __name__ == "__main__":
    register()
