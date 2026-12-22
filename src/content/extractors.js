import {
  VIDEO_LINK,
  VIDEO_TITLE_HEADING,
  VIDEO_DURATION_BADGE,
  VIDEO_METADATA_ROW,
  VIDEO_METADATA_TEXT,
  VIDEO_METADATA_DELIMITER,
  SHORTS_LOCKUP,
  SHORTS_LINK,
  SHORTS_TITLE_HEADING,
  SHORTS_VIEWS_TEXT,
  COLLECTION_THUMBNAIL,
  LIVE_BADGE,
  GAME_CARD,
} from './selectors.js';

function warn(message, el) {
  console.warn(`[yt-filter] ${message}`, el);
}

export function getVideoId(videoEl) {
  const link = videoEl.querySelector(VIDEO_LINK);
  if (!link) {
    warn('Não encontrou o link do vídeo. Seletor pode ter partido.', videoEl);
    return null;
  }
  const match = link.getAttribute('href')?.match(/[?&]v=([^&]+)/);
  return match ? match[1] : null;
}

export function getTitle(videoEl) {
  const heading = videoEl.querySelector(VIDEO_TITLE_HEADING);
  if (!heading) {
    warn('Não encontrou o título do vídeo. Seletor pode ter partido.', videoEl);
    return null;
  }
  return heading.getAttribute('title')?.trim() ?? heading.textContent.trim();
}

export function parseDurationText(text) {
  const normalized = text.trim();
  if (!/^\d{1,2}(:\d{2}){1,2}$/.test(normalized)) {
    return null;
  }
  return normalized.split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
}

export function getDurationSeconds(videoEl) {
  const badge = videoEl.querySelector(VIDEO_DURATION_BADGE);
  if (!badge) return null; // pode ser Short, direto, ou o seletor partiu — não é erro fatal aqui.
  return parseDurationText(badge.textContent);
}

// Formatos: "608 mil visualizações", "1,7 milhões de visualizações", "1.4K views",
// "7 million views", "4.1bn". Quando o valor é 1, o YouTube omite o número no aria-label
// ("milhão de visualizações"). A ordem conta: os mais longos primeiro ("mil milhões"
// antes de "mil", "mil" antes de "mi", "mi" antes de "m").
const VIEWS_MULTIPLIERS = [
  [/^(mil milhões|mil m|mm|bilh(ão|ões)|bi|billion|bn|b)\b/, 1_000_000_000],
  [/^(mil|thousand|k)\b/, 1_000],
  [/^(milh(ão|ões)|million|mi|m)(?!\p{L})/u, 1_000_000],
];

