"""Café helado: vaso alto de vidrio, leche que sube por el café, hielos, caña dorada y posavasos de porcelana.
Salida: vaso.glb (con un solo hielo, que la web repite) y vaso-cafe.webp."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *  # noqa: E402,F403

limpiar()
salida, foto = argumentos()
loza = material('loza', '#143526', 0.16, barniz=1.0)
oro = material('oro', '#d9b06a', 0.22, 1.0)
vidrio = material('vidrio', '#ffffff', 0.02, Transmission_Weight=1.0, IOR=1.3)
cafe = material('cafe-helado', '#7a4a2a', 0.35)
frio = material('hielo', '#ffffff', 0.08, Transmission_Weight=0.9, IOR=1.3)

# ---------- Posavasos ----------
posa = torno('posavasos', np.vstack([redondear([(0, 0.08), (4.2, 0.08, 0.1), (4.4, 0.0, 0.08), (4.75, 0.22, 0.2)], 3)[:-1], [(4.8 + 0.09 * math.cos(b), 0.42 + 0.1 * math.sin(b)) for b in np.linspace(-0.9, 2.6, 6)],
                                      redondear([(4.62, 0.46), (4.3, 0.34, 0.2), (0, 0.34)], 3)[1:]]), 80, loza)
posa.data.materials.append(oro)
c, _ = caras(posa)
pintar(posa, np.hypot(c[:, 0], c[:, 1]) > 4.66)

# ---------- Vaso ----------
Z0 = 0.34
fuera = redondear([(0, 0.0), (2.62, 0.0, 0.34), (3.5, 14.0)], 6)
dentro = redondear([(3.3, 14.0), (2.62, 1.45, 0.7), (0, 1.3)], 7)
labio = [(3.4 + 0.1 * math.cos(b), 14.0 + 0.1 * math.sin(b)) for b in np.linspace(0.2, math.pi - 0.2, 6)]
pared = np.vstack([fuera[:-1], remuestrear(fuera[-2:], 6)[1:], labio, remuestrear(dentro[:2], 6)[:-1], dentro[1:]])
vaso = torno('vaso', pared, 64, vidrio)
vaso.location.z = Z0

# ---------- Café: por fuera sigue la pared del vaso ----------
radio = lambda z: float(np.interp(z, dentro[::-1, 1], dentro[::-1, 0])) - 0.05
ALTO = 11.6
zz = np.r_[1.36, 1.5, 1.7, 2.0, np.linspace(2.4, ALTO - 1.6, 9), np.linspace(ALTO - 1.2, ALTO, 7)]
perfil = np.vstack([[(0, 1.34)], [(radio(max(z, 1.45)) if z > 1.4 else 1.9, z) for z in zz], [(radio(ALTO) * k, ALTO - 0.02) for k in (0.9, 0.6, 0.3, 0)]])
liquido = torno('cafe', perfil, 64, cafe, uv=True)
# La imagen sube con la altura; la tapa usa la última franja
me = liquido.data
vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['uv'].data.foreach_get('uv', uv)
uv = uv.reshape(-1, 2)
V = puntos(liquido)
tapa = V[vi, 2] > ALTO - 0.03
uv[:, 1] = np.where(tapa & (np.hypot(V[vi, 0], V[vi, 1]) < radio(ALTO) * 0.95), 0.995, np.clip((V[vi, 2] - 1.3) / (ALTO - 1.3), 0, 1) * 0.985)
me.uv_layers['uv'].data.foreach_set('uv', uv.ravel())
liquido.location.z = Z0

u, v = plano(1024, 512)
aro = np.dstack([np.cos(u * TAU) * 1.5, np.sin(u * TAU) * 1.5, v * 0])
hilos = nubes(aro * 2.6 + np.dstack([v * 0, v * 0, v * 1.7]) + (nubes(aro * 1.4 + np.dstack([v * 0, v * 0, v * 2.2]), 3, 3)[..., None] - 0.5) * 2.4, 4, 12)
suben = nubes(aro * 5 + np.dstack([v * 0, v * 0, v * 0.9]) + (hilos[..., None] - 0.5) * 1.8, 3, 40)
nivel = v + (hilos - 0.5) * 0.62 + (suben - 0.5) * 0.34
t = suave(0.20, 0.74, nivel)
tinta = mezcla(color('#ecdcc2'), color('#b98a5c'), suave(0.0, 0.45, t)[..., None])
tinta = mezcla(tinta, color('#6d3d20'), suave(0.38, 0.8, t)[..., None])
tinta = mezcla(tinta, color('#3b1d10'), suave(0.75, 1.0, t)[..., None])
capa = suave(0.955, 0.975, v)
tinta = mezcla(tinta, color('#b98553') * (0.86 + 0.28 * nubes(aro * 14 + v[..., None] * 9, 3, 5)[..., None]), capa[..., None])
guardar_webp(os.path.join(salida, 'vaso-cafe.webp'), tinta, 80)
con_textura(cafe, imagen('vaso-cafe', tinta))

# ---------- Hielo: un cubo gastado ----------
bpy.ops.mesh.primitive_cube_add(size=1.95)
hielo = bpy.context.active_object
hielo.name = hielo.data.name = 'hielo'
hielo.data.materials.append(frio)
modificar(hielo, 'BEVEL', width=0.34, segments=4)
modificar(hielo, 'SUBSURF', levels=1)
V = puntos(hielo)
V *= 1 + (nubes(V * 0.9, 2, 6)[:, None] - 0.5) * 0.12
poner_puntos(hielo, V)
hielo.data.polygons.foreach_set('use_smooth', np.ones(len(hielo.data.polygons), bool))
for capa_uv in list(hielo.data.uv_layers):
    hielo.data.uv_layers.remove(capa_uv)
hielo.location = (0, 0, Z0 + ALTO + 0.3)

# ---------- Caña ----------
camino = np.linspace((-1.7, 0.25, 1.75), (5.2, -0.4, 19.4), 9)
cana = tubo('cana', camino, 0.25, 16, oro, tapas=False)
dentro_cana = tubo('hueco', camino[-2:], 0.19, 16, oro, tapas=False)
dentro_cana.data.flip_normals()
cana = unir('cana', dentro_cana, cana)
cana.data['abierta'] = True
cana.location.z = Z0

bpy.context.view_layer.update()
piezas = [posa, vaso, liquido, hielo, cana]
for o in piezas:
    otros = [vaso] if o is not vaso else []
    for x in otros:
        x.hide_render = True
    sombra_propia(o, distancia=5, minimo=0.35 if o in (hielo, cana) else 0)
    for x in otros:
        x.hide_render = False
exportar(os.path.join(salida, 'vaso.glb'), piezas)
if foto:
    vista(foto, altura=22, ancho=16, mirar=(1, 0, 9), elevacion=18)
