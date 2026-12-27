"""Una pieza de chocolate con su mazorca en relieve (la web la repite en los cinco sabores) y el papel dorado que la envolvía.
Salida: tableta.glb, tableta-relieve.webp, tableta-oro.webp (dónde va el pan de oro) y papel-relieve.webp."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403


def mazorca_en_relieve(tam=512):
    """Alturas (0–1) del dibujo de la cara: un marco fino y una mazorca con sus dos hojas."""
    y, x = np.mgrid[0:tam, 0:tam]
    x, y = (x + 0.5) / tam * 2 - 1, 1 - (y + 0.5) / tam * 2
    h = np.zeros((tam, tam))
    # Marco: un surco cuadrado de esquinas redondas
    d = np.linalg.norm(np.maximum(np.stack([np.abs(x), np.abs(y)], -1) - 0.62, 0), axis=-1) + np.minimum(np.maximum(np.abs(x), np.abs(y)) - 0.62, 0) - 0.13
    h -= 0.5 * np.exp(-(d / 0.018) ** 2)
    # Mazorca inclinada, con cinco gajos
    g = math.radians(-38)
    u, v = x * math.cos(g) + y * math.sin(g), -x * math.sin(g) + y * math.cos(g)
    v = v + 0.03
    t = np.clip((v + 0.56) / 1.08, 0, 1)
    ancho = 0.30 * np.sin(np.pi * t ** 0.86) ** 0.62 * (1 - 0.16 * t) + 1e-6
    s = u / ancho
    dentro = (np.abs(s) < 1) & (t > 0) & (t < 1)
    lomo = np.sqrt(np.clip(1 - s ** 2, 0, 1))
    gajos = np.abs(np.cos(np.arcsin(np.clip(s, -1, 1)) * 2.5)) ** 0.6
    cuerpo = lomo * (0.62 + 0.38 * gajos)
    h = np.where(dentro, np.maximum(h, 0) + cuerpo * 0.95, h)
    # Tallo y hojas
    tallo = np.exp(-((u - 0.02) / 0.035) ** 2) * suave(0.72, 0.68, v) * suave(0.46, 0.5, v)
    h = np.maximum(h, tallo * 0.55)
    for lado in (-1, 1):
        a = math.radians(62 * lado)
        p, q = u * math.cos(a) + (v - 0.5) * math.sin(a), -u * math.sin(a) + (v - 0.5) * math.cos(a)
        k = np.clip(q / 0.46, 0, 1)
        w = 0.105 * np.sin(np.pi * k ** 0.8) + 1e-6
        hoja = (np.abs(p) < w) & (q > 0) & (q < 0.46)
        nervio = 1 - 0.55 * np.exp(-(p / 0.012) ** 2)
        venas = 0.86 + 0.14 * np.cos((q - np.abs(p) * 0.9) * 90)
        h = np.where(hoja & ~dentro, np.maximum(h, np.sqrt(np.clip(1 - (p / w) ** 2, 0, 1)) * 0.5 * nervio * venas), h)
    # El pan de oro cubre la mazorca y las hojas, gastado en los bordes como si se hubiera puesto a pincel
    gasto = nubes(np.dstack([x * 9, y * 9, np.zeros_like(x)]), 3, 31)
    oro = suave(0.06, 0.3, h) * suave(0.24, 0.40, gasto + 0.35 * np.clip(h, 0, 1))
    for _ in range(3):
        h = (h * 2 + np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1)) / 6
    # Un poco de vida: la superficie del chocolate nunca es un espejo perfecto
    h = h + nubes(np.dstack([x * 2.4, y * 2.4, np.zeros_like(x)]), 3, 4) * 0.10
    return h, oro


limpiar()
salida, foto = argumentos()
choco = material('chocolate', '#3d1f12', 0.32, barniz=0.4)
papel = material('papel-dorado', '#d9b06a', 0.3, 1.0)

# ---------- La pieza: un cuadrado de cantos biselados ----------
LADO = 2.25


def contorno(medio, esquina, n=11):
    """Cuadrado de esquinas redondas, en orden contrario al reloj."""
    out = []
    for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for a in np.linspace(0, math.pi / 2, n):
            a = a + k * math.pi / 2
            out.append((sx * (medio - esquina) + esquina * math.cos(a), sy * (medio - esquina) + esquina * math.sin(a)))
    return np.array(out)


capas = [(0.0, 0.10), (0.03, 0.03), (0.10, 0.0), (0.62, 0.035), (0.68, 0.055), (0.93, 0.36), (1.0, 0.44), (1.02, 0.52)]
anillos = [np.c_[contorno(LADO - m, 0.34 - m * 0.3), np.full(44, z)] for z, m in capas]
for k in (0.72, 0.4, 0.0):
    a = anillos[7].copy()
    a[:, :2] *= k
    a[:, 2] = 1.02
    anillos.append(a)
base = anillos[0].copy(); base[:, :2] = 0
G = np.stack([base] + anillos, 1)
V, F, _ = rejilla(G, cerrar_u=True)
uv = V[:, :2] / LADO * 0.5 + 0.5
pieza = malla('pieza', V, F, uv, choco)
soldar(pieza, 1e-4)
V = puntos(pieza)
ao = pieza.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
s = 0.42 + 0.58 * suave(-0.05, 0.42, V[:, 2])
s = np.where(np.hypot(V[:, 0], V[:, 1]) < 0.1, np.where(V[:, 2] < 0.5, 0.2, 1), s)
ao.data.foreach_set('color', np.repeat(s[:, None], 4, 1).astype(np.float32).ravel())
alturas, oro = mazorca_en_relieve()
relieve_pieza = relieve(alturas, 17)
guardar_webp(os.path.join(salida, 'tableta-oro.webp'), np.repeat(oro[::2, ::2, None], 3, 2), 70)
guardar_webp(os.path.join(salida, 'tableta-relieve.webp'), relieve_pieza, 88)

# ---------- El papel dorado, arrugado de verdad ----------
az = np.random.default_rng(11)
PLIEGUES = [(az.uniform(0, math.pi), az.uniform(0.16, 0.62), az.uniform(0, 1), az.uniform(0.5, 1)) for _ in range(9)]
FINOS = [(az.uniform(0, math.pi), az.uniform(0.7, 2.1), az.uniform(0, 1), az.uniform(0.3, 1)) for _ in range(16)]


def dobleces(p, lista, onda):
    """Suma de pliegues rectos con quiebre: lo que le pasa a una hoja de aluminio al alisarla con los dedos."""
    q = p + onda * 0.35  # casi rectos: el papel de aluminio quiebra, la tela ondula
    h = 0
    for a, f, d, k in lista:
        s = (q[..., 0] * math.cos(a) + q[..., 1] * math.sin(a)) * f + d
        h = h + k / f * np.abs(s - np.floor(s) - 0.5)
    return h


MITAD = 5.1
m = 58
t = np.linspace(-1, 1, m)
X, Y = np.meshgrid(t, t, indexing='ij')
borde = 1 + 0.035 * (nubes(np.stack([X * 3, Y * 3, X * 0], -1), 3, 2) - 0.5) * 2
P = np.stack([X * MITAD * borde, Y * MITAD * borde], -1)
onda = np.stack([nubes(np.dstack([P * 0.5, X * 0]), 2, 3), nubes(np.dstack([P * 0.5, X * 0 + 5]), 2, 3)], -1) * 0.8
lejos = np.maximum(np.abs(P[..., 0]), np.abs(P[..., 1]))
sube = suave(2.0, 5.4, lejos)
z = 0.03 + dobleces(P, PLIEGUES, onda) * 0.11 * (0.12 + 0.88 * suave(1.7, 3.4, lejos)) + 0.55 * sube ** 1.6 + 0.75 * suave(0.72, 1.0, np.abs(X * Y)) * nubes(np.stack([X, Y, X * 0], -1), 2, 9)
z = z - z[(lejos < 2.4)].min() + 0.02
G = np.dstack([P, z])
V, F, T = rejilla(G)
hoja = malla('papel', V, F, T, papel)
hoja.data['abierta'] = True
tam = 512
y, x = np.mgrid[0:tam, 0:tam]
# u recorre X y v recorre Y; la fila 0 de la imagen es v = 1
p = np.stack([((x + 0.5) / tam * 2 - 1) * MITAD, (1 - (y + 0.5) / tam * 2) * MITAD], -1)
o = np.stack([nubes(np.dstack([p * 0.5, p[..., :1] * 0]), 2, 3), nubes(np.dstack([p * 0.5, p[..., :1] * 0 + 5]), 2, 3)], -1) * 0.8
h = dobleces(p, FINOS, o * 1.3) * 0.075 + nubes(np.dstack([p * 3, p[..., :1] * 0]), 3, 6) * 0.02
guardar_webp(os.path.join(salida, 'papel-relieve.webp'), relieve(h, tam / (2 * MITAD)), 80)
con_textura(papel, imagen('papel', relieve(h, tam / (2 * MITAD)), datos=True), 'Normal', datos=True)
con_textura(choco, imagen('relieve', relieve_pieza, datos=True), 'Normal', datos=True)

bpy.context.view_layer.update()
sombra_propia(hoja, distancia=3)
pieza.location.z = float(z[(lejos < 1.6)].max())
bpy.context.view_layer.update()
exportar(os.path.join(salida, 'tableta.glb'), [pieza, hoja])
if foto:
    vista(foto, altura=8, ancho=13, mirar=(0, 0, 1), elevacion=32)
