"""Oso grabado del acceso (estilo elegante): esculpe la forma, la cubre de trazos y la guarda para dibujarla en vivo.

    python frontend/scripts/oso-grabado.py        (necesita numpy y scipy; unos 20 segundos)

Escribe frontend/public/media/elegante/oso.bin, que lee src/themes/elegante/bearEngraving.ts. Si cambia la forma, hay que
volver a hacer también oso.webp: una captura del acceso, con fondo transparente, para los navegadores sin WebGL 2.

La forma son volúmenes suaves unidos entre sí (función de distancia: negativa dentro, positiva fuera). Sobre la piel se
siembran puntos separados entre sí; cada uno es un trazo que sigue el pelo, como en un grabado a buril. Una malla sencilla del
mismo oso tapa lo que queda detrás.   x: derecha · y: arriba · z: hacia quien mira. La cabeza mide unas 2 unidades.
"""
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

SALIDA = Path(__file__).resolve().parents[1] / 'public' / 'media' / 'elegante' / 'oso.bin'
rng = np.random.default_rng(7)

# ---------- Volúmenes ----------


def elipsoide(p, centro, radios, giro=None):
    q = p - np.array(centro)
    if giro is not None:
        q = q @ giro
    r = np.array(radios)
    a = np.linalg.norm(q / r, axis=1)
    b = np.linalg.norm(q / (r * r), axis=1)
    return a * (a - 1) / np.maximum(b, 1e-9)


def capsula(p, a, b, ra, rb, achata=(1, 1, 1)):
    s = np.array(achata)
    p, a, b = p / s, np.array(a) / s, np.array(b) / s
    ab = b - a
    h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)


def une(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def quita(a, b, k):
    return -une(-a, b, k)


def gira(eje, grados):
    c, s = np.cos(np.radians(grados)), np.sin(np.radians(grados))
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[eje])


