import { useEffect, useState } from 'react'
const p = (n: number) => String(n).padStart(2, '0')
// Always the device's local date, never UTC.
export const key = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
export const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (k: string, n: number) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d) }
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5)
/** The same day some months on, or the last day of a shorter month. */
export const addMonths = (k: string, n: number) => { const d = parse(k), last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0); return key(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate()))) }
export const fmt = (k: string, o: Intl.DateTimeFormatOptions) => parse(k).toLocaleDateString('en-GB', o)
export const weekStart = (k: string, first = 1) => addDays(k, -((parse(k).getDay() - first + 7) % 7))
export const week = (k: string, first = 1) => { const s = weekStart(k, first); return Array.from({ length: 7 }, (_, i) => addDays(s, i)) }
export const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const hhmm = (m: number) => `${p(Math.floor(m / 60))}:${p(m % 60)}`
let clock = '12'
export const setClock = (c = '12') => { clock = c }
export const nice = (t: string) => { if (clock === '24') return t.slice(0, 5);  const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + p(m) : ''} ${h < 12 ? 'am' : 'pm'}` }
export const hours = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
export function relative(k: string, today: string) {
  if (k === today) return 'Today'
  if (k === addDays(today, 1)) return 'Tomorrow'
  return fmt(k, { weekday: 'short', day: 'numeric', month: 'short' })
}
export function useNow() {
  const [now, set] = useState(() => new Date())
  useEffect(() => {
    const tick = () => set(new Date())
    const i = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return now
}
/** Today's date, moving on by itself at midnight while the page stays open. */
export function useToday() {
  const [d, set] = useState(() => key(new Date()))
  useEffect(() => {
    const tick = () => set(key(new Date())), i = setInterval(tick, 5000)
    document.addEventListener('visibilitychange', tick); addEventListener('focus', tick)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); removeEventListener('focus', tick) }
  }, [])
  return d
}
/** A chosen day, month or year that follows the calendar until she picks another one. */
export function useFollow(now: string) {
  const [v, set] = useState(now), [was, setWas] = useState(now)
  if (was !== now) { setWas(now); if (v === was) set(now) }
  return [v === was && was !== now ? now : v, set] as const
}
