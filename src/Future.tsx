import { useEffect, useRef } from 'react'
import { addMonths, daysBetween, fmt, key } from './date'
import { get, patch, put, remove, uid, useTable, type Folder, type Letter } from './db'
import { del, editFolder, inkOn } from './forms'
import { tone } from './Academics'
import { Envelope, FutureArt } from './keepArt'
import { Foot, Sec } from './layout'
import * as P from './icons'
import { openForm, say } from './ui'

const open = (h: string) => { location.hash = h }
const long = (d: string) => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })
const STOCK: Record<string, [string, string, string]> = { cream: ['Cream', '#FFF9EC', '#F3E4CF'], rose: ['Rose', '#FBECE8', '#E9C6C0'], lilac: ['Lilac', '#F3EEF7', '#CFC2DC'], sage: ['Sage', '#F0F4E8', '#C9D5B9'] }
const stock = (l: Letter) => STOCK[l.paper ?? 'cream'] ?? STOCK.cream
const start = (date: string) => { const id = uid(); put('letters', { id, title: '', text: '', date: key(new Date()), open: date, sealed: false }); open('letter-' + id) }
const pickDate = (value: string, save: (d: string) => void) => openForm({ title: 'When should it open?', save: 'Choose date', values: { open: value }, fields: [{ name: 'open', label: 'Opening date', type: 'date', required: true }], onSave: v => { if (v.open <= key(new Date())) return 'Please choose a day after today.'; save(v.open) } })
const wait = (l: Letter, today: string) => { const n = daysBetween(today, l.open); return n === 1 ? 'Opens tomorrow' : `Opens in ${n} days` }

export function FuturePage({ f, today }: { f: Folder; today: string }) {
  const all = [...useTable('letters')].sort((a, b) => a.open.localeCompare(b.open)), drafts = all.filter(l => !l.sealed), sealed = all.filter(l => l.sealed && !l.opened), read = all.filter(l => l.sealed && l.opened).reverse(), end = today.slice(0, 4) + '-12-31', last = end > today ? end : addMonths(end, 12)
  return <main className="acad plan future" style={tone(f)}>
    <header className="shead" style={{ background: f.deep, color: inkOn(f.deep) }}><FutureArt /><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <Sec id="write" title="Write to myself"><h2 className="bigh">Write to myself, for</h2><div className="whens">{([['Next month', addMonths(today, 1)], ['Six months from now', addMonths(today, 6)], [`The end of ${last.slice(0, 4)}`, last]] as const).map(([l, d]) => <button key={l} onClick={() => start(d)}><b>{l}</b><small>{long(d)}</small></button>)}<button onClick={() => pickDate('', start)}><b>Any day I choose</b><small>A birthday, results day, just because</small></button></div></Sec>
    {drafts.length > 0 && <Sec id="drafts" title="Still writing"><h2 className="bigh">Still writing</h2><div className="whens">{drafts.map(l => <button key={l.id} className="draft" style={{ background: stock(l)[1] }} onClick={() => open('letter-' + l.id)}><b>{l.title || 'Untitled letter'}</b><small>{l.text.trim() ? `${l.text.trim().split(/\s+/).length} words, ` : ''}for {long(l.open)}</small></button>)}</div></Sec>}
    <Sec id="waiting" title="Waiting to be opened"><h2 className="bigh">Waiting to be opened</h2>{sealed.length ? <div className="post">{sealed.map(l => { const ready = l.open <= today; return <button key={l.id} className={ready ? 'ready' : ''} onClick={() => open('letter-' + l.id)}><Envelope c={stock(l)[2]} /><b>{ready ? 'Ready to open' : long(l.open)}</b><small>{ready ? `Written ${long(l.date)}` : wait(l, today)}</small></button> })}</div> : <p className="empty">Sealed letters wait here until their day comes.</p>}</Sec>
    <Sec id="opened" title="Letters I have opened"><h2 className="bigh">Letters I have opened</h2>{read.length ? <div className="post">{read.map(l => <button key={l.id} onClick={() => open('letter-' + l.id)}><Envelope c={stock(l)[2]} open /><b>{l.title || 'A letter to me'}</b><small>Written {long(l.date)}</small></button>)}</div> : <p className="empty">One day you will read these again.</p>}</Sec>
  <Foot own={f.id} /></main>
}

