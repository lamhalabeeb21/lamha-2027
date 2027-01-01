import { useEffect, useRef, useState } from 'react'
import { addDays, fmt, hhmm, key, mins, nice, parse, relative, useNow, weekStart, useFollow } from '../date'
import { patch, put, uid, useSettings, useTable, type Block } from '../db'
import { nextOrder } from '../defaults'
import { firm, addTo, carry, editBlock, editEvent, editTask, inkOn, KINDS } from '../forms'
import { Bloom } from '../art'
import * as P from '../icons'
import { Check } from '../ui'

export function Priorities({ today }: { today: string }) {
  const rows = useTable('priorities')
  return <ol className="three">{[0, 1, 2].map(slot => {
    const id = `${today}_${slot}`, r = rows.find(x => x.id === id)
    return <li key={id} className={r?.done ? 'done' : ''}>
      <Check on={!!r?.done} label={`Priority ${slot + 1} done`} onClick={() => r?.text && patch('priorities', id, { done: !r.done })} />
      <input id={'priority-' + slot} aria-label={`Priority ${slot + 1}`} placeholder={['What matters most today?', 'And then?', 'One more'][slot]} value={r?.text ?? ''} maxLength={90}
        onChange={e => put('priorities', { id, date: today, slot, text: e.target.value, done: e.target.value ? r?.done ?? false : false })} />
    </li>
  })}</ol>
}

export function Progress({ today }: { today: string }) {
  const t = useTable('tasks').filter(x => x.date === today), d = t.filter(x => x.done).length
  const v = t.length ? d / t.length : 0
  return <div className="bloom"><div role="img" aria-label={`${Math.round(v * 100)}% of today's tasks done`}><Bloom value={v} /><b>{Math.round(v * 100)}%</b></div>
    <p>{!t.length ? 'Add a task and the first petals open.' : d === t.length ? 'In full bloom. All done for today.' : `${d} of ${t.length} tasks done`}</p></div>
}

const rank = { high: 0, medium: 1, low: 2 }
export function Todo({ today, id = 'new-task' }: { today: string; id?: string }) {
  const tasks = useTable('tasks'), [text, set] = useState(''), real = key(useNow())
  const mine = tasks.filter(t => t.date === today).sort((a, b) => +a.done - +b.done || rank[a.priority] - rank[b.priority] || a.order - b.order)
  const left = mine.filter(t => !t.done), old = tasks.filter(t => t.date < today && !t.done)
  return <>
    <form className="add" onSubmit={e => { e.preventDefault(); if (!text.trim()) return; put('tasks', { id: uid(), title: text.trim(), priority: 'medium', date: today, done: false, order: nextOrder(tasks) }); set('') }}>
      <input id={id} aria-label="New task" placeholder="Add a task" value={text} onChange={e => set(e.target.value)} maxLength={200} /><button className="icon" aria-label="Add task"><P.Plus /></button>
    </form>
    {today === real && old.length > 0 && <p className="nudge">{old.length} unfinished from earlier <button className="text" onClick={() => carry(old, today)}>Bring to today</button></p>}
    <ul className="tasks">{mine.map(t => <li key={t.id} className={t.done ? 'done' : ''}>
      <Check on={t.done} label={t.title} onClick={() => patch('tasks', t.id, { done: !t.done })} />
      <button className="row" onClick={() => editTask(today, t)} aria-label={`Edit ${t.title}`}><span>{t.title}</span>
        <small>{!t.done && t.priority !== 'medium' && <em className={t.priority}>{t.priority === 'high' ? 'High' : 'Low'}</em>}{t.deadline && <>{t.deadline < real && !t.done ? 'Was due ' : 'Due '}{t.deadline === real ? 'today' : t.deadline === addDays(real, 1) ? 'tomorrow' : relative(t.deadline, real)}</>}</small></button>
    </li>)}</ul>
    {!mine.length && <p className="empty">Nothing here yet. Type above and press enter.</p>}
    {mine.length > 0 && <p className="foot"><span>{left.length} left, {mine.length - left.length} done</span>{left.length > 0 && <button className="text" onClick={() => carry(left, addDays(today, 1))}>{today === real ? 'Move unfinished to tomorrow' : 'Move unfinished to the next day'} <P.ArrowRight /></button>}</p>}
  </>
}

