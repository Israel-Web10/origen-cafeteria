"""Chocolatera de cobre martillado, con mango torneado, molinillo que gira y dos ramas de canela.
Salida: chocolatera.glb, cobre-relieve.webp, madera.webp, espuma.webp y canela.webp."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403


limpiar()
salida, foto = argumentos()
cobre = material('cobre', '#c9804f', 0.24, 1.0)
estano = material('estano', '#cfc8bb', 0.38, 1.0)
madera = material('madera', '#4a2a1a', 0.45, barniz=0.35)
laton = material('oro', '#d9b06a', 0.22, 1.0)
espuma = material('espuma', '#5a3018', 0.4, barniz=0.4)
canela = material('canela', '#8a4b26', 0.8)

# ---------- Cuerpo ----------
fuera = np.vstack([redondear([(0, 0.12), (3.7, 0.12, 0.2), (3.95, 0.0, 0.16), (4.5, 0.35, 0.4)], 3)[:-1],
                   spline([(4.55, 0.55), (5.2, 1.7), (5.35, 3.2), (4.85, 5.4), (3.95, 7.4), (3.42, 8.9), (3.5, 10.0), (3.98, 11.0)], 30)])
labio = np.array([(3.98 + 0.02 + 0.13 * math.cos(a), 11.06 + 0.13 * math.sin(a)) for a in np.linspace(-0.5, math.pi + 0.5, 8)])
dentro = spline([(3.82, 11.0), (3.36, 10.0), (3.28, 8.9), (3.7, 7.5), (4.3, 6.4)], 9)
perfil = np.vstack([fuera, labio, dentro])


def pico(a, r, z):
    d = np.arctan2(np.sin(a - math.pi), np.cos(a - math.pi))
    k = np.exp(-(d / 0.26) ** 2) * suave(8.6, 11.2, z) ** 1.5
    return r + 1.15 * k, z + 0.35 * k


n = 96
cuerpo = torno('cuerpo', perfil, n, cobre, forma=pico, uv=True)
# La altura de la imagen sigue el largo de la pared, para que los golpes salgan redondos
largo_pared = np.r_[0, np.cumsum(np.linalg.norm(np.diff(fuera, axis=0), axis=1))]
cuerpo.data.materials.append(estano)
cuerpo.data.materials.append(laton)
c = np.empty(len(cuerpo.data.polygons) * 3, np.float32); cuerpo.data.polygons.foreach_get('center', c)
no = np.empty(len(cuerpo.data.polygons) * 3, np.float32); cuerpo.data.polygons.foreach_get('normal', no)
c, no = c.reshape(-1, 3), no.reshape(-1, 3)
adentro = ((no[:, 0] * c[:, 0] + no[:, 1] * c[:, 1]) < 0) & (c[:, 2] > 6)
cuerpo.data.polygons.foreach_set('material_index', adentro.astype(np.int32))
u, v = plano(1024, 512)
d1, d2, _ = celdas(u, v, 30, 17, 5)
golpes = np.minimum(d1, 0.62) ** 2 * 0.9
bandas = suave(0.10, 0.16, v) * suave(0.93, 0.86, v)
altura = golpes * bandas + nubes(np.dstack([np.cos(u * TAU) * 3, np.sin(u * TAU) * 3, v * 6]), 3, 2) * 0.12
guardar_webp(os.path.join(salida, 'cobre-relieve.webp'), relieve(altura, 7.5), 80)
con_textura(cobre, imagen('golpes', relieve(altura, 7.5), datos=True), 'Normal', datos=True)

# ---------- Mango: casquillo de cobre y madera torneada ----------
a0, a1 = np.array([4.05, 0, 7.0]), np.array([4.05 + 12.6, 0, 9.5])
dirn = (a1 - a0) / np.linalg.norm(a1 - a0)
casquillo = torno('casquillo', redondear([(1.15, -0.55), (1.0, 0.15, 0.3), (0.62, 0.6, 0.4), (0.56, 2.0, 0.05), (0.66, 2.05, 0.05), (0.66, 2.35, 0.05), (0.5, 2.4)], 3), 28, cobre)
eje(casquillo, a0, a1)
capa = casquillo.data.uv_layers.new(name='uv')
capa.data.foreach_set('uv', np.tile(np.array([0.5, 0.02], np.float32), len(casquillo.data.loops)))
perfil_mango = np.vstack([[(0, 2.1)], spline([(0.52, 2.1), (0.6, 2.7), (0.86, 4.2), (0.8, 6.2), (0.62, 8.2), (0.72, 9.8), (0.98, 11.2), (0.86, 12.1), (0.42, 12.55), (0, 12.62)], 30)])
mango = torno('mango', perfil_mango, 24, madera, uv=True)
eje(mango, a0, a1)

# ---------- Molinillo (gira sobre su propio eje) ----------
def anillado(z0, z1, r, hondo, cuantos):
    out = []
    for i in range(cuantos):
        z = z0 + (z1 - z0) * (i + 0.5) / cuantos
        p = (z1 - z0) / cuantos
        out += [(r, z - p * 0.42), (r + hondo, z), (r, z + p * 0.42)]
    return out


perfil_mol = np.vstack([[(0, 0)], spline([(0.5, 0.05), (1.35, 0.7), (1.55, 1.7), (1.2, 2.7), (0.5, 3.1)], 10),
                        [(0.36, 3.25), (0.34, 5.2)], anillado(5.4, 7.0, 0.36, 0.16, 3), [(0.33, 7.3), (0.36, 13.0)], anillado(13.2, 15.4, 0.40, 0.17, 4),
                        spline([(0.36, 15.6), (0.42, 16.6), (0.72, 17.3), (0.82, 18.0), (0.6, 18.7), (0, 18.9)], 14)])


def gajos(a, r, z):
    k = suave(0.0, 0.5, z) * suave(3.1, 2.7, z)
    return r * (1 - 0.17 * k * (0.5 - 0.5 * np.cos(a * 9))), z


molinillo = torno('molinillo', perfil_mol, 27, madera, forma=gajos, uv=True)
molinillo.location = (0, 0, 2.1)
molinillo.rotation_euler = (math.radians(3), math.radians(-7), 0)

# ---------- Chocolate espumoso ----------
R, alto = 3.31, 9.3
a = np.arange(56) / 56 * TAU
G = np.stack([np.stack([r * R * np.cos(a), r * R * np.sin(a), alto + 0.16 * (1 - r ** 3) + 0 * a], 1) for r in (0, 0.25, 0.5, 0.72, 0.88, 1.0)], 1)
V, F, _ = rejilla(G, cerrar_u=True)
choco = malla('chocolate', V, F[:, ::-1], np.stack([V[:, 0] / R, V[:, 1] / R], 1) * 0.5 + 0.5, espuma)
soldar(choco)
choco.data['abierta'] = True
u, v = plano(512, 512)
tono = nubes(np.dstack([u * 7, v * 7, u * 0]), 4, 8)
centro = np.hypot(u - 0.5, v - 0.5) * 2
pinta = mezcla(color('#6b3a1e'), color('#8f5a34'), suave(0.3, 0.75, tono)[..., None])
for nx, sem, fuerza in ((46, 3, 0.5), (24, 7, 0.65), (11, 12, 0.8)):
    d1, d2, k = celdas(u, v, nx, nx, sem, False)
    filo = np.exp(-((d2 - d1) / 0.09) ** 2) * (k > 0.32)
    brillo = np.exp(-((np.hypot(d1, 0)) / 0.16) ** 2) * (k > 0.6)
    pinta = mezcla(pinta, color('#c08a5a'), (filo * fuerza * 0.55 * suave(0.25, 0.8, tono + 0.1 * centro))[..., None])
    pinta = mezcla(pinta, color('#4a2411'), (np.clip(1 - d1 * 1.7, 0, 1) * 0.28 * (k > 0.32))[..., None])
    pinta = mezcla(pinta, color('#e8c9a0'), (brillo * 0.35)[..., None])
guardar_webp(os.path.join(salida, 'espuma.webp'), pinta, 78)
con_textura(espuma, imagen('espuma', pinta))

# ---------- Madera: vetas a lo largo ----------
u, v = plano(256, 512)
vuelta = np.dstack([np.cos(u * TAU) * 1.6, np.sin(u * TAU) * 1.6, v * 1.1])
veta = nubes(vuelta * np.array([1, 1, 0.5]) + nubes(vuelta * 1.5, 2, 1)[..., None] * 0.6, 3, 14)
lineas = 0.5 + 0.5 * np.sin(veta * 62 + v * 3)
poros = suave(0.62, 0.8, nubes(np.dstack([np.cos(u * TAU) * 15, np.sin(u * TAU) * 15, v * 10]), 2, 5))
palo = mezcla(color('#5a3420'), color('#2f1810'), (lineas * 0.55 + poros * 0.35)[..., None]) * (0.9 + 0.2 * veta[..., None])
guardar_webp(os.path.join(salida, 'madera.webp'), palo, 78)
con_textura(madera, imagen('madera', palo))

# ---------- Canela: corteza enrollada por los dos lados ----------
def rama(largo, semilla):
    a = np.linspace(0, 1, 26)
    def vuelta(lado):
        ang = a * math.pi * 2.45
        r = 0.56 - 0.17 * a
        c = np.array([0.50, 0])
        q = np.stack([c[0] - r * np.cos(ang), r * np.sin(ang)], 1)
        nrm = np.stack([-np.cos(ang), np.sin(ang)], 1)
        return q, nrm
    q, nr = vuelta(1)
    q[:, 0] -= 0.0
    exterior = np.vstack([np.c_[-q[::-1, 0], q[::-1, 1]], q[1:]])
    normal = np.vstack([np.c_[-nr[::-1, 0], nr[::-1, 1]], nr[1:]])
    g = 0.085
    seccion = np.vstack([exterior, (exterior - normal * g)[::-1]])
    t = np.linspace(0, 1, 15)
    k = len(seccion)
    G = np.empty((k, 15, 3))
    for j, tt in enumerate(t):
        s = 1 + 0.05 * math.sin(tt * 5 + semilla)
        G[:, j, 0] = (tt - 0.5) * largo + 0.05 * np.sin(np.arange(k) * 1.7 + semilla) * (j in (0, 14))
        G[:, j, 1] = seccion[:, 0] * s + 0.14 * math.sin(tt * math.pi + semilla)
        G[:, j, 2] = seccion[:, 1] * s + 0.56
    V, F, T = rejilla(G, cerrar_u=True)
    ob = malla(f'rama{semilla}', V, F, T, canela)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bm.to_mesh(ob.data); bm.free()
    afuera(ob)
    return ob


r1, r2 = rama(8.6, 1), rama(7.9, 2)
r1.location, r1.rotation_euler = (-1.6, -7.1, 0), (0, 0, math.radians(9))
r2.location, r2.rotation_euler = (-0.6, -6.6, 1.0), (0, math.radians(-3), math.radians(-24))
bpy.context.view_layer.update()
aplicar(r1); aplicar(r2)
ramas = unir('canela', r1, r2)
u, v = plano(256, 256)
fibra = nubes(np.dstack([u * 34, v * 2.2, u * 0]), 4, 9)
mancha = nubes(np.dstack([u * 6, v * 5, u * 0 + 3]), 3, 19)
corteza = mezcla(color('#8d5f41'), color('#4a2a1a'), (suave(0.25, 0.75, fibra) * 0.7 + suave(0.45, 0.8, mancha) * 0.45).clip(0, 1)[..., None])
guardar_webp(os.path.join(salida, 'canela.webp'), corteza, 76)
con_textura(canela, imagen('canela', corteza))

cuerpo = unir('cuerpo', casquillo, mango, cuerpo)
eje_en(choco, (0, 0, alto))
piezas = [cuerpo, choco, molinillo, ramas]
bpy.context.view_layer.update()
for o in piezas:
    sombra_propia(o, distancia=7)
exportar(os.path.join(salida, 'chocolatera.glb'), piezas)
if foto:
    vista(foto, altura=22, ancho=24, mirar=(2.5, 0, 8), elevacion=22)
