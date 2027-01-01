// Every record is one row in one table, written to this device first.
// sync.ts then sends changes to the cloud and brings other devices' changes in.
import { useSyncExternalStore } from 'react'

type Base = { id: string; sample?: boolean; updatedAt?: number }
export type Task = Base & { title: string; priority: 'high' | 'medium' | 'low'; date: string; deadline?: string; done: boolean; order: number }
export type Block = Base & { date: string; start: string; end: string; title: string; color: string }
export type Ev = Base & { date: string; time?: string; title: string; kind: 'event' | 'appointment' | 'deadline' | 'reminder' | 'test' | 'revision'; notes?: string; milestone?: boolean; subject?: string; chapter?: string; done?: boolean; score?: string; outOf?: string; goal?: string }
export type Priority = Base & { date: string; slot: number; text: string; done: boolean }
export type Habit = Base & { name: string; order: number; kind?: 'prayers'; times?: string; color?: string }
export type HabitLog = Base & { habit: string; date: string }
export type Prayer = Base & { done: string[] }
export type Water = Base & { glasses: number }
export type Folder = Base & { name: string; icon: string; deep: string; mid: string; pale: string; order: number; removed?: boolean; notes?: string }
export type Card = Base & { order: number; span: number; hidden?: boolean; tint?: string }
export type Sticker = Base & { art?: string; image?: Blob; anchor: string; x: number; y: number; size: number; rot: number }
export type Photo = Base & { image: Blob; caption: string; order: number }
export type Note = Base & { text: string }
export type MonthGoal = Base & { month: string; title: string; done: boolean; order: number; goal?: string }
/** Private. `end` is the last day not counted; without it the entry is still open. */
export type Period = Base & { start: string; end?: string }
export type Quran = Base & { total: number; surah: string; juz: string; goal: number; by?: string; round: number }
export type Reading = Base & { date: string; pages: number; surah?: string; juz?: string; round: number }
export type RamadanYear = Base & { start: string; days: number; confirmed?: boolean; khatm: number; makeup?: boolean; madeUp?: number }
export type RamadanDay = Base & { year: string; fast?: 'yes' | 'no'; taraweeh?: boolean; suhoor?: 'yes' | 'no'; suhoorNote?: string; reflection?: string }
export type RamadanItem = Base & { year: string; kind: 'goal' | 'learning' | 'reminder'; text: string; done: boolean; order: number }
export type Subject = Base & { name: string; art?: string; deep: string; mid: string; pale: string; order: number; library?: boolean; removed?: boolean }
export type Chapter = Base & { subject: string; title: string; description?: string; order: number; checks: string[]; clarity?: string; notes?: string }
export type Question = Base & { chapter: string; text: string; done: boolean; order: number }
export type Formula = Base & { subject: string; chapter?: string; name: string; formula: string; explanation?: string; notes?: string; order: number }
export type Study = Base & { subject: string; chapter?: string; date: string; minutes: number; note?: string }
export type Goal = Base & { year: string; title: string; description?: string; category?: string; deadline?: string; progress: number; status: 'active' | 'paused' | 'done'; order: number }
export type Milestone = Base & { goal: string; text: string; done: boolean; order: number }
export type Move = Base & { name: string; kind: string; date: string; minutes: number; notes?: string }
/** The id is the date she woke up. */
export type Sleep = Base & { bed: string; wake: string }
export type Care = Base & { name: string; order: number }
export type CareLog = Base & { care: string; date: string }
export type Book = Base & { title: string; author?: string; genre?: string; shelf: 'reading' | 'want' | 'done' | 'paused'; cover?: Blob; color: string; start?: string; finish?: string; pages?: number; page?: number; rating?: number; review?: string; order: number }
export type Quote = Base & { book: string; text: string; page?: string; order: number }
export type BookLog = Base & { book: string; date: string; pages: number }
/** A letter is a draft until it is sealed. Once sealed its words stay hidden until `open`. */
export type Letter = Base & { title: string; text: string; date: string; open: string; sealed: boolean; opened?: boolean; paper?: string }
export type Win = Base & { title: string; date: string; category?: string; image?: Blob; text?: string }
export type Album = Base & { name: string; color: string; order: number }
export type Memory = Base & { image: Blob; caption: string; date: string; album?: string }
export type Scrap = Base & { title: string; album?: string; paper: string; order: number }
/** x and y are the centre, w the width, all as percentages of the page. */
export type ScrapItem = Base & { page: string; memory?: string; art?: string; image?: Blob; text?: string; color?: string; frame?: string; x: number; y: number; w: number; rot: number; z: number }
/** `days` are weekday numbers, Sunday 0. `every` repeats through the day, in minutes, until `until`. */
export type Reminder = Base & { text: string; time: string; days: number[]; every?: string; until?: string; on: boolean; icon?: string; order: number }
/** A section she adds to a folder. */
export type Part = Base & { folder: string; kind: 'list' | 'track' | 'gallery' | 'table' | 'text'; title: string; color?: string; order: number; text?: string; count?: 'tick' | 'number'; unit?: string; target?: number; cols?: { id: string; name: string }[] }
export type PartItem = Base & { part: string; order: number; text?: string; done?: boolean; image?: Blob; date?: string; value?: number; cells?: Record<string, string> }
export type Layout = { order?: Record<string, number>; span?: Record<string, number>; hidden?: Record<string, string> }
export type Settings = Base & { theme?: string; clock?: string; layouts?: Record<string, Layout>; backupAt?: number; remindWords?: boolean; remindEvents?: string; remindDue?: string; remindLetters?: boolean; name: string; waterTarget: number; affirmation: string; fonts: string; paper: string; paperImage?: Blob; wall: string; accent: string; firstDay: number; hijri?: number; bookGoals?: Record<string, number>; bookView?: string; winView?: string; collapsed?: boolean; arranged?: boolean; seeded?: boolean }
export type Tables = {
  tasks: Task; blocks: Block; events: Ev; priorities: Priority; habits: Habit; habitLogs: HabitLog; prayers: Prayer
  water: Water; folders: Folder; cards: Card; stickers: Sticker; photos: Photo; settings: Settings; notes: Note; monthGoals: MonthGoal; periods: Period; quran: Quran; readings: Reading; ramadan: RamadanYear; ramadanDays: RamadanDay; ramadanItems: RamadanItem; subjects: Subject; chapters: Chapter; questions: Question; formulas: Formula; studies: Study; goals: Goal; milestones: Milestone; moves: Move; sleeps: Sleep; care: Care; careLogs: CareLog; books: Book; quotes: Quote; bookLogs: BookLog; letters: Letter; wins: Win; albums: Album; memories: Memory; scraps: Scrap; scrapItems: ScrapItem; reminders: Reminder; parts: Part; partItems: PartItem
}
type T = keyof Tables
export const names: T[] = ['tasks', 'blocks', 'events', 'priorities', 'habits', 'habitLogs', 'prayers', 'water', 'folders', 'cards', 'stickers', 'photos', 'settings', 'notes', 'monthGoals', 'periods', 'quran', 'readings', 'ramadan', 'ramadanDays', 'ramadanItems', 'subjects', 'chapters', 'questions', 'formulas', 'studies', 'goals', 'milestones', 'moves', 'sleeps', 'care', 'careLogs', 'books', 'quotes', 'bookLogs', 'letters', 'wins', 'albums', 'memories', 'scraps', 'scrapItems', 'reminders', 'parts', 'partItems']