const H = 52
/** Overlapping activities sit side by side. */
function lanes(rows: Block[]) {
  const out: { b: Block; lane: number; of: number }[] = []
  let group: typeof out = [], end = -1
  const close = () => { const n = Math.max(0, ...group.map(g => g.lane + 1)); group.forEach(g => g.of = n); out.push(...group); group = [] }
  for (const b of [...rows].sort((a, c) => mins(a.start) - mins(c.start))) {
    if (mins(b.start) >= end) { close(); end = -1 }
    let lane = 0; while (group.some(g => g.lane === lane && mins(g.b.end) > mins(b.start))) lane++
    group.push({ b, lane, of: 1 }); end = Math.max(end, mins(b.end))
  }
  close(); return out
}
export function Timetable({ today }: { today: string }) {
  const rows = useTable('blocks').filter(b => b.date === today), now = useNow(), box = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; by: number } | null>(null), from = useRef(0)
  const m = now.getHours() * 60 + now.getMinutes()
  useEffect(() => { if (box.current) box.current.scrollTop = Math.max(0, (today === key(now) ? m / 60 - 1.5 : 7) * H) }, [today])
  const shift = (b: Block, by: number) => { const len = mins(b.end) - mins(b.start), s = Math.max(0, Math.min(1439 - len, mins(b.start) + by)); return [s, s + len] }
  const move = (b: Block, by: number) => { const [s, e] = shift(b, by); patch('blocks', b.id, { start: hhmm(s), end: hhmm(e) }) }
  return <>
    <div className="day" ref={box} tabIndex={0} aria-label="Timetable"><div style={{ height: 24 * H }}>
      {Array.from({ length: 24 }, (_, h) => <button key={h} className="hour" style={{ top: h * H, height: H }} onClick={() => editBlock(today, undefined, hhmm(h * 60))} aria-label={`Add activity at ${nice(hhmm(h * 60))}`}><span>{nice(hhmm(h * 60))}</span></button>)}
      {lanes(rows).map(({ b, lane, of }) => {
        const [s, e] = shift(b, drag?.id === b.id ? drag.by : 0), h = (e - s) / 60 * H
        return <div key={b.id} className={'block' + (drag?.id === b.id ? ' moving' : '') + (h < 42 ? ' slim' : '')} style={{ top: s / 60 * H + 1, height: Math.max(26, h - 3), left: `calc(62px + (100% - 66px) * ${lane / of})`, width: `calc((100% - 66px) / ${of} - 3px)`, background: firm(b.color), color: inkOn(b.color) }}>
          <button className="body" onClick={() => editBlock(today, b)}><b>{b.title}</b><small>{nice(hhmm(s))} to {nice(hhmm(e))}</small></button>
          <button className="grip" aria-label={`Move ${b.title}. Use up and down arrow keys.`}
            onKeyDown={k => { if (k.key === 'ArrowUp' || k.key === 'ArrowDown') { k.preventDefault(); move(b, k.key === 'ArrowUp' ? -15 : 15) } }}
            onPointerDown={p => { p.currentTarget.setPointerCapture(p.pointerId); from.current = p.clientY; setDrag({ id: b.id, by: 0 }) }}
            onPointerMove={p => drag && setDrag({ id: b.id, by: Math.round((p.clientY - from.current) / H * 4) * 15 })}
            onPointerUp={() => { if (drag?.by) move(b, drag.by); setDrag(null) }} onPointerCancel={() => setDrag(null)}><P.DotsSixVertical weight="bold" /></button>
        </div>
      })}
      {today === key(now) && <div className="now" style={{ top: m / 60 * H }} />}
    </div></div>
    <p className="foot"><span>Tap an hour to add, drag the dots to move</span></p>
  </>
}

