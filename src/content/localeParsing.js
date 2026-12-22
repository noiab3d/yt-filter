// Lê "há 3 dias", "vor 19 Std.", "2038万回視聴" ou "13 lakh views" em qualquer língua.
//
// Não há regras escritas à mão por língua: o YouTube escreve datas e números com os
// formatos do CLDR, que são os mesmos que o browser traz em Intl. Geramos as formas
// possíveis na língua da página e vemos qual lá está.

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;
const UNIT_MS = {
  second: SECOND,
  minute: 60 * SECOND,
  hour: 60 * 60 * SECOND,
  day: DAY,
  week: 7 * DAY,
  month: 30 * DAY, // mês e ano são aproximados, o YouTube não dá mais detalhe
  year: 365 * DAY,
};

// Valores que obrigam cada língua a mostrar todas as formas do plural (ex. russo:
// 1 миллион, 2 миллиона, 5 миллионов).
const PLURAL_SAMPLES = [1, 1.2, 1.4, 2, 3, 4, 5, 10, 21, 22];

// Únicas exceções escritas à mão: o YouTube conta em lakh (100 mil) e crore (10 milhões)
// nestas línguas, mas o Intl conta em milhões. Vistas em páginas reais.
const EXTRA_SCALES = {
  ta: { லட்சம்: 1e5, கோடி: 1e7 },
  te: { లక్ష: 1e5, లక్షలు: 1e5, కోటి: 1e7, కోట్లు: 1e7 },
  kn: { ಲಕ್ಷ: 1e5, ಕೋಟಿ: 1e7 },
  ml: { ലക്ഷം: 1e5, കോടി: 1e7 },
};

const rulesByLang = new Map();

function buildRules(lang) {
  const options = { numberingSystem: 'latn' };
  const dateFormats = ['long', 'short', 'narrow'].map((style) => new Intl.RelativeTimeFormat(lang, { ...options, style }));

  const separators = new Intl.NumberFormat(lang, options).formatToParts(1234567.8);
  const separator = (type) => separators.find((part) => part.type === type)?.value;
  const decimal = separator('decimal') ?? '.';

  // "mil" → 1000, "万" → 10000. Em suaíli e cingalês vem antes do número ("elfu 250").
  const scales = new Map();
  // A mesma palavra pode voltar a aparecer em números maiores; vale a primeira.
  const addScale = (word, scale, isPrefix = false) => {
    if (!scales.has(word)) scales.set(word, [scale, isPrefix]);
  };
  for (const [word, scale] of Object.entries(EXTRA_SCALES[lang.slice(0, 2)] ?? {})) addScale(word, scale);
  for (const compactDisplay of ['long', 'short']) {
    const format = new Intl.NumberFormat(lang, { ...options, notation: 'compact', compactDisplay });
    for (let power = 1e3; power <= 1e10; power *= 10) {
      for (const sample of PLURAL_SAMPLES) {
        const parts = format.formatToParts(sample * power);
        const wordIndex = parts.findIndex((part) => part.type === 'compact');
        if (wordIndex < 0) continue;
        const isPrefix = wordIndex < parts.findIndex((part) => part.type === 'integer');
        const shown = parts.filter((part) => /integer|decimal|fraction/.test(part.type)).map((part) => part.value).join('');
        const scale = 10 ** Math.round(Math.log10((sample * power) / Number(shown.replace(decimal, '.'))));
        addScale(normalize(parts[wordIndex].value), scale, isPrefix);
      }
    }
  }

  addScale('k', 1e3); // o YouTube usa "51 K" em línguas onde o Intl não usa (ex. espanhol)

  return {
    dateFormats,
    decimal,
    // Do mais longo para o mais curto: "mil milhões" tem de ser testado antes de "mil".
    scales: [...scales].map(([word, rest]) => [word, ...rest]).sort(([a], [b]) => b.length - a.length),
    ages: new Map(),
  };
}

// null se o browser não conhecer a língua — os filtros de idade/views ficam sem efeito,
// nunca escondem por engano.
function getRules(lang) {
  if (!rulesByLang.has(lang)) {
    let supported = false;
    try {
      supported = Intl.RelativeTimeFormat.supportedLocalesOf(lang).length > 0;
    } catch {
      // etiqueta de língua inválida
    }
    rulesByLang.set(lang, supported ? buildRules(lang) : null);
  }
  return rulesByLang.get(lang);
}

// Tira marcas invisíveis de direção (hebraico, árabe) e uniformiza espaços.
function normalize(text) {
  return text.replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function findAge(text, { dateFormats }) {
  const squash = (value) => normalize(value).replace(/[ .]/g, '');
  const target = squash(text);
  const digits = target.match(/\d+/);
  // Árabe e hebraico escrevem 1 e 2 sem algarismo ("قبل شهرين" = há dois meses).
  const amounts = digits ? [Number(digits[0])] : [1, 2];

  // Procura-se dentro do texto porque as lives acabadas têm mais palavras à volta
  // ("Transmitido há 3 dias"). Ganha a forma mais longa: em espanhol, "hace 1 m" (mês)
  // também cabe em "hace 1 min".
  let best = { length: 0, age: null };
  for (const amount of amounts) {
    for (const format of dateFormats) {
      for (const [unit, ms] of Object.entries(UNIT_MS)) {
        const candidate = squash(format.format(-amount, unit));
        if (candidate.length > best.length && target.includes(candidate)) {
          best = { length: candidate.length, age: amount * ms };
        }
      }
    }
  }
  return best.age;
}

// Idade em milissegundos, ou null se o texto não for uma data relativa.
export function parseAge(text, lang) {
  const rules = getRules(lang);
  if (!rules) return null;
  if (!rules.ages.has(text)) rules.ages.set(text, findAge(text, rules));
  return rules.ages.get(text);
}

// Número de views, ou null. Com `strict`, uma palavra desconhecida ao lado do número dá
// null em vez de se ignorar: pode ser um multiplicador que não conhecemos, e ler "13 mil"
// como 13 esconderia o vídeo por engano.
export function parseCount(text, lang, { strict = false } = {}) {
  const rules = getRules(lang);
  const normalized = normalize(text);
  const match = rules && normalized.match(/\d(?:[\d.,'’ ]*\d)?/);
  if (!match) return null;

  const [integer, fraction = ''] = match[0].split(rules.decimal);
  const value = Number(`${integer.replace(/\D/g, '')}.${fraction}`);

  const before = normalized.slice(0, match.index).trim();
  const after = normalized.slice(match.index + match[0].length).trim();
  const scale = rules.scales.find(([word, , isPrefix]) => (isPrefix ? endsWithWord(before, word) : startsWithWord(after, word)))?.[1];
  if (scale) return Math.round(value * scale);

  // Sem multiplicador, "1,3" não pode ser um número de views.
  if (fraction || (strict && /\p{L}/u.test(before + after))) return null;
  return value;
}

// "m" não pode bater com o início de "mal". Em línguas sem espaços ("万回") pode.
const SPACED_SCRIPT = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]/u;

function startsWithWord(text, word) {
  if (!text.startsWith(word)) return false;
  return !(SPACED_SCRIPT.test(word.at(-1)) && /^\p{L}/u.test(text.slice(word.length)));
}

function endsWithWord(text, word) {
  if (!text.endsWith(word)) return false;
  return !(SPACED_SCRIPT.test(word[0]) && /\p{L}$/u.test(text.slice(0, -word.length)));
}
