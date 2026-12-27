"""Herramientas comunes para modelar los objetos del estilo Elegante con Blender (sin abrir su ventana).

Cada objeto tiene su guion en esta carpeta. Para rehacer uno, con Blender 5.2 o posterior:

    blender -b --factory-startup -P frontend/scripts/blender/taza.py -- <carpeta de salida> [vista.png]

Medidas en centímetros y Z hacia arriba, como en Blender. Al guardar se pasa a Y hacia arriba (glTF).
El archivo .glb es estándar (glTF 2.0 con KHR_mesh_quantization) y no lleva texturas dentro: van aparte, en webp,
porque la política de seguridad de la web no deja leer imágenes incrustadas.
"""
import json
import math
import os
import struct
import sys

import bpy
import numpy as np

TAU = math.tau


def argumentos():
    """Lo que viene después de «--»: carpeta de salida y, si se pide, la imagen de prueba."""
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    salida = os.path.abspath(a[0]) if a else os.getcwd()
    os.makedirs(salida, exist_ok=True)
    return salida, (os.path.abspath(a[1]) if len(a) > 1 else None)


def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.view_settings.view_transform = 'Khronos PBR Neutral'  # el mismo tono que usa la web (NeutralToneMapping)
    usar_grafica()


def usar_grafica():
    """Cycles en la tarjeta gráfica si la hay; si no, en el procesador. (OptiX pide un controlador de NVIDIA reciente: va CUDA.)"""
    p = bpy.context.preferences.addons['cycles'].preferences
    for tipo in ('CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try:
            p.compute_device_type = tipo
        except TypeError:
            continue
        p.get_devices()
        propios = [d for d in p.devices if d.type == tipo]
        if propios:
            for d in p.devices:
                d.use = d.type == tipo
            bpy.context.scene.cycles.device = 'GPU'
            return tipo
    bpy.context.scene.cycles.device = 'CPU'
    return 'CPU'


# ---------- Números ----------
def suave(a, b, v):
    t = np.clip((np.asarray(v, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mezcla(a, b, t):
    return a + (b - a) * t


def lineal(hexa):
    """#rrggbb a color lineal, como lo piden los materiales."""
    c = np.array([int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _azar(i, j, k, semilla):
    n = (np.asarray(i, np.int64) * 374761393 + np.asarray(j, np.int64) * 668265263 + np.asarray(k, np.int64) * 2147483647 + semilla * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / 0xFFFFFF


def ruido(p, semilla=0):
    """Ruido suave en 3D (0–1), repetible. p: (..., 3)."""
    p = np.asarray(p, float)
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    v = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                v = v + w * _azar(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, semilla)
    return v


def nubes(p, octavas=4, semilla=0, caida=0.5):
    """Ruido con detalle a varias escalas (0–1)."""
    p = np.asarray(p, float)
    v = a = 0.0
    peso = 1.0
    for o in range(octavas):
        v = v + peso * ruido(p * 2.0 ** o + 17.3 * o, semilla + o)
        a += peso
        peso *= caida
    return v / a


# ---------- Perfiles y curvas ----------
def bezier(p0, p1, p2, p3, n=16):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = (np.asarray(p, float) for p in (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3


def spline(puntos, n=64, cerrada=False):
    """Curva suave (Catmull-Rom centrípeta) que pasa por todos los puntos."""
    P = np.asarray(puntos, float)
    P = np.vstack([P[-1], P, P[0], P[1]]) if cerrada else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    tramos = len(P) - 3
    s = np.linspace(0, tramos, n, endpoint=not cerrada)
    i = np.minimum(s.astype(int), tramos - 1)
    u = (s - i)[:, None]
    a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    ka = np.linalg.norm(b - a, axis=1, keepdims=True) ** 0.5 + 1e-9
    kb = np.linalg.norm(c - b, axis=1, keepdims=True) ** 0.5 + 1e-9
    kc = np.linalg.norm(d - c, axis=1, keepdims=True) ** 0.5 + 1e-9
    m1 = (c - b) + kb * ((b - a) / ka - (c - a) / (ka + kb))
    m2 = (c - b) + kb * ((d - c) / kc - (d - b) / (kb + kc))
    return (2 * (b - c) + m1 + m2) * u ** 3 + (-3 * (b - c) - 2 * m1 - m2) * u ** 2 + m1 * u + b


def redondear(puntos, pasos=5):
    """Perfil de rectas con las esquinas redondeadas. Cada punto: (r, z) o (r, z, radio)."""
    P = [np.array(p[:2], float) for p in puntos]
    R = [p[2] if len(p) > 2 else 0 for p in puntos]
    out = []
    for i, (p, r) in enumerate(zip(P, R)):
        if not r or i in (0, len(P) - 1):
            out.append(p)
            continue
        a, b = P[i - 1] - p, P[i + 1] - p
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        a, b = a / la, b / lb
        ang = math.acos(max(-1, min(1, float(a @ b))))
        d = min(r / math.tan(ang / 2), la * 0.49, lb * 0.49)
        r = d * math.tan(ang / 2)
        ini, fin = p + a * d, p + b * d
        centro = p + (a + b) / np.linalg.norm(a + b) * (r / math.sin(ang / 2))
        v0, v1 = ini - centro, fin - centro
        giro = math.atan2(v0[0] * v1[1] - v0[1] * v1[0], float(v0 @ v1))
        for t in np.linspace(0, 1, pasos + 1):
            c, s = math.cos(giro * t), math.sin(giro * t)
            out.append(centro + np.array([v0[0] * c - v0[1] * s, v0[0] * s + v0[1] * c]))
    return np.array(out)


def remuestrear(P, n):
    """Los mismos trazos con n puntos a distancias iguales."""
    P = np.asarray(P, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, d[-1], n)
    return np.stack([np.interp(t, d, P[:, k]) for k in range(P.shape[1])], 1)


# ---------- Mallas ----------
def malla(nombre, V, F, uv=None, material=None, suavizada=True):
    """Crea el objeto. uv: una por vértice (n, 2) o una por esquina (len(F)*lados, 2)."""
    V = np.asarray(V, float)
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(V.tolist(), [], [list(map(int, f)) for f in F])
    if uv is not None:
        uv = np.asarray(uv, float)
        capa = me.uv_layers.new(name='uv')
        if len(uv) == len(V):
            idx = np.empty(len(me.loops), np.int32)
            me.loops.foreach_get('vertex_index', idx)
            uv = uv[idx]
        capa.data.foreach_set('uv', uv.astype(np.float32).ravel())
    me.validate()
    me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), suavizada))
    me.update()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(ob)
    if material:
        me.materials.append(material)
    return ob


def rejilla(P, cerrar_u=False, cerrar_v=False, uv=True):
    """Caras de una superficie P[u, v] de puntos. Devuelve vértices, caras y uv por esquina."""
    nu, nv = P.shape[:2]
    V = P.reshape(-1, 3)
    iu = np.arange(nu if cerrar_u else nu - 1)
    iv = np.arange(nv if cerrar_v else nv - 1)
    U, W = np.meshgrid(iu, iv, indexing='ij')
    U, W = U.ravel(), W.ravel()
    q = lambda a, b: (a % nu) * nv + (b % nv)
    F = np.stack([q(U, W), q(U + 1, W), q(U + 1, W + 1), q(U, W + 1)], 1)
    if not uv:
        return V, F, None
    du, dv = (nu if cerrar_u else nu - 1), (nv if cerrar_v else nv - 1)
    T = np.stack([np.stack([a / du, b / dv], 1) for a, b in ((U, W), (U + 1, W), (U + 1, W + 1), (U, W + 1))], 1).reshape(-1, 2)
    return V, F, T


def torno(nombre, perfil, n=96, material=None, giro=0.0, forma=None, uv=False):
    """Pieza de torno: el perfil (r, z), de abajo afuera hacia dentro o al revés, gira alrededor de Z.
    forma(angulo, r, z) puede deformarla (un pico, un borde ondulado). Las caras miran a la izquierda del trazo."""
    P = np.asarray(perfil, float)
    a = giro + np.arange(n) / n * TAU
    r = np.broadcast_to(P[:, 0], (n, len(P)))
    z = np.broadcast_to(P[:, 1], (n, len(P)))
    A = np.broadcast_to(a[:, None], r.shape)
    if forma:
        r, z = forma(A, r.copy(), z.copy())
    G = np.stack([r * np.cos(A), r * np.sin(A), z], -1)
    V, F, T = rejilla(G, cerrar_u=True, uv=uv)
    ob = malla(nombre, V, F, T, material)
    soldar(ob)
    return ob


def tubo(nombre, camino, radio, n=16, material=None, tapas=True, seccion=None, uv=False):
    """Barre una sección a lo largo de un camino. radio: número, (m,) o (m, 2) para una sección ovalada."""
    C = np.asarray(camino, float)
    m = len(C)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    # Marco que no se retuerce: se arrastra el anterior
    ref = np.array([0, 0, 1.0]) if abs(T[0][2]) < 0.9 else np.array([1.0, 0, 0])
    N = np.empty_like(C)
    N[0] = np.cross(np.cross(T[0], ref), T[0])
    N[0] /= np.linalg.norm(N[0])
    for i in range(1, m):
        v = N[i - 1] - T[i] * (N[i - 1] @ T[i])
        N[i] = v / np.linalg.norm(v)
    B = np.cross(T, N)
    R = np.asarray(radio, float)
    R = np.full((m, 2), R) if R.ndim == 0 else (np.stack([R, R], 1) if R.ndim == 1 else R)
    if seccion is None:
        a = np.arange(n) / n * TAU
        seccion = np.stack([np.cos(a), np.sin(a)], 1)
    S = np.asarray(seccion, float)
    G = C[None] + S[:, None, 0:1] * R[None, :, 0:1] * N[None] + S[:, None, 1:2] * R[None, :, 1:2] * B[None]
    V, F, uvs = rejilla(G, cerrar_u=True, uv=uv)
    ob = malla(nombre, V, F, uvs, material)
    if tapas:
        tapar(ob)
    return ob


def soldar(ob, distancia=1e-5):
    """Une los vértices repetidos y quita las caras vacías (los polos de las piezas de torno)."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=distancia)
    bmesh.ops.dissolve_degenerate(bm, dist=distancia, edges=bm.edges)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.polygons.foreach_set('use_smooth', np.ones(len(ob.data.polygons), bool))
    ob.data.update()


def afuera(ob):
    """Todas las caras mirando hacia fuera."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def activar(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]


def modificar(ob, tipo, **valores):
    """Añade un modificador y lo aplica."""
    m = ob.modifiers.new(tipo, tipo)
    for k, v in valores.items():
        setattr(m, k, v)
    activar(ob)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def unir(nombre, *obs):
    activar(*obs)
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = nombre
    return o


def aplicar(ob):
    """Mete en la forma el giro, el tamaño y el sitio del objeto."""
    ob.data.transform(ob.matrix_world)
    ob.matrix_world.identity()
    ob.data.update()
    return ob


def eje_en(ob, p):
    """Cambia el punto alrededor del cual gira la pieza en la web, sin moverla de su sitio."""
    from mathutils import Matrix, Vector
    d = Vector(p) - ob.location
    ob.data.transform(Matrix.Translation(-d))
    ob.location = p


def puntos(ob):
    v = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get('co', v)
    return v.reshape(-1, 3).astype(float)


def poner_puntos(ob, V):
    ob.data.vertices.foreach_set('co', np.asarray(V, np.float32).ravel())
    ob.data.update()


def normales(ob):
    n = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertex_normals.foreach_get('vector', n)
    return n.reshape(-1, 3).astype(float)


def eje(ob, desde, hacia):
    """Coloca una pieza de torno (hecha sobre Z) a lo largo de una recta."""
    from mathutils import Vector
    d = Vector(hacia) - Vector(desde)
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = d.to_track_quat('Z', 'Y')
    ob.location = desde
    bpy.context.view_layer.update()
    return aplicar(ob)


def caras(ob):
    """Centro y dirección de cada cara, para decidir qué acabado lleva."""
    n = len(ob.data.polygons)
    c, d = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32)
    ob.data.polygons.foreach_get('center', c)
    ob.data.polygons.foreach_get('normal', d)
    return c.reshape(-1, 3).astype(float), d.reshape(-1, 3).astype(float)


def pintar(ob, cual):
    """Asigna a cada cara su material (el número de su ranura)."""
    ob.data.polygons.foreach_set('material_index', np.asarray(cual, np.int32))
    ob.data.update()


def tapar(ob):
    """Cierra los huecos de una pieza."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.polygons.foreach_set('use_smooth', np.ones(len(ob.data.polygons), bool))
    ob.data.update()


# ---------- Piezas que se repiten en varios objetos ----------
def platillo(nombre, loza, oro, tam=1.0, n=96):
    """Plato de porcelana con su filo de oro. A tamaño 1 mide 15,6 cm y la taza se apoya a 0,54 cm de la mesa."""
    perfil = np.vstack([
        redondear([(0, 0.32), (3.3, 0.32, 0.12), (3.45, 0.0, 0.1), (3.9, 0.0, 0.12), (4.05, 0.42, 0.25)], 2)[:-1],
        spline([(4.05, 0.42), (5.4, 0.78), (6.9, 1.28), (7.72, 1.72)], 6),
        [(7.72 + 0.10 * math.cos(b) - 0.02, 1.80 + 0.11 * math.sin(b)) for b in np.linspace(-0.6, 2.4, 6)],
        spline([(7.6, 1.86), (6.8, 1.52), (5.4, 1.04), (4.2, 0.74), (3.5, 0.66)], 9),
        redondear([(3.5, 0.66), (3.28, 0.66, 0.06), (3.1, 0.54, 0.08), (0, 0.54)], 3)[1:],
    ])
    ob = torno(nombre, perfil * np.array([tam, 1]), n, loza)
    ob.data.materials.append(oro)
    c, _ = caras(ob)
    pintar(ob, np.hypot(c[:, 0], c[:, 1]) > 7.56 * tam)
    return ob


def cucharilla(nombre, largo, oro, nl=60, ns=18):
    """Cuchara a lo largo de Y, con el cuenco en el origen y mirando hacia arriba."""
    u = np.linspace(0, 1, nl)
    ancho = np.where(u < 0.27, 1.22 * np.sqrt(np.clip(1 - ((u - 0.135) / 0.137) ** 2, 0, 1)) ** 0.92, 0)
    cuello = 0.2 + 0.32 * suave(0.5, 1.0, u) ** 1.4
    punta = np.sqrt(np.clip(1 - ((u - 0.955).clip(0) / 0.045) ** 2, 0, 1))
    ancho = np.maximum(ancho, suave(0.2, 0.27, u) * cuello * punta)
    hueco = 0.62 * suave(0.0, 0.1, u) * suave(0.275, 0.17, u)
    grueso = 0.075 + 0.11 * suave(0.2, 0.34, u) * suave(1.05, 0.7, u)
    alto = spline([(0, 0.62), (0.14, 0.52), (0.27, 0.86), (0.42, 1.36), (0.7, 1.62), (1.0, 1.42)], 160)
    z = np.interp(u, alto[:, 0], alto[:, 1])
    a = np.arange(ns) / ns * TAU
    v, arriba = np.cos(a), np.sin(a)
    G = np.empty((ns, nl, 3))
    for i in range(ns):
        G[i, :, 0] = v[i] * ancho
        G[i, :, 1] = u * largo
        G[i, :, 2] = z - hueco * (1 - v[i] ** 2) + np.sign(arriba[i]) * np.abs(arriba[i]) ** 0.7 * grueso
    V, F, _ = rejilla(G, cerrar_u=True)
    ob = malla(nombre, V, F, material=oro)
    soldar(ob, 1e-4)
    afuera(ob)
    return ob


# ---------- Materiales ----------
def material(nombre, color='#ffffff', aspereza=0.5, metal=0.0, barniz=0.0, **otros):
    """Material sencillo. otros: entradas del nodo Principled con su nombre en inglés."""
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = (*lineal(color), 1) if isinstance(color, str) else (*color, 1)
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = aspereza
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = barniz
    for k, v in otros.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    m['web'] = nombre
    return m


def con_textura(m, imagen, entrada='Base Color', datos=False):
    """Conecta una imagen al material (para la vista de prueba)."""
    nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = imagen
    if datos:
        imagen.colorspace_settings.name = 'Non-Color'
    b = nt.nodes.get('Principled BSDF')
    if entrada == 'Normal':
        n = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(t.outputs['Color'], n.inputs['Color'])
        nt.links.new(n.outputs['Normal'], b.inputs['Normal'])
    else:
        nt.links.new(t.outputs['Color'], b.inputs[entrada])
    return t


# ---------- Imágenes ----------
def imagen(nombre, pixeles, datos=False):
    """Imagen de Blender a partir de (alto, ancho, 3|4) en 0–1, con la fila 0 arriba. Los colores, ya en sRGB."""
    h, w = pixeles.shape[:2]
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :pixeles.shape[2]] = pixeles
    im = bpy.data.images.new(nombre, w, h, alpha=pixeles.shape[2] == 4)
    im.colorspace_settings.name = 'Non-Color' if datos else 'sRGB'
    im.pixels.foreach_set(rgba[::-1].ravel())
    im.update()
    return im


def leer(im):
    """Píxeles de una imagen de Blender, con la fila 0 arriba."""
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1]


def guardar_webp(ruta, pixeles, calidad=82):
    """Guarda (alto, ancho, 3|4) en 0–1. Los colores deben venir ya en sRGB."""
    h, w = pixeles.shape[:2]
    alfa = pixeles.shape[2] == 4
    im = bpy.data.images.new('salida', w, h, alpha=alfa)
    im.colorspace_settings.name = 'Non-Color'  # sin conversiones: se guarda tal cual
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :pixeles.shape[2]] = np.clip(pixeles, 0, 1)
    im.pixels.foreach_set(rgba[::-1].ravel())
    im.filepath_raw = ruta
    im.file_format = 'WEBP'
    s = bpy.context.scene.render.image_settings
    im.save(filepath=ruta, quality=calidad)
    bpy.data.images.remove(im)
    del s
    print(f'  {os.path.basename(ruta)}: {w}×{h}, {os.path.getsize(ruta) / 1024:.0f} KB')


def celdas(u, v, nu, nv, semilla, repetir=True):
    """Distancia al punto más cercano de una red irregular (los golpes del martillo, las burbujas)."""
    az = np.random.default_rng(semilla)
    jx, jy, k = az.uniform(0.12, 0.88, (nv, nu)), az.uniform(0.12, 0.88, (nv, nu)), az.uniform(0, 1, (nv, nu))
    x, y = u * nu, v * nv
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    d1, d2, cual = np.full(u.shape, 9.0), np.full(u.shape, 9.0), np.zeros(u.shape)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy
            a, b = cx % nu if repetir else np.clip(cx, 0, nu - 1), np.clip(cy, 0, nv - 1)
            d = np.hypot(cx + jx[b, a] - x, cy + jy[b, a] - y)
            cerca = d < d1
            d2 = np.where(cerca, d1, np.minimum(d2, d))
            cual = np.where(cerca, k[b, a], cual)
            d1 = np.where(cerca, d, d1)
    return d1, d2, cual


def plano(w, h):
    y, x = np.mgrid[0:h, 0:w]
    return (x + 0.5) / w, 1 - (y + 0.5) / h


def color(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def relieve(altura, fuerza, repetir=False):
    """Mapa de normales (formato OpenGL, el de glTF y three.js) desde un mapa de alturas con la fila 0 arriba."""
    a = np.pad(altura, 1, mode='wrap' if repetir else 'edge')
    dx = (a[1:-1, 2:] - a[1:-1, :-2]) * 0.5
    dy = (a[:-2, 1:-1] - a[2:, 1:-1]) * 0.5  # hacia arriba en la imagen
    n = np.stack([-dx * fuerza, -dy * fuerza, np.ones_like(altura)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


# ---------- Horneado con Cycles ----------
def hornear(ob, tipo, tam=1024, muestras=16, margen=12, desde=None, distancia=0.3, solo_color=False):
    """Hornea en una imagen (o, con desde=[...], pasa el detalle de otras mallas a esta). Devuelve los píxeles."""
    s = bpy.context.scene
    s.cycles.samples = muestras
    im = bpy.data.images.new('horno', tam, tam, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    nodos = []
    for ranura in ob.material_slots:
        nt = ranura.material.node_tree
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = im
        nt.nodes.active = t
        nodos.append((nt, t))
    activar(*(desde or []), ob)
    opciones = dict(type=tipo, margin=margen, use_clear=True)
    if desde:
        opciones.update(use_selected_to_active=True, cage_extrusion=distancia, max_ray_distance=distancia * 2)
    if solo_color:
        opciones['pass_filter'] = {'COLOR'}
    if tipo == 'NORMAL':
        opciones.update(normal_space='TANGENT', normal_r='POS_X', normal_g='POS_Y', normal_b='POS_Z')
    bpy.ops.object.bake(**opciones)
    a = leer(im)[..., :3].copy()
    for nt, t in nodos:
        nt.nodes.remove(t)
    bpy.data.images.remove(im)
    return a


def sombra_propia(ob, muestras=64, distancia=6.0, minimo=0.0):
    """Hornea en los vértices cuánta luz de ambiente llega a cada punto (los rincones, más oscuros)."""
    s = bpy.context.scene
    s.cycles.samples = muestras
    if s.world is None:
        s.world = bpy.data.worlds.new('mundo')
    s.world.light_settings.distance = distancia
    me = ob.data
    if 'ao' not in me.color_attributes:
        me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = me.color_attributes['ao']
    activar(ob)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    if minimo:
        a = np.empty(len(me.vertices) * 4, np.float32)
        me.color_attributes['ao'].data.foreach_get('color', a)
        a = np.maximum(a, minimo)
        me.color_attributes['ao'].data.foreach_set('color', a)


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


# ---------- Archivo para la web ----------
def _girar(v):
    """De Z arriba (Blender) a Y arriba (glTF)."""
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def exportar(ruta, objetos, escala=0.1, con_normales=()):
    """Guarda las piezas en un .glb. Cada objeto queda como un nodo con su nombre y su propio eje de giro,
    y dentro lleva una malla por material. Las normales pesan un tercio del archivo y la web las calcula al
    abrirlo (themes/elegante/objetos/glb.ts); con_normales: las piezas con aristas vivas, que sí las guardan."""
    trozos, vistas, accesos, mallas, nodos, mats = [], [], [], [], [], []
    largo = 0

    def vista(datos, destino, paso=None):
        nonlocal largo
        b = datos.tobytes()
        v = {'buffer': 0, 'byteOffset': largo, 'byteLength': len(b), 'target': destino}
        if paso:
            v['byteStride'] = paso
        vistas.append(v)
        b += b'\0' * (-len(b) % 4)
        trozos.append(b)
        largo += len(b)
        return len(vistas) - 1

    def acceso(v, tipo, cuantos, forma, **mas):
        accesos.append({'bufferView': v, 'componentType': tipo, 'count': cuantos, 'type': forma, **mas})
        return len(accesos) - 1

    indice = {}

    def del_material(mt):
        if mt.name not in indice:
            b = mt.node_tree.nodes.get('Principled BSDF').inputs
            indice[mt.name] = len(mats)
            mats.append({'name': mt.get('web', mt.name), 'pbrMetallicRoughness': {
                'baseColorFactor': [round(float(x), 4) for x in b['Base Color'].default_value],
                'metallicFactor': round(float(b['Metallic'].default_value), 3), 'roughnessFactor': round(float(b['Roughness'].default_value), 3)}})
        return indice[mt.name]

    total_v = total_t = 0
    raices = []
    for ob in objetos:
        me = ob.data
        me.calc_loop_triangles()
        nl, nt = len(me.loops), len(me.loop_triangles)
        vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no)
        no = no.reshape(-1, 3)
        tr = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tr)
        tr = tr.reshape(-1, 3)
        cual = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', cual)
        # El eje de cada pieza es el origen del objeto; el tamaño y el giro van ya en la forma
        m = np.array(ob.matrix_world)
        co = co @ m[:3, :3].T
        no = no @ np.linalg.inv(m[:3, :3])
        no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-12
        if np.linalg.det(m[:3, :3]) < 0:
            tr = tr[:, ::-1]
        co, no, sitio = _girar(co) * escala, _girar(no), _girar(m[:3, 3]) * escala
        lo, hi = co.min(0), co.max(0)
        medio, radio = (lo + hi) / 2, np.maximum((hi - lo) / 2, 1e-6)
        guarda = ob.name in con_normales
        cols = [np.round((co - medio) / radio * 32767).astype(np.int16)[vi]]
        if guarda:
            cols.append(np.round(no * 32767).astype(np.int16))
        capa = me.uv_layers.get('uv')
        if capa:
            uv = np.empty(nl * 2, np.float32); capa.data.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2)
            uv[:, 1] = 1 - uv[:, 1]
            assert uv.min() > -1e-4 and uv.max() < 1 + 1e-4, f'{ob.name}: uv fuera de 0–1'
            cols.append(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16).view(np.int16))
        ao = me.color_attributes.get('ao')
        if ao:
            a = np.empty(len(ao.data) * 4, np.float32); ao.data.foreach_get('color', a)
            a = np.round(np.clip(a.reshape(-1, 4)[:, 0], 0, 1) * 255).astype(np.int16)
            cols.append((a[vi] if ao.domain == 'POINT' else a)[:, None])
        filas = np.concatenate(cols, 1)
        # Una pieza vuelta del revés no se ve en la web (y su sombra propia sale negra): mejor saberlo aquí
        a, b, c = (co[vi[tr[:, k]]] - medio for k in range(3))
        volumen = float(np.einsum('ij,ij->', a, np.cross(b, c)))
        if volumen < 0 and not me.get('abierta'):
            print(f'  ¡Atención! {ob.name}: las caras miran hacia dentro')
        prims = []
        for mi in np.unique(cual):
            mio = tr[cual == mi].ravel()
            _, primero, vuelta = np.unique(filas[mio], axis=0, return_index=True, return_inverse=True)
            vuelta = vuelta.ravel()
            # En orden de aparición: se comprime mejor y la tarjeta gráfica lo lee de corrido
            orden = vuelta[np.sort(primero)]
            nuevo = np.empty(len(primero), np.int64); nuevo[orden] = np.arange(len(orden))
            ind = nuevo[vuelta]
            ver = filas[mio][np.sort(primero)]
            n = len(ver)
            p4 = np.zeros((n, 4), np.int16); p4[:, :3] = ver[:, :3]
            at = {'POSITION': acceso(vista(p4, 34962, 8), 5122, n, 'VEC3', normalized=True, min=ver[:, :3].min(0).tolist(), max=ver[:, :3].max(0).tolist())}
            k = 3
            if guarda:
                n4 = np.zeros((n, 4), np.int16); n4[:, :3] = ver[:, 3:6]
                at['NORMAL'] = acceso(vista(n4, 34962, 8), 5122, n, 'VEC3', normalized=True)
                k = 6
            if capa:
                at['TEXCOORD_0'] = acceso(vista(ver[:, k:k + 2].copy().view(np.uint16), 34962, 4), 5123, n, 'VEC2', normalized=True)
                k += 2
            if ao:
                c4 = np.full((n, 4), 255, np.uint8); c4[:, :3] = ver[:, k:k + 1]
                at['COLOR_0'] = acceso(vista(c4, 34962, 4), 5121, n, 'VEC4', normalized=True)
            grande = n > 65535
            prim = {'attributes': at, 'mode': 4, 'indices': acceso(vista(ind.astype(np.uint32 if grande else np.uint16), 34963), 5125 if grande else 5123, len(ind), 'SCALAR')}
            if me.materials and me.materials[mi]:
                prim['material'] = del_material(me.materials[mi])
            prims.append(prim)
            total_v += n
        mallas.append({'name': ob.name, 'primitives': prims})
        # Dos nodos: el de fuera lleva el eje de giro; el de dentro devuelve la forma a su tamaño
        nodos.append({'mesh': len(mallas) - 1, 'translation': [round(float(x), 6) for x in medio], 'scale': [round(float(x), 7) for x in radio]})
        nodos.append({'name': ob.name, 'children': [len(nodos) - 1], 'translation': [round(float(x), 6) for x in sitio]})
        raices.append(len(nodos) - 1)
        total_t += nt
    doc = {'asset': {'version': '2.0', 'generator': 'ORIGEN, frontend/scripts/blender'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
           'scene': 0, 'scenes': [{'nodes': raices}], 'nodes': nodos, 'meshes': mallas, 'materials': mats, 'accessors': accesos, 'bufferViews': vistas, 'buffers': [{'byteLength': largo}]}
    texto = json.dumps(doc, separators=(',', ':')).encode()
    texto += b' ' * (-len(texto) % 4)
    binario = b''.join(trozos)
    with open(ruta, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(texto) + 8 + len(binario)))
        f.write(struct.pack('<II', len(texto), 0x4E4F534A) + texto)
        f.write(struct.pack('<II', len(binario), 0x004E4942) + binario)
    import gzip
    peso = os.path.getsize(ruta)
    comprimido = len(gzip.compress(open(ruta, 'rb').read(), 6))
    print(f'  {os.path.basename(ruta)}: {len(objetos)} piezas, {total_v} vértices, {total_t} triángulos, {peso / 1024:.0f} KB ({comprimido / 1024:.0f} KB comprimido)')


# ---------- Vista de prueba ----------
def vista(ruta, altura=8.0, ancho=14.0, mirar=(0, 0, 3), elevacion=22, giro=0, tam=(900, 900), papel='#f5f6f1', muestras=96):
    """Foto rápida con una luz parecida a la de la web: ventana arriba a la izquierda, sobre el papel de la página."""
    s = bpy.context.scene
    if s.world is None:
        s.world = bpy.data.worlds.new('mundo')
    s.world.use_nodes = True
    fondo = s.world.node_tree.nodes.get('Background')
    fondo.inputs['Color'].default_value = (0.9, 0.93, 1, 1)
    fondo.inputs['Strength'].default_value = 0.55
    suelo = malla('suelo', [(-3000, -3000, 0), (3000, -3000, 0), (3000, 3000, 0), (-3000, 3000, 0)], [(0, 1, 2, 3)], material=material('papel', papel, 0.9))
    luz = bpy.data.objects.new('ventana', bpy.data.lights.new('ventana', 'AREA'))
    luz.data.shape = 'RECTANGLE'
    luz.data.size, luz.data.size_y = 18, 26
    luz.data.energy = 26000
    luz.data.color = (1, 0.95, 0.87)
    s.collection.objects.link(luz)
    from mathutils import Vector
    luz.location = (-30, -14, 38)
    luz.rotation_euler = (Vector((0, 0, 2)) - luz.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.objects.new('camara', bpy.data.cameras.new('camara'))
    s.collection.objects.link(cam)
    fov = math.radians(26)
    cam.data.angle = fov
    d = max(altura, ancho * tam[1] / tam[0]) / 2 / math.tan(fov / 2)
    e, g = math.radians(elevacion), math.radians(giro)
    c = Vector(mirar)
    cam.location = c + Vector((math.sin(g) * math.cos(e), -math.cos(g) * math.cos(e), math.sin(e))) * d
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    s.camera = cam
    s.render.resolution_x, s.render.resolution_y = tam
    s.cycles.samples = muestras
    s.cycles.use_denoising = True
    s.render.image_settings.file_format = 'PNG' if ruta.endswith('.png') else 'JPEG'
    s.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    for o in (suelo, luz, cam):
        bpy.data.objects.remove(o, do_unlink=True)
