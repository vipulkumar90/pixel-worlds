export type Lang = 'en' | 'ja'

const dict = {
  en: {
    worlds: 'Worlds', time: 'Time of day', weather: 'Weather', quality: 'Quality', pause: 'pause', play: 'play',
    full: 'full', loading: 'Loading', slowload: 'Preparing the lighting for your graphics card. The first load can take up to 30 seconds.', controls: 'Toggle controls', close: 'Close', language: 'Language',
    clear: 'clear', rain: 'rain', snow: 'snow', mist: 'mist', auto: 'auto', high: 'high', med: 'med', low: 'low',
    hint: 'Drag to look around. Tap things to wake them up.',
    rotate: 'Rotate your phone for a bigger view',
    sound: 'sound', mute: 'mute', reduced: 'Motion is paused to respect your settings. Press play to start.',
    failed: 'Could not start this world',
    noworlds: 'No worlds found.',
  },
  ja: {
    worlds: 'ワールド', time: '時刻', weather: '天気', quality: '画質', pause: '一時停止', play: '再生',
    full: '全画面', loading: '読み込み中', slowload: 'お使いのGPU向けに描画を準備しています。初回は最大30秒ほどかかることがあります。', controls: 'コントロール表示切替', close: '閉じる', language: '言語',
    clear: '晴れ', rain: '雨', snow: '雪', mist: '霧', auto: '自動', high: '高', med: '中', low: '低',
    hint: 'ドラッグで見回し、タップで仕掛けが動きます。',
    rotate: '横向きにすると大きく見えます',
    sound: '音', mute: 'ミュート', reduced: '動きの軽減設定のため一時停止中です。再生を押すと始まります。',
    failed: 'このワールドを開始できません',
    noworlds: 'ワールドが見つかりません。',
  },
} as const

export type Key = keyof (typeof dict)['en']

export const t = (lang: Lang, key: Key): string => dict[lang][key]

const titles: Record<string, string> = {
  clocktower: '時計塔',
  'glasshouse-village': 'ガラス温室の村',
  'orbital-station': '軌道ステーション',
}

/** World titles come from world.json (English); Japanese names for the known worlds live here. */
export const worldTitle = (lang: Lang, id: string, fallback: string): string => (lang === 'ja' ? titles[id] ?? fallback : fallback)

export const detectLang = (): Lang => (navigator.language?.toLowerCase().startsWith('ja') ? 'ja' : 'en')
