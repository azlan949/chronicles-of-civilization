// Natural, earthy mineral cartographic palette inspired by hand-colored archaeological plates
// and the weathered bronze/stone ChronoAtlas identity. Softened ochres, umbers, sage, slate,
// and terracotta let geographic relief and coastlines read clearly without synthetic neon glare.

export const OVERRIDES: Record<string, string> = {
  // Roman & Mediterranean (rich terracotta crimson, royal porphyry, Venetian garnet, olive sage)
  'roman empire': '#bd473c',
  'roman republic': '#c75948',
  'western roman empire': '#ab464f',
  'eastern roman empire': '#8c4e82',
  'byzantine empire': '#874c7f',
  'byzantine': '#874c7f',
  'kingdom of italy': '#52874c',
  'papal states': '#cca03b',
  'republic of venice': '#ba4c3a',
  'kingdom of sicily': '#bd7835',

  // Islamic Caliphates & Dynasties (emerald sage, antique amber bronze, deep azure slate)
  'rashidun caliphate': '#3b875e',
  'umayyad caliphate': '#bd8837',
  'abbasid caliphate': '#3c6782',
  'fatimid caliphate': '#3a8260',
  'ayyubid sultanate': '#bd9137',
  'mamluk sultanate': '#b87f35',
  'seljuk dynasty': '#3d808a',
  'seljuk empire': '#3d808a',
  'great seljuk': '#3d808a',
  'ottoman empire': '#387d5b',
  'caliphate of córdoba': '#448254',
  'caliphate of cordoba': '#448254',
  'almoravid dynasty': '#ad7739',
  'almohad caliphate': '#b0613c',
  'safavid empire': '#3f6a99',
  'safavid dynasty': '#3f6a99',
  'qajar dynasty': '#498276',
  'buyid dynasty': '#6d5896',
  'hamdanid emirates': '#8f6440',

  // Ancient Near East & Persia (lapis slate, clay brick, raw ochre)
  'achaemenid empire': '#387485',
  'seleucid empire': '#4d739e',
  'parthian empire': '#945175',
  'sasanian empire': '#6e5296',
  'sassanid empire': '#6e5296',
  'macedonian empire': '#416999',
  'ptolemaic kingdom': '#c4983b',
  'neo-assyrian empire': '#9c4c3f',
  'babylonian empire': '#426896',
  'hittite empire': '#a36440',
  'new kingdom of egypt': '#c9973b',
  'ancient egypt': '#c9973b',

  // South Asia & Indian Ocean (sandstone, henna earth, indigo clay, turmeric ochre)
  'maurya empire': '#495f99',
  'gupta empire': '#c2833a',
  'chola empire': '#ba6338',
  'pala empire': '#3c7d72',
  'mughal empire': '#ad4655',
  'delhi sultanate': '#3f7854',
  'maratha confederacy': '#c47233',
  'maratha empire': '#c47233',
  'gurjara-pratihara dynasty': '#9c5d3d',
  'western chalukya empire': '#785399',
  'rashtrakuta dynasty': '#9e4c6b',
  'satavahana dynasty': '#468261',
  'ghaznavid empire': '#c28135',
  'gazanavid empire': '#c28135',
  'kushan empire': '#6c5496',

  // East & Southeast Asia (cinnabar earth, celadon sage, imperial ochre, ironwood)
  'qin dynasty': '#46586e',
  'han dynasty': '#b0423f',
  'western han': '#b0423f',
  'eastern han': '#ba5147',
  'tang dynasty': '#ba683a',
  'song dynasty': '#398077',
  'northern song': '#398077',
  'southern song': '#3b8c70',
  'ming dynasty': '#b5493f',
  'qing dynasty': '#bf8e36',
  'yuan dynasty': '#546899',
  'liao dynasty': '#b56041',
  'jin dynasty': '#ab8138',
  'western xia': '#745699',
  'mongol empire': '#578547',
  'golden horde': '#ab8439',
  'ilkhanate': '#4c7099',
  'chagatai khanate': '#876a46',
  'khmer empire': '#99553d',
  'srivijaya': '#39758c',
  'pagan kingdom': '#a64d5d',
  'majapahit': '#ad4b42',
  'goryeo': '#41748c',
  'joseon': '#3d6999',
  'heian japan': '#82507f',
  'tokugawa shogunate': '#496385',
  'tibetans': '#a66942',
  'tibetan empire': '#a66942',

  // Europe & Steppe (woad slate, weathered bronze, forest moss, rosewood clay)
  'carolingian empire': '#426b9c',
  'holy roman empire': '#bd9138',
  'kingdom of france': '#3d679e',
  'first french empire': '#3b5f96',
  'kingdom of england': '#b5454b',
  'kingdom of great britain': '#b5454b',
  'british empire': '#b8464f',
  'spanish empire': '#c48f35',
  'kingdom of castile': '#b5743c',
  'portuguese empire': '#3e7d5d',
  'kievan rus\'': '#468259',
  'kievan rus': '#468259',
  'grand duchy of moscow': '#3f7850',
  'tsardom of russia': '#3f7850',
  'russian empire': '#3b734b',
  'polish-lithuanian commonwealth': '#ab4b66',
  'kingdom of poland': '#ab4b66',
  'kingdom of hungary': '#4c7d50',
  'first bulgarian empire': '#8a6040',
  'second bulgarian empire': '#8f6642',
  'kingdom of sweden': '#3f6e99',
  'swedish empire': '#3f6e99',
  'old kingdom of norway': '#506794',
  'kalmar union': '#bf8d36',
  'dutch republic': '#bd6e35',
  'kingdom of prussia': '#465878',
  'german empire': '#525b6e',
  'austrian empire': '#bd8f42',
  'sultanate of rum': '#448272',
  'kimek-kipchak confederation': '#6c8044',
  'oguz turks': '#3d7d74',
  'oghuz turks': '#3d7d74',
  'kara-khanids': '#9c6646',
  'yenisei kyrgyz': '#5e7d47',

  // Americas & Africa (amber gold-ochre, jade earth, Sahara sandstone, savanna moss)
  'inca empire': '#c49237',
  'tawantinsuyu': '#c49237',
  'aztec empire': '#398573',
  'triple alliance': '#398573',
  'maya civilization': '#48825a',
  'mali empire': '#bd8239',
  'songhai empire': '#9c603f',
  'ethiopian empire': '#4c8054',
  'kingdom of aksum': '#548052',
  'united states of america': '#44689c',
};

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizePolityColorKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/^(the|a|an)\s+/, '')
    .trim();
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const val = ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * val)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function adjustHexLightness(hex: string, deltaL: number, deltaS = 0): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const nextL = Math.max(18, Math.min(82, Math.round(l * 100 + deltaL)));
  const nextS = Math.max(22, Math.min(76, Math.round(s * 100 + deltaS)));
  return hslToHex(Math.round(h), nextS, nextL);
}