export function LetterPage({ id, today }: { id: string; today: string }) {
  const l = useTable('letters').find(x => x.id === id), f = useTable('folders').find(x => x.id === 'future')!, box = useRef<HTMLTextAreaElement>(null)
  // A letter nobody wrote in is not kept.
  useEffect(() => { const leave = () => { const x = get('letters', id); if (x && !x.sealed && !x.text.trim() && !x.title.trim()) remove('letters', id) }; return leave }, [id])
  useEffect(() => { const t = box.current; if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px' } }, [l?.text])
  const head = <button className="back" onClick={() => open('future')}><P.ArrowLeft /> {f.name}</button>
  if (!l) return <main className="acad plan desk" style={tone(f)}>{head}<h1>This letter is not here any more</h1></main>
  const del_ = () => { del('letters', l, 'Letter'); open('future') }, paper = { background: stock(l)[1] }
  if (!l.sealed) return <main className="acad plan desk" style={tone(f)}>{head}<h1 className="vh">A letter to myself</h1>
    <div className="dacts"><button className="ghost" onClick={() => pickDate(l.open, d => patch('letters', id, { open: d }))}><P.CalendarBlank /> Opens {long(l.open)}</button><div className="stocks" role="group" aria-label="Paper">{Object.entries(STOCK).map(([k, [n, c]]) => <button key={k} aria-label={n} aria-pressed={(l.paper ?? 'cream') === k} style={{ background: c }} onClick={() => patch('letters', id, { paper: k })} />)}</div></div>
    <article className="sheetp" style={paper}><p className="when">{long(l.date)}</p><input id="letter-title" aria-label="Title" placeholder="Title, if it has one" maxLength={120} value={l.title} onChange={e => patch('letters', id, { title: e.target.value })} /><textarea ref={box} id="letter-text" aria-label="Letter" placeholder="Dear future me," rows={12} value={l.text} onChange={e => patch('letters', id, { text: e.target.value })} /></article>
    <div className="dacts"><button className="solid" disabled={!l.text.trim()} onClick={() => { if (l.open <= today) { pickDate('', d => patch('letters', id, { open: d, sealed: true, opened: false })); return } put('letters', { ...l, sealed: true, opened: false, date: today }); say(`Sealed until ${long(l.open)}`, () => put('letters', l)) }}><P.EnvelopeSimple /> Seal this letter</button><button className="text" onClick={del_}><P.Trash /> Delete</button></div></main>
  if (!l.opened) { const ready = l.open <= today; return <main className="acad plan desk" style={tone(f)}>{head}
    <div className={'sealed' + (ready ? ' ready' : '')}>{ready ? <button onClick={() => patch('letters', id, { opened: true })} aria-label="Open my letter"><Envelope c={stock(l)[2]} /></button> : <Envelope c={stock(l)[2]} />}<h1>{ready ? 'Your letter is here' : long(l.open)}</h1><p>{ready ? `You wrote it on ${long(l.date)}.` : `${wait(l, today)}. Written ${long(l.date)}.`}</p>
      {ready ? <button className="solid" onClick={() => patch('letters', id, { opened: true })}>Open it</button> : <div className="dacts"><button className="ghost" onClick={() => pickDate(l.open, d => patch('letters', id, { open: d }))}><P.CalendarBlank /> Change the date</button><button className="text" onClick={() => patch('letters', id, { sealed: false })}><P.PencilSimple /> Unseal to edit</button><button className="text" onClick={del_}><P.Trash /> Delete</button></div>}</div></main> }
  return <main className="acad plan desk" style={tone(f)}>{head}<article className="sheetp opened" style={paper}><p className="when">{long(l.date)}</p>{l.title && <h1>{l.title}</h1>}<p className="words">{l.text}</p></article>
    <div className="dacts"><button className="solid" onClick={() => start(addMonths(today, 6))}><P.PencilSimple /> Write back</button><button className="text" onClick={del_}><P.Trash /> Delete</button></div></main>
}