def espejo(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


NARIZ = np.array([0, -0.085, 1.36])
OJO = np.array([0.335, 0.135, 0.665])
OREJA = np.array([0.67, 0.70, -0.20])


def cabeza(p):
    q = espejo(p)
    d = elipsoide(p, (0, 0.08, -0.18), (0.92, 0.80, 0.84))  # cráneo
    d = une(d, elipsoide(q, (0.55, -0.30, -0.02), (0.52, 0.53, 0.52)), 0.34)  # carrillos
    d = une(d, elipsoide(p, (0, 0.34, 0.32), (0.56, 0.36, 0.42)), 0.30)  # frente
    d = une(d, elipsoide(q, (0.33, 0.27, 0.52), (0.20, 0.11, 0.18)), 0.16)  # arco de la ceja
    d = une(d, capsula(p, (0, -0.14, 0.42), (0, -0.19, 1.10), 0.40, 0.295, (1.10, 1, 1)), 0.26)  # hocico
    d = une(d, elipsoide(q, (0.135, -0.335, 1.05), (0.195, 0.170, 0.27)), 0.09)  # labios
    d = une(d, elipsoide(p, (0, -0.545, 0.68), (0.23, 0.120, 0.40)), 0.12)  # mandíbula
    return quita(d, elipsoide(q, OJO + [0, 0, 0.075], (0.135, 0.105, 0.12)), 0.10)  # cuenca del ojo


def nariz(p):
    d = elipsoide(p, NARIZ, (0.200, 0.135, 0.115))
    return quita(d, elipsoide(espejo(p), NARIZ + [0.096, -0.036, 0.095], (0.052, 0.036, 0.07), gira('z', 24)), 0.025)


def oreja(p):
    q, g = espejo(p), gira('y', 24) @ gira('z', -24)
    d = elipsoide(q, OREJA, (0.255, 0.265, 0.15), g)
    return quita(d, elipsoide(q, OREJA + [0.02, -0.04, 0.17], (0.140, 0.150, 0.13), g), 0.10)


def cuello(p):
    q = espejo(p)
    d = capsula(p, (0, -0.25, -0.50), (0, -1.70, -0.62), 0.90, 1.22)
    d = une(d, elipsoide(q, (0.98, -2.05, -0.60), (0.92, 0.80, 0.68)), 0.55)
    return une(d, elipsoide(p, (0, -1.80, -0.05), (0.98, 1.05, 0.74)), 0.45)


def busto(p):
    return une(une(une(cabeza(p), oreja(p), 0.20), cuello(p), 0.34), nariz(p), 0.035)


DEDOS = [(-0.265, 0.235), (-0.140, 0.330), (0.0, 0.365), (0.140, 0.330), (0.265, 0.235)]


def zarpa(p):
    """Zarpa vista por el dorso, con el origen en su centro y el brazo hacia abajo."""
    d = capsula(p, (0, -2.75, -0.35), (0, -0.22, -0.03), 0.50, 0.30)
    d = une(d, elipsoide(p, (0, 0.02, 0.0), (0.375, 0.34, 0.21)), 0.16)
    for x, y in DEDOS:
        d = une(d, elipsoide(p, (x, y, 0.03), (0.088, 0.135, 0.105)), 0.035)
    return d


def normal(f, p, e=2e-3):
    ejes = np.eye(3) * e
    g = np.stack([f(p + ejes[i]) - f(p - ejes[i]) for i in range(3)], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def malla(f, caja, paso):
    """Superficie por «surface nets»: un vértice por celda cortada y un cuadro por arista cortada."""
    ejes = [np.arange(a, b + paso, paso) for a, b in caja]
    n = [len(e) for e in ejes]
    v = f(np.stack(np.meshgrid(*ejes, indexing='ij'), -1).reshape(-1, 3)).reshape(n)
    dentro = v < 0
    celdas = [k - 1 for k in n]
    corte, suma, cuantos = np.zeros(celdas, bool), np.zeros(celdas + [3]), np.zeros(celdas)
    esquinas = [(i, j, k) for k in (0, 1) for j in (0, 1) for i in (0, 1)]

    def rec(a, o):
        return a[o[0]:n[0] - 1 + o[0], o[1]:n[1] - 1 + o[1], o[2]:n[2] - 1 + o[2]]

    for i, a in enumerate(esquinas):
        for b in esquinas[i + 1:]:
            if sum(abs(x - y) for x, y in zip(a, b)) != 1:
                continue
            va, vb = rec(v, a), rec(v, b)
            cruza = (va < 0) != (vb < 0)
            t = np.where(cruza, va / np.where(va == vb, 1, va - vb), 0)
            for k in range(3):
                suma[..., k] += np.where(cruza, a[k] + t * (b[k] - a[k]), 0)
            cuantos += cruza
            corte |= cruza
    ident = -np.ones(celdas, int)
    ident[corte] = np.arange(corte.sum())
    vertices = np.array([c[0] for c in caja]) + (np.argwhere(corte) + suma[corte] / cuantos[corte][:, None]) * paso
    cuadros = []
    for eje in range(3):
        u, w = [k for k in range(3) if k != eje]
        a = np.moveaxis(dentro, eje, 0)
        cambia, sale = np.moveaxis(a[:-1] != a[1:], 0, eje), np.moveaxis(a[:-1] & ~a[1:], 0, eje)
        for c in np.argwhere(cambia):
            if min(c[u], c[w]) == 0 or c[u] >= celdas[u] or c[w] >= celdas[w]:
                continue
            q = []
            for du, dw in ((0, 0), (1, 0), (1, 1), (0, 1)):
                e = c.copy()
                e[u] -= du
                e[w] -= dw
                q.append(ident[tuple(e)])
            if min(q) >= 0:
                cuadros.append(q if sale[tuple(c)] == (eje == 1) else q[::-1])
    q = np.array(cuadros)
    return vertices, np.concatenate([q[:, [0, 2, 1]], q[:, [0, 3, 2]]])


# ---------- Trazos ----------


def suave(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ruido(p, frecuencia, semilla):
    g = np.random.default_rng(semilla)
    d = g.normal(size=(7, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    return np.sin(p @ d.T * frecuencia + g.uniform(0, 6.3, 7)).mean(1) * 1.9


def siembra(f, caja, cuantos, detras):
    """Puntos al azar sobre la piel, los que pueden llegar a verse."""
    v, t = malla(f, caja, 0.06)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    i = rng.choice(len(t), cuantos, p=area / area.sum())
    u, w = rng.random((2, cuantos))
    fuera = u + w > 1
    u[fuera], w[fuera] = 1 - u[fuera], 1 - w[fuera]
    p = a[i] + u[:, None] * (b - a)[i] + w[:, None] * (c - a)[i]
    for _ in range(3):
        p = p - normal(f, p) * f(p)[:, None]
    n = normal(f, p)
    vale = n[:, 2] > detras
    return p[vale], n[vale]


def separa(p, r):
    """Deja un punto por vecindad, a distancia r (distinta en cada zona)."""
    arbol, vale = cKDTree(p), np.ones(len(p), bool)
    for i in range(len(p)):
        if vale[i]:
            for j in arbol.query_ball_point(p[i], r[i]):
                if j > i:
                    vale[j] = False
    return vale


def peina(d, n, angulo):
    """Dirección del pelo pegada a la piel, con un poco de desorden."""
    t = d - n * (d * n).sum(1, keepdims=True)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6)
    return t * np.cos(angulo)[:, None] + np.cross(n, t) * np.sin(angulo)[:, None]


def trazos_busto():
    p, n = siembra(busto, [(-2.0, 2.0), (-2.75, 1.2), (-1.5, 1.6)], 110000, -0.42)
    s = p[:, 1] > -2.55
    p, n = p[s], n[s]
    q = espejo(p)
    hocico = suave(0.50, 0.82, p[:, 2]) * suave(0.64, 0.46, q[:, 0])
    ojo = np.linalg.norm((q - OJO) / [1.35, 1, 1], axis=1)
    cuerpo = suave(-0.62, -1.15, p[:, 1] + 0.25 * p[:, 2])
    en_oreja = suave(0.03, -0.03, oreja(p)) * suave(0.60, 0.76, p[:, 1])
    lejos = suave(0.55, -0.35, p[:, 2]) * (1 - cuerpo)
    en_nariz = nariz(p) < 0.012

    # Hacia dónde crece el pelo: del morro hacia atrás; en el cuello, hacia abajo; en las orejas, hacia fuera
    d = p - np.array([0, -0.12, 1.62])
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    d = d + (suave(0.25, -0.65, p[:, 1]) * (1 - hocico) * 0.95)[:, None] * [0, -1, 0]
    d = d * (1 - cuerpo[:, None]) + np.stack([p[:, 0] * -0.16, np.full(len(p), -1.0), np.zeros(len(p))], 1) * cuerpo[:, None]
    base = np.stack([np.sign(p[:, 0]) * (OREJA[0] - 0.08), np.full(len(p), OREJA[1] - 0.16), np.full(len(p), OREJA[2])], 1)
    d = d * (1 - en_oreja[:, None]) + (p - base) * 2.6 * en_oreja[:, None]
    t = peina(d, n, np.radians(13 * ruido(p, 5.0, 3) + 9 * ruido(p, 17.0, 4)) * (1 - 0.65 * hocico))

    # Separación, largo y tono de cada zona
    r = 0.026 + 0.012 * (1 - hocico) + 0.012 * lejos + 0.034 * cuerpo - 0.008 * en_oreja
    r[ojo < 0.24] = 0.022
    r[en_nariz] = 0.0165
    largo = 0.075 + 0.055 * (1 - hocico) + 0.085 * lejos + 0.17 * cuerpo
    largo = largo * (1 - en_oreja) + 0.075 * en_oreja
    largo *= np.where(ojo < 0.30, 0.55 + 0.45 * suave(0.12, 0.30, ojo), 1) * (0.82 + 0.36 * rng.random(len(p)))
    largo[en_nariz] = 0.024
    tono = (1.02 + 0.14 * hocico) * (1 - 0.60 * suave(0.25, 0.12, ojo)) * (1 - 0.45 * en_oreja * suave(0.35, 0.75, n[:, 2]))
    tono *= 0.86 + 0.28 * rng.random(len(p))
    tono[en_nariz] = (0.42 + 0.75 * suave(-0.12, 0.02, p[:, 1]))[en_nariz]

    # Sin trazos: ojos, orificios de la nariz, boca y surco del labio
    agujero = np.linalg.norm((q - NARIZ - [0.096, -0.036, 0.09]) / [1.3, 1, 1], axis=1) < 0.060
    # Un cerco sin trazos separa la nariz del pelo
    agujero |= (np.abs(nariz(p) - 0.022) < 0.012) & (p[:, 2] > 1.05)
    raya = -0.480 + 0.16 * q[:, 0] - 0.10 * suave(0.9, 0.5, p[:, 2])
    boca = (np.abs(p[:, 1] - raya) < 0.022) & (p[:, 2] > 0.55) & (q[:, 0] < 0.38) & (p[:, 1] < -0.36)
    surco = (q[:, 0] < 0.012) & (p[:, 1] < -0.21) & (p[:, 1] > -0.48) & (p[:, 2] > 1.0)
    s = ~(agujero | boca | surco | (ojo < 0.118))

    # Huesos: 1 cabeza (se funde con el cuello; 9 = hocico), 2 y 3 orejas (se funden con la cabeza), 4 zarpa
    hueso = np.where(en_oreja > 0.02, np.where(p[:, 0] < 0, 2, 3), np.where(hocico > 0.4, 9, 1))
    peso = np.where(np.isin(hueso, (2, 3)), en_oreja, suave(-1.35, -0.45, p[:, 1] + 0.18 * p[:, 2]))
    return [np.concatenate([a, b]) for a, b in zip(lineas_nariz(), elige(s, p, n, t, r, largo, tono, hueso, peso))]


def lineas_nariz():
    """Las pocas líneas que dibujan la nariz: el borde de cada orificio y el borde de abajo."""
    curvas = [
        ([(0.040, -0.150), (0.052, -0.098), (0.098, -0.072), (0.146, -0.090), (0.166, -0.138)], 0.95),
        ([(0.020, -0.212), (0.075, -0.214), (0.130, -0.192), (0.176, -0.140), (0.192, -0.080)], 0.62),
    ]
    p, tono = [], []
    for puntos, k in curvas:
        puntos = np.array(puntos)
        a = np.linspace(0, len(puntos) - 1, 60)
        xy = np.stack([np.interp(a, range(len(puntos)), puntos[:, i]) for i in (0, 1)], 1)
        for _ in range(12):
            xy[1:-1] = (xy[:-2] + xy[1:-1] * 2 + xy[2:]) / 4
        paso = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
        corte = np.arange(0.004, paso[-1], 0.011)
        xy = np.stack([np.interp(corte, paso, xy[:, i]) for i in (0, 1)], 1)
        for lado in (1, -1):
            p.append(np.stack([xy[:, 0] * lado, xy[:, 1], np.full(len(xy), 1.70)], 1))
            tono.append(np.full(len(xy), k))
    t = np.concatenate([np.gradient(x, axis=0) for x in p])
    p, tono = np.concatenate(p), np.concatenate(tono)
    for _ in range(60):  # de frente hasta tocar la piel
        p[:, 2] -= busto(p) * 0.7
    n = normal(busto, p)
    t[:, 2] = 0
    uno = np.ones(len(p))
    return [p, n, peina(t, n, uno * 0), uno * 0.034, tono, uno * 1, uno]


def elige(s, p, n, t, r, largo, tono, hueso, peso):
    orden = rng.permutation(np.where(s)[0])  # revueltos: en pantallas pequeñas se dibuja solo el principio de la lista
    p, n, t, r, largo, tono, hueso, peso = (a[orden] for a in (p, n, t, r, largo, tono, hueso, peso))
    v = separa(p, r)
    return [a[v] for a in (p, n, t, largo, tono, hueso, peso)]


def trazos_zarpa():
    p, n = siembra(zarpa, [(-0.7, 0.7), (-3.0, 0.65), (-0.95, 0.45)], 40000, -0.30)
    s = p[:, 1] > -2.7
    p, n = p[s], n[s]
    dedo = suave(0.16, 0.30, p[:, 1] + 0.4 * np.abs(p[:, 0]))
    t = peina(np.stack([p[:, 0] * 0.5, np.ones(len(p)), np.zeros(len(p))], 1), n, np.radians(12 * ruido(p, 7.0, 5) + 8 * ruido(p, 19.0, 6)))
    entre = np.min([np.abs(p[:, 0] - (a[0] + b[0]) / 2) for a, b in zip(DEDOS, DEDOS[1:])], axis=0)
    tono = (0.86 + 0.28 * rng.random(len(p))) * (1 - 0.7 * dedo * suave(0.030, 0.008, entre))
    uno = np.ones(len(p))
    z = elige(uno > 0, p, n, t, 0.034 + 0.026 * suave(-0.4, -1.6, p[:, 1]), (0.12 + 0.12 * suave(-0.2, -1.4, p[:, 1]) - 0.045 * dedo) * (0.82 + 0.36 * rng.random(len(p))), tono, uno * 4, uno)
    # Garras: haces de trazos gruesos que salen de cada dedo
    g = []
    for x, y in DEDOS:
        for k in np.linspace(-1, 1, 5):
            g.append(([x + 0.020 * k + x * 0.10, y + 0.185 - 0.012 * abs(k), 0.115 - 0.016 * abs(k)], [k * 0.45, 0.25, 0.85], [x * 0.35 - 0.10 * k, 1, 0.10], 0.150 - 0.022 * abs(k)))
    gp, gn, gt = (np.array([c[i] for c in g], float) for i in range(3))
    gn /= np.linalg.norm(gn, axis=1, keepdims=True)
    gt /= np.linalg.norm(gt, axis=1, keepdims=True)
    uno = np.ones(len(g))
    return [np.concatenate([b, a]) for a, b in zip(z, (gp, gn, gt, np.array([c[3] for c in g]), uno * 1.35, uno * 4, uno))]


# ---------- Guardar ----------


def entero(a, escala, tipo):
    lim = np.iinfo(tipo)
    return np.clip(np.round(a * escala), lim.min, lim.max).astype(tipo)


def guarda():
    # Primero el busto y después la zarpa: es una sola, y se dibuja dos veces (la otra, en espejo)
    partes = [trazos_busto(), trazos_zarpa()]
    p, n, t, largo, tono, hueso, peso = (np.concatenate([x[i] for x in partes]) for i in range(7))
    registro = np.zeros(len(p), dtype=[('p', '<i2', 3), ('n', 'i1', 3), ('t', 'i1', 3), ('l', 'u1'), ('k', 'u1'), ('h', 'u1'), ('w', 'u1')])
    registro['p'], registro['n'], registro['t'] = entero(p, 10000, 'i2'), entero(n, 127, 'i1'), entero(t, 127, 'i1')
    registro['l'], registro['k'] = entero(largo, 600, 'u1'), entero(tono, 170, 'u1')
    registro['h'], registro['w'] = hueso.astype('u1'), entero(peso, 255, 'u1')

    vertices, caras, desde = [], [], 0
    for f, caja, paso in ((busto, [(-2.1, 2.1), (-2.75, 1.2), (-1.5, 1.65)], 0.125), (zarpa, [(-0.7, 0.7), (-3.0, 0.65), (-0.95, 0.45)], 0.09)):
        v, c = malla(lambda q, f=f: f(q) + 0.014, caja, paso)  # un poco por dentro: los trazos quedan encima
        nc = np.cross(v[c[:, 1]] - v[c[:, 0]], v[c[:, 2]] - v[c[:, 0]])
        c = c[nc[:, 2] > -0.5 * np.linalg.norm(nc, axis=1)]  # la espalda no se ve nunca
        usa = np.unique(c)
        v, c = v[usa], np.searchsorted(usa, c)
        reg = np.zeros(len(v), dtype=[('p', '<i2', 3), ('h', 'u1'), ('w', 'u1')])
        reg['p'], reg['h'], reg['w'] = entero(v, 10000, 'i2'), 4, 255
        if f is busto:
            o = suave(0.03, -0.03, oreja(v)) * suave(0.60, 0.76, v[:, 1])
            reg['h'] = np.where(o > 0.02, np.where(v[:, 0] < 0, 2, 3), 1)
            reg['w'] = entero(np.where(o > 0.02, o, suave(-1.35, -0.45, v[:, 1] + 0.18 * v[:, 2])), 255, 'u1')
        vertices.append(reg)
        caras.append((c + desde).ravel())
        desde += len(v)
    cuenta = [len(partes[0][0]), len(partes[1][0]), desde, len(caras[0]), len(caras[1])]
    datos = struct.pack('<5I', *cuenta) + registro.tobytes() + np.concatenate(vertices).tobytes() + np.concatenate(caras).astype('<u2').tobytes()
    salida = Path(sys.argv[1]) if len(sys.argv) > 1 else SALIDA
    salida.write_bytes(datos)
    print(f'{salida.name}: trazos {cuenta[0]} + {cuenta[1]}, vértices {cuenta[2]}, caras {cuenta[3] // 3} + {cuenta[4] // 3}, {len(datos) / 1024:.0f} KB')


if __name__ == '__main__':
    guarda()
