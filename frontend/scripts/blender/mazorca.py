"""Mazorca de cacao partida a lo largo: la mitad de arriba se levanta y deja ver los granos con su pulpa blanca.
Salida: mazorca.glb (con un grano seco, que la web repite), mazorca.webp y mazorca-relieve.webp."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403

limpiar()
salida, foto = argumentos()
piel = material('cascara', '#8c3b22', 0.5, barniz=0.3)
pulpa = material('pulpa', '#ecd9b4', 0.6)
baba = material('mucilago', '#f3eadc', 0.18, barniz=1.0)
seco = material('grano', '#4a2817', 0.6)

LARGO, GAJOS = 8.9, 10


def base(t):
    """Radio medio a lo largo: hombros redondos junto al tallo y punta fina."""
    return 3.95 * np.clip(np.sin(np.pi * np.clip(t, 0, 1) ** 0.84), 0, 1) ** 0.60 * (1.05 - 0.22 * t) + 0.0


def radio(t, a):
    k = suave(0.02, 0.2, t) * suave(1.0, 0.82, t)
    ola = np.abs(np.cos(a * GAJOS / 2 + 0.15 * np.sin(t * 9))) ** 0.75  # surcos estrechos y lomos anchos
    doble = 0.5 + 0.5 * np.cos(a * GAJOS + np.pi)
    q = np.stack([t * 7, np.cos(a) * 1.8, np.sin(a) * 1.8], -1)
    verrugas = nubes(q * 1.7, 3, 5) - 0.5
    return base(t) * (0.90 + 0.115 * ola * k + 0.012 * doble * k) + verrugas * 0.42 * k


def eje_z(t):
    return 0.55 * np.clip((t - 0.72) / 0.28, 0, 1) ** 2  # la punta se levanta un poco


NT, NA = 84, 34
t = np.linspace(0, 1, NT)
t = t + 0.035 * np.sin(t * TAU) * -1  # más puntos en los extremos
x = (t * 2 - 1) * LARGO


def mitad(nombre, a0, a1):
    a = np.linspace(a0, a1, NA)
    AA, TT = np.meshgrid(a, t, indexing='ij')
    R = radio(TT, AA)
    fuera = np.stack([np.broadcast_to(x, R.shape), -np.cos(AA) * R, np.sin(AA) * R], -1)
    # El corte: carne clara de casi un centímetro y, dentro, el hueco de los granos
    hueco = np.clip(base(t) - 1.05, 0, None) * suave(0.0, 0.12, t) * suave(1.0, 0.86, t)
    signo = 1 if a0 < math.pi / 2 else -1
    dentro = []
    for b, prof in ((0, 0), (0.05, 0.10), (0.25, 0.5), (0.6, 0.86), (1.0, 1.0), (1.4, 0.86), (1.75, 0.5), (1.95, 0.10), (2.0, 0)):
        dentro.append(np.stack([x * (0.985 if prof else 1) , np.cos(b * math.pi / 2) * hueco * (1 if signo > 0 else 1), signo * prof * hueco * 0.86], -1))
    dentro = np.stack(dentro)
    if signo > 0:
        # fuera va de -y a +y; por dentro se vuelve de +y a -y
        G = np.concatenate([fuera, dentro])
    else:
        G = np.concatenate([fuera, dentro[::-1]])
    V, F, _ = rejilla(G, cerrar_u=True)
    k = len(G)
    uv = np.stack([np.repeat(np.r_[a / TAU, np.full(len(dentro), 0.5)], NT), np.tile(t, k)], 1).clip(0, 1)
    ob = malla(nombre, V, F, uv, piel)
    ob.data.materials.append(pulpa)
    filas = np.repeat(np.arange(k), NT - 1)
    pintar(ob, filas >= NA - 1)
    soldar(ob, 1e-4)
    afuera(ob)
    return ob


abajo = mitad('abajo', math.pi, TAU)
arriba = mitad('arriba', 0, math.pi)

# Tallo, en la mitad de abajo
tallo = tubo('tallo', spline([(-LARGO + 0.35, 0, -0.1), (-LARGO - 0.5, 0, 0.0), (-LARGO - 1.5, 0.1, 0.35)], 8), np.array([0.62, 0.5, 0.42, 0.38, 0.36, 0.36, 0.4, 0.46]), 12, piel, uv=True)
me = tallo.data
me.uv_layers['uv'].data.foreach_set('uv', np.tile(np.array([0.75, 0.004], np.float32), len(me.loops)))
abajo = unir('abajo', tallo, abajo)

# ---------- Granos frescos, en hileras y cubiertos de pulpa ----------
az = np.random.default_rng(3)


def grano(nombre, mat, rx, ry, rz, nu=14, nv=9, surco=0.0):
    b = np.linspace(0, math.pi, nv)
    a = np.arange(nu) / nu * TAU
    B, A = np.meshgrid(b, a)
    G = np.stack([-np.cos(B) * rx, np.sin(B) * np.cos(A) * ry * (1 - 0.18 * np.cos(B)), np.sin(B) * np.sin(A) * rz], -1)
    if surco:
        G *= (1 + surco * (nubes(G * np.array([0.8, 2.6, 2.6]), 3, 6)[..., None] - 0.5))
    V, F, _ = rejilla(G, cerrar_u=True)
    ob = malla(nombre, V, F, material=mat)
    soldar(ob, 1e-4)
    afuera(ob)
    return ob


frescos = []
# Tres hileras al tresbolillo; cada grano, atravesado, como crecen
for fila, (fy, sube, desfase) in enumerate([(-1.95, 0.30, 0.0), (0.0, 0.0, 0.5), (1.95, 0.30, 0.0)]):
    for k in range(9):
        tx = 0.150 + (k + desfase) * 0.082
        hondo = float(np.clip(base(np.array(tx)) - 1.05, 0, None) * suave(0, 0.12, tx) * suave(1.0, 0.86, tx))
        lim = hondo / 2.95
        if lim < (0.52 if fila != 1 else 0.40):
            continue
        ry = 1.12 * lim ** 0.55 * az.uniform(0.93, 1.05)
        ob = grano(f'f{len(frescos)}', baba, 0.78 * az.uniform(0.92, 1.06), ry, 0.80 * az.uniform(0.92, 1.05), 20, 14, 0.12)
        ob.location = ((tx * 2 - 1) * LARGO + az.uniform(-0.08, 0.08), fy * lim ** 0.85 + az.uniform(-0.08, 0.08), -0.12 + sube * lim * 0.6 + az.uniform(-0.12, 0.10))
        ob.rotation_euler = (az.uniform(-0.2, 0.2) + fy * 0.16, az.uniform(-0.2, 0.2), az.uniform(-0.28, 0.28) + (k - 4) * 0.03)
        frescos.append(ob)
bpy.context.view_layer.update()
for o in frescos:
    aplicar(o)
granos = unir('granos', *frescos)
# La pulpa los une: una sola piel que se mete por los huecos
modificar(granos, 'REMESH', mode='VOXEL', voxel_size=0.115)
modificar(granos, 'SMOOTH', factor=0.6, iterations=7)
V, N0 = puntos(granos), normales(granos)
poner_puntos(granos, V + N0 * ((nubes(V * 2.2, 3, 77) - 0.5) * 0.16)[:, None])
modificar(granos, 'DECIMATE', ratio=0.30)
granos.data.polygons.foreach_set('use_smooth', np.ones(len(granos.data.polygons), bool))
if not granos.data.materials:
    granos.data.materials.append(baba)

seco_ob = grano('grano', seco, 1.12, 0.66, 0.42, 18, 12, 0.34)

# ---------- Piel: del amarillo de los surcos al granate de los lomos ----------
W, H = 1024, 1024
u, v = plano(W, H)
a = u * TAU
q = np.stack([v * 9, np.cos(a) * 2.3, np.sin(a) * 2.3], -1)
lomo = np.abs(np.cos(a * GAJOS / 2 + 0.15 * np.sin(v * 9))) ** 0.75
nube = nubes(q * 0.8, 4, 12)
tono = (lomo * 0.55 + (nube - 0.5) * 1.1 + 0.18 * suave(0.55, 1.0, v) + 0.16).clip(0, 1)[..., None]
c = mezcla(color('#c98a35'), color('#a4502a'), suave(0.18, 0.55, tono))
c = mezcla(c, color('#6d2620'), suave(0.5, 0.95, tono))
poros = suave(0.66, 0.78, nubes(q * 5.5, 2, 31))
c = mezcla(c, color('#3c1712'), (poros * 0.42)[..., None]) * (0.93 + 0.14 * nubes(q * 9, 2, 8)[..., None])
tierra = suave(0.10, 0.0, v)[..., None]
c = mezcla(c, color('#5c4327'), tierra * 0.8)
guardar_webp(os.path.join(salida, 'mazorca.webp'), c.reshape(512, 2, 512, 2, 3).mean((1, 3)), 80)
h = 0.16 * (nubes(q * 2.6, 3, 15) - 0.5) + 0.05 * (nubes(q * 8, 2, 16) - 0.5) - 0.05 * poros
h = h.reshape(512, 2, 512, 2).mean((1, 3))
ex, ey = 512 / 23.0, 512 / 19.0
A = np.pad(h, 1, mode='edge')
n = np.stack([-(A[1:-1, 2:] - A[1:-1, :-2]) * 0.5 * ex, -(A[:-2, 1:-1] - A[2:, 1:-1]) * 0.5 * ey, np.ones_like(h)], -1)
n /= np.linalg.norm(n, axis=-1, keepdims=True)
guardar_webp(os.path.join(salida, 'mazorca-relieve.webp'), n * 0.5 + 0.5, 74)
con_textura(piel, imagen('piel', c))
con_textura(piel, imagen('rugoso', n * 0.5 + 0.5, datos=True), 'Normal', datos=True)

# Sombras propias: la de abajo, abierta; la de arriba, aparte
bpy.context.view_layer.update()
arriba.hide_render = seco_ob.hide_render = True
sombra_propia(abajo, distancia=5)
sombra_propia(granos, distancia=3)
arriba.hide_render = False
abajo.hide_render = granos.hide_render = True
sombra_propia(arriba, distancia=5)
for o in (abajo, granos, arriba):
    o.hide_render = False
seco_ob.hide_render = False
sombra_propia(seco_ob, distancia=1)

# Apoyada y un poco inclinada hacia quien mira. La bisagra de la tapa: el canto de atrás
ALTO = 3.72
for o in (abajo, granos):
    o.location.z = ALTO
bis = float(base(np.array(0.42))) * 0.98
arriba.data.transform(__import__('mathutils').Matrix.Translation((0, -bis, 0)))
arriba.location = (0, bis, ALTO)
seco_ob.location = (0, 0, 0.4)
bpy.context.view_layer.update()
exportar(os.path.join(salida, 'mazorca.glb'), [abajo, granos, arriba, seco_ob])
if foto:
    arriba.rotation_euler = (math.radians(-118), 0, 0)
    vista(foto, altura=16, ancho=24, mirar=(0, 0, 3), elevacion=32)
