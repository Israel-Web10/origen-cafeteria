// Productos en cuadrícula: carta y promociones de los estilos que usan la tarjeta de producto (ProductCard.tsx).
import { motion } from 'framer-motion';
import type { Product } from '../types';
import { ProductCard } from './ProductCard';
import { staggerContainer, staggerItem } from '../lib/transitions';

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <motion.ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6" variants={staggerContainer} initial="hidden" animate="show">
      {products.map((p) => <motion.li key={p.id} variants={staggerItem}><ProductCard product={p} /></motion.li>)}
    </motion.ul>
  );
}