export function parseViewsText(text) {
  const normalized = text.replace(/\s+/g, ' ').trim().toLowerCase();
  const number = normalized.match(/^\d+(?:[.,]\d+)?/)?.[0];
  const rest = normalized.slice(number?.length ?? 0).trim();
  const factor = VIEWS_MULTIPLIERS.find(([pattern]) => pattern.test(rest))?.[1];
  if (!number) return /^mil/.test(rest) && factor ? factor : null;
  return Math.round(parseFloat(number.replace(',', '.')) * (factor ?? 1));
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Por extenso e abreviado, PT e EN ("19 hours", "19h", "2 sem.", "3mo"). Mês e ano são
// aproximados — o YouTube não dá granularidade exata.
const UNITS = [
  [/^(segundos?|seg|seconds?|sec|s)$/, SECOND],
  [/^(minutos?|minutes?|min|m)$/, MINUTE],
  [/^(horas?|hours?|hr|h)$/, HOUR],
  [/^(dias?|days?|d)$/, DAY],
  [/^(semanas?|sem|weeks?|wk|w)$/, 7 * DAY],
  [/^(m[êe]s(es)?|months?|mo)$/, 30 * DAY],
  [/^(anos?|years?|yr|y)$/, 365 * DAY],
];

// PT "há N unidade", EN "N unit ago". Não ancorados ao início: lives já terminadas têm um
// prefixo ("Transmitido há 1 mês" / "Streamed 1 month ago"). Tentam-se sempre os dois —
// quem decide é o texto da página, não o idioma da extensão.
const RELATIVE_DATE_REGEXES = [/\bhá\s+(\d+)\s*(\p{L}+)/u, /(\d+)\s*(\p{L}+)\.?\s+ago\b/u];

export function parseRelativeDateText(text, now = new Date()) {
  const normalized = text.trim().toLowerCase();
  for (const regex of RELATIVE_DATE_REGEXES) {
    const match = normalized.match(regex);
    const unit = match && UNITS.find(([pattern]) => pattern.test(match[2]));
    if (unit) return new Date(now.getTime() - Number(match[1]) * unit[1]);
  }
  return null;
}

// Textos da linha de views/idade, ou null se o cartão não a tiver (anúncio, etc.). Há dois
// layouts em circulação: o antigo tem o canal noutra linha ("7M views • 19 hours ago"); o
// novo põe tudo na mesma ("Canal 7M 19h ago") e guarda o texto por extenso no aria-label,
// que é por isso preferido. O nome do canal (um link) fica de fora — pode ter números.
function getMetadataTexts(videoEl) {
  for (const row of videoEl.querySelectorAll(VIDEO_METADATA_ROW)) {
    if (!row.querySelector(VIDEO_METADATA_DELIMITER)) continue;
    return [...row.querySelectorAll(VIDEO_METADATA_TEXT)]
      .filter((el) => !el.querySelector('a'))
      .map((el) => (el.getAttribute('aria-label') || el.textContent).trim());
  }
  return null;
}

// As views são o texto imediatamente antes da idade, em ambos os layouts.
export function parseMetadataTexts(texts, now = new Date()) {
  for (let i = texts.length - 1; i >= 0; i -= 1) {
    const publishedAt = parseRelativeDateText(texts[i], now);
    if (publishedAt) return { publishedAt, views: i > 0 ? parseViewsText(texts[i - 1]) : null };
  }
  return { publishedAt: null, views: null };
}

export function isShort(videoEl) {
  return videoEl.querySelector(SHORTS_LOCKUP) !== null;
}

// Os Shorts usam um componente completamente diferente do vídeo normal — sem badge de
// duração nem linha de idade, só título, link /shorts/ID e views.
function extractShortData(videoEl) {
  const link = videoEl.querySelector(SHORTS_LINK);
  const id = link?.getAttribute('href')?.match(/\/shorts\/([^/?]+)/)?.[1] ?? null;

  const titleEl = videoEl.querySelector(SHORTS_TITLE_HEADING);
  const title = titleEl ? (titleEl.getAttribute('title')?.trim() ?? titleEl.textContent.trim()) : null;

  const viewsEl = videoEl.querySelector(SHORTS_VIEWS_TEXT);
  const views = viewsEl ? parseViewsText(viewsEl.textContent) : null;

  return {
    id,
    title,
    durationSeconds: null, // não mostrado na prateleira de Shorts da homepage
    views,
    publishedAt: null, // idem
    isShort: true,
    isCollection: false,
    isLive: false,
    isGame: false,
  };
}

export function isCollection(videoEl) {
  return videoEl.querySelector(COLLECTION_THUMBNAIL) !== null;
}

export function isLive(videoEl) {
  return videoEl.querySelector(LIVE_BADGE) !== null;
}

// Mixes e playlists partilham o mesmo link/título do vídeo normal (yt-lockup-view-model),
// só o thumbnail é que é o componente "collection" — não mostram duração nem views/idade
// fiáveis (mostram nº de episódios, "Atualizada hoje", lista de artistas, etc.).
function extractCollectionData(videoEl) {
  return {
    id: getVideoId(videoEl),
    title: getTitle(videoEl),
    durationSeconds: null,
    views: null,
    publishedAt: null,
    isShort: false,
    isCollection: true,
    isLive: false,
    isGame: false,
  };
}

// Lives não têm duração (estão a decorrer) nem uma data relativa fiável (mostram
// "X a ver" em vez de views/idade).
function extractLiveData(videoEl) {
  return {
    id: getVideoId(videoEl),
    title: getTitle(videoEl),
    durationSeconds: null,
    views: null,
    publishedAt: null,
    isShort: false,
    isCollection: false,
    isLive: true,
    isGame: false,
  };
}

export function isGame(videoEl) {
  return videoEl.querySelector(GAME_CARD) !== null;
}

function extractGameData() {
  return {
    id: null,
    title: null,
    durationSeconds: null,
    views: null,
    publishedAt: null,
    isShort: false,
    isCollection: false,
    isLive: false,
    isGame: true,
  };
}

// Devolve null quando o item não parece ser um vídeo, Short, Mix/playlist nem live
// (anúncio ou outro tipo de cartão desconhecido — reconhecido pela ausência da linha
// de views/idade) — o resto do pipeline (filters.js, observer.js) ignora esses itens
// por completo e nunca lhes mexe. A extensão não é um bloqueador de anúncios.
export function extractVideoData(videoEl) {
  if (isGame(videoEl)) return extractGameData();
  if (isShort(videoEl)) return extractShortData(videoEl);
  if (isCollection(videoEl)) return extractCollectionData(videoEl);
  if (isLive(videoEl)) return extractLiveData(videoEl);
  const metadataTexts = getMetadataTexts(videoEl);
  if (!metadataTexts) return null;

  return {
    id: getVideoId(videoEl),
    title: getTitle(videoEl),
    durationSeconds: getDurationSeconds(videoEl),
    ...parseMetadataTexts(metadataTexts),
    isShort: false,
    isCollection: false,
    isLive: false,
    isGame: false,
  };
}
