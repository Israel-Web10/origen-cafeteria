// Datos del modelo de arquitectura, SIN three.js: las páginas los importan sin arrastrar la librería 3D
// (≈125 KB comprimidos) al paquete del panel. Solo components/Architecture3D.tsx, cargado bajo demanda, usa three.
export type NodeId = 'client' | 'web' | 'api' | 'worker' | 'db' | 'storage';
export interface ArchNode { id: NodeId; label: string; sub: string }

// Recorrido de un pedido: el navegador carga la web, pide a la API, la API bloquea el stock y responde
export const ORDER_FLOW: NodeId[] = ['client', 'web', 'api', 'db', 'api', 'client'];
