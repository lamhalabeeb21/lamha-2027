import { addDays, key, parse } from './date'
import { useTable, type Period, type Prayer, type Quran, type RamadanYear } from './db'

/* ---------- days not counted ---------- */
/** An open entry runs up to today and no further: nothing is ever predicted. */
export const covers = (p: Period, d: string, today: string) => d >= p.start && d <= (p.end ?? today)
export function useExcused() {
  const rows = useTable('periods'), today = key(new Date())
  return (d: string) => rows.some(p => covers(p, d, today))
}

/* ---------- prayer consistency ---------- */
/** On a day not counted, prayers she did mark still count and the rest are simply left out. Today never counts against her. */
export function tally(days: string[], prayers: Map<string, Prayer>, excused: (d: string) => boolean, today: string) {
  let first = today; for (const [d, p] of prayers) if (p.done.length && d < first) first = d
  let done = 0, of = 0
  for (const d of days) {
    if (d > today || d < first) continue
    const n = prayers.get(d)?.done.length ?? 0
    done += n; of += d === today || excused(d) ? n : 5
  }
  return { done, of, pct: of ? Math.round(done / of * 100) : null }
}

/* ---------- Hijri dates (Umm al-Qura, the calendar used in Saudi Arabia) ---------- */
const MONTHS = ['Muharram', 'Safar', 'Rabiʿ al-Awwal', 'Rabiʿ al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaʿban', 'Ramadan', 'Shawwal', 'Dhu al-Qaʿdah', 'Dhu al-Hijjah']
let f: Intl.DateTimeFormat | null = null
try { const x = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }); if (x.resolvedOptions().calendar === 'islamic-umalqura') f = x } catch { /* very old browser: dates are then entered by hand */ }
export function hijri(d: string, shift = 0) {
  if (!f) return null
  const t = parse(addDays(d, shift)); t.setHours(12)
  const p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, parseInt(x.value)])) as Record<string, number>
  return { d: p.day, m: p.month, y: p.year }
}
export const hijriText = (d: string, shift = 0) => { const h = hijri(d, shift); return h ? `${h.d} ${MONTHS[h.m - 1]} ${h.y}` : '' }

/* ---------- Ramadan ---------- */
export type Ramadan = { year: string; start: string; days: number; end: string; confirmed: boolean; khatm: number; row?: RamadanYear }
const cache = new Map<number, { start: string; days: number }>()
/** The calendar's suggestion for a Hijri year. */
export function suggest(year: number) {
  const hit = cache.get(year); if (hit) return hit
  // Step close to the month, then walk to its exact first day.
  let d = key(new Date(Math.floor(621.57 + (year + .66) * .970224), 0, 1)), h = hijri(d)
  if (!h) return null
  for (let i = 0; i < 40 && !(h!.y === year && h!.m === 9 && h!.d === 1); i++) { const gap: number = Math.round(((year - h!.y) * 12 + 9 - h!.m) * 29.53 + 1 - h!.d); d = addDays(d, gap || (h!.d === 1 ? 0 : 1 - h!.d) || 1); h = hijri(d) }
  if (!(h!.y === year && h!.m === 9 && h!.d === 1)) return null
  const out = { start: d, days: hijri(addDays(d, 29))!.m === 9 ? 30 : 29 }
  cache.set(year, out); return out
}
export function resolve(year: string, rows: RamadanYear[]): Ramadan | null {
  const row = rows.find(r => r.id === year), s = row ?? suggest(+year)
  return s ? { year, start: s.start, days: s.days, end: addDays(s.start, s.days - 1), confirmed: !!row?.confirmed, khatm: row?.khatm ?? 1, row } : null
}
/** The Ramadan under way, or the next one. */
export function useRamadan(today: string) {
  const rows = useTable('ramadan'), days = useTable('ramadanDays'), items = useTable('ramadanItems')
  const y = hijri(today)?.y ?? Math.max(1448, ...rows.map(r => +r.id))
  const near = [y - 1, y, y + 1].map(n => resolve(String(n), rows)).filter(r => r !== null)
  const now = near.find(r => today >= r.start && today <= r.end) ?? null
  const next = near.find(r => r.start > today) ?? null
  const past = [...new Set([...rows.map(r => r.id), ...days.map(d => d.year), ...items.map(i => i.year)])].map(n => resolve(n, rows)).filter(r => r !== null).filter(r => r.end < today).sort((a, b) => +b.year - +a.year)
  return { now, next, past }
}

/* ---------- Qur'an ---------- */
export const QURAN: Quran = { id: 'main', total: 604, surah: '', juz: '', goal: 2, round: 1 }
export function useQuran() {
  const q = useTable('quran')[0] ?? QURAN, all = useTable('readings')
  const mine = all.filter(r => r.round === q.round), read = Math.min(q.total, mine.reduce((n, r) => n + r.pages, 0))
  return { q, all, read, left: q.total - read, pct: Math.floor(read / q.total * 100), on: (d: string) => all.reduce((n, r) => n + (r.date === d ? r.pages : 0), 0) }
}
export const SURAHS = 'Al-Fatihah,Al-Baqarah,Aal-Imran,An-Nisa,Al-Maʾidah,Al-Anʿam,Al-Aʿraf,Al-Anfal,At-Tawbah,Yunus,Hud,Yusuf,Ar-Raʿd,Ibrahim,Al-Hijr,An-Nahl,Al-Isra,Al-Kahf,Maryam,Ta-Ha,Al-Anbiya,Al-Hajj,Al-Muʾminun,An-Nur,Al-Furqan,Ash-Shuʿara,An-Naml,Al-Qasas,Al-ʿAnkabut,Ar-Rum,Luqman,As-Sajdah,Al-Ahzab,Saba,Fatir,Ya-Sin,As-Saffat,Sad,Az-Zumar,Ghafir,Fussilat,Ash-Shura,Az-Zukhruf,Ad-Dukhan,Al-Jathiyah,Al-Ahqaf,Muhammad,Al-Fath,Al-Hujurat,Qaf,Adh-Dhariyat,At-Tur,An-Najm,Al-Qamar,Ar-Rahman,Al-Waqiʿah,Al-Hadid,Al-Mujadilah,Al-Hashr,Al-Mumtahanah,As-Saff,Al-Jumuʿah,Al-Munafiqun,At-Taghabun,At-Talaq,At-Tahrim,Al-Mulk,Al-Qalam,Al-Haqqah,Al-Maʿarij,Nuh,Al-Jinn,Al-Muzzammil,Al-Muddaththir,Al-Qiyamah,Al-Insan,Al-Mursalat,An-Naba,An-Naziʿat,ʿAbasa,At-Takwir,Al-Infitar,Al-Mutaffifin,Al-Inshiqaq,Al-Buruj,At-Tariq,Al-Aʿla,Al-Ghashiyah,Al-Fajr,Al-Balad,Ash-Shams,Al-Layl,Ad-Duha,Ash-Sharh,At-Tin,Al-ʿAlaq,Al-Qadr,Al-Bayyinah,Az-Zalzalah,Al-ʿAdiyat,Al-Qariʿah,At-Takathur,Al-ʿAsr,Al-Humazah,Al-Fil,Quraysh,Al-Maʿun,Al-Kawthar,Al-Kafirun,An-Nasr,Al-Masad,Al-Ikhlas,Al-Falaq,An-Nas'.split(',')
