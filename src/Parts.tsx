import { useState, type CSSProperties } from 'react'
import { addDays, fmt, key } from './date'
import { all, bulk, get, patch, put, remove, uid, useTable, type Part, type PartItem } from './db'
import { FOLDERS, nextOrder } from './defaults'
import { del, inkOn, mix } from './forms'
import { usePlace } from './layout'
import * as P from './icons'
import { Check, openForm, readImage, say, Upload, useBlob } from './ui'
import { Viewer } from './Viewer'

const KINDS: [Part['kind'], string][] = [['list', 'Checklist'], ['track', 'Tracker'], ['gallery', 'Gallery'], ['table', 'Table'], ['text', 'Writing']]
const TINTS = ['#FFFDF7', '#F7E5DA', '#E3ECE5', '#DEE9EE', '#F6EBD3', '#E9E2EE', '#F1DCD6', ...FOLDERS.slice(0, 4).map(f => f.deep)]
const itemsOf = (id: string) => all('partItems').filter(i => i.part === id)
/** Removes a section and everything in it, as one step that can be undone. */
export const dropPart = (p: Part) => { const gone = itemsOf(p.id); bulk([['parts', p.id, null], ...gone.map(i => ['partItems', i.id, null] as any)]); say(`${p.title} deleted`, () => { bulk([['parts', p.id, p], ...gone.map(i => ['partItems', i.id, i] as any)]) }, 10000) }

export const addPart = (folder: string) => openForm({
  title: 'New section', save: 'Add section', values: { title: '', kind: 'list', color: TINTS[0] },
  fields: [{ name: 'title', label: 'Title', required: true, max: 60 }, { name: 'kind', label: 'What kind?', type: 'select', options: KINDS }, { name: 'color', label: 'Colour', type: 'swatch', options: TINTS }],
  onSave: v => { const id = uid(); put('parts', { id, folder, kind: v.kind, title: v.title.trim(), color: v.color, order: nextOrder(all('parts')), ...(v.kind === 'track' ? { count: 'tick' as const } : {}), ...(v.kind === 'table' ? { cols: ['Name', 'Notes'].map(name => ({ id: uid(), name })) } : {}) }); setTimeout(() => document.querySelector(`[data-sec="p${id}"]`)?.scrollIntoView({ block: 'center' }), 60) },
})
const editPart = (p: Part) => openForm({
  title: 'Edit section', save: 'Save', values: { ...p, color: p.color ?? TINTS[0], target: p.target ?? '' },
  fields: [{ name: 'title', label: 'Title', required: true, max: 60 }, ...(p.kind === 'track' ? [{ name: 'count', label: 'Each day, I', type: 'select' as const, options: [['tick', 'tick it off'], ['number', 'write down a number']] as [string, string][] }, { name: 'unit', label: 'Counted in (optional)', half: true, max: 16 }, { name: 'target', label: 'Daily target (optional)', type: 'number' as const, half: true, max: 100000 }] : []), { name: 'color', label: 'Colour', type: 'swatch', options: TINTS }],
  onSave: v => { if (v.target && !(+v.target > 0)) return 'A target needs to be more than 0.'; put('parts', { ...v, title: v.title.trim(), target: v.target ? +v.target : undefined }) }, onDelete: () => dropPart(p), deleteLabel: 'Delete section',
})

