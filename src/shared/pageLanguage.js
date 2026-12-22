// Língua em que o YouTube está a mostrar a página ("ru-RU", "ja-JP"), que pode não ser a
// do browser. Mudar de língua no YouTube recarrega a página, por isso não muda a meio.
export function getPageLanguage() {
  return document.documentElement.lang || navigator.language || 'en';
}