const mem = Object.fromEntries(names.map(n => [n, new Map()])) as { [K in T]: Map<string, Tables[K]> }
const snap = Object.fromEntries(names.map(n => [n, []])) as unknown as { [K in T]: Tables[K][] }
export type Status = 'saved' | 'saving' | 'waiting' | 'error'
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

let db: IDBDatabase | null = null
let dbName = 'lamha-2027', cloud = false, writing = 0, sync: 'ok' | 'offline' | 'error' = 'ok'
let channel: BroadcastChannel | null = null
let onDirty = () => {}
const failed = new Map<string, [T, string]>()
/** Edits this device has not finished sending, by table/id. */
const dirty = new Map<string, number>()
const k = (t: string, id: string) => t + '/' + id

function open() {
  return new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(dbName, 2)
    r.onupgradeneeded = () => { for (const s of ['rows', 'outbox', 'meta']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s) }
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result) }
    r.onerror = () => no(r.error)
    r.onblocked = () => no(new Error('blocked'))
  })
}
const done = (tx: IDBTransaction) => new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error) })
const ask = <R>(r: IDBRequest<R>) => new Promise<R>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const refresh = (t: T) => { (snap as any)[t] = [...mem[t].values()] }
const show = (t: T, id: string, row: any) => { row ? (mem[t] as Map<string, any>).set(id, row) : mem[t].delete(id) }

