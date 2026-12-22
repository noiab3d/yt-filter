import { getPageLanguage } from '../shared/pageLanguage.js';
import { strings as de } from './de.js';
import { strings as en } from './en.js';
import { strings as ja } from './ja.js';
import { strings as pt } from './pt.js';
import { strings as ru } from './ru.js';

const LOCALES = { de, en, ja, pt, ru };

// O painel segue a língua do YouTube, sem seletor manual. Sem tradução, cai para inglês —
// os filtros funcionam na mesma em qualquer língua (ver content/localeParsing.js).
export const strings = LOCALES[getPageLanguage().slice(0, 2).toLowerCase()] ?? en;
