import { box, type AABB } from '../../core/physics';
import type { ScreenId } from '../types';

export const ROADS = [-160, -80, 0, 80, 160];
export const ROAD_W = 14;
export const HALF = 200; // city half-size

export interface Place {
  id: string;
  es: string;
  hy: string;
  pos: [number, number]; // entry point (x,z)
  color: string;
  screen?: ScreenId;
  icon: string;
  hidden?: boolean;
}

export const PLACES: Place[] = [
  { id: 'casa', es: 'Casa de Raz', hy: 'Ռազի տունը', pos: [-52, -48], color: '#ff7a00', icon: 'H' },
  { id: 'garaje', es: 'Garaje', hy: 'Ավտոտնակ', pos: [-24, -48], color: '#ff7a00', screen: 'garage', icon: 'G' },
  { id: 'estadio', es: 'Estadio', hy: 'Մարզադաշտ', pos: [-40, -90], color: '#2bd47d', screen: 'football', icon: 'E' },
  { id: 'circuito', es: 'Circuito', hy: 'Մրցուղի', pos: [40, -90], color: '#ff4d5e', screen: 'racing', icon: 'C' },
  { id: 'aeropuerto', es: 'Aeropuerto', hy: 'Օդանավակայան', pos: [-120, -90], color: '#7fb2ff', screen: 'sky', icon: 'A' },
  { id: 'atracciones', es: 'Parque de atracciones', hy: 'Զվարճանքների այգի', pos: [120, -90], color: '#ffcc33', screen: 'ruleta', icon: 'R' },
  { id: 'entrenamiento', es: 'Zona de entrenamiento', hy: 'Մարզման գոտի', pos: [-120, -10], color: '#00e5ff', screen: 'parkour', icon: 'P' },
  { id: 'supermercado', es: 'Supermercado', hy: 'Սուպերմարկետ', pos: [24, -10], color: '#2bd47d', icon: 'S' },
  { id: 'restaurante', es: 'Restaurante', hy: 'Ռեստորան', pos: [56, -10], color: '#ff9a3c', icon: 'R' },
  { id: 'centro', es: 'Centro comercial', hy: 'Առևտրի կենտրոն', pos: [120, -10], color: '#b44dff', icon: 'M' },
  { id: 'arena', es: 'Arena', hy: 'Արենա', pos: [-120, 10], color: '#b44dff', screen: 'laser', icon: 'L' },
  { id: 'duelo', es: 'Duelo de campeones', hy: 'Չեմպիոնների մենամարտ', pos: [-100, 10], color: '#ffcc33', screen: 'duel', icon: 'D' },
  { id: 'parque', es: 'Parque', hy: 'Այգի', pos: [-40, 10], color: '#2bd47d', icon: 'P' },
  { id: 'tv', es: 'Estudio de televisión', hy: 'Հեռուստաստուդիա', pos: [24, 10], color: '#6f8fff', screen: 'millionaire', icon: 'TV' },
  { id: 'hotel', es: 'Hotel', hy: 'Հյուրանոց', pos: [56, 10], color: '#ffcc33', icon: 'H' },
  { id: 'playa', es: 'Playa', hy: 'Լողափ', pos: [0, 212], color: '#00e5ff', screen: 'jetski', icon: 'J' },
  { id: 'puerto', es: 'Isla del tesoro', hy: 'Գանձերի կղզի', pos: [80, 212], color: '#ffcc33', screen: 'treasure', icon: 'T' },
  { id: 'montana', es: 'Montaña', hy: 'Լեռ', pos: [-212, 0], color: '#c98d63', screen: 'moto', icon: 'M' },
  { id: 'secreto', es: 'Lugar secreto', hy: 'Գաղտնի վայր', pos: [-150, 150], color: '#ff4d5e', screen: 'escape', icon: '?', hidden: true },
];

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  seed: number;
  sign?: string;
  signColor?: string;
}

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

const BCOLORS = ['#c9b79c', '#8f9aa8', '#b06f4c', '#d8d2c4', '#5d6775', '#a8b3bf', '#e0c9a6', '#7a8696', '#3d4653'];

/** Generic city blocks with 2×2 buildings. Special blocks are handled by landmarks. */
export const SPECIAL_BLOCKS = new Set(['-120,-120', '-40,-120', '40,-120', '120,-120', '-120,-40', '-40,-40', '-40,40', '-120,40']);

