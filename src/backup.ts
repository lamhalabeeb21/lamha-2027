import { all, bulk, get, names, setSettings, type Tables } from './db'
import { fmt, key } from './date'
import { CHAPTER_CHECKS } from './checks'
import { zip, unzip } from './zip'

type T = keyof Tables
type Change = [T, string, any]
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif' }
const clean = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)
/** Pulls pictures out of a row and leaves their file names behind. */
function unpackRow(t: string, r: any, files: { name: string; body: Blob }[]) {
  const out: any = {}
  for (const [n, v] of Object.entries(r)) {
    if (!(v instanceof Blob)) { out[n] = v; continue }
    const name = `pictures/${t}-${clean(r.id)}-${n}.${EXT[v.type] ?? 'img'}`
    files.push({ name, body: v }); out[n] = { $picture: name, type: v.type }
  }
  return out
}
export const stamp = () => key(new Date())
export const fileFor = (b: Blob, kind: string) => new File([b], `LAMHA ${kind} ${stamp()}.zip`, { type: 'application/zip' })

export async function makeBackup() {
  const files: { name: string; body: Blob }[] = [], data: any = {}
  for (const t of names) data[t] = (all(t) as any[]).map(r => unpackRow(t, r, files))
  const planner = new Blob([JSON.stringify({ app: 'LAMHA 2027', version: 1, made: new Date().toISOString(), data })], { type: 'application/json' })
  return fileFor(await zip([{ name: 'planner.json', body: planner }, ...files]), 'backup')
}

export type Backup = { made: string; rows: Change[]; pictures: number; missing: number }
/** Reads and checks a backup without changing anything. */
export async function readBackup(file: Blob): Promise<Backup> {
  let files: Map<string, Blob>, j: any
  try { files = await unzip(file) } catch (e: any) { throw new Error(e?.message === 'damaged' ? 'This backup file is damaged, so nothing was changed. Try downloading or copying it again.' : 'That is not a LAMHA backup. Choose the .zip file this page made.') }
  const main = [...files.keys()].find(n => /(^|\/)planner\.json$/.test(n)), base = main?.slice(0, -12) ?? ''
  try { j = JSON.parse(await files.get(main!)!.text()) } catch { /* answered next */ }
  if (j?.app !== 'LAMHA 2027' || typeof j.data !== 'object' || !j.data) throw new Error('That is not a LAMHA backup. Choose the .zip file this page made.')
  if (j.version > 1) throw new Error('This backup comes from a newer version of LAMHA. Refresh the page and try again.')
  const rows: Change[] = []; let pictures = 0, missing = 0
  for (const t of names) for (const r of Array.isArray(j.data[t]) ? j.data[t] : []) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || r.id.length > 120) continue
    const row: any = {}
    for (const [n, v] of Object.entries<any>(r)) {
      if (!v || typeof v !== 'object' || typeof v.$picture !== 'string') { row[n] = v; continue }
      const b = files.get(base + v.$picture)
      if (b && EXT[v.type]) { row[n] = new Blob([await b.arrayBuffer()], { type: v.type }); pictures++ } else missing++
    }
    rows.push([t, r.id, row])
  }
  if (!rows.some(([t, id]) => t === 'settings' && id === 'app')) throw new Error('This backup is not complete, so nothing was changed.')
  return { made: j.made, rows, pictures, missing }
}
/** Puts a backup back. Returns a way to undo it. */
export async function restore(b: Backup, replace: boolean) {
  const before: Change[] = names.flatMap(t => (all(t) as any[]).map(r => [t, r.id, r] as Change)), has = new Set(before.map(([t, id]) => t + '/' + id)), coming = new Set(b.rows.map(([t, id]) => t + '/' + id))
  const change: Change[] = replace ? [...before.filter(([t, id]) => !coming.has(t + '/' + id)).map(([t, id]) => [t, id, null] as Change), ...b.rows] : b.rows.filter(([t, id]) => !has.has(t + '/' + id))
  await bulk(change)
  const old = new Map(before.map(c => [c[0] + '/' + c[1], c[2]]))
  return { n: change.filter(c => c[2]).length, undo: () => bulk(change.map(([t, id]) => [t, id, old.get(t + '/' + id) ?? null])) }
}