/** Opens this device's copy. With a user id, changes are also queued for the cloud. */
export async function load(user?: string) {
  cloud = !!user
  dbName = user ? 'lamha-' + user : 'lamha-2027'
  names.forEach(n => mem[n].clear()); dirty.clear(); failed.clear(); sync = 'ok'
  try {
    db = await open()
    const s = db.transaction(['rows', 'outbox'])
    const [keys, rows, out] = await Promise.all([ask(s.objectStore('rows').getAllKeys()), ask(s.objectStore('rows').getAll()), ask(s.objectStore('outbox').getAll())])
    keys.forEach((key, i) => { const [t, id] = key as [T, string]; if (mem[t]) show(t, id, rows[i]) })
    ;(out as Out[]).forEach(o => dirty.set(k(o.t, o.id), o.at))
  } catch { db = null; failed.set('open', ['settings', 'app']) }
  names.forEach(refresh)
  // Two tabs open at once stay in step.
  channel?.close()
  channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(dbName)
  if (channel) channel.onmessage = e => {
    const { t, id, row, at, sent, gone } = e.data as { t: T; id: string; row: any; at?: number; sent?: boolean; gone?: boolean }
    if (gone) { location.reload(); return }
    if (sent) { if (dirty.get(k(t, id)) === at) dirty.delete(k(t, id)); emit(); return }
    if (!at && dirty.has(k(t, id))) return
    show(t, id, row); if (at) dirty.set(k(t, id), at); refresh(t); emit()
  }
  emit()
}

type Out = { t: T; id: string; at: number }
let last = 0
function write(t: T, id: string) {
  const row = mem[t].get(id), at = last = Math.max(Date.now(), last + 1)
  refresh(t)
  if (cloud) dirty.set(k(t, id), at)
  writing++; emit()
  const end = (good: boolean) => {
    writing--
    good ? failed.delete(k(t, id)) : failed.set(k(t, id), [t, id])
    if (good) { try { channel?.postMessage({ t, id, row, at: cloud ? at : undefined }) } catch { /* other tabs catch up on reload */ } if (cloud) onDirty() }
    emit()
  }
  if (!db) { end(false); return }
  try {
    // The change and its place in the sending queue are saved together or not at all.
    const tx = db.transaction(['rows', 'outbox'], 'readwrite'), s = tx.objectStore('rows')
    row ? s.put(row, [t, id]) : s.delete([t, id])
    if (cloud) tx.objectStore('outbox').put({ t, id, at } satisfies Out, [t, id])
    done(tx).then(() => end(true), () => end(false))
  } catch { end(false) }
}
/** Many changes as one: saved together, shown together. A null row is a deletion. */
export async function bulk(list: [T, string, any][]) {
  if (!list.length) return
  const at = last = Math.max(Date.now(), last + 1), touched = new Set<T>()
  if (db) {
    const tx = db.transaction(['rows', 'outbox'], 'readwrite'), s = tx.objectStore('rows'), o = tx.objectStore('outbox')
    for (const [t, id, row] of list) { row ? s.put(row, [t, id]) : s.delete([t, id]); if (cloud) o.put({ t, id, at } satisfies Out, [t, id]) }
    await done(tx) // if this fails, nothing has changed
  }
  for (const [t, id, row] of list) { show(t, id, row); touched.add(t); if (cloud) dirty.set(k(t, id), at); channel?.postMessage({ t, id, row, at: cloud ? at : undefined }) }
  touched.forEach(refresh); emit(); if (cloud) onDirty()
}
export async function retry() {
  if (!db) try { db = await open(); failed.delete('open') } catch { return }
  ;[...failed.values()].forEach(([t, id]) => write(t, id))
  onDirty()
}

