// Reminders. Times are worked out on this device; the cloud is only told when to wake her devices, never why.
import { addDays, key, parse } from './date'
import { all, get, type Reminder } from './db'
import { demo, sb } from './cloud'
import { say } from './ui'

export type Due = { at: number; text: string; to: string }
const PLAIN = 'A gentle reminder', AHEAD = 60
const at = (day: string, time: string) => { const d = parse(day), [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime() }

/** Everything due in the coming weeks, soonest first. */
export function upcoming(now = Date.now()): Due[] {
  const s = get('settings', 'app'), today = key(new Date(now)), out: Due[] = [], last = addDays(today, AHEAD)
  const add = (t: number, text: string, to: string) => { if (t > now) out.push({ at: t, text: s?.remindWords ? text : PLAIN, to }) }
  for (const r of all('reminders') as Reminder[]) if (r.on && r.time) for (let i = 0; i < AHEAD; i++) {
    const d = addDays(today, i); if (!r.days.includes(parse(d).getDay())) continue
    const every = +(r.every || 0), start = at(d, r.time), end = every && r.until ? at(d, r.until) : start
    for (let t = start; t <= end; t += every * 60000 || Infinity) add(t, r.text, '')
  }
  const before = s?.remindEvents ?? '', evening = s?.remindDue ?? ''
  for (const e of all('events')) if (e.date >= today && e.date <= last && !e.done) {
    if (before !== '' && e.time) add(at(e.date, e.time) - +before * 60000, e.title, 'calendar-' + e.date)
    if (evening && (e.kind === 'deadline' || e.kind === 'test')) add(at(addDays(e.date, -1), evening), `${e.title}, tomorrow`, 'calendar-' + e.date)
  }
  if (evening) for (const t of all('tasks')) if (!t.done && t.deadline && t.deadline >= today && t.deadline <= last) add(at(addDays(t.deadline, -1), evening), `${t.title}, due tomorrow`, 'plan')
  if (s?.remindLetters) for (const l of all('letters')) if (l.sealed && !l.opened && l.open >= today && l.open <= last) add(at(l.open, '09:00'), 'A letter is ready to open', 'future')
  return out.sort((a, b) => a.at - b.at).slice(0, 3000)
}

/* ---------- this device ---------- */
const ON = 'lamha-reminders-on', note = (v?: string) => { try { v ? localStorage.setItem(ON, v) : localStorage.removeItem(ON) } catch { /* private browsing */ } }
export const deviceOn = () => { try { return !!localStorage.getItem(ON) } catch { return false } }
const touch = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
/** Why this device cannot switch reminders on, if it cannot. */
export const blocked = (): '' | 'preview' | 'home' | 'browser' | 'denied' =>
  demo || !sb ? 'preview' : touch && !matchMedia('(display-mode: standalone)').matches ? 'home' : !('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) ? 'browser' : Notification.permission === 'denied' ? 'denied' : ''

const url64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const text64 = (o: unknown) => url64(new TextEncoder().encode(JSON.stringify(o)))
/** This device's own signing key. It is made here and can never be read out, not even by this page. */
function keep(pair?: CryptoKeyPair) {
  return new Promise<CryptoKeyPair | undefined>((ok, no) => {
    const o = indexedDB.open('lamha-device', 1)
    o.onupgradeneeded = () => o.result.createObjectStore('keys'); o.onerror = () => no(o.error)
    o.onsuccess = () => { const s = o.result.transaction('keys', !pair ? 'readonly' : 'readwrite').objectStore('keys'), r = pair ? s.put(pair, 'push') : s.get('push'); r.onsuccess = () => { o.result.close(); ok(pair ?? r.result as any) }; r.onerror = () => no(r.error) }
  })
}
/** Short-lived passes, one for each half day, so the database can send without holding any key. */
export async function passes(pair: CryptoKeyPair, endpoint: string, now = Date.now()) {
  const out: Record<string, string> = {}, slot = Math.floor(now / 432e5), head = text64({ typ: 'JWT', alg: 'ES256' })
  for (let i = 0; i < (AHEAD + 2) * 2; i++) {
    const body = head + '.' + text64({ aud: new URL(endpoint).origin, exp: (slot + i + 1) * 43200 + 21600, sub: location.origin })
    out[slot + i] = body + '.' + url64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(body)))
  }
  return out
}
const ask = async (fn: string, args?: object) => { const { data, error } = await sb!.rpc(fn, args); if (error) throw error; return data }
/** True once the newest database script has been run. */
export const ready = async () => { try { return await ask('reminders_ready') ? 'yes' : 'partly' } catch (e: any) { return e?.code === 'PGRST202' || /could not find the function|does not exist|404/i.test(e?.message ?? '') ? 'no' : 'offline' } }

