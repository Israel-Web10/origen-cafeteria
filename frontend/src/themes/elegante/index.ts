// Estilo "Elegante": el de todos los días. Se descarga aparte, solo cuando está en uso (ver themes/registry.ts).
import './papel.css';
import './elegante.css';

export { Home } from './Home';
export { Menu } from './Menu';
export { ProductDetail } from './ProductDetail';
export { Promotions } from './Promotions';
export { CafePage } from './CafePage';
export { Login } from './Login';
/** La mesa de objetos en 3D: la usan las páginas de este estilo y la enseña el panel (admin/components/ObjectsTable.tsx) */
export { Escena } from './objetos/Escena';
