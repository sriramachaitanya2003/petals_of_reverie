export type BouquetId =
  | 'confession'
  | 'apology'
  | 'thankyou'
  | 'goodnight'
  | 'congratulations'
  | 'birthday';

export interface BouquetSpec {
  id: BouquetId;
  number: string;
  label: string;
  titleLines: [string, string];
  italicLine: string;
  subtitle: string;
  watermark: string;
  inTheLetter: string;
  sentFor: string;
  cardReads: string;
  price: number;
  theme: 'dark' | 'light';
  bg: string;
  bgEdge: string;
  ink: string;
  muted: string;
  accent: string;
  watermarkColor: string;
  hasRays?: boolean;
  wrapColor: string;
  tissueColor: string;
  ribbonColor: string;
  ribbonHex: number;
  petalPalette: string[];
  stemColor: string;
  lightKey: string;
  lightFill: string;
  lightRim: string;
  ambientIntensity: number;
}

export const BOUQUETS: BouquetSpec[] = [
  {
    id: 'confession',
    number: '01',
    label: 'CRIMSON STUDY',
    titleLines: ['VELVET', 'IN QUIET'],
    italicLine: 'motion.',
    subtitle: 'Deep emerald canvas layered with tumbling crimson petals.',
    watermark: 'Ranunculus',
    inTheLetter: 'Scarlet ranunculus · red anemone · smilax',
    sentFor: 'Deep emerald · vermilion · warm bone',
    cardReads: '“Radial bloom intro & curved satin spline.”',
    price: 86,
    theme: 'dark',
    bg: '#10292d',
    bgEdge: '#071417',
    ink: '#f4efe7',
    muted: 'rgba(244, 239, 231, 0.56)',
    accent: '#df7d74',
    watermarkColor: 'rgba(244, 239, 231, 0.065)',
    wrapColor: '#ebe0ce',
    tissueColor: '#f6efe4',
    ribbonColor: '#a63434',
    ribbonHex: 0xa63434,
    petalPalette: ['#b21f1c', '#cc2d27', '#891418', '#dc4638', '#680f12'],
    stemColor: '#546b32',
    lightKey: '#ffe8dc',
    lightFill: '#7898a8',
    lightRim: '#ff8a7a',
    ambientIntensity: 0.72,
  },
  {
    id: 'apology',
    number: '02',
    label: 'BLUSH STUDY',
    titleLines: ['SOFT', 'PETAL'],
    italicLine: 'geometry.',
    subtitle: 'Warm parchment light balanced with diffused depth.',
    watermark: 'Dahlias',
    inTheLetter: 'Café au lait dahlia · blush lisianthus · dusty miller',
    sentFor: 'Warm parchment · dusty rose · soft sage',
    cardReads: '“Split rear-to-front Z-depth particle drift.”',
    price: 78,
    theme: 'light',
    bg: '#f0e7e0',
    bgEdge: '#dfd2c8',
    ink: '#2a1f1e',
    muted: 'rgba(42, 31, 30, 0.55)',
    accent: '#a94f51',
    watermarkColor: 'rgba(42, 31, 30, 0.07)',
    wrapColor: '#e6d3d1',
    tissueColor: '#f7eeee',
    ribbonColor: '#cfa0a6',
    ribbonHex: 0xcfa0a6,
    petalPalette: ['#e6c0b8', '#d79ca3', '#edd3c6', '#c6828b', '#b9c2bc'],
    stemColor: '#6f7e5b',
    lightKey: '#fff5ec',
    lightFill: '#d8c8cf',
    lightRim: '#ffe2e8',
    ambientIntensity: 0.92,
  },
  {
    id: 'thankyou',
    number: '03',
    label: 'SOLAR STUDY',
    titleLines: ['LIGHT', 'THROUGH'],
    italicLine: 'paper.',
    subtitle: 'A sky-mist daylight stage tuned for citrus pigments.',
    watermark: 'Poppies',
    inTheLetter: 'Iceland poppy · craspedia · asparagus fern',
    sentFor: 'Sky mist · amber gold · warm coral',
    cardReads: '“Directional curl-storm sweep transitions.”',
    price: 64,
    theme: 'light',
    bg: '#dae2ea',
    bgEdge: '#c3d0dd',
    ink: '#1e2730',
    muted: 'rgba(30, 39, 48, 0.56)',
    accent: '#c8773f',
    watermarkColor: 'rgba(30, 39, 48, 0.065)',
    wrapColor: '#cfb493',
    tissueColor: '#f8f5ef',
    ribbonColor: '#e6d07e',
    ribbonHex: 0xe6d07e,
    petalPalette: ['#f3a938', '#f6d458', '#ec6f4a', '#f2957b', '#f8b962'],
    stemColor: '#687e3c',
    lightKey: '#fffaf0',
    lightFill: '#b8cbe0',
    lightRim: '#ffe4a8',
    ambientIntensity: 0.95,
  },
  {
    id: 'goodnight',
    number: '04',
    label: 'NOCTURNE STUDY',
    titleLines: ['BLUE', 'AFTER'],
    italicLine: 'dusk.',
    subtitle: 'Conic light rays drifting behind cool indigo blooms.',
    watermark: 'Hydrangea',
    inTheLetter: 'Blue hydrangea · delphinium · silver eucalyptus',
    sentFor: 'Midnight indigo · periwinkle · ice blue',
    cardReads: '“Radial sunburst overlay & glowing dust motes.”',
    price: 92,
    theme: 'dark',
    bg: '#161b40',
    bgEdge: '#0b0e26',
    ink: '#f0f2fb',
    muted: 'rgba(240, 242, 251, 0.56)',
    accent: '#a9b8eb',
    watermarkColor: 'rgba(240, 242, 251, 0.065)',
    hasRays: true,
    wrapColor: '#d9dfec',
    tissueColor: '#eef1f8',
    ribbonColor: '#b7c3e4',
    ribbonHex: 0xb7c3e4,
    petalPalette: ['#7e9ee6', '#a0b8f0', '#5872cf', '#464fa8', '#b5c6f2'],
    stemColor: '#566d5e',
    lightKey: '#e9efff',
    lightFill: '#5d6db0',
    lightRim: '#9ec4ff',
    ambientIntensity: 0.78,
  },
  {
    id: 'congratulations',
    number: '05',
    label: 'MONOLITH STUDY',
    titleLines: ['FORM', 'WITHOUT'],
    italicLine: 'noise.',
    subtitle: 'Minimalist composition on pale sage alabaster.',
    watermark: 'Anemones',
    inTheLetter: 'White anemone · lisianthus · olive branch',
    sentFor: 'Sage alabaster · obsidian · crisp ivory',
    cardReads: '“Anisotropic textures & spring-back drag tilt.”',
    price: 80,
    theme: 'light',
    bg: '#dfe4dc',
    bgEdge: '#cbd3c7',
    ink: '#222b23',
    muted: 'rgba(34, 43, 35, 0.55)',
    accent: '#596b56',
    watermarkColor: 'rgba(34, 43, 35, 0.065)',
    wrapColor: '#d9d3c8',
    tissueColor: '#f6f4ef',
    ribbonColor: '#ebe5d8',
    ribbonHex: 0xebe5d8,
    petalPalette: ['#f7f5f0', '#ede9e0', '#d8dfd3', '#fffdf8', '#c8d0c4'],
    stemColor: '#5c6e46',
    lightKey: '#fffdf7',
    lightFill: '#c7d3c4',
    lightRim: '#ffffff',
    ambientIntensity: 0.96,
  },
  {
    id: 'birthday',
    number: '06',
    label: 'PRISM STUDY',
    titleLines: ['COLOR', 'AT FULL'],
    italicLine: 'bloom.',
    subtitle: 'Berry and lilac tones layered with ruffled motion.',
    watermark: 'Sweet peas',
    inTheLetter: 'Sweet pea · scabiosa · jasmine vine',
    sentFor: 'Petal lilac · berry rose · cream',
    cardReads: '“Color-lerped studio lighting & satin sheen.”',
    price: 72,
    theme: 'light',
    bg: '#e8cadb',
    bgEdge: '#d9b0c7',
    ink: '#311a28',
    muted: 'rgba(49, 26, 40, 0.56)',
    accent: '#a2335e',
    watermarkColor: 'rgba(49, 26, 40, 0.07)',
    wrapColor: '#dfcadf',
    tissueColor: '#f9eff5',
    ribbonColor: '#c25c86',
    ribbonHex: 0xc25c86,
    petalPalette: ['#c92d62', '#df76a5', '#bba1e0', '#f4ebf2', '#ef9ca7'],
    stemColor: '#637c42',
    lightKey: '#fff4f8',
    lightFill: '#d2b6d8',
    lightRim: '#ffd0e6',
    ambientIntensity: 0.93,
  },
];

