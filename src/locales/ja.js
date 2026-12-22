// Japanese UI strings. Same shape as en.js; see index.js for language detection.
export const strings = {
  panel: {
    resetAll: 'すべてのフィルターをオフ',
    age: {
      title: '公開時期',
      hint: 'おおよその値です。YouTubeには「3 日前」のような相対的な日付しか表示されません。',
      presets: {
        lessThan1Day: '1日以内',
        lessThan5Days: '5日以内',
        moreThan10Days: '10日より前',
        custom: '日付を指定',
      },
      comparison: {
        before: '以前',
        after: '以降',
      },
    },
    duration: {
      title: '動画の長さ',
      minutesLabel: '分',
      minutesPlaceholder: '例: 15',
      lessThan: '−',
      moreThan: '+',
    },
    views: {
      title: '再生回数',
      minAriaLabel: '最小再生回数',
      maxAriaLabel: '最大再生回数',
    },
    hideShorts: 'ショートを非表示',
    other: {
      title: 'その他',
      hideCollections: 'ミックスと再生リストを非表示',
      hideLive: 'ライブ配信を非表示',
      hideGames: 'ゲームを非表示',
    },
  },
  calendar: {
    weekdays: ['日', '月', '火', '水', '木', '金', '土'],
    months: [
      '1月', '2月', '3月', '4月', '5月', '6月',
      '7月', '8月', '9月', '10月', '11月', '12月',
    ],
  },
  inPageButton: {
    toggle: 'フィルター',
    newBadge: 'NEW',
    dragHandleTitle: 'ドラッグして移動',
  },
};