/* ---------- a readable copy ---------- */
const WHAT: [T, string][] = [['tasks', 'Tasks'], ['blocks', 'Timetable'], ['events', 'Calendar'], ['priorities', 'Top three'], ['notes', 'Planning notes'], ['monthGoals', 'Monthly goals'], ['habits', 'Habits'], ['habitLogs', 'Habit history'], ['water', 'Water'],
  ['prayers', 'Prayers'], ['periods', 'Private days'], ['quran', 'Quran'], ['readings', 'Quran reading'], ['ramadan', 'Ramadan'], ['ramadanDays', 'Ramadan days'], ['ramadanItems', 'Ramadan lists'],
  ['subjects', 'Subjects'], ['chapters', 'Chapters'], ['questions', 'Questions'], ['formulas', 'Formulas and concepts'], ['studies', 'Study time'], ['goals', 'Yearly goals'], ['milestones', 'Milestones'], ['moves', 'Movement'], ['sleeps', 'Sleep'], ['care', 'Self-care'], ['careLogs', 'Self-care history'],
  ['books', 'Books'], ['quotes', 'Quotes'], ['bookLogs', 'Pages read'], ['letters', 'Letters'], ['wins', 'Little wins'], ['albums', 'Albums'], ['memories', 'Memories'], ['scraps', 'Scrapbook pages'], ['folders', 'Folders'], ['parts', 'My sections'], ['partItems', 'My section entries'], ['reminders', 'Reminders']]
const POINTS: Record<string, T> = { subject: 'subjects', chapter: 'chapters', habit: 'habits', book: 'books', album: 'albums', care: 'care', part: 'parts', folder: 'folders', goal: 'goals' }
const SKIP = new Set(['updatedAt', 'sample', 'order', 'deep', 'mid', 'pale', 'color', 'icon', 'art', 'paper', 'slot', 'removed', 'library', 'cols', 'span'])
const title = (r: any) => r?.title || r?.name || r?.text || r?.caption || ''
const label = (n: string) => n === 'id' ? 'Date' : (n[0].toUpperCase() + n.slice(1)).replace(/([A-Z])/g, ' $1').trim()
const cell = (s: string) => /^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" + s : s // spreadsheets would run these as formulas
export async function makeExport() {
  const files: { name: string; body: Blob }[] = [], today = stamp()
  for (const [t, name] of WHAT) {
    const rows = all(t) as any[]; if (!rows.length) continue
    const dated = rows.every(r => /^\d{4}-\d{2}-\d{2}$/.test(r.id)), pics: { name: string; body: Blob }[] = []
    const plain = rows.map(r => {
      const out: Record<string, string> = dated ? { id: r.id } : {}
      for (const [n, v] of Object.entries(unpackRow(t, r, pics) as Record<string, any>)) {
        if (n === 'id' || SKIP.has(n) || v === undefined || v === null || v === '') continue
        if (t === 'letters' && n === 'text' && r.sealed && !r.opened) { out.text = `Sealed until ${fmt(r.open, { day: 'numeric', month: 'long', year: 'numeric' })}`; continue }
        if (t === 'letters' && n === 'title' && r.sealed && !r.opened) continue
        if (t === 'partItems' && n === 'cells') { const p = get('parts', r.part); out.cells = (p?.cols ?? []).map(c => `${c.name}: ${v[c.id] ?? ''}`).join('; '); continue }
        out[n] = v.$picture ?? (POINTS[n] ? title((all(POINTS[n]) as any[]).find(x => x.id === v)) || String(v) : n === 'checks' ? v.map((c: string) => CHAPTER_CHECKS.find(x => x[0] === c)?.[1] ?? c).join('; ') : Array.isArray(v) ? v.join('; ') : v === true ? 'Yes' : v === false ? 'No' : typeof v === 'object' ? JSON.stringify(v) : String(v))
      }
      return out
    })
    const cols = [...new Set(plain.flatMap(Object.keys))], q = (s = '') => `"${cell(s).replace(/"/g, '""')}"`
    files.push({ name: `${name}.csv`, body: new Blob(['\ufeff' + [cols.map(c => q(label(c))), ...plain.map(r => cols.map(c => q(r[c])))].map(x => x.join(',')).join('\r\n')], { type: 'text/csv' }) }, ...pics)
  }
  return fileFor(await zip(files), 'export')
}
export const noteBackup = () => setSettings({ backupAt: Date.now() })
