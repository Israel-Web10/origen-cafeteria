"""Desayuno: huevo pasado por agua en su huevera de porcelana, pan artesanal con palta y tabla de nogal.
Salida: huevo.glb, huevo-cascara.webp, pan.webp, pan-relieve.webp y palta.webp (la tabla usa madera.webp, de la chocolatera)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403

limpiar()
salida, foto = argumentos()
loza = material('loza', '#143526', 0.16, barniz=1.0)
oro = material('oro', '#d9b06a', 0.22, 1.0)
cascara = material('cascara', '#c99470', 0.55)
clara = material('clara', '#f6efe0', 0.35, barniz=0.3)
yema = material('yema', '#e8901f', 0.15, barniz=1.0)
miga = material('miga', '#e2c49a', 0.85)
corteza = material('corteza', '#7a4526', 0.7)
palta = material('palta', '#a9b05a', 0.4, barniz=0.3)
tabla_m = material('madera', '#4a2a1a', 0.5, barniz=0.2)

# ---------- Tabla ----------
def cuadro(mx, my, radio, n=9):
    out = []
    for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for a in np.linspace(0, math.pi / 2, n) + k * math.pi / 2:
            out.append((sx * (mx - radio) + radio * math.cos(a), sy * (my - radio) + radio * math.sin(a)))
    return np.array(out)


MX, MY, T = 9.6, 6.0, 1.15
an = [(0.0, 0.25), (0.14, 0.06), (0.3, 0.0), (T - 0.3, 0.0), (T - 0.12, 0.05), (T, 0.2)]
anillos = [np.c_[cuadro(MX - m, MY - m, 1.5 - m), np.full(36, z)] for z, m in an]
centro0 = anillos[0].copy()
centro0[:, :2] *= 0.02
# Muchos aros en la cara de arriba: ahí caen las sombras de lo que lleva encima
G = np.stack([centro0] + anillos + [np.c_[anillos[-1][:, :2] * k, anillos[-1][:, 2]] for k in (0.9, 0.78, 0.66, 0.54, 0.42, 0.3, 0.18, 0.02)], 1)
V, F, _ = rejilla(G, cerrar_u=True)
# Las vetas corren a lo largo de la tabla: la altura de la imagen es el largo
uv = np.stack([(V[:, 1] / MY * 0.5 + 0.5) * 0.92 + 0.04 + (V[:, 2] / T - 1) * 0.03, V[:, 0] / MX * 0.5 + 0.5], 1).clip(0, 1)
tabla = malla('tabla', V, F, uv, tabla_m)
soldar(tabla, 1e-4)

# ---------- Huevera ----------
B = np.array([4.9, 0.4, T])
perfil = np.vstack([redondear([(0, 0.22), (1.7, 0.22, 0.12), (1.85, 0.0, 0.1), (2.25, 0.0, 0.14), (2.2, 0.35, 0.2)], 3)[:-1],
                    spline([(2.12, 0.36), (1.35, 0.72), (0.74, 1.35), (0.86, 2.0), (1.66, 2.6), (2.24, 3.5), (2.42, 4.7)], 24),
                    [(2.34 + 0.09 * math.cos(b), 4.78 + 0.1 * math.sin(b)) for b in np.linspace(-0.3, math.pi + 0.3, 7)],
                    spline([(2.26, 4.7), (2.08, 3.6), (1.5, 2.85), (0, 2.55)], 9)])
huevera = torno('huevera', perfil, 64, loza)
huevera.data.materials.append(oro)
c, _ = caras(huevera)
pintar(huevera, c[:, 2] > 4.7)

# ---------- Huevo: la tapa se levanta ----------
def perfil_huevo(t):
    return 2.2 * np.sin(t) * (1 + 0.11 * np.cos(t)), 2.9 - 2.9 * np.cos(t)


BASE, CORTE = 2.72, 4.55
tt = np.linspace(0, math.pi, 400)
rr, zz = perfil_huevo(tt)
tc = float(np.interp(CORTE, zz, tt))
az = np.random.default_rng(8)
quiebre = np.interp(np.arange(72), np.arange(0, 73, 4), np.r_[(q := az.uniform(-0.09, 0.09, 18)), q[0]]) + az.uniform(-0.025, 0.025, 72)


def irregular(a, r, z, k):
    return r, z + quiebre[:, None] * k


abajo = np.stack(perfil_huevo(np.linspace(0.02, tc, 22)), 1)
arriba = np.stack(perfil_huevo(np.linspace(tc, math.pi, 13)), 1)
rc = abajo[-1, 0]
def con_uv(ob):
    """La cáscara: ángulo a lo ancho, altura del huevo entero a lo alto."""
    me = ob.data
    vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['uv'].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    uv[:, 1] = np.clip(puntos(ob)[vi, 2] / 5.8, 0, 1)
    me.uv_layers['uv'].data.foreach_set('uv', uv.ravel())


p1 = np.vstack([abajo, [(rc - 0.05, CORTE + 0.0)], [(rc - 0.09, CORTE - 0.05), (rc - 0.4, CORTE - 0.09), (rc - 0.62, CORTE - 0.2), (rc - 0.75, CORTE - 0.42), (0, CORTE - 0.55)]])
peso1 = np.r_[np.where(np.arange(22) > 19, (np.arange(22) - 19) / 2, 0), 1, 0.8, 0.3, 0.1, 0, 0]
huevo = torno('huevo', p1, 72, cascara, forma=lambda a, r, z: irregular(a, r, z, peso1), uv=True)
huevo.data.materials.append(clara)
con_uv(huevo)
c, _ = caras(huevo)
pintar(huevo, (np.hypot(c[:, 0], c[:, 1]) < rc - 0.03) & (c[:, 2] > CORTE - 0.7) & (np.hypot(c[:, 0], c[:, 1]) < np.interp(c[:, 2], abajo[:, 1], abajo[:, 0]) - 0.04))
ym = torno('yema', [(rc - 0.7, CORTE - 0.36), (rc - 0.78, CORTE - 0.24), (rc - 1.0, CORTE - 0.14), (0.45, CORTE - 0.06), (0, CORTE - 0.05)], 40, yema)
ym.data['abierta'] = True
p2 = np.vstack([[(0, 0.10), (rc - 0.95, 0.10), (rc - 0.72, 0.03), (rc - 0.35, -0.02), (rc - 0.07, 0.0), (rc - 0.04, 0.02)], arriba - [0, CORTE]])
peso2 = np.r_[0, 0, 0.1, 0.3, 0.9, 1, 1, 0.5, np.zeros(11)]
tapa = torno('tapa', p2, 72, cascara, forma=lambda a, r, z: irregular(a, r, z, peso2), uv=True)
tapa.data.materials.append(clara)
tapa.data.transform(__import__('mathutils').Matrix.Translation((0, 0, CORTE)))
con_uv(tapa)
tapa.data.transform(__import__('mathutils').Matrix.Translation((0, 0, -CORTE)))
c, d = caras(tapa)
pintar(tapa, (d[:, 2] < -0.3) & (c[:, 2] < 0.16) & (np.hypot(c[:, 0], c[:, 1]) < rc - 0.05))
for o in (huevera,):
    o.location = B
for o in (huevo, ym):
    o.location = B + [0, 0, BASE]
tapa.location = B + [0, 0, BASE + CORTE + 0.02]
u, v = plano(512, 256)
aro = np.dstack([np.cos(u * TAU) * np.sin(v * math.pi), np.sin(u * TAU) * np.sin(v * math.pi), np.cos(v * math.pi)])
tono = nubes(aro * 2.4, 3, 2)
piel = mezcla(color('#d2a98b'), color('#b48464'), suave(0.25, 0.75, tono)[..., None])
pecas = suave(0.70, 0.80, nubes(aro * 26, 2, 7)) * suave(0.35, 0.7, nubes(aro * 3, 2, 17))
piel = mezcla(piel, color('#8d5a3c'), (pecas * 0.6)[..., None]) * (0.97 + 0.06 * nubes(aro * 60, 2, 3)[..., None])
guardar_webp(os.path.join(salida, 'huevo-cascara.webp'), piel, 80)
con_textura(cascara, imagen('cascara', piel))

# ---------- Pan: dos rebanadas de hogaza ----------
def silueta(n=72):
    P = spline([(-3.9, 0.5), (-4.35, 1.8), (-3.9, 3.7), (-2.2, 5.05), (0.2, 5.45), (2.6, 4.9), (4.1, 3.4), (4.4, 1.6), (3.8, 0.35), (1.6, 0.0), (-1.8, 0.05)], n, cerrada=True)
    return P - [0, 2.7]


S = silueta()
if ((S[:, 0] * np.roll(S[:, 1], -1) - np.roll(S[:, 0], -1) * S[:, 1]).sum()) < 0:
    S = S[::-1]
nS = np.stack([np.roll(S[:, 1], -1) - np.roll(S[:, 1], 1), -(np.roll(S[:, 0], -1) - np.roll(S[:, 0], 1))], 1)
nS /= np.linalg.norm(nS, axis=1, keepdims=True)


def rebanada(nombre, grueso, semilla):
    an = [(0, 0.12), (0.05, 0.0), (grueso * 0.5, -0.06), (grueso - 0.05, 0.0), (grueso, 0.12)]
    bulto = (nubes(np.c_[S * 0.8, np.full(len(S), semilla)], 3, 4) - 0.5) * 0.5
    A = [np.c_[S + nS * (bulto[:, None] - m), np.full(len(S), z)] for z, m in an]
    for k in (0.8, 0.5, 0.2, 0.0):
        a = A[4].copy(); a[:, :2] *= k; A.append(a)
    fondo = A[0].copy(); fondo[:, :2] *= 0
    G = np.stack([fondo] + A, 1)
    V, F, _ = rejilla(G, cerrar_u=True)
    uv = np.stack([V[:, 0] / 10 + 0.5, V[:, 1] / 10 + 0.5], 1).clip(0, 1)
    ob = malla(nombre, V, F, uv, corteza)
    soldar(ob, 1e-4)
    ob.data.materials.append(miga)
    c, d = caras(ob)
    pintar(ob, np.abs(d[:, 2]) > 0.8)
    return ob


pan1, pan2 = rebanada('pan1', 1.25, 1), rebanada('pan2', 1.15, 4)
pan1.location, pan1.rotation_euler = (-4.6, 1.9, T), (0, 0, math.radians(14))
pan2.location, pan2.rotation_euler = (-3.6, -1.5, T + 0.62), (math.radians(8.5), math.radians(-3), math.radians(-12))
u, v = plano(1024, 1024)
x, y = (u - 0.5) * 10, (v - 0.5) * 10
q = np.dstack([x, y, x * 0])
hoyos = np.zeros_like(u)
torcido = (np.dstack([nubes(q * 0.9, 3, 5), nubes(q * 0.9, 3, 6), u * 0]) - 0.5)
for n, sem, corte in ((7, 3, 0.55), (16, 9, 0.42), (38, 15, 0.3)):
    d1, _, k = celdas(np.clip(u + torcido[..., 0] * 0.9 / n, 0, 1), np.clip(v + torcido[..., 1] * 0.9 / n, 0, 1), n, n, sem, False)
    rad = np.where(k > corte, 0.18 + 0.34 * (k - corte), 0)
    hoyos = np.maximum(hoyos, suave(rad + 1e-6, rad * 0.45, d1) * (rad > 0) * [1, 0.85, 0.55][{7: 0, 16: 1, 38: 2}[n]])
fuera = np.full(u.shape, -1.0)
dist = np.full(u.shape, 99.0)
for i in range(len(S)):  # distancia a la corteza
    a, b = S[i], S[(i + 1) % len(S)]
    ab = b - a
    k = np.clip(((x - a[0]) * ab[0] + (y - a[1]) * ab[1]) / (ab @ ab), 0, 1)
    dist = np.minimum(dist, np.hypot(x - a[0] - ab[0] * k, y - a[1] - ab[1] * k))
adentro = suave(0.2, 0.95, dist)
hoyos = hoyos * adentro
grano = nubes(q * 7, 4, 2)
alto = -hoyos * 1.0 + grano * 0.16 + nubes(q * 22, 2, 8) * 0.06
pan = mezcla(color('#e9d2ac'), color('#dcbb8c'), grano[..., None])
pan = mezcla(pan, color('#b98f60'), (hoyos * 0.62)[..., None])
tostado = suave(0.45, 0.75, nubes(q * 0.7, 3, 21)) * 0.5 + suave(1.0, 0.1, dist) * 0.75
pan = mezcla(pan, color('#b67a42'), (tostado * (0.55 + 0.45 * grano)).clip(0, 0.9)[..., None])
guardar_webp(os.path.join(salida, 'pan.webp'), pan.reshape(512, 2, 512, 2, 3).mean((1, 3)), 78)
guardar_webp(os.path.join(salida, 'pan-relieve.webp'), relieve(alto.reshape(512, 2, 512, 2).mean((1, 3)), 5.5), 72)
con_textura(miga, imagen('pan', pan))

# ---------- Palta: abanico de láminas ----------
def lamina(i, n=6):
    m, k = 22, 10
    t = np.linspace(0, 1, m)
    ang = math.pi * (0.06 + 0.88 * t)
    # Media luna: por fuera la pera, por dentro el hueco de la semilla
    fx, fy = -np.cos(ang) * (2.45 + 0.25 * np.cos(ang)), np.sin(ang) * 1.5
    gx, gy = -np.cos(ang) * 2.0, np.sin(ang) * 0.42 - 0.1 * np.sin(ang) ** 6
    a = np.arange(k) / k * TAU
    c, s = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.6, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.6
    G = np.empty((k, m, 3))
    g = 0.17 * np.sqrt(np.clip(1 - (2 * t - 1) ** 8, 0, 1))
    for j in range(k):
        w = 0.5 + 0.5 * c[j]
        G[j, :, 0] = mezcla(gx, fx, w)
        G[j, :, 1] = mezcla(gy, fy, w)
        G[j, :, 2] = s[j] * g
    V, F, _ = rejilla(G, cerrar_u=True)
    w = np.repeat(0.5 + 0.5 * c, m)
    ob = malla(f'lamina{i}', V, F, np.stack([np.tile(t, k), w], 1), palta)
    tapar(ob); afuera(ob)
    ob.rotation_euler = (math.radians(26), math.radians(-4), math.radians(-22 + i * 5.5))
    ob.location = (-1.45 + i * 0.42 - 2.2, -2.75 + i * 0.52, T + 1.98 + i * 0.05)
    return ob


laminas = [lamina(i) for i in range(6)]
bpy.context.view_layer.update()
for o in laminas:
    aplicar(o)
lam = unir('palta', *laminas)
u, v = plano(128, 128)
verde = mezcla(color('#e2d796'), color('#9aa352'), suave(0.15, 0.8, v)[..., None])
verde = mezcla(verde, color('#40592a'), suave(0.86, 0.98, v)[..., None]) * (0.95 + 0.1 * nubes(np.dstack([u * 12, v * 20, u * 0]), 3, 3)[..., None])
guardar_webp(os.path.join(salida, 'palta.webp'), verde, 80)
con_textura(palta, imagen('palta', verde))
con_textura(tabla_m, bpy.data.images.load(os.path.join(salida, 'madera.webp')))

pan1_, pan2_ = pan1, pan2
bpy.context.view_layer.update()
for o in (pan1, pan2):
    aplicar(o)
pan = unir('pan', pan1_, pan2_)
piezas = [tabla, huevera, huevo, ym, tapa, pan, lam]
bpy.context.view_layer.update()
for o in piezas:
    # La tapa se levanta: ni ella oscurece al huevo ni el huevo a ella
    for otra in piezas:
        otra.hide_render = (otra is tapa) != (o is tapa)
    sombra_propia(o, distancia=5)
for o in piezas:
    o.hide_render = False
exportar(os.path.join(salida, 'huevo.glb'), piezas)
if foto:
    vista(foto, altura=16, ancho=22, mirar=(0, 0, 3), elevacion=28)
