import { VIDEO_GRID_CONTAINER, VIDEO_ITEM, SHELF, SHORTS_LOCKUP, GAME_CARD } from './selectors.js';
import { extractVideoData } from './extractors.js';
import { shouldHide } from './filters.js';
import { getFilters, onFiltersChanged } from '../shared/storage.js';
import { startAutoScroll, stopAutoScroll, scheduleNudgeCheck } from './autoScroll.js';

let running = false;
let currentFilters = null;
let gridObserver = null;
let bodyObserver = null;
let unsubscribeFilters = null;

// Evita reextrair tudo (várias consultas ao DOM por cartão) a cada mudança de filtro.
// A chave é o elemento, mas o YouTube recicla elementos: ao mudar de categoria, o mesmo
// cartão passa a mostrar outro vídeo. Por isso qualquer mutação dentro de um cartão
// invalida a sua entrada (ver handleMutations) — nunca assumir que o conteúdo é fixo.
const videoDataCache = new WeakMap();

function getOrExtractVideoData(videoEl) {
  if (!videoDataCache.has(videoEl)) videoDataCache.set(videoEl, extractVideoData(videoEl));
  return videoDataCache.get(videoEl);
}

// Só repõe o que foi escondido por nós. Importa nos reciclados: um cartão escondido que
// passe a ser um anúncio tem de voltar a aparecer.
const hiddenByUs = new Set();

function setHidden(el, hide) {
  if (hide) {
    el.style.display = 'none';
    hiddenByUs.add(el);
  } else if (hiddenByUs.delete(el)) {
    el.style.display = '';
  }
}

function applyFilter(videoEl) {
  const videoData = getOrExtractVideoData(videoEl);
  // Sem dados = anúncio ou cartão desconhecido: nunca esconder.
  setHidden(videoEl, Boolean(videoData) && shouldHide(videoData, currentFilters));
}

// As prateleiras (Shorts, Jogos) têm um título próprio fora dos cartões — escondem-se
// inteiras, senão o título ficava sozinho.
function applyShelfFilter(shelfEl) {
  const hide =
    (currentFilters?.hideShorts?.enabled && shelfEl.querySelector(SHORTS_LOCKUP)) ||
    (currentFilters?.hideGames?.enabled && shelfEl.querySelector(GAME_CARD));
  setHidden(shelfEl, Boolean(hide));
}

// O YouTube preenche os cartões por partes: elementos novos, texto que muda num <span>
// que já existia, ou só o aria-label. Junta-se o que foi afetado pelo lote de mutações e
// processa-se cada cartão/prateleira uma única vez.
function handleMutations(mutations) {
  const items = new Set();
  const shelves = new Set();

  for (const { target, addedNodes } of mutations) {
    const el = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
    const item = el?.closest(VIDEO_ITEM);
    const shelf = el?.closest(SHELF);
    if (item) items.add(item);
    if (shelf) shelves.add(shelf);

    for (const node of addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches(VIDEO_ITEM)) items.add(node);
      if (node.matches(SHELF)) shelves.add(node);
      node.querySelectorAll(VIDEO_ITEM).forEach((found) => items.add(found));
      node.querySelectorAll(SHELF).forEach((found) => shelves.add(found));
    }
  }

  items.forEach((item) => {
    videoDataCache.delete(item);
    applyFilter(item);
  });
  shelves.forEach(applyShelfFilter);
  scheduleNudgeCheck();
}

function applyToGrid(grid) {
  grid.querySelectorAll(VIDEO_ITEM).forEach(applyFilter);
  grid.querySelectorAll(SHELF).forEach(applyShelfFilter);
}

// Mudar um filtro esconde/mostra vídeos por toda a grid — em vez de deixar o
// utilizador algures a meio de um resultado potencialmente muito diferente,
// volta sempre ao topo (suave), como "recomeçar a ver" com o novo filtro.
function applyAllFilters() {
  const grid = document.querySelector(VIDEO_GRID_CONTAINER);
  if (grid) applyToGrid(grid);

  window.scrollTo({ top: 0, behavior: 'smooth' });
  scheduleNudgeCheck();
}

function watchGrid(grid) {
  // Enquanto não estivemos a vigiar (noutra página), os cartões podem ter mudado.
  grid.querySelectorAll(VIDEO_ITEM).forEach((item) => videoDataCache.delete(item));
  applyToGrid(grid);

  gridObserver = new MutationObserver(handleMutations);
  gridObserver.observe(grid, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-label'],
  });
}

function waitForGrid() {
  const existingGrid = document.querySelector(VIDEO_GRID_CONTAINER);
  if (existingGrid) {
    watchGrid(existingGrid);
    return;
  }

  console.log('[yt-filter] Grid ainda não está no DOM, a vigiar...');
  bodyObserver = new MutationObserver(() => {
    const grid = document.querySelector(VIDEO_GRID_CONTAINER);
    if (grid) {
      bodyObserver.disconnect();
      bodyObserver = null;
      watchGrid(grid);
    }
  });
  bodyObserver.observe(document.body, { childList: true, subtree: true });
}

// Carrega os filtros antes de começar a vigiar, para nunca decidir esconder/mostrar
// com currentFilters ainda por definir.
export async function start() {
  running = true;
  const filters = await getFilters();
  if (!running) return; // saiu da homepage enquanto o storage respondia
  currentFilters = filters;

  unsubscribeFilters = onFiltersChanged((newFilters) => {
    currentFilters = newFilters;
    applyAllFilters();
  });

  startAutoScroll();
  waitForGrid();
}

// Desliga tudo (observers, subscrição de filtros) e repõe os vídeos visíveis.
// Chamado ao navegar para fora da homepage ou quando a extensão é recarregada,
// para nunca deixar uma instância antiga a correr ao lado de uma nova.
export function stop() {
  running = false;
  stopAutoScroll();
  gridObserver?.disconnect();
  gridObserver = null;
  bodyObserver?.disconnect();
  bodyObserver = null;
  unsubscribeFilters?.();
  unsubscribeFilters = null;
  currentFilters = null;

  hiddenByUs.forEach((el) => setHidden(el, false));
}