async function register() {
  const reg = await navigator.serviceWorker.ready
  let pair = await keep(), sub = await reg.pushManager.getSubscription()
  if (!pair || !sub) {
    await sub?.unsubscribe()
    pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']); await keep(pair)
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await crypto.subtle.exportKey('raw', pair.publicKey) })
  }
  await ask('keep_device', { address: sub.endpoint, pub: url64(await crypto.subtle.exportKey('raw', pair.publicKey)), passes: await passes(pair, sub.endpoint) })
  note(String(Date.now()))
}
/** Call from a button press. Answers with a sentence if it could not be done. */
export async function turnOn(): Promise<string> {
  if (await Notification.requestPermission() !== 'granted') return 'Your browser did not allow notifications, so nothing was switched on.'
  try { await register(); planned = ''; await plan(); return '' } catch { return 'This device could not be switched on. Check your connection and try again.' }
}
export async function turnOff() {
  note()
  try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) { await ask('drop_device', { address: sub.endpoint }).catch(() => {}); await sub.unsubscribe() } } catch { /* nothing to undo */ }
  await new Promise<void>(r => { const d = indexedDB.deleteDatabase('lamha-device'); d.onsuccess = d.onerror = d.onblocked = () => r() }); await caches?.delete('lamha-reminders').catch(() => {})
}
export const sendTest = () => ask('test_reminder')
export async function deviceState(): Promise<{ last?: number; at?: string } | null> { try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); return sub && await ask('device_state', { address: sub.endpoint }) } catch { return null } }

/* ---------- keeping both sides up to date ---------- */
let planned = ''
/** Leaves the words on this device and the times in the cloud. */
export async function plan() {
  const list = upcoming()
  if (deviceOn()) try { await (await caches.open('lamha-reminders')).put('./reminders.json', new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } })) } catch { /* the reminder will be general */ }
  if (!sb) return
  const times = [...new Set(list.map(x => new Date(x.at).toISOString()))], now = JSON.stringify(times.slice(0, 200)) + times.length
  if (now === planned) return
  try { await ask('plan_reminders', { times }); planned = now } catch { /* offline, or the script has not been run yet */ }
}
let seen = Date.now(), timer = 0
/** While LAMHA is open and this device has no notifications, reminders appear quietly at the bottom of the page. */
function glance() {
  if (document.visibilityState !== 'visible') return // wait until she is looking
  const now = Date.now(), due = upcoming(seen).filter(x => x.at <= now && now - x.at < 10 * 60000); seen = now
  if (due.length && !deviceOn()) say([...new Set(due.map(x => x.text))].join('. '), undefined, 20000)
}
export function startReminders() {
  const wake = (e: MessageEvent) => { if (typeof e.data?.to === 'string') location.hash = e.data.to }
  navigator.serviceWorker?.addEventListener('message', wake)
  let old = 0; try { old = +(localStorage.getItem(ON) ?? 0) } catch { /* private browsing */ }
  if (old && sb && !blocked() && Notification.permission === 'granted' && Date.now() - old > 5 * 864e5) register().catch(() => {})
  seen = Date.now(); const i = setInterval(glance, 20000)
  return () => { clearInterval(i); navigator.serviceWorker?.removeEventListener('message', wake) }
}
export const planSoon = () => { clearTimeout(timer); timer = window.setTimeout(() => { plan() }, 4000) }
