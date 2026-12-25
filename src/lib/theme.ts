import type { CatKey, CityKey, Status } from './types'
/** Each city has its own colour, name in Japanese and traditional pattern. */
export const CITIES: Record<CityKey, { name: string; jp: string; color: string; pattern: string }> = {
  transit: { name: 'In transit', jp: '旅', color: '#3f4a5a', pattern: 'waves' },
  tokyo: { name: 'Tokyo', jp: '東京', color: '#a63429', pattern: 'asanoha' },
  kyoto: { name: 'Kyoto', jp: '京都', color: '#2f5242', pattern: 'waves' },
  osaka: { name: 'Osaka', jp: '大阪', color: '#8a4b12', pattern: 'scales' },
  kamakura: { name: 'Kamakura and Enoshima', jp: '鎌倉', color: '#23616b', pattern: 'waves' },
  nara: { name: 'Nara', jp: '奈良', color: '#6b4a2f', pattern: 'asanoha' },
  kanazawa: { name: 'Kanazawa', jp: '金沢', color: '#7a5c12', pattern: 'scales' },
  fuji: { name: 'Mount Fuji', jp: '富士', color: '#34507a', pattern: 'scales' },
}
export const CATS: Record<CatKey, { name: string; color: string }> = {
  travel: { name: 'Travel', color: '#4a5a6e' }, shopping: { name: 'Shopping', color: '#9b3d6b' },
  temple: { name: 'Temple', color: '#7a4a1e' }, shrine: { name: 'Shrine', color: '#b5341f' },
  nature: { name: 'Nature', color: '#3a6b35' }, sight: { name: 'Sightseeing', color: '#2b6a8a' },
  food: { name: 'Food', color: '#a05a00' }, experience: { name: 'Experience', color: '#6a4a9c' },
  history: { name: 'History and culture', color: '#5e5a2a' }, rest: { name: 'Hotel and rest', color: '#666057' },
}
export const STATUS_STYLE: Record<Status, string> = {
  'Not booked': 'text-[#8f2b1f] border-[#8f2b1f] border-dashed', 'Awaiting confirmation': 'text-[#7a5a00] border-[#7a5a00] border-dashed',
  Booked: 'bg-pine text-white border-pine', Paid: 'bg-pine text-white border-pine', Completed: 'text-ink/70 border-ink/30', Cancelled: 'text-ink/60 border-ink/30 line-through',
}
const svg = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' fill='none' stroke='white' stroke-width='1'>${body}</svg>`)}")`
export const PATTERNS: Record<string, string> = {
  waves: svg(48, 24, [[0, 24], [48, 24], [24, 12], [0, 0], [48, 0]].map(([x, y]) => [22, 15, 8].map(r => `<circle cx='${x}' cy='${y + 12}' r='${r}'/>`).join('')).join('')),
  scales: svg(32, 28, `<path d='M0 28L16 0L32 28ZM16 0H-16M16 0H48M0 28L-16 0M32 28L48 0'/>`),
  asanoha: svg(42, 72, `<path d='M21 0V72M0 12L42 60M42 12L0 60M0 12V60M42 12V60M21 0L0 12L21 24L42 12ZM21 48L0 60L21 72L42 60ZM0 36H42M21 24L0 36L21 48L42 36Z'/>`),
}
