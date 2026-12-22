// Russian UI strings. Same shape as en.js; see index.js for language detection.
export const strings = {
  panel: {
    resetAll: 'Отключить все фильтры',
    age: {
      title: 'Возраст видео',
      hint: 'Приблизительно: YouTube показывает только относительные даты («3 дня назад»).',
      presets: {
        lessThan1Day: '< 1 дня',
        lessThan5Days: '< 5 дней',
        moreThan10Days: '> 10 дней',
        custom: 'Своя дата',
      },
      comparison: {
        before: 'До',
        after: 'После',
      },
    },
    duration: {
      title: 'Длительность видео',
      minutesLabel: 'Минуты',
      minutesPlaceholder: 'напр. 15',
      lessThan: '−',
      moreThan: '+',
    },
    views: {
      title: 'Просмотры',
      minAriaLabel: 'Минимум просмотров',
      maxAriaLabel: 'Максимум просмотров',
    },
    hideShorts: 'Скрыть Shorts',
    other: {
      title: 'Другое',
      hideCollections: 'Скрыть миксы и плейлисты',
      hideLive: 'Скрыть трансляции',
      hideGames: 'Скрыть игры',
    },
  },
  calendar: {
    weekdays: ['В', 'П', 'В', 'С', 'Ч', 'П', 'С'],
    months: [
      'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
      'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
    ],
  },
  inPageButton: {
    toggle: 'Фильтры',
    newBadge: 'NEW',
    dragHandleTitle: 'Перетащите, чтобы переместить',
  },
};
