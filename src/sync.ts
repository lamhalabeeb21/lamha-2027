import { sb } from './cloud'
import { cursor, onChange, queue, receive, rowNow, sent, setSync, unsent, all, type Tables } from './db'

type FileRef = { $file: string; type: string }
const isRef = (v: any): v is FileRef => !!v && typeof v === 'object' && typeof v.$file === 'string'
const bucket = () => sb!.storage.from('photos')
let user = '', timer = 0, poll = 0, again = false, running: Promise<void> | null = null, stopLive = () => {}
export let lastSync = 0

const netFail = (e: any) => !navigator.onLine || e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed|timeout|aborted/i.test(String(e?.message ?? e))

const hash = async (b: Blob) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('')
/** Images go to private storage first; the row only keeps a reference. */
async function pack(row: any) {
  const out: any = {}
  for (const [n, v] of Object.entries(row)) {
    if (!(v instanceof Blob)) { out[n] = v; continue }
    const path = `${user}/${await hash(v)}`
    const { error } = await bucket().upload(path, v, { contentType: v.type, upsert: true })
    if (error) throw error
    out[n] = { $file: path, type: v.type } satisfies FileRef
  }
  return out
}
async function unpack(tbl: string, id: string, data: any) {
  const old: any = (all(tbl as keyof Tables) ?? []).find(r => r.id === id), out: any = {}
  for (const [n, v] of Object.entries(data)) {
    if (!isRef(v)) { out[n] = v; continue }
    const mine = old?.[n]
    if (mine instanceof Blob && v.$file.endsWith(await hash(mine))) { out[n] = mine; continue }
    const { data: b, error } = await bucket().download(v.$file)
    if (error) { if (netFail(error)) throw error; continue } // a missing picture must not block everything else
    out[n] = new Blob([b], { type: v.type })
  }
  return out
}

async function push() {
  const list = await queue()
  for (let i = 0; i < list.length; i += 50) {
    const part = list.slice(i, i + 50), items = []
    for (const o of part) { const row = await rowNow(o.t, o.id); items.push(row ? { tbl: o.t, id: o.id, at: o.at, data: await pack(row) } : { tbl: o.t, id: o.id, at: o.at, deleted: true }) }
    const { error } = await sb!.rpc('push_rows', { items }); if (error) throw error
    await sent(part)
  }
}
async function pull() {
  for (;;) {
    const { data, error } = await sb!.rpc('pull_rows', { since: await cursor() }); if (error) throw error
    const rows = data as { rev: number; tbl: string; id: string; data: any; deleted: boolean }[]
    if (!rows.length) return
    const ready = []
    for (const r of rows) ready.push({ tbl: r.tbl, id: r.id, row: r.deleted ? null : await unpack(r.tbl, r.id, r.data) })
    await receive(ready, rows[rows.length - 1].rev)
    if (rows.length < 500) return
  }
}
const locked = (f: () => Promise<void>) => navigator.locks ? navigator.locks.request('lamha-sync', f) as Promise<void> : f()

/** Sends first, then receives, so the newest edit always ends up everywhere. */
export function syncNow(): Promise<void> {
  if (!user) return Promise.resolve()
  if (running) { again = true; return running }
  clearTimeout(timer)
  running = locked(async () => { await push(); await pull() }).then(() => { lastSync = Date.now(); setSync('ok') }, e => { setSync(netFail(e) ? 'offline' : 'error'); throw e })
    .finally(() => { running = null; if (again) { again = false; soon() } })
  return running
}
const quiet = () => { syncNow().catch(() => {}) }
const soon = (ms = 900) => { clearTimeout(timer); timer = window.setTimeout(quiet, ms) }
const wake = () => { if (document.visibilityState === 'visible') soon(50) }
const leaving = () => { if (document.visibilityState === 'hidden' && unsent()) quiet() }

export function start(id: string) {
  user = id
  onChange(soon)
  addEventListener('online', wake); addEventListener('focus', wake); document.addEventListener('visibilitychange', wake); document.addEventListener('visibilitychange', leaving)
  poll = window.setInterval(wake, 30000)
  const ch = sb!.channel('planner').on('postgres_changes', { event: '*', schema: 'public', table: 'planner_rows', filter: `user_id=eq.${id}` }, () => soon(250)).subscribe()
  stopLive = () => { sb!.removeChannel(ch) }
}
export function stop() {
  user = ''; clearTimeout(timer); clearInterval(poll); onChange(() => {}); stopLive(); stopLive = () => {}
  removeEventListener('online', wake); removeEventListener('focus', wake); document.removeEventListener('visibilitychange', wake); document.removeEventListener('visibilitychange', leaving)
}
/** Every stored picture goes, page by page. Only used when the whole account is being deleted. */
export async function dropPictures(id: string) {
  for (;;) {
    const { data, error } = await bucket().list(id, { limit: 500 }); if (error) throw error
    if (!data?.length) return
    const r = await bucket().remove(data.map(f => `${id}/${f.name}`)); if (r.error) throw r.error
    if (!r.data?.length) throw new Error('Pictures could not be removed')
  }
}
/** Clears out pictures no record uses any more, a day after they were added. */
export async function tidy() {
  if (!user || unsent()) return
  const used = new Set<string>()
  for (const t of ['photos', 'stickers', 'settings', 'books', 'wins', 'memories', 'scrapItems', 'partItems'] as const) for (const r of all(t) as any[]) for (const v of Object.values(r)) if (v instanceof Blob) used.add(await hash(v))
  const { data } = await bucket().list(user, { limit: 1000 })
  const old = (data ?? []).filter(f => !used.has(f.name) && Date.now() - Date.parse(f.created_at ?? '') > 864e5).map(f => `${user}/${f.name}`)
  if (old.length && !unsent()) await bucket().remove(old)
}
