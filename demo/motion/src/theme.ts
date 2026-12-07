import { loadFont as loadSerif } from '@remotion/google-fonts/InstrumentSerif';
import { loadFont as loadSans } from '@remotion/google-fonts/Geist';
import { loadFont as loadMono } from '@remotion/google-fonts/GeistMono';

const serif = loadSerif('normal', { weights: ['400'], subsets: ['latin'] });
loadSerif('italic', { weights: ['400'], subsets: ['latin'] });
const sans = loadSans('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] });
const mono = loadMono('normal', { weights: ['400', '500', '600'], subsets: ['latin'] });

export const font = {
  serif: serif.fontFamily,
  sans: sans.fontFamily,
  mono: mono.fontFamily,
};

/** Editorial palette: warm paper, ink, one signal colour. */
export const c = {
  paper: '#F2EFE8',
  paperDeep: '#E8E3D8',
  ink: '#121212',
  inkSoft: '#2A2926',
  muted: '#6E6A61',
  rule: '#D6D0C3',
  red: '#E1401F',
  redSoft: '#F8D9CF',
  green: '#1E7F55',
  greenSoft: '#D5EBDD',
  blue: '#2356F6',
  night: '#0D0D0C',
  nightRule: '#2B2A27',
  nightText: '#EDE9E0',
};
