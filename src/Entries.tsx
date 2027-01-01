import { useState } from 'react'
import { fmt, nice } from './date'
import { all, bulk, get, useTable, type Tables } from './db'
import { FOLDERS } from './defaults'
import { dropPart } from './Parts'
import * as P from './icons'
import { say } from './ui'

type T = keyof Tables
type Kind = [T, string, (r: any) => string, ((r: any) => string | undefined)?]
const name = (t: T, id?: string) => { const r: any = id && get(t, id); return r?.title ?? r?.name ?? '' }
const KINDS: Kind[] = [
  ['tasks', 'Tasks', r => r.title, r => r.date], ['blocks', 'Timetable activities', r => `${r.title}, ${nice(r.start)}`, r => r.date], ['events', 'Calendar dates', r => r.title, r => r.date], ['priorities', 'Top three', r => r.text, r => r.date], ['notes', 'Planning notes', r => r.text, r => r.id], ['monthGoals', 'Monthly goals', r => r.title, r => r.month + '-01'],
  ['habits', 'Habits', r => r.name], ['habitLogs', 'Habit ticks', r => name('habits', r.habit) || 'A habit no longer kept', r => r.date], ['water', 'Water', r => `${r.glasses} ${r.glasses === 1 ? 'glass' : 'glasses'}`, r => r.id],
  ['prayers', 'Prayers', r => r.done.join(', ') || 'None', r => r.id], ['readings', 'Qur’an reading', r => `${r.pages} pages`, r => r.date], ['periods', 'Private days', () => 'Private entry', r => r.start], ['ramadanDays', 'Ramadan days', r => r.reflection || 'Ramadan day', r => r.id], ['ramadanItems', 'Ramadan lists', r => r.text],
  ['subjects', 'Subjects I changed or added', r => r.name], ['chapters', 'Chapters', r => r.title], ['questions', 'Important questions', r => r.text], ['formulas', 'Formulas and concepts', r => r.name], ['studies', 'Study time', r => `${r.minutes} minutes${r.note ? ', ' + r.note : ''}`, r => r.date],
  ['books', 'Books', r => r.title, r => r.finish], ['quotes', 'Quotes', r => r.text], ['bookLogs', 'Pages read', r => `${r.pages} pages, ${name('books', r.book)}`, r => r.date], ['goals', 'Yearly goals', r => r.title], ['milestones', 'Milestones', r => r.text],
  ['moves', 'Movement', r => `${r.name}, ${r.minutes} minutes`, r => r.date], ['sleeps', 'Sleep', r => `${nice(r.bed)} to ${nice(r.wake)}`, r => r.id], ['care', 'Self-care activities', r => r.name], ['careLogs', 'Self-care ticks', r => name('care', r.care) || 'An activity no longer kept', r => r.date],
  ['letters', 'Letters', r => r.sealed && !r.opened ? 'A sealed letter' : r.title || r.text.slice(0, 60) || 'A letter', r => r.date], ['wins', 'Little wins', r => r.title, r => r.date], ['albums', 'Albums', r => r.name], ['memories', 'Photographs in Memory Lane', r => r.caption || 'Photograph', r => r.date], ['scraps', 'Scrapbook pages', r => r.title], ['photos', 'Pinned photographs', r => r.caption || 'Photograph'], ['stickers', 'Stickers', r => r.image ? 'My own sticker' : r.art],
  ['parts', 'Sections I added', r => `${r.title}, ${name('folders', r.folder)}`], ['partItems', 'Entries in my sections', r => r.text || Object.values(r.cells ?? {}).filter(Boolean).join(', ') || (r.value ? `${name('parts', r.part)}: ${r.value}` : r.image ? 'Photograph' : 'Empty row'), r => r.date], ['folders', 'Folders I removed', r => r.name],
]
/** What belongs to what, so nothing is left behind without its owner. */
const INSIDE: Partial<Record<T, [T, string][]>> = { habits: [['habitLogs', 'habit']], chapters: [['questions', 'chapter'], ['events', 'chapter']], books: [['quotes', 'book'], ['bookLogs', 'book']], goals: [['milestones', 'goal'], ['events', 'goal']], care: [['careLogs', 'care']], memories: [['scrapItems', 'memory']], scraps: [['scrapItems', 'page']], parts: [['partItems', 'part']], folders: [['parts', 'folder']] }
function family(t: T, r: any): [T, any][] { return [[t, r], ...(INSIDE[t] ?? []).flatMap(([c, by]) => (all(c) as any[]).filter(x => x[by] === r.id && !(t === 'chapters' && c === 'events' && x.kind !== 'revision')).flatMap(x => family(c, x)))] }
const listed = (t: T, rows: any[]) => t === 'folders' ? rows.filter(f => f.removed && !FOLDERS.some(x => x.id === f.id)) : t === 'priorities' || t === 'notes' ? rows.filter(r => r.text) : rows

export function Entries() {
  const [t, setT] = useState<T>('tasks'), [q, setQ] = useState(''), [n, setN] = useState(25), rows = useTable(t) as any[]
  const [, , text, date] = KINDS.find(k => k[0] === t)!, find = q.trim().toLowerCase()
  const list = listed(t, rows).map(r => ({ r, text: text(r), date: date?.(r) })).filter(x => !find || `${x.text} ${x.date ? fmt(x.date, { day: 'numeric', month: 'long', year: 'numeric' }) : ''}`.toLowerCase().includes(find)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.text.localeCompare(b.text))
  const wipe = (r: any, what: string) => {
    if (t === 'parts') return dropPart(r)
    const gone = family(t, r); bulk(gone.map(([a, x]) => [a, x.id, null])); say(`${what.length > 30 ? what.slice(0, 30) + '…' : what} deleted`, () => { bulk(gone.map(([a, x]) => [a, x.id, x])) }, 10000)
  }
  return <><div className="find"><input id="en-q" type="search" aria-label="Search entries" placeholder="Search" value={q} onChange={e => { setQ(e.target.value); setN(25) }} /><select id="en-t" aria-label="Which entries" value={t} onChange={e => { setT(e.target.value as T); setQ(''); setN(25) }}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l} ({listed(k, all(k) as any[]).length})</option>)}</select></div>
    <ul className="tasks ents">{list.slice(0, n).map(x => <li key={x.r.id}><span className="row"><span>{x.text.length > 140 ? x.text.slice(0, 140) + '…' : x.text}</span>{x.date && <small>{fmt(x.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</small>}</span><button className="icon" aria-label={`Delete ${x.text}`} onClick={() => wipe(x.r, x.text)}><P.Trash /></button></li>)}</ul>
    {!list.length && <p className="empty">{find ? 'Nothing matches that.' : 'Nothing here yet.'}</p>}{list.length > n && <button className="text" onClick={() => setN(n + 50)}>Show more ({list.length - n} left)</button>}</>
}
