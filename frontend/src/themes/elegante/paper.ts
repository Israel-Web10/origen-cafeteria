// Papeles del estilo elegante: el chocolate es el mismo de siempre (lib/flavours.ts); las fundas, más sobrias.
import { FLAVOURS, type Flavour, type FlavourId } from '../../lib/flavours';

const SLEEVES: Partial<Record<FlavourId, Pick<Flavour, 'paper' | 'ink'>>> = {
  leche: { paper: '#cdb891', ink: '#4a2a17' },
  maple: { paper: '#7a2c14', ink: '#e6c48d' },
};
export const FINE = Object.fromEntries(FLAVOURS.map((f) => [f.id, { ...f, ...SLEEVES[f.id] }])) as Record<FlavourId, Flavour>;

/** Papel de la página para cada funda: su mismo tono, más hondo. Todos admiten letra clara. */
export const PAPER: Record<FlavourId, string> = { cacao: '#143526', leche: '#523320', blanca: '#46361f', ruby: '#4a1023', maple: '#4d1a0c' };