export function buildCity(): { buildings: Building[]; colliders: AABB[] } {
  const r = rng(7);
  const buildings: Building[] = [];
  const centers = [-120, -40, 40, 120];
  for (const bx of centers)
    for (const bz of centers) {
      const key = `${bx},${bz}`;
      if (SPECIAL_BLOCKS.has(key)) continue;
      if (key === '40,-40') {
        buildings.push({ x: 24, z: -32, w: 26, d: 22, h: 9, color: '#e9efe9', seed: 1, sign: 'SUPERMERCADO', signColor: '#2bd47d' });
        buildings.push({ x: 56, z: -32, w: 22, d: 22, h: 8, color: '#b06f4c', seed: 2, sign: 'RESTAURANTE', signColor: '#ff9a3c' });
        buildings.push({ x: 30, z: -62, w: 30, d: 22, h: 26, color: '#8f9aa8', seed: 3 });
        buildings.push({ x: 60, z: -62, w: 18, d: 22, h: 34, color: '#5d6775', seed: 4 });
        continue;
      }
      if (key === '120,-40') {
        buildings.push({ x: 120, z: -40, w: 52, d: 50, h: 16, color: '#2b2f3a', seed: 5, sign: 'CENTRO COMERCIAL', signColor: '#b44dff' });
        continue;
      }
      if (key === '40,40') {
        buildings.push({ x: 24, z: 34, w: 26, d: 26, h: 14, color: '#1d2340', seed: 6, sign: 'ESTUDIO TV', signColor: '#6f8fff' });
        buildings.push({ x: 58, z: 36, w: 20, d: 26, h: 48, color: '#d8d2c4', seed: 7, sign: 'HOTEL', signColor: '#ffcc33' });
        buildings.push({ x: 40, z: 64, w: 50, d: 18, h: 18, color: '#a8b3bf', seed: 8 });
        continue;
      }
      for (const ox of [-17, 17])
        for (const oz of [-17, 17]) {
          if (key === '-120,120' && ox < 0 && oz > 0) continue; // secret alley
          const w = 20 + r() * 6,
            d = 20 + r() * 6;
          const h = 10 + Math.floor(r() * 6) * 7;
          buildings.push({ x: bx + ox, z: bz + oz, w, d, h, color: BCOLORS[Math.floor(r() * BCOLORS.length)], seed: Math.floor(r() * 1000) });
        }
    }
  const colliders: AABB[] = buildings.map((b) => box(b.x, b.z, b.w, b.d));
  // landmark colliders
  colliders.push(box(-40, -125, 54, 40)); // stadium
  colliders.push(box(-58, -32, 16, 14)); // house
  colliders.push(box(-24, -32, 14, 12)); // garage
  colliders.push(box(-120, 50, 30, 30)); // arena dome
  colliders.push(box(-135, -135, 10, 10)); // control tower
  colliders.push(box(120, -130, 6, 6)); // ferris wheel base
  return { buildings, colliders };
}

export function isOnRoad(x: number, z: number) {
  return ROADS.some((r) => Math.abs(x - r) < ROAD_W / 2) || ROADS.some((r) => Math.abs(z - r) < ROAD_W / 2);
}

/** NPC lines for “talk to people” encounters. */
export const NPC_LINES = [
  { es: '¡Hola, Raz! ¿Qué tal? ¿Tienes un momento para una pregunta?', hy: 'Բարև, Ռազ։ Ինչպե՞ս ես։ Մի րոպե ունե՞ս մեկ հարցի համար։' },
  { es: '¡Eh, número siete! Te vi jugar ayer. ¿Me ayudas con mi español?', hy: 'Հեյ, յոթ համար։ Երեկ տեսա, թե ինչպես էիր խաղում։ Կօգնե՞ս իսպաներենիս հարցում։' },
  { es: 'Perdona, Raz. Tengo una duda. ¿Me ayudas?', hy: 'Ներիր, Ռազ։ Մի կասկած ունեմ։ Կօգնե՞ս։' },
  { es: '¡Buenos días! Soy guía turística. ¿Juegas a un pequeño reto?', hy: 'Բարի լույս։ Ես զբոսավար եմ։ Կխաղա՞ս փոքրիկ մարտահրավեր։' },
];

export const DELIVERIES = [
  { from: 'restaurante', to: 'hotel', es: 'Recoge el pedido en el restaurante y llévalo al hotel.', hy: 'Վերցրու պատվերը ռեստորանից և տար հյուրանոց։', item: 'una pizza' },
  { from: 'supermercado', to: 'casa', es: 'Recoge la compra en el supermercado y llévala a casa de Raz.', hy: 'Վերցրու գնումները սուպերմարկետից և տար Ռազի տուն։', item: 'la compra' },
  { from: 'centro', to: 'estadio', es: 'Recoge las camisetas en el centro comercial y llévalas al estadio.', hy: 'Վերցրու մարզաշապիկները առևտրի կենտրոնից և տար մարզադաշտ։', item: 'las camisetas' },
  { from: 'hotel', to: 'aeropuerto', es: 'Recoge la maleta en el hotel y llévala al aeropuerto.', hy: 'Վերցրու ճամպրուկը հյուրանոցից և տար օդանավակայան։', item: 'la maleta' },
  { from: 'restaurante', to: 'tv', es: 'Recoge la comida en el restaurante y llévala al estudio de televisión.', hy: 'Վերցրու ուտելիքը ռեստորանից և տար հեռուստաստուդիա։', item: 'la comida' },
  { from: 'parque', to: 'atracciones', es: 'Recoge los globos en el parque y llévalos al parque de atracciones.', hy: 'Վերցրու փուչիկները այգուց և տար զվարճանքների այգի։', item: 'los globos' },
  { from: 'supermercado', to: 'circuito', es: 'Recoge el agua en el supermercado y llévala al circuito.', hy: 'Վերցրու ջուրը սուպերմարկետից և տար մրցուղի։', item: 'el agua' },
];