export function Own({ folder }: { folder: string }) {
  const parts = useTable('parts').filter(p => p.folder === folder).sort((a, b) => a.order - b.order)
  return parts.length ? <div className="cards own-parts">{parts.map(p => <One key={p.id} p={p} />)}</div> : null
}
const BODY = { list: List, track: Track, gallery: Gallery, table: Grid, text: Text }
function One({ p }: { p: Part }) {
  const place = usePlace('p' + p.id, p.title, p.kind === 'table' || p.kind === 'gallery' ? 12 : 6), B = BODY[p.kind], c = p.color && p.color !== TINTS[0] ? p.color : ''
  if (!place || !B) return null
  return <section className={'card part k-' + p.kind} {...place} style={{ '--tab': p.kind === 'table' || p.kind === 'gallery' ? 2 : 1, ...place.style, ...(c ? { background: c, color: inkOn(c), '--soft': inkOn(c), ...(inkOn(c) === '#FFF8EC' ? { '--accent': mix(c, .8), '--on-accent': c, '--line': '#ffffff40' } : {}) } : {}) } as CSSProperties} aria-labelledby={'pt' + p.id}>
    <div className="phead"><h2 id={'pt' + p.id}>{p.title}</h2><button className="icon" aria-label={`Edit ${p.title}`} onClick={() => editPart(p)}><P.PencilSimple /></button></div><div className="in"><B p={p} items={useTable('partItems').filter(i => i.part === p.id).sort((a, b) => a.order - b.order)} /></div></section>
}
type Props = { p: Part; items: PartItem[] }
function List({ p, items }: Props) {
  const [t, set] = useState(''), done = items.filter(i => i.done)
  const edit = (i: PartItem) => openForm({ title: 'Edit', save: 'Save', values: i, fields: [{ name: 'text', label: 'Write it here', required: true }], onSave: v => patch('partItems', i.id, { text: v.text }), onDelete: () => del('partItems', i, 'Entry') })
  return <><form className="add" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; put('partItems', { id: uid(), part: p.id, text: t.trim(), done: false, order: nextOrder(items) }); set('') }}><input aria-label={`Add to ${p.title}`} placeholder="Add to this list" maxLength={200} value={t} onChange={e => set(e.target.value)} /><button className="icon" aria-label={`Add to ${p.title} now`}><P.Plus /></button></form>
    <ul className="tasks">{items.map(i => <li key={i.id} className={i.done ? 'done' : ''}><Check on={!!i.done} label={i.text!} onClick={() => patch('partItems', i.id, { done: !i.done })} /><button className="row" onClick={() => edit(i)}><span>{i.text}</span></button></li>)}</ul>
    {items.length > 0 && <p className="foot"><span>{done.length} of {items.length} done</span>{done.length > 0 && <button className="text" onClick={() => { bulk(done.map(i => ['partItems', i.id, null])); say(`${done.length} cleared`, () => { bulk(done.map(i => ['partItems', i.id, i])) }) }}>Clear ticked</button>}</p>}</>
}
function Track({ p, items }: Props) {
  const [back, setBack] = useState(0), today = key(new Date()), end = addDays(today, -back * 14), days = Array.from({ length: 14 }, (_, i) => addDays(end, i - 13)), on = new Map(items.map(i => [i.date!, i.value ?? 0])), num = p.count === 'number'
  const set = (d: string, v: number) => v > 0 ? put('partItems', { id: `${p.id}_${d}`, part: p.id, date: d, value: v, order: 0 }) : remove('partItems', `${p.id}_${d}`)
  const ask = (d: string) => openForm({ title: fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), save: 'Save', values: { v: on.get(d) || '' }, fields: [{ name: 'v', label: p.unit ? `How many ${p.unit}?` : 'How many?', max: 12 }], onSave: v => { const n = +String(v.v).replace(',', '.'); if (v.v !== '' && !(n >= 0)) return 'Please write a number.'; set(d, Math.round(n * 100) / 100) } })
  const top = Math.max(p.target ?? 0, ...days.map(d => on.get(d) ?? 0), 1), vals = days.map(d => on.get(d) ?? 0), n = vals.filter(Boolean).length, sum = Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100
  return <><div className={num ? 'track num' : 'track'}>{days.map(d => { const v = on.get(d) ?? 0, hit = num ? !!p.target && v >= p.target : v > 0, name = fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })
    return <button key={d} className={d === today ? 'today' : ''} {...(num ? { 'aria-label': `${name}: ${v}${p.unit ? ' ' + p.unit : ''}` } : { role: 'checkbox', 'aria-checked': v > 0, 'aria-label': name })} onClick={() => num ? ask(d) : set(d, v ? 0 : 1)}>{num ? <u className={hit ? 'hit' : ''} style={{ height: 8 + v / top * 92 + '%' }}>{v > 0 && <b>{v}</b>}</u> : <i>{hit && <P.Check weight="bold" />}</i>}<small>{fmt(d, { weekday: 'narrow' })}</small><em>{+d.slice(8)}</em></button> })}</div>
    <p className="foot"><span>{num ? `${sum}${p.unit ? ' ' + p.unit : ''} in these two weeks${p.target ? `, target ${p.target} a day` : ''}` : `${n} of 14 days`}</span><span className="two"><button className="icon" aria-label={`Earlier days of ${p.title}`} onClick={() => setBack(back + 1)}><P.CaretLeft /></button><button className="icon" aria-label={`Later days of ${p.title}`} disabled={!back} onClick={() => setBack(back - 1)}><P.CaretRight /></button></span></p></>
}
const Pic = ({ b, alt }: { b?: Blob; alt: string }) => <img src={useBlob(b)} alt={alt} loading="lazy" />
function Gallery({ p, items }: Props) {
  const [at, go] = useState('')
  const edit = (i: PartItem) => openForm({ title: 'Photograph', save: 'Save', values: i, fields: [{ name: 'text', label: 'Caption', max: 120 }, { name: 'image', label: 'Picture', type: 'image' }], onSave: v => { if (!v.image) return 'Please choose a picture.'; patch('partItems', i.id, { text: v.text, image: v.image }) }, onDelete: () => del('partItems', i, 'Photograph'), deleteLabel: 'Delete photograph' })
  const add = async (fs: File[]) => { let o = nextOrder(itemsOf(p.id)); for (const f of fs) { const image = await readImage(f); if (image) put('partItems', { id: uid(), part: p.id, image, text: '', order: o++ }) } }
  return <><div className="pgal">{items.map(i => <button key={i.id} aria-label={i.text || 'Photograph'} onClick={() => go(i.id)}><Pic b={i.image} alt="" />{i.text && <span>{i.text}</span>}</button>)}</div>
    {!items.length && <p className="empty">Photographs you add appear here.</p>}<p className="foot"><Upload multiple label={<><P.ImageSquare /> Add photographs</>} onFiles={add} /></p>
    <Viewer at={at} go={go} slides={items.map(i => ({ id: i.id, image: i.image, title: i.text ?? '', sub: p.title, edit: () => edit(i) }))} /></>
}
function Grid({ p, items }: Props) {
  const cols = p.cols ?? [], setCols = (c: typeof cols) => patch('parts', p.id, { cols: c })
  const drop = (id: string) => { const old = cols; setCols(cols.filter(c => c.id !== id)); say('Column deleted', () => { const now = get('parts', p.id); if (now) patch('parts', p.id, { cols: old }) }) }
  return <><div className="tablew ptable"><table><thead><tr>{cols.map((c, i) => <th key={c.id}><div><input aria-label={`Column ${i + 1} name`} value={c.name} maxLength={40} onChange={e => setCols(cols.map(x => x.id === c.id ? { ...x, name: e.target.value } : x))} />{cols.length > 1 && <button className="icon" aria-label={`Delete column ${c.name || i + 1}`} onClick={() => drop(c.id)}><P.X /></button>}</div></th>)}<th><span className="vh">Delete row</span></th></tr></thead>
    <tbody>{items.map((r, n) => <tr key={r.id}>{cols.map((c, i) => <td key={c.id}><input aria-label={`${c.name || 'Column ' + (i + 1)}, row ${n + 1}`} value={r.cells?.[c.id] ?? ''} maxLength={500} onChange={e => patch('partItems', r.id, { cells: { ...r.cells, [c.id]: e.target.value } })} /></td>)}<td><button className="icon" aria-label={`Delete row ${n + 1}`} onClick={() => del('partItems', r, 'Row')}><P.Trash /></button></td></tr>)}</tbody></table></div>
    <p className="foot"><span className="two"><button className="text" onClick={() => put('partItems', { id: uid(), part: p.id, cells: {}, order: nextOrder(items) })}><P.Plus /> Row</button>{cols.length < 8 && <button className="text" onClick={() => setCols([...cols, { id: uid(), name: '' }])}><P.Plus /> Column</button>}</span></p></>
}
function Text({ p }: Props) { return <textarea className="ruled" rows={6} aria-label={p.title} placeholder="Write anything. It saves as you type." value={p.text ?? ''} onChange={e => patch('parts', p.id, { text: e.target.value })} /> }
