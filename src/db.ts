// Every record is one row in one table, written to this device first.
// Step 2 adds cloud syncing behind put/remove; the screens do not change.
import { useSyncExternalStore } from 'react'

type Base = { id: string; sample?: boolean; updatedAt?: number }
export type Task = Base & { title: string; priority: 'high' | 'medium' | 'low'; date: string; deadline?: string; done: boolean; order: number }
export type Block = Base & { date: string; start: string; end: string; title: string; color: string }
export type Ev = Base & { date: string; time?: string; title: string; kind: 'event' | 'appointment' | 'deadline' | 'reminder'; notes?: string }
export type Priority = Base & { date: string; slot: number; text: string; done: boolean }
export type Habit = Base & { name: string; order: number; kind?: 'prayers' }
export type HabitLog = Base & { habit: string; date: string }
export type Prayer = Base & { done: string[] }
export type Water = Base & { glasses: number }
export type Folder = Base & { name: string; icon: string; deep: string; mid: string; pale: string; order: number; removed?: boolean; notes?: string }
export type Card = Base & { order: number; span: number; hidden?: boolean; tint?: string }
export type Sticker = Base & { art?: string; image?: Blob; anchor: string; x: number; y: number; size: number; rot: number }
export type Photo = Base & { image: Blob; caption: string; order: number }
export type Settings = Base & { name: string; waterTarget: number; affirmation: string; fonts: string; paper: string; paperImage?: Blob; wall: string; accent: string; firstDay: number; collapsed?: boolean; arranged?: boolean; seeded?: boolean }
export type Tables = {
  tasks: Task; blocks: Block; events: Ev; priorities: Priority; habits: Habit; habitLogs: HabitLog; prayers: Prayer
  water: Water; folders: Folder; cards: Card; stickers: Sticker; photos: Photo; settings: Settings
}
type T = keyof Tables
const names: T[] = ['tasks', 'blocks', 'events', 'priorities', 'habits', 'habitLogs', 'prayers', 'water', 'folders', 'cards', 'stickers', 'photos', 'settings']

const mem = Object.fromEntries(names.map(n => [n, new Map()])) as { [K in T]: Map<string, Tables[K]> }
const snap = Object.fromEntries(names.map(n => [n, []])) as unknown as { [K in T]: Tables[K][] }
export type Status = 'saved' | 'saving' | 'error'
let status: Status = 'saved'
let pending = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

let db: IDBDatabase | null = null
function open() {
  return new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('lamha-2027', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('rows')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
    r.onblocked = () => no(new Error('blocked'))
  })
}
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('lamha')
const refresh = (t: T) => { (snap as any)[t] = [...mem[t].values()] }

export async function load() {
  try {
    db = await open()
    await new Promise<void>((ok, no) => {
      const c = db!.transaction('rows').objectStore('rows').openCursor()
      c.onsuccess = () => {
        const cur = c.result
        if (!cur) return ok()
        const [t, id] = cur.key as [T, string]
        if (mem[t]) (mem[t] as Map<string, any>).set(id, cur.value)
        cur.continue()
      }
      c.onerror = () => no(c.error)
    })
  } catch { status = 'error' }
  names.forEach(refresh)
  // Two tabs open at once stay in step.
  if (channel) channel.onmessage = e => {
    const { t, id, row } = e.data as { t: T; id: string; row: any }
    row ? (mem[t] as Map<string, any>).set(id, row) : mem[t].delete(id)
    refresh(t); emit()
  }
  emit()
}

const failed = new Map<string, [T, string]>()
function write(t: T, id: string) {
  const row = mem[t].get(id)
  refresh(t)
  pending++; status = 'saving'; emit()
  const end = (good: boolean) => {
    pending--
    const k = t + '/' + id
    good ? failed.delete(k) : failed.set(k, [t, id])
    if (good) { try { channel?.postMessage({ t, id, row }) } catch { /* other tabs catch up on reload */ } }
    if (!pending) { status = failed.size ? 'error' : 'saved'; emit() }
  }
  if (!db) { end(false); return }
  try {
    const tx = db.transaction('rows', 'readwrite')
    const s = tx.objectStore('rows')
    row ? s.put(row, [t, id]) : s.delete([t, id])
    let ended = false
    const once = (g: boolean) => { if (!ended) { ended = true; end(g) } }
    tx.oncomplete = () => once(true)
    tx.onerror = tx.onabort = () => once(false)
  } catch { end(false) }
}
export async function retry() {
  if (!db) try { db = await open() } catch { return }
  ;[...failed.values()].forEach(([t, id]) => write(t, id))
}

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
export const useStatus = () => useSyncExternalStore(subscribe, () => status)
export const useSettings = () => useTable('settings')[0]
export const setSettings = (c: Partial<Settings>) => patch('settings', 'app', c)
export const hasSamples = () => names.some(n => (snap[n] as Base[]).some(r => r.sample))
export const clearSamples = () => names.forEach(n => (all(n) as Base[]).filter(r => r.sample).forEach(r => remove(n, r.id)))