export function colorForName(name: string | null | undefined): string {
  if (!name) return '#8b734b';
  const key = normalizePolityColorKey(name);
  if (OVERRIDES[key]) return OVERRIDES[key];

  // Golden-angle hue stepping ensures adjacent arbitrary polities separate cleanly across the wheel
  const h = fnv1aHash(key);
  const hue = Math.round(((h % 360) * 137.508) % 360);
  // Rich natural mineral pigments: moderately saturated so borders separate while keeping underlying relief crisp
  const sat = 42 + ((h >> 8) % 18); // 42..59%
  const light = 44 + ((h >> 16) % 11); // 44..54%
  return hslToHex(hue, sat, light);
}

export function inkForName(name: string | null | undefined): string {
  const base = colorForName(name);
  // Richer deep cartographic border ink for 2D clarity
  return adjustHexLightness(base, -22, 12);
}

export function colorForGlobeTerritory(name: string | null | undefined): string {
  return colorForName(name);
}

export function inkForGlobeTerritory(name: string | null | undefined): string {
  const base = colorForName(name);
  // High-contrast crisp border outline on 3D relief & ocean edges
  return adjustHexLightness(base, 20, 10);
}

export const PAPER = {
  sea: '#dce7ea',
  land: '#eee6d3',
  coastline: '#96876d',
  river: '#8aa9bc',
  oceanLight: '#173854',
  oceanDark: '#0b1e34',
  landLight: '#737658',
  landDark: '#364431',
  parchmentBg: '#f4ece1',
  parchmentBorder: '#c9bba3',
};