/* ---------- used only by sync.ts ---------- */
export const onChange = (f: () => void) => { onDirty = f }
export const setSync = (s: typeof sync) => { sync = s; emit() }
export const unsent = () => dirty.size
export const queue = async () => db ? await ask(db.transaction('outbox').objectStore('outbox').getAll()) as Out[] : []
export const rowNow = async (t: T, id: string) => db ? await ask(db.transaction('rows').objectStore('rows').get([t, id])) : undefined
export async function sent(list: Out[]) {
  if (!db) return
  const tx = db.transaction('outbox', 'readwrite'), s = tx.objectStore('outbox')
  for (const o of list) { const r = s.get([o.t, o.id]); r.onsuccess = () => { if (r.result?.at === o.at) s.delete([o.t, o.id]) } } // edited again meanwhile: stays queued
  await done(tx)
  for (const o of list) { if (dirty.get(k(o.t, o.id)) === o.at) dirty.delete(k(o.t, o.id)); channel?.postMessage({ ...o, sent: true }) }
  emit()
}
export const cursor = async () => db ? (await ask(db.transaction('meta').objectStore('meta').get('cursor')) as number | undefined) ?? 0 : 0
/** Takes in changes from the cloud, never over an edit still waiting to be sent. */
export async function receive(rows: { tbl: string; id: string; row: any }[], to: number) {
  if (!db) return
  const tx = db.transaction(['rows', 'outbox', 'meta'], 'readwrite'), s = tx.objectStore('rows'), o = tx.objectStore('outbox')
  const ok: typeof rows = []
  for (const r of rows) { const q = o.get([r.tbl, r.id]); q.onsuccess = () => { if (q.result) return; ok.push(r); r.row ? s.put(r.row, [r.tbl, r.id]) : s.delete([r.tbl, r.id]) } }
  tx.objectStore('meta').put(to, 'cursor')
  await done(tx)
  const seen = new Set<T>()
  for (const { tbl, id, row } of ok) { const t = tbl as T; if (!mem[t] || dirty.has(k(t, id))) continue; show(t, id, row); seen.add(t); channel?.postMessage({ t, id, row }) }
  if (seen.size) { seen.forEach(refresh); emit() }
}
/** Removes this device's copy when signing out. */
export async function wipe() {
  channel?.postMessage({ gone: true }); channel?.close(); channel = null
  db?.close(); db = null; cloud = false
  await new Promise<void>(r => { const d = indexedDB.deleteDatabase(dbName); d.onsuccess = d.onerror = d.onblocked = () => r() })
}
const statusNow = (): Status => failed.size ? 'error' : writing ? 'saving' : !cloud || !dirty.size ? (sync === 'error' ? 'error' : 'saved') : sync === 'offline' ? 'waiting' : sync === 'error' ? 'error' : 'saving'

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export const get = <K extends T>(t: K, id: string) => mem[t].get(id) as Tables[K] | undefined
export const all = <K extends T>(t: K) => snap[t] as Tables[K][]
export function put<K extends T>(t: K, row: Tables[K], sample = false) {
  (mem[t] as Map<string, any>).set(row.id, { ...row, sample: sample || undefined, updatedAt: Date.now() })
  write(t, row.id)
}
export function patch<K extends T>(t: K, id: string, change: Partial<Tables[K]>) {
  const r = get(t, id); if (r) put(t, { ...r, ...change })
}
export function remove(t: T, id: string) { mem[t].delete(id); write(t, id) }
export const useTable = <K extends T>(t: K) => useSyncExternalStore(subscribe, () => snap[t]) as Tables[K][]
export const useStatus = () => useSyncExternalStore(subscribe, statusNow)
export const useSettings = () => useTable('settings')[0]
export const setSettings = (c: Partial<Settings>) => patch('settings', 'app', c)
export const hasSamples = () => names.some(n => (snap[n] as Base[]).some(r => r.sample))
export const clearSamples = () => names.forEach(n => (all(n) as Base[]).filter(r => r.sample).forEach(r => remove(n, r.id)))
