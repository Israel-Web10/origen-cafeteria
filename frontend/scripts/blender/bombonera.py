"""Caja de nueve bombones con cinta de raso; la tapa se levanta (página Promociones).
Salida: bombonera.glb (la mazorca dorada de la tapa usa tableta-relieve.webp y tableta-oro.webp)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403

limpiar()
salida, foto = argumentos()
carton = material('carton', '#143526', 0.7)
tapa_m = material('tapa', '#143526', 0.7)
oro = material('oro', '#d9b06a', 0.22, 1.0)
raso = material('raso', '#c9a35c', 0.38, 0.0, Sheen_Weight=0.5)
negro = material('choco-negro', '#2f170d', 0.3, barniz=0.5)
leche = material('choco-leche', '#6b3a20', 0.32, barniz=0.5)
trufa = material('trufa', '#4b2a1a', 0.95)
hilo = material('choco-blanco', '#ecdcb8', 0.4)
capsula = material('capsula', '#2a1a12', 0.85)


def cuadro(m, radio, n=5):
    out = []
    for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for a in np.linspace(0, math.pi / 2, n) + k * math.pi / 2:
            out.append((sx * (m - radio) + radio * math.cos(a), sy * (m - radio) + radio * math.sin(a)))
    return np.array(out)


def caja(nombre, capas, mat, n=5):
    """Superficie de aros cuadrados: capas = (medio lado, radio de esquina, altura)."""
    G = np.stack([np.c_[cuadro(m, r, n) if m > 0.05 else cuadro(0.05, 0.02, n) * 0, np.full(4 * n, z)] for m, r, z in capas], 1)
    V, F, _ = rejilla(G, cerrar_u=True)
    ob = malla(nombre, V, F, np.stack([V[:, 0] / 7.2 + 0.5, V[:, 1] / 7.2 + 0.5], 1).clip(0.02, 0.98), mat)
    soldar(ob, 1e-4)
    return ob


L, g = 5.6, 0.16
interior = [(L - g, 0.12, 0.34)] + [((L - g) * k, 0.1, 0.34) for k in (0.86, 0.72, 0.58, 0.44, 0.3, 0.16)] + [(0, 0, 0.34)]
base = caja('caja', [(0, 0, 0), (L - 0.12, 0.2, 0), (L, 0.2, 0.1), (L, 0.2, 1.1), (L, 0.2, 2.2), (L, 0.2, 3.05), (L - 0.05, 0.18, 3.12), (L - g + 0.03, 0.13, 3.12), (L - g, 0.12, 3.05), (L - g, 0.12, 1.8), (L - g, 0.12, 0.8)] + interior, carton)
T = L + 0.17
A0, A1 = 0.0, 1.75
arr = [(T * k, 0.2, A1) for k in (0.8, 0.6, 0.4, 0.2)]
tapa = caja('tapa', [(0, 0, A1 - 0.16)] + [((T - 0.15) * k, 0.12, A1 - 0.16) for k in (0.3, 0.6, 0.9, 1.0)] + [(T - 0.15, 0.12, 0.9), (T - 0.15, 0.12, A0 + 0.04), (T - 0.11, 0.16, A0), (T - 0.04, 0.2, A0), (T, 0.22, A0 + 0.05), (T, 0.22, 0.9), (T, 0.22, A1 - 0.1), (T - 0.03, 0.2, A1 - 0.03), (T - 0.1, 0.18, A1)] + arr + [(0, 0, A1)], tapa_m)


# El canto de la caja, dorado
base.data.materials.append(oro)
c, d = caras(base)
pintar(base, c[:, 2] > 3.06)


def marco(m, ancho, z, alto):
    """Filete dorado cuadrado."""
    ob = caja('filete', [(m - ancho, 0.1, z), (m - ancho, 0.1, z + alto), (m, 0.14, z + alto), (m, 0.14, z)], oro)
    return ob


filete = marco(T - 0.55, 0.055, A1 - 0.02, 0.045)

# ---------- Cinta: una banda en diagonal de esquina no, recta y a un lado, con lazo plano ----------
def banda(camino, ancho, grueso, normal, mat=raso, nombre='cinta'):
    """Cinta plana a lo largo de un camino; `normal`: hacia dónde mira en cada punto."""
    C, N = np.asarray(camino, float), np.asarray(normal, float)
    N = N / np.linalg.norm(N, axis=1, keepdims=True)
    D = np.gradient(C, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True)
    B = np.cross(D, N); B /= np.linalg.norm(B, axis=1, keepdims=True)
    w = np.asarray(ancho, float) * np.ones(len(C))
    perfil = [(-0.5, 0), (-0.25, 0.0), (0, 0), (0.25, 0), (0.5, 0), (0.5, 1), (0.25, 1.0), (0, 1), (-0.25, 1), (-0.5, 1)]
    G = np.stack([C + B * (w * p)[:, None] + N * (grueso * q) for p, q in perfil])
    V, F, _ = rejilla(G, cerrar_u=True)
    ob = malla(nombre, V, F, material=mat)
    tapar(ob)
    afuera(ob)
    return ob


X0, W = 2.35, 1.25
ye = T + 0.02
cam = [(X0, -ye, 0.02), (X0, -ye, 0.6), (X0, -ye, A1 - 0.12), (X0, -ye + 0.05, A1 - 0.02), (X0, -ye + 0.14, A1 + 0.02), (X0, -3, A1 + 0.02), (X0, 0, A1 + 0.02), (X0, 3, A1 + 0.02), (X0, ye - 0.14, A1 + 0.02), (X0, ye - 0.05, A1 - 0.02), (X0, ye, A1 - 0.12), (X0, ye, 0.6), (X0, ye, 0.02)]
nor = [(0, -1, 0)] * 3 + [(0, -1, 1), (0, 0, 1)] + [(0, 0, 1)] * 3 + [(0, 0, 1), (0, 1, 1)] + [(0, 1, 0)] * 3
cintas = [banda(cam, W, 0.045, nor)]
Z = A1 + 0.07


def lazo(lado):
    P = spline([(0, 0, 0.16), (0.12, lado * 0.9, 0.62), (0.2, lado * 2.0, 0.86), (0.22, lado * 2.72, 0.5), (0.1, lado * 2.2, 0.12), (0.0, lado * 1.0, 0.05), (0, 0, 0.10)], 26)
    c = P.mean(0)
    Q = np.gradient(P, axis=0)
    N = np.cross(Q, np.array([1.0, 0, 0]))
    N[np.einsum('ij,ij->i', N, P - c) < 0] *= -1
    k = np.linspace(0, 1, len(P))
    return banda(P + [X0, 0, Z], W * (0.52 + 0.5 * np.sin(k * math.pi) ** 0.7), 0.045, N)


def cola(lado, ang, largo):
    s = np.linspace(0, 1, 14)
    P = np.stack([np.sin(ang) * largo * s + X0, lado * np.cos(ang) * largo * s, Z + 0.03 + 0.13 * np.sin(s * math.pi * 1.6) * (1 - s * 0.4)], 1)
    P[:, 2] = np.maximum(P[:, 2], Z)
    return banda(P, W * (0.55 + 0.42 * s ** 0.6), 0.04, np.tile([0, 0, 1.0], (14, 1)))


cintas += [lazo(1), lazo(-1), cola(1, -0.62, 2.7), cola(-1, -0.42, 3.0)]
nudo = np.stack([np.stack([X0 + 0.36 * np.cos(b) * c, 0.40 * s * np.ones_like(b), Z + 0.17 + 0.24 * np.sin(b) * c], 1) for s, c in ((-1, 0.55), (-0.9, 0.9), (-0.4, 1.04), (0.4, 1.04), (0.9, 0.9), (1, 0.55)) for b in [np.arange(16) / 16 * TAU]], 1)
V, F, _ = rejilla(nudo, cerrar_u=True)
n0 = malla('nudo', V, F, material=raso); tapar(n0); afuera(n0)
cintas.append(n0)
tapa = unir('tapa', filete, *cintas, tapa)

# ---------- Bombones ----------
az = np.random.default_rng(5)


def cupula(mat, i):
    n = 40
    P = np.vstack([[(0, 0.0)], spline([(1.18, 0), (1.26, 0.25), (1.16, 0.75), (0.82, 1.14), (0.4, 1.28), (0, 1.31)], 14)])
    ob = torno(f'b{i}', P, n, mat)
    # Escama de oro
    q = np.linspace(0, TAU, 9, endpoint=False)
    rr = az.uniform(0.16, 0.34, 9)
    e = [np.c_[np.cos(q) * rr * k, np.sin(q) * rr * k] for k in (1, 0.5, 0.02)]
    z = lambda p: np.interp(np.hypot(p[:, 0] + 0.12, p[:, 1]), [0, 0.4, 0.82, 1.16], [1.31, 1.28, 1.14, 0.75]) + 0.02 + az.uniform(0, 0.025, len(p))
    G = np.stack([np.c_[p + [0.12, 0], z(p)] for p in e], 1)
    V, F, _ = rejilla(G, cerrar_u=True)
    h = malla(f'e{i}', V, F, material=oro); soldar(h, 1e-3)
    if normales(h)[:, 2].mean() < 0:
        h.data.flip_normals()
    return unir(f'b{i}', h, ob)


def almohada(mat, i):
    capas = [(0, 0, 0), (0.98, 0.3, 0), (1.05, 0.3, 0.1), (1.05, 0.3, 0.72), (0.98, 0.28, 0.92), (0.82, 0.24, 1.02), (0.5, 0.15, 1.05), (0, 0, 1.06)]
    ob = caja(f'b{i}', capas, mat, 6)
    ob.data.uv_layers.remove(ob.data.uv_layers[0])
    s = np.linspace(0, 1, 60)
    zig = np.stack([(s * 2 - 1) * 0.86, np.interp(s * 7 % 1, [0, 0.5, 1], [-0.78, 0.78, -0.78]), np.full(60, 1.075)], 1)
    zig[:, 1] = -0.78 + 1.56 * (0.5 - 0.5 * np.cos(s * 7 * math.pi))
    zig[:, 2] -= 0.10 * suave(0.6, 1.0, np.maximum(np.abs(zig[:, 0]), np.abs(zig[:, 1])))
    return unir(f'b{i}', tubo(f'h{i}', zig, 0.05, 6, hilo), ob)


def bola(mat, i):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=30, ring_count=18, radius=1.08)
    ob = bpy.context.active_object
    ob.data.materials.append(mat)
    V = puntos(ob)
    V *= 1 + (nubes(V * 1.6 + i, 4, 3)[:, None] - 0.5) * 0.24
    V[:, 2] += 0.98
    poner_puntos(ob, V)
    for c in list(ob.data.uv_layers):
        ob.data.uv_layers.remove(c)
    ob.data.polygons.foreach_set('use_smooth', np.ones(len(ob.data.polygons), bool))
    ob.name = f'b{i}'
    return ob


plan = [(cupula, negro), (bola, trufa), (almohada, leche), (almohada, negro), (cupula, leche), (bola, trufa), (bola, trufa), (almohada, leche), (cupula, negro)]
dulces, papeles = [], []
for i, (f, mat) in enumerate(plan):
    cx, cy = (i % 3 - 1) * 3.42, (1 - i // 3) * 3.42
    b = f(mat, i)
    b.rotation_euler.z = az.uniform(-0.25, 0.25)
    b.location = (cx, cy, 0.98)
    dulces.append(b)
    P = [(0, 0.05), (1.22, 0.05), (1.32, 0.12), (1.60, 1.02), (1.57, 1.02), (1.28, 0.16), (0, 0.10)]
    p = torno(f'p{i}', P, 72, capsula, forma=lambda a, r, z: (r * (1 + 0.032 * np.cos(a * 24) * suave(0.05, 0.4, z)), z))
    p.location = (cx, cy, 0.78)
    papeles.append(p)
bpy.context.view_layer.update()
for o in dulces + papeles:
    aplicar(o)
bombones = unir('bombones', *papeles, *dulces)

bpy.context.view_layer.update()
tapa.hide_render = True
sombra_propia(base, distancia=5)
sombra_propia(bombones, distancia=4)
tapa.hide_render = False
base.hide_render = bombones.hide_render = True
sombra_propia(tapa, distancia=4)
base.hide_render = bombones.hide_render = False
# La tapa gira por su canto de atrás
tapa.data.transform(__import__('mathutils').Matrix.Translation((0, -T, 0)))
tapa.location = (0, T, 1.62)
bpy.context.view_layer.update()
exportar(os.path.join(salida, 'bombonera.glb'), [base, bombones, tapa], con_normales=('caja', 'tapa'))
if foto:
    vista(foto, altura=16, ancho=22, mirar=(0, 0, 2), elevacion=32)
