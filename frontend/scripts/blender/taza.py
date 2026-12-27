"""Taza de porcelana con su plato, su cuchara y un capuchino con hoja dibujada (categoría Cafés y Nuestro local).
Salida: taza.glb y cafe.webp (el dibujo de la leche)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403


def dibujo_de_leche(tam=768):
    """Hoja (rosetta) hecha como en la vida real: gotas de leche que empujan a las anteriores y un trazo final que las parte.
    Cada píxel deshace los pasos hacia atrás hasta saber en qué gota cayó («marmoleado matemático»)."""
    final, tam = tam, tam * 2  # se dibuja al doble y se reduce: las líneas finas quedan enteras
    y, x = np.mgrid[0:tam, 0:tam]
    p = np.stack([(x + 0.5) / tam * 2 - 1, 1 - (y + 0.5) / tam * 2], -1)
    onda = np.stack([nubes(np.dstack([p * 2.3, np.zeros((tam, tam, 1))]), 3, 5), nubes(np.dstack([p * 2.3, np.ones((tam, tam, 1)) * 9]), 3, 8)], -1) - 0.5
    q = p + onda * 0.045
    pasos = []
    capas = 12
    for i in range(capas):  # leche y, encima, un poco de café: cada gota empuja a las anteriores y quedan hojas finas
        k = i / (capas - 1)
        y0 = -0.29 + 0.80 * k
        pasos.append(('gota', (0.02 * (-1) ** i, y0), 0.185 - 0.075 * k, 1))
        if i < capas - 1:
            pasos.append(('gota', (0.02 * (-1) ** i, y0 + 0.03), 0.098 - 0.034 * k, 0))
    pasos.append(('gota', (0, 0.57), 0.125, 1))
    pasos.append(('trazo', (0, -1), 0.30, 0.03))
    leche = np.zeros((tam, tam))
    borde = np.full((tam, tam), 9.0)  # distancia al límite más cercano, para difuminarlo
    vivo = np.ones((tam, tam), bool)
    for paso in reversed(pasos):
        if paso[0] == 'trazo':
            _, d, a, l = paso
            q = q - np.array(d) * (a * l / (np.abs(q[..., 0:1]) + l)) * suave(1.0, 0.55, np.linalg.norm(q, axis=-1, keepdims=True))
            continue
        _, c, r, color = paso
        v = q - np.array(c)
        d2 = (v ** 2).sum(-1)
        dentro = vivo & (d2 < r * r)
        leche[dentro] = color
        borde = np.where(vivo, np.minimum(borde, np.abs(np.sqrt(d2) - r)), borde)
        vivo &= ~dentro
        q = np.where(vivo[..., None], np.array(c) + v * np.sqrt(np.maximum(1 - r * r / np.maximum(d2, 1e-9), 0))[..., None], q)
    # Bordes suaves, como espuma sobre crema
    for _ in range(2):
        leche = (leche + np.roll(leche, 1, 0) + np.roll(leche, -1, 0) + np.roll(leche, 1, 1) + np.roll(leche, -1, 1)) / 5
    radio = np.linalg.norm(p, axis=-1)
    grano = nubes(np.dstack([p * 30, np.zeros((tam, tam, 1))]), 4, 21)
    vetas = nubes(np.dstack([(p + onda * 0.5) * 5, np.zeros((tam, tam, 1))]), 4, 33)
    crema = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    cafe = mezcla(crema('#a5652f'), crema('#7c431c'), (suave(0.25, 0.8, vetas) * 0.55 + suave(0.72, 1.0, radio) * 0.75).clip(0, 1)[..., None])
    cafe = cafe * (0.93 + 0.14 * grano[..., None])
    espuma = mezcla(crema('#f4e6cf'), crema('#e9d2ae'), suave(0.35, 0.8, vetas)[..., None]) * (0.975 + 0.05 * grano[..., None])
    halo = np.exp(-(borde / 0.018) ** 2)[..., None] * (1 - leche[..., None]) * 0.35
    c = mezcla(cafe, espuma, leche[..., None])
    c = mezcla(c, crema('#c98b50'), halo)
    # Burbujas finas pegadas a la loza
    az = np.random.default_rng(4)
    for _ in range(260):
        a, r = az.uniform(0, TAU), 1 - abs(az.normal(0, 0.035)) - 0.012
        t = az.uniform(0.004, 0.011)
        d = np.hypot(p[..., 0] - r * math.cos(a), p[..., 1] - r * math.sin(a))
        c = mezcla(c, crema('#e2bd8a'), (suave(t, t * 0.6, d) * 0.45)[..., None])
    return c.reshape(final, 2, final, 2, 3).mean((1, 3)).clip(0, 1)


def pared(z):
    """Radio de la taza por fuera a cada altura."""
    return np.interp(z, FUERA[:, 1], FUERA[:, 0])


limpiar()
salida, foto = argumentos()
loza = material('loza', '#143526', 0.16, barniz=1.0)
clara = material('loza-clara', '#efe9dc', 0.2, barniz=1.0)
oro = material('oro', '#d9b06a', 0.22, 1.0)
cafe = material('cafe', '#8a5227', 0.34, barniz=0.5)

# ---------- Taza ----------
FUERA = spline([(2.3, 0.9), (3.1, 1.08), (4.02, 1.92), (4.52, 3.25), (4.68, 4.6), (4.92, 6.0)], 17)
dentro = spline([(4.66, 6.0), (4.43, 4.6), (4.26, 3.35), (3.76, 2.2), (2.8, 1.5), (1.5, 1.24), (0, 1.2)], 13)
pie = redondear([(0, 0.5), (1.85, 0.5, 0.18), (1.98, 0.0, 0.1), (2.42, 0.0, 0.12), (2.3, 0.9)], 3)
labio = np.array([(4.79 + 0.13 * math.cos(a), 6.0 + 0.15 * math.sin(a)) for a in np.linspace(0, math.pi, 7)])
perfil = np.vstack([pie[:-1], FUERA, labio[1:-1], dentro])
n = 80
taza = torno('taza', perfil, n, loza)
taza.data.materials.append(clara)
taza.data.materials.append(oro)
# Qué acabado lleva cada parte: por fuera, el color de la casa; el filo, oro; por dentro, marfil
centros = np.empty(len(taza.data.polygons) * 3, np.float32); taza.data.polygons.foreach_get('center', centros)
centros = centros.reshape(-1, 3)
caras = np.empty(len(taza.data.polygons) * 3, np.float32); taza.data.polygons.foreach_get('normal', caras)
caras = caras.reshape(-1, 3)
r = np.hypot(centros[:, 0], centros[:, 1])
hacia_dentro = (caras[:, 0] * centros[:, 0] + caras[:, 1] * centros[:, 1]) < 0
cual = np.where((centros[:, 2] > 1.12) & (hacia_dentro | (r < 1.7)), 1, 0)
cual[centros[:, 2] > 5.9] = 2
taza.data.polygons.foreach_set('material_index', cual.astype(np.int32))

# Asa: una oreja con los extremos ensanchados, como barro unido a mano
camino = spline([(pared(4.85) - 0.12, 0, 4.8), (5.7, 0, 5.36), (6.9, 0, 5.1), (7.34, 0, 4.1), (6.8, 0, 2.98), (5.6, 0, 2.18), (pared(1.95) - 0.12, 0, 1.95)], 34)
t = np.linspace(0, 1, len(camino))
abre = np.exp(-(t / 0.075) ** 2) + np.exp(-((1 - t) / 0.085) ** 2)
grosor = np.stack([0.30 + 0.34 * abre, 0.52 - 0.1 * np.sin(t * math.pi) + 0.42 * abre], 1)
a = np.arange(14) / 14 * TAU
ovalo = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.85, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.85], 1)
asa = tubo('asa', camino, grosor, material=loza, tapas=False, seccion=ovalo)
V = puntos(asa)
rr = np.hypot(V[:, 0], V[:, 1])
piel = pared(np.clip(V[:, 2], 0.8, 6)) - 0.02
fuera = rr < piel  # lo que quedaría dentro de la taza se lleva a su piel
V[fuera, :2] *= (piel / np.maximum(rr, 1e-6))[fuera, None]
poner_puntos(asa, V)
taza = unir('taza', asa, taza)

# ---------- Café ----------
R, alto = float(np.interp(5.05, dentro[::-1, 1], dentro[::-1, 0])), 5.05
anillos = np.array([0, 0.18, 0.36, 0.54, 0.7, 0.83, 0.92, 0.97, 1.0])
G = np.stack([np.stack([r * R * np.cos(np.arange(64) / 64 * TAU), r * R * np.sin(np.arange(64) / 64 * TAU), np.full(64, alto + 0.10 * suave(0.9, 1.0, r) - 0.02)], 1) for r in anillos], 1)
V, F, _ = rejilla(G, cerrar_u=True)
taza_uv = np.stack([V[:, 0] / R * 0.5 + 0.5, V[:, 1] / R * 0.5 + 0.5], 1)
liquido = malla('cafe', V, F[:, ::-1], taza_uv, cafe)
soldar(liquido)
liquido.data['abierta'] = True
pintura = dibujo_de_leche()
guardar_webp(os.path.join(salida, 'cafe.webp'), pintura, 84)
con_textura(cafe, imagen('cafe', pintura))

# ---------- Plato ----------
plato = platillo('plato', loza, oro)
taza.location.z = liquido.location.z = 0.54

# ---------- Cuchara ----------
cuchara = cucharilla('cuchara', 11.2, oro)
# Apoyada en el plato: el cuenco, delante de la taza; el mango, sobre el filo
cuchara.rotation_euler = (math.radians(-6.2), 0, math.radians(-99))
cuchara.location = (-3.1, -5.3, 1.46)

eje_en(liquido, (0, 0, alto + 0.54))  # el café se mece alrededor de su propia superficie
piezas = [taza, liquido, plato, cuchara]
for o in piezas:
    bpy.context.view_layer.update()
    sombra_propia(o, distancia=5)
exportar(os.path.join(salida, 'taza.glb'), piezas)
if foto:
    vista(foto, altura=13, ancho=20, mirar=(0.6, 0, 2.6), elevacion=27)