export const FINALE_THEME = {
  bg: '#f2eee7',
  bgEdge: '#e5ded2',
  ink: '#241e1c',
  muted: 'rgba(36, 30, 28, 0.56)',
  accent: '#8f7d58',
};

const BASE = import.meta.env.BASE_URL;

export const BOUQUET_IMAGES: Record<BouquetId, string> = {
  confession: `${BASE}bouquets/01_confession.png`,
  apology: `${BASE}bouquets/02_apology.png`,
  thankyou: `${BASE}bouquets/03_thankyou.png`,
  goodnight: `${BASE}bouquets/04_goodnight.png`,
  congratulations: `${BASE}bouquets/05_congratulations.png`,
  birthday: `${BASE}bouquets/06_birthday.png`,
};

export const WRAP_SWATCHES = [
  { name: 'Cream Linen', color: '#ebe0ce' },
  { name: 'Blush Tulle', color: '#e6d3d1' },
  { name: 'Raw Kraft', color: '#cfb493' },
  { name: 'Mist Blue', color: '#d9dfec' },
  { name: 'Oatmeal', color: '#d9d3c8' },
  { name: 'Soft Lilac', color: '#dfcadf' },
];

export const RIBBON_SWATCHES = [
  { name: 'Scarlet Silk', color: '#a63434' },
  { name: 'Dusty Rose', color: '#cfa0a6' },
  { name: 'Butter Gold', color: '#e6d07e' },
  { name: 'Periwinkle', color: '#b7c3e4' },
  { name: 'Ivory Satin', color: '#ebe5d8' },
  { name: 'Berry Velvet', color: '#c25c86' },
];
