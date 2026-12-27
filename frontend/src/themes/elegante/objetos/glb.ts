// Lee los .glb que crea Blender (frontend/scripts/blender/): solo lo que esos archivos usan, para no traer el lector
// completo de three.js. Las normales no viajan: se calculan aquí a partir de la forma, sin costuras entre materiales.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

export interface Part { material: string; geometry: BufferGeometry }
/** Una pieza que se mueve por su cuenta (la taza, la cuchara…), con su eje de giro */
export interface Piece { name: string; origin: Vector3; parts: Part[] }

interface Accessor { bufferView: number; componentType: number; count: number; type: string }
interface Gltf {
  scenes: { nodes: number[] }[];
  nodes: { name?: string; children?: number[]; mesh?: number; translation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material?: number }[] }[];
  materials: { name: string }[];
  accessors: Accessor[];
  bufferViews: { byteOffset: number; byteLength: number; byteStride?: number }[];
}

export async function loadPieces(url: string, signal?: AbortSignal): Promise<Piece[]> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const file = await res.arrayBuffer();
  const head = new DataView(file);
  const jsonSize = head.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, jsonSize))) as Gltf;
  const start = 20 + jsonSize + 8;

  /** Los valores de un dato, sin el relleno que los alinea a 4 bytes */
  const read = (i: number, size: number) => {
    const a = doc.accessors[i];
    const v = doc.bufferViews[a.bufferView];
    const Kind = { 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType]!;
    const step = (v.byteStride ?? size * Kind.BYTES_PER_ELEMENT) / Kind.BYTES_PER_ELEMENT;
    const all = new Kind(file, start + v.byteOffset, v.byteLength / Kind.BYTES_PER_ELEMENT);
    if (step === size) return all.slice(0, a.count * size);
    const out = new Kind(a.count * size);
    for (let n = 0; n < a.count; n++) for (let k = 0; k < size; k++) out[n * size + k] = all[n * step + k];
    return out;
  };

  return doc.scenes[0].nodes.map((id) => {
    const node = doc.nodes[id];
    const shape = doc.nodes[node.children![0]];
    const [tx, ty, tz] = shape.translation ?? [0, 0, 0];
    const [sx, sy, sz] = shape.scale ?? [1, 1, 1];
    const prims = doc.meshes[shape.mesh!].primitives.map((p) => {
      const q = read(p.attributes.POSITION, 3);
      const position = new Float32Array(q.length);
      for (let i = 0; i < q.length; i += 3) {
        position[i] = (q[i] / 32767) * sx + tx;
        position[i + 1] = (q[i + 1] / 32767) * sy + ty;
        position[i + 2] = (q[i + 2] / 32767) * sz + tz;
      }
      return { p, q, position, index: read(p.indices, 1) as Uint16Array | Uint32Array };
    });
    const normals = prims[0].p.attributes.NORMAL === undefined ? smoothNormals(prims) : null;
    const parts = prims.map(({ p, position, index }, i) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(position, 3));
      g.setAttribute('normal', normals ? new BufferAttribute(normals[i], 3) : new BufferAttribute(read(p.attributes.NORMAL, 3), 3, true));
      if (p.attributes.TEXCOORD_0 !== undefined) g.setAttribute('uv', new BufferAttribute(read(p.attributes.TEXCOORD_0, 2), 2, true));
      const n = position.length / 3;
      const ao = new Float32Array(n).fill(1);
      if (p.attributes.COLOR_0 !== undefined) { const c = read(p.attributes.COLOR_0, 4); for (let k = 0; k < n; k++) ao[k] = c[k * 4] / 255; }
      g.setAttribute('ao', new BufferAttribute(ao, 1));
      g.setIndex(new BufferAttribute(index, 1));
      return { material: p.material === undefined ? '' : doc.materials[p.material].name, geometry: g };
    });
    return { name: node.name!, origin: new Vector3(...(node.translation ?? [0, 0, 0])), parts };
  });
}

/** Normales suaves: cada cara pesa según su tamaño, y los puntos repetidos en el mismo sitio comparten la suya. */
function smoothNormals(prims: { q: ArrayLike<number>; position: Float32Array; index: ArrayLike<number> }[]) {
  const sum = new Map<string, Float64Array>();
  const slots = prims.map(({ q }) => {
    const list: Float64Array[] = [];
    for (let i = 0; i < q.length; i += 3) {
      const key = `${q[i]},${q[i + 1]},${q[i + 2]}`;
      let s = sum.get(key);
      if (!s) sum.set(key, s = new Float64Array(3));
      list.push(s);
    }
    return list;
  });
  prims.forEach(({ position: v, index }, n) => {
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      const [ux, uy, uz] = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]];
      const [wx, wy, wz] = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]];
      const [x, y, z] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      for (const k of [a, b, c]) { const s = slots[n][k / 3]; s[0] += x; s[1] += y; s[2] += z; }
    }
  });
  for (const s of sum.values()) { const l = Math.hypot(s[0], s[1], s[2]) || 1; s[0] /= l; s[1] /= l; s[2] /= l; }
  return slots.map((list) => { const out = new Float32Array(list.length * 3); list.forEach((s, i) => out.set(s, i * 3)); return out; });
}
