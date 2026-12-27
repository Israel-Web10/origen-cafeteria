// Estilo propio del mapa: los datos son de OpenStreetMap servidos gratis por OpenFreeMap (sin clave de API) y todo
// lo demás (agua, calles, parques, edificios y letras) se pinta con los colores de la paleta elegida en el panel.
//
// No se define "glyphs" a propósito: así MapLibre dibuja las etiquetas con las tipografías de la propia web
// (Fraunces e Inter) en lugar de descargar letras de un tercero. Hay que tenerlas cargadas antes (BrandMap.tsx).
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

export const MAP_TILES = 'https://tiles.openfreemap.org/planet';
export const MAP_FONTS = { title: 'Fraunces Variable', text: 'Inter Variable' };

type Rgb = [number, number, number];
const read = (name: string, fallback: Rgb): Rgb => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim().split(/\s+/).map(Number);
  return v.length === 3 && v.every(Number.isFinite) ? (v as Rgb) : fallback;
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as Rgb;
const css = (c: Rgb, alpha = 1) => `rgba(${c.join(',')},${alpha})`;

/** Grosor que crece con el zoom. */
const grow = (...stops: [number, number][]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops.flat()] as unknown as ExpressionSpecification;
const classes = (...names: string[]) => ['match', ['get', 'class'], names, true, false] as unknown as ExpressionSpecification;

export function brandMapStyle(locale: string): StyleSpecification {
  const espresso = read('espresso', [42, 26, 18]);
  const cream = read('cream', [246, 239, 228]);
  const almond = read('almond', [228, 213, 190]);
  const gold = read('gold', [185, 138, 62]);
  const olive = read('olive', [64, 82, 48]);
  const land = mix(cream, almond, 0.45);
  const park = mix(cream, olive, 0.3);
  const water = mix(espresso, gold, 0.14);
  const paper = mix(cream, [255, 255, 255], 0.65);
  const name = ['coalesce', ['get', `name:${locale}`], ['get', 'name']] as unknown as ExpressionSpecification;
  const halo = { 'text-halo-color': css(cream, 0.92), 'text-halo-width': 1.6 };

  return {
    version: 8,
    sources: { origen: { type: 'vector', url: MAP_TILES } },
    light: { anchor: 'viewport', color: css(paper), intensity: 0.35, position: [1.2, 210, 40] },
    layers: [
      { id: 'fondo', type: 'background', paint: { 'background-color': css(land) } },
      { id: 'verde', type: 'fill', source: 'origen', 'source-layer': 'landcover', filter: classes('grass', 'wood'), paint: { 'fill-color': css(park), 'fill-opacity': 0.55 } },
      { id: 'parques', type: 'fill', source: 'origen', 'source-layer': 'park', paint: { 'fill-color': css(park) } },
      { id: 'agua', type: 'fill', source: 'origen', 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': css(water) } },
      { id: 'rios', type: 'line', source: 'origen', 'source-layer': 'waterway', paint: { 'line-color': css(water), 'line-width': grow([9, 0.6], [16, 5]) } },
      { id: 'senderos', type: 'line', source: 'origen', 'source-layer': 'transportation', minzoom: 14, filter: classes('path'), paint: { 'line-color': css(mix(land, espresso, 0.28)), 'line-width': 1, 'line-dasharray': [2, 2] } },
      { id: 'vias-tren', type: 'line', source: 'origen', 'source-layer': 'transportation', filter: classes('rail', 'transit'), paint: { 'line-color': css(mix(land, espresso, 0.4)), 'line-width': grow([10, 0.4], [16, 2]), 'line-dasharray': [4, 2] } },
      { id: 'calles-borde', type: 'line', source: 'origen', 'source-layer': 'transportation', minzoom: 12, filter: classes('minor', 'service', 'tertiary', 'secondary', 'primary', 'trunk'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': css(mix(land, espresso, 0.2)), 'line-width': grow([12, 1], [14, 4], [18, 24]) } },
      { id: 'calles', type: 'line', source: 'origen', 'source-layer': 'transportation', minzoom: 12, filter: classes('minor', 'service', 'tertiary'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': css(paper), 'line-width': grow([12, 0.5], [14, 2.4], [18, 19]) } },
      { id: 'avenidas', type: 'line', source: 'origen', 'source-layer': 'transportation', filter: classes('secondary', 'primary', 'trunk'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': css(mix(paper, gold, 0.38)), 'line-width': grow([8, 0.6], [13, 3], [18, 24]) } },
      { id: 'autopistas', type: 'line', source: 'origen', 'source-layer': 'transportation', filter: classes('motorway'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': css(gold), 'line-width': grow([6, 0.8], [13, 4], [18, 26]) } },
      { id: 'edificios', type: 'fill-extrusion', source: 'origen', 'source-layer': 'building', minzoom: 13.5, paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, css(mix(almond, paper, 0.35)), 60, css(mix(almond, gold, 0.3)), 200, css(mix(almond, espresso, 0.45))],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 15, ['coalesce', ['get', 'render_height'], 8]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.82, 'fill-extrusion-vertical-gradient': true,
      } },
      { id: 'nombre-calles', type: 'symbol', source: 'origen', 'source-layer': 'transportation_name', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': [MAP_FONTS.text], 'text-size': grow([13, 10], [18, 14]), 'text-letter-spacing': 0.02 }, paint: { 'text-color': css(mix(espresso, land, 0.2)), ...halo } },
      { id: 'nombre-agua', type: 'symbol', source: 'origen', 'source-layer': 'water_name', layout: { 'text-field': name, 'text-font': [MAP_FONTS.title], 'text-size': 15, 'text-letter-spacing': 0.12, 'text-max-width': 6 }, paint: { 'text-color': css(mix(cream, gold, 0.25)) } },
      { id: 'nombre-barrios', type: 'symbol', source: 'origen', 'source-layer': 'place', minzoom: 11, filter: classes('suburb', 'neighbourhood', 'quarter'), layout: { 'text-field': name, 'text-font': [MAP_FONTS.title], 'text-size': grow([11, 11], [15, 17]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.12, 'text-max-width': 8 }, paint: { 'text-color': css(mix(espresso, gold, 0.35)), ...halo } },
      { id: 'nombre-ciudades', type: 'symbol', source: 'origen', 'source-layer': 'place', maxzoom: 13, filter: classes('city', 'town'), layout: { 'text-field': name, 'text-font': [MAP_FONTS.title], 'text-size': grow([6, 13], [12, 26]) }, paint: { 'text-color': css(espresso), ...halo } },
    ],
  };
}
