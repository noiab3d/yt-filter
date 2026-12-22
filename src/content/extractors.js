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
import { parseAge, parseCount } from './localeParsing.js';
import { getPageLanguage } from '../shared/pageLanguage.js';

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

// Textos da linha de views/idade, ou null se o cartão não a tiver (anúncio, etc.). Há dois
// layouts em circulação: o antigo tem o canal noutra linha ("7M views • 19 hours ago"); o
// novo põe tudo na mesma ("Canal 7M 19h ago") e guarda o texto por extenso no aria-label.
// O nome do canal (um link) fica de fora — pode ter números.
function getMetadataTexts(videoEl) {
  for (const row of videoEl.querySelectorAll(VIDEO_METADATA_ROW)) {
    if (!row.querySelector(VIDEO_METADATA_DELIMITER)) continue;
    return [...row.querySelectorAll(VIDEO_METADATA_TEXT)].filter((el) => !el.querySelector('a')).map(getTexts);
  }
  return null;
}

function getTexts(el) {
  return { label: el.getAttribute('aria-label'), visible: el.textContent };
}

// Para a idade serve melhor o aria-label (por extenso). Para as views, o texto visível: o
// aria-label às vezes omite o número ("milhão de visualizações"). No layout novo o visível
// é só o número e o multiplicador ("1 M"), por isso pode ser lido sem tolerância.
function readAge({ label, visible }, lang) {
  return (label && parseAge(label, lang)) ?? parseAge(visible, lang);
}

function readViews({ label, visible }, lang) {
  return parseCount(visible, lang, { strict: Boolean(label) });
}

// As views são o texto imediatamente antes da idade, em ambos os layouts.
export function parseMetadataTexts(texts, lang, now = new Date()) {
  for (let i = texts.length - 1; i >= 0; i -= 1) {
    const age = readAge(texts[i], lang);
    if (age == null) continue;
    return {
      publishedAt: new Date(now.getTime() - age),
      views: i > 0 ? readViews(texts[i - 1], lang) : null,
    };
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
  const views = viewsEl ? readViews(getTexts(viewsEl), getPageLanguage()) : null;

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
    ...parseMetadataTexts(metadataTexts, getPageLanguage()),
    isShort: false,
    isCollection: false,
    isLive: false,
    isGame: false,
  };
}
