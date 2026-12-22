// German UI strings. Same shape as en.js; see index.js for language detection.
export const strings = {
  panel: {
    resetAll: 'Alle Filter ausschalten',
    age: {
      title: 'Alter des Videos',
      hint: 'Ungefähr: YouTube zeigt nur relative Angaben („vor 3 Tagen“).',
      presets: {
        lessThan1Day: '< 1 Tag',
        lessThan5Days: '< 5 Tage',
        moreThan10Days: '> 10 Tage',
        custom: 'Eigenes Datum',
      },
      comparison: {
        before: 'Vor',
        after: 'Nach',
      },
    },
    duration: {
      title: 'Videolänge',
      minutesLabel: 'Minuten',
      minutesPlaceholder: 'z. B. 15',
      lessThan: '−',
      moreThan: '+',
    },
    views: {
      title: 'Aufrufe',
      minAriaLabel: 'Mindestanzahl Aufrufe',
      maxAriaLabel: 'Höchstanzahl Aufrufe',
    },
    hideShorts: 'Shorts ausblenden',
    other: {
      title: 'Sonstiges',
      hideCollections: 'Mixe und Playlists ausblenden',
      hideLive: 'Livestreams ausblenden',
      hideGames: 'Spiele ausblenden',
    },
  },
  calendar: {
    weekdays: ['S', 'M', 'D', 'M', 'D', 'F', 'S'],
    months: [
      'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
      'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
    ],
  },
  inPageButton: {
    toggle: 'Filter',
    newBadge: 'NEW',
    dragHandleTitle: 'Zum Verschieben ziehen',
  },
};