export function Calendar({ today }: { today: string }) {
  const first = useSettings().firstDay, events = useTable('events'), tasks = useTable('tasks')
  const [month, setMonth] = useFollow(today.slice(0, 7) + '-01'), [sel, setSel] = useFollow(today)
  useEffect(() => { setSel(today); setMonth(today.slice(0, 7) + '-01') }, [today])
  const go = (n: number) => { const d = parse(month); d.setMonth(d.getMonth() + n); setMonth(key(d)) }
  const s = weekStart(month, first), days = Array.from({ length: 42 }, (_, i) => addDays(s, i)).filter((_, i, a) => i < 35 || a[35].slice(0, 7) === month.slice(0, 7))
  return <>
    <div className="month"><button className="icon" aria-label="Previous month" onClick={() => go(-1)}><P.CaretLeft /></button><strong aria-live="polite">{fmt(month, { month: 'long', year: 'numeric' })}</strong><button className="icon" aria-label="Next month" onClick={() => go(1)}><P.CaretRight /></button></div>
    <div className="grid7">{days.slice(0, 7).map(d => <span key={d} className="dow">{fmt(d, { weekday: 'short' }).slice(0, 2)}</span>)}
      {days.map(d => { const e = events.some(x => x.date === d), t = tasks.some(x => (x.date === d || x.deadline === d) && !x.done)
        return <button key={d} className={(d.slice(0, 7) !== month.slice(0, 7) ? 'out ' : '') + (d === today ? 'today' : '')} aria-pressed={d === sel} aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }) + (e ? ', has events' : '') + (t ? ', has tasks' : '')} onClick={() => setSel(d)}>{parse(d).getDate()}<i>{e && <u />}{t && <u className="t" />}</i></button> })}</div>
    <Agenda date={sel} today={today} />
  </>
}

export function Upcoming({ today }: { today: string }) {
  const events = useTable('events'), tasks = useTable('tasks')
  const rows = [...events.filter(e => e.date >= today && !e.done).map(e => ({ id: e.id, date: e.date, time: e.time || '', title: e.title, kind: KINDS[e.kind], open: () => editEvent(e.date, e) })),
    ...tasks.filter(t => t.deadline && t.deadline >= today && !t.done).map(t => ({ id: t.id, date: t.deadline!, time: '', title: t.title, kind: 'Task due', open: () => editTask(today, t) }))]
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 6)
  return <><ul className="soon">{rows.map(r => <li key={r.id}><button onClick={r.open}><time dateTime={r.date}><b>{parse(r.date).getDate()}</b>{fmt(r.date, { month: 'short' })}</time><span>{r.title}<small>{[r.kind, r.date === today ? 'today' : r.date === addDays(today, 1) ? 'tomorrow' : fmt(r.date, { weekday: 'long' }), r.time && nice(r.time)].filter(Boolean).join(', ')}</small></span></button></li>)}</ul>
    {!rows.length && <p className="empty">A clear stretch ahead.</p>}<p className="foot"><button className="text" onClick={() => editEvent(today)}><P.Plus /> Add a date</button></p></>
}

export function Agenda({ date, today, full }: { date: string; today: string; full?: boolean }) {
  // On the homepage today's own tasks and activities already have their cards, so only dates show there.
  const every = full || date !== today, tasks = useTable('tasks'), blocks = useTable('blocks')
  const ev = useTable('events').filter(e => e.date === date).sort((a, b) => (a.time || '').localeCompare(b.time || ''))
  const due = tasks.filter(t => (every && t.date === date) || t.deadline === date), bl = blocks.filter(b => every && b.date === date).sort((a, b) => a.start.localeCompare(b.start))
  return <div className="agenda"><p><strong>{relative(date, today)}</strong><button className="text" onClick={() => full ? addTo(date) : editEvent(date)}><P.Plus /> Add</button></p>
      {ev.map(e => <button className={'row' + (e.done ? ' struck' : '')} key={e.id} onClick={() => editEvent(date, e)}><span>{e.title}</span><small>{[e.time && nice(e.time), KINDS[e.kind]].filter(Boolean).join(', ')}</small></button>)}
      {bl.map(b => <button className="row" key={b.id} onClick={() => editBlock(date, b)}><span>{b.title}</span><small>{nice(b.start)}</small></button>)}
      {due.map(t => <button className={'row' + (t.done ? ' struck' : '')} key={t.id} onClick={() => editTask(date, t)}><span>{t.title}</span><small>{t.deadline === date ? 'Task due' : 'Task'}</small></button>)}
      {!ev.length && !due.length && !bl.length && <p className="empty">{date === today && !full ? 'No events or deadlines today.' : 'Nothing planned.'}</p>}</div>
}
