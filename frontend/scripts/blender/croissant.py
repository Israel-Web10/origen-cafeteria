"""Croissant de almendras sobre plato de porcelana (categoría Repostería).
Salida: croissant.glb, croissant.webp (tostado) y croissant-relieve.webp (hojaldre)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403

limpiar()
salida, foto = argumentos()
loza = material('loza', '#143526', 0.16, barniz=1.0)
oro = material('oro', '#d9b06a', 0.22, 1.0)
masa = material('hojaldre', '#b8702f', 0.45, barniz=0.25)
almendra = material('almendra', '#ecd3a6', 0.6)

# Las vueltas del hojaldre, del centro a las puntas
CORTES = np.array([-0.17, 0.19, 0.36, 0.515, 0.655, 0.775, 0.88, 0.965, 1.2])
SUBE = np.array([0.30, 0.27, 0.25, 0.22, 0.19, 0.15, 0.1, 0.06])


def forma(t, a):
    """Radio (cm) en cada punto: t de -1 a 1 por el largo, a el ángulo alrededor (π/2 = arriba). También qué tan cerca está de un borde."""
    b = np.abs(t)
    base = 2.35 * np.clip(1 - b ** 2.05, 0, 1) ** 0.62 + 0.16 * (b < 1)
    # Los bordes caen en diagonal: la masa se enrolla
    q = b + 0.035 * np.sin(a) * np.clip(1 - b, 0, 1) - 0.03 * np.cos(a) + 0.014 * (nubes(np.stack([t * 5, np.cos(a) * 1.5, np.sin(a) * 1.5], -1), 3, 7) - 0.5) * 2
    i = np.clip(np.searchsorted(CORTES, q, side='right') - 1, 0, len(SUBE) - 1)
    s = (q - CORTES[i]) / (CORTES[i + 1] - CORTES[i])
    s = np.where(i == 0, np.abs(q) / CORTES[1], s)
    labio = np.sqrt(np.clip(1 - (np.clip(s - 0.8, 0, 1) / 0.2) ** 2, 0, 1))
    alza = SUBE[i] * (0.45 + 0.55 * np.where(i == 0, 1, suave(-0.05, 0.75, s))) * labio
    return base * (1 - 0.02 * i) + alza, s, i


NT, NA = 150, 36
t = np.linspace(-1, 1, NT)
a = np.arange(NA) / NA * TAU
TT, AA = np.meshgrid(t, a)
R, _, _ = forma(TT, AA)
# Eje: un arco que se cierra un poco en las puntas
g = t * math.radians(112) * (1 + 0.10 * t ** 2)
RC = 4.7 * (1 - 0.10 * np.abs(t) ** 3)
eje_x, eje_y = RC * np.sin(g), RC * np.cos(g)
tx, ty = np.gradient(eje_x), np.gradient(eje_y)
l = np.hypot(tx, ty); tx, ty = tx / l, ty / l
nx, ny = -ty, tx  # hacia fuera del arco
fuera = np.stack([nx, ny], 0)
aplasta = 0.86
G = np.empty((NA, NT, 3))
G[..., 0] = eje_x + nx * np.cos(AA) * R
G[..., 1] = eje_y + ny * np.cos(AA) * R
alto = np.sin(AA) * R * aplasta
suelo = -1.62 * np.clip(1 - np.abs(t) ** 2.4, 0, 1) - 0.18
G[..., 2] = np.maximum(alto, suelo + (alto - suelo) * 0.12) - suelo.min() + (suelo.min() - suelo) * -0.0
G[..., 2] -= (suelo - suelo.min()) * 0.82
V, F, T = rejilla(G, cerrar_u=True)
cruasan = malla('croissant', V, F, np.stack([T[:, 1], T[:, 0]], 1), masa)
tapar(cruasan)
afuera(cruasan)

# ---------- Tostado y hojas ----------
W, H = 1024, 512
u, v = plano(W, H)
tt, aa = u * 2 - 1, v * TAU
r0, s, i = forma(tt, aa)
arriba = np.sin(aa)
p3 = np.stack([tt * 9, np.cos(aa) * 2.2, np.sin(aa) * 2.2], -1)
hojas = nubes(p3 * np.array([3.2, 1.3, 1.3]) + nubes(p3 * 0.8, 2, 3)[..., None] * 1.6, 4, 11)
lineas = 0.5 + 0.5 * np.sin((s * 7.5 + (nubes(p3 * 0.9, 3, 9) - 0.5) * 2.6) * TAU)
burbuja = nubes(p3 * 2.1, 3, 23)
surco = suave(0.16, 0.0, s) * (i > 0)
borde = suave(0.62, 0.95, s)
tono = 0.42 + 0.30 * arriba * (arriba > 0) + 0.34 * borde + 0.34 * (hojas - 0.5) + 0.07 * (lineas - 0.5) - 0.62 * surco + 0.10 * suave(-0.5, -1, arriba) + 0.14 * suave(0.7, 1, np.abs(tt))
tono = tono.clip(0, 1)[..., None]
c = mezcla(color('#ecc78a'), color('#cf8f45'), suave(0.0, 0.42, tono))
c = mezcla(c, color('#9d5a22'), suave(0.40, 0.78, tono))
c = mezcla(c, color('#62310f'), suave(0.78, 1.05, tono))
# Una nevada fina de azúcar: puntos, no manchas
azucar = suave(0.45, 0.95, arriba) * suave(0.60, 0.74, nubes(p3 * 19, 2, 45)) * (0.35 + 0.65 * nubes(p3 * 1.3, 2, 44))
c = mezcla(c, color('#f3e9da'), (azucar * 0.7)[..., None])
guardar_webp(os.path.join(salida, 'croissant.webp'), c, 80)
h = 0.05 * (hojas - 0.5) + 0.018 * (lineas - 0.5) * (1 - surco) + 0.035 * (burbuja - 0.5) + 0.012 * azucar
ex, ey = W / 19.0, H / 13.0
A = np.pad(h, 1, mode='wrap')
n = np.stack([-(A[1:-1, 2:] - A[1:-1, :-2]) * 0.5 * ex, -(A[:-2, 1:-1] - A[2:, 1:-1]) * 0.5 * ey, np.ones_like(h)], -1)
n[:, :3] = n[:, -3:] = [0, 0, 1]
n /= np.linalg.norm(n, axis=-1, keepdims=True)
guardar_webp(os.path.join(salida, 'croissant-relieve.webp'), n * 0.5 + 0.5, 78)
con_textura(masa, imagen('tostado', c))
con_textura(masa, imagen('hojas', n * 0.5 + 0.5, datos=True), 'Normal', datos=True)

# ---------- Almendras laminadas, pegadas a la masa ----------
P, N = puntos(cruasan), normales(cruasan)
az = np.random.default_rng(23)
elegidos, sitios = [], []
cand = np.where((N[:, 2] > 0.45) & (np.abs(P[:, 0]) < 5.2))[0]
az.shuffle(cand)
for k in cand:
    if all(np.linalg.norm(P[k] - P[j]) > 0.95 for j in elegidos):
        elegidos.append(k)
    if len(elegidos) >= 30:
        break
todas = []
for j, k in enumerate(elegidos):
    m = 14
    b = np.arange(m) / m * TAU
    lx, ly = az.uniform(0.42, 0.58), az.uniform(0.25, 0.33)
    ov = np.stack([np.cos(b) * lx, np.sin(b) * ly * (1 + 0.25 * np.cos(b))], 1)
    comba = lambda q: 0.10 * (q[:, 0] / lx) ** 2 * az.uniform(-0.3, 1)
    gr = 0.045
    z = comba(ov)
    capas = [np.c_[ov * 0.02, np.full(m, -gr)], np.c_[ov * 0.94, z - gr], np.c_[ov, z], np.c_[ov * 0.94, z + gr], np.c_[ov * 0.02, np.full(m, gr)]]
    V, F, _ = rejilla(np.stack(capas, 1), cerrar_u=True)
    ob = malla(f'alm{j}', V, F, material=almendra)
    soldar(ob, 1e-3)
    from mathutils import Vector, Matrix, Euler
    q = Vector(N[k]).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    ob.matrix_world = Matrix.Translation(Vector(P[k] + N[k] * 0.09)) @ q @ Euler((az.uniform(-0.28, 0.28), az.uniform(-0.2, 0.2), az.uniform(0, TAU))).to_matrix().to_4x4()
    bpy.context.view_layer.update()
    todas.append(aplicar(ob))
# Dos que cayeron al plato
for (x, y, giro) in ((3.9, -3.2, 0.4), (1.6, -4.4, 1.9)):
    ob = todas[0].copy(); ob.data = todas[0].data.copy()
    bpy.context.collection.objects.link(ob)
    W0 = puntos(ob); W0 -= W0.mean(0)
    ejes = np.linalg.svd(W0, full_matrices=False)[2]
    if np.linalg.det(ejes) < 0:
        ejes[2] *= -1
    W0 = W0 @ ejes.T
    cg, sg = math.cos(giro), math.sin(giro)
    poner_puntos(ob, W0 @ np.array([[cg, sg, 0], [-sg, cg, 0], [0, 0, 1]]) + [x, y, -0.05])
    todas.append(ob)
laminas = unir('almendras', *todas)

plato = platillo('plato', loza, oro, 1.16)
for o in (cruasan, laminas):
    o.location = (0, -1.55, 0.72)
bpy.context.view_layer.update()
piezas = [plato, cruasan, laminas]
for o in piezas:
    sombra_propia(o, distancia=5)
exportar(os.path.join(salida, 'croissant.glb'), piezas, con_normales=('almendras',))
if foto:
    vista(foto, altura=14, ancho=22, mirar=(0, 0, 2), elevacion=32)
