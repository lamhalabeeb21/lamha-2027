import { useState } from 'react'
import { addDays, fmt, hhmm, hours, mins, nice, parse, relative, week } from './date'
import { put, remove, uid, useSettings, useTable, type Folder, type Sleep } from './db'
import { nextOrder } from './defaults'
import { editFolder, inkOn } from './forms'
import { editCare, editMove, editSleep, swap } from './lifeForms'
import { tone } from './Academics'
import { WaterCard } from './cards/rituals'
import { WellnessArt } from './folderArt'
import { Box } from './Plan'
import { Foot } from './layout'
import * as P from './icons'
import { Check } from './ui'

const long = (s: Sleep) => (mins(s.wake) - mins(s.bed) + 1440) % 1440
/** Minutes after noon, so a bedtime of 11 pm and one of 1 am sit next to each other. */
const eve = (t: string) => (mins(t) + 720) % 1440
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / (x.length || 1)
const clock = (m: number) => nice(hhmm(Math.round((m + 720) / 5) * 5 % 1440))

export function WellnessPage({ f, today }: { f: Folder; today: string }) {
  const [at, setAt] = useState(''), date = at || today, { waterTarget: goal, firstDay } = useSettings(), water = useTable('water'), moves = useTable('moves'), sleeps = useTable('sleeps'), wk = week(date, firstDay)
  const g = (d: string) => water.find(w => w.id === d)?.glasses ?? 0, days = Array.from({ length: 14 }, (_, i) => addDays(date, i - 13)), top = Math.max(goal, ...days.map(g)), moved = moves.filter(m => wk.includes(m.date)).reduce((n, m) => n + m.minutes, 0), night = sleeps.find(s => s.id === date)
  return <main className="acad plan well" style={tone(f)}>
    <header className="shead" style={{ background: f.deep, color: inkOn(f.deep) }}><WellnessArt /><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <div className="facts"><div className="dayp"><button className="icon" aria-label="Previous day" onClick={() => setAt(addDays(date, -1))}><P.CaretLeft /></button><p><b>{relative(date, today)}</b>{date === today ? fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }) : <button className="text" onClick={() => setAt('')}>Back to today</button>}</p><button className="icon" aria-label="Next day" disabled={date >= today} onClick={() => setAt(addDays(date, 1) === today ? '' : addDays(date, 1))}><P.CaretRight /></button></div><p><b>{night ? hours(long(night)) : '–'}</b>sleep</p><p><b>{g(date)} of {goal}</b>glasses</p><p><b>{moved ? hours(moved) : '–'}</b>moving {wk.includes(today) ? 'this week' : 'that week'}</p></div>
    <div className="cards">
      <SleepCard date={date} today={today} />
      <Box id="w-care" title="Self-care" span={5} tab={2}><CareList date={date} today={today} /></Box>
      <Box id="w-move" title="Movement" span={7} tab={2}><Moves date={date} today={today} wk={wk} /></Box>
      <Box id="w-water" title="Water" span={5} tab={2}><WaterCard today={date} /><h3>Two weeks</h3><div className="cols" role="img" aria-label={`Glasses each day: ${days.map(g).join(', ')}`}>{days.map(d => <i key={d} title={`${fmt(d, { day: 'numeric', month: 'short' })}: ${g(d)} ${g(d) === 1 ? 'glass' : 'glasses'}`}><u className={g(d) >= goal ? 'full' : ''} style={{ height: g(d) / top * 100 + '%' }} /><small>{parse(d).getDate()}</small></i>)}</div></Box>
    </div><Foot own={f.id} /></main>
}

function SleepCard({ date, today }: { date: string; today: string }) {
  const all = useTable('sleeps'), rows = [...all].sort((a, b) => b.id.localeCompare(a.id)), [more, setMore] = useState(false), days = Array.from({ length: 14 }, (_, i) => addDays(date, i - 13)), some = days.map(d => all.find(s => s.id === d)), nights = some.filter(s => s !== undefined)
  const lo = Math.floor(Math.min(570, ...nights.map(s => eve(s.bed))) / 60) * 60, hi = Math.ceil(Math.max(1260, ...nights.map(s => eve(s.bed) + long(s))) / 60) * 60, span = hi - lo, beds = nights.map(s => eve(s.bed)), wakes = nights.map(s => eve(s.bed) + long(s)), bed = mean(beds), wake = mean(wakes), off = Math.round(mean(beds.map(b => Math.abs(b - bed))) / 5) * 5, woff = Math.round(mean(wakes.map(b => Math.abs(b - wake))) / 5) * 5
  const lines = Array.from({ length: Math.floor(span / 180) + 1 }, (_, i) => lo + i * 180)
  return <Box id="w-sleep" title="Sleep" span={7} tab={2}>
    {nights.length ? <><div className="nights" role="img" aria-label={`Sleep over the last two weeks: ${nights.map(s => `${fmt(s.id, { day: 'numeric', month: 'short' })}, ${hours(long(s))}`).join('; ')}`}>{lines.map(l => <span key={l} className="ln" style={{ top: (l - lo) / span * 100 + '%' }}><small>{clock(l).replace(' ', '')}</small></span>)}<div>{days.map((d, i) => { const s = some[i]; return <button key={d} tabIndex={-1} aria-hidden="true" title={s ? `${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}: ${nice(s.bed)} to ${nice(s.wake)}, ${hours(long(s))}` : 'Add this night'} onClick={() => editSleep(d)}>{s && <u style={{ top: (eve(s.bed) - lo) / span * 100 + '%', height: long(s) / span * 100 + '%' }} />}<small>{parse(d).getDate()}</small></button> })}</div></div>
      <div className="trio"><p><b className="big">{hours(Math.round(mean(nights.map(long)) / 5) * 5)}</b>a night, on average</p><p><b className="big">{clock(bed)}</b>usual bedtime{nights.length > 2 && `, give or take ${off} min`}</p><p><b className="big">{clock(wake)}</b>usual wake-up{nights.length > 2 && `, give or take ${woff} min`}</p></div></> : <p className="empty">Add a few nights and your rhythm will appear here.</p>}
    {more && <ul className="tasks">{rows.map(s => <li key={s.id}><button className="row" onClick={() => editSleep(s.id, s)}><span>{hours(long(s))}</span><small>{fmt(s.id, { weekday: 'short', day: 'numeric', month: 'short' })}, {nice(s.bed)} to {nice(s.wake)}</small></button></li>)}</ul>}
    <p className="foot"><button className="solid" onClick={() => editSleep(date)}>{all.some(s => s.id === date) ? <><P.PencilSimple /> {date === today ? 'Last night' : 'This night'}</> : <><P.Plus /> {date === today ? 'Last night' : 'This night'}</>}</button>{rows.length > 0 && <button className="text" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide nights' : 'All nights'}</button>}</p></Box>
}

function Moves({ date, today, wk }: { date: string; today: string; wk: string[] }) {
  const all = useTable('moves'), [more, setMore] = useState(false), rows = [...all].sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0)), m = (d: string) => all.reduce((n, x) => n + (x.date === d ? x.minutes : 0), 0), top = Math.max(30, ...wk.map(m))
  const month = all.filter(x => x.date.slice(0, 7) === date.slice(0, 7)), kinds = Object.entries(month.reduce((o, x) => ({ ...o, [x.kind]: (o[x.kind] ?? 0) + x.minutes }), {} as Record<string, number>)).sort((a, b) => b[1] - a[1])
  return <><div className="duo"><div className="cols" role="img" aria-label={wk.map(d => `${fmt(d, { weekday: 'long' })} ${m(d)} minutes`).join(', ')}>{wk.map(d => <i key={d} title={hours(m(d))}><em>{m(d) || ''}</em><u style={{ height: m(d) / top * 74 + '%' }} /><small>{fmt(d, { weekday: 'short' }).slice(0, 2)}</small></i>)}</div>
    {kinds.length > 0 && <div><h3>{fmt(date, { month: 'long' })}</h3><ul className="bars">{kinds.slice(0, 4).map(([k, n]) => <li key={k}><span>{k}</span><i><u style={{ width: n / kinds[0][1] * 100 + '%' }} /></i><small>{hours(n)}</small></li>)}</ul></div>}</div>
    <ul className="tasks">{rows.slice(0, more ? 300 : 3).map(x => <li key={x.id}><button className="row" onClick={() => editMove(date, x)}><span>{x.name}</span><small>{[relative(x.date, today), hours(x.minutes), x.kind, x.notes].filter(Boolean).join(', ')}</small></button></li>)}</ul>{!rows.length && <p className="empty">A walk, a stretch, a dance in your room. It all counts.</p>}
    <p className="foot"><button className="solid" onClick={() => editMove(date)}><P.Plus /> Activity</button>{rows.length > 3 && <button className="text" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `See all ${rows.length}`}</button>}</p></>
}

const IDEAS = ['Skincare', 'Fresh air', 'Stretch gently', 'Time without my phone', 'Tidy my space', 'Talk to someone I love', 'Something just for fun']
function CareList({ date, today }: { date: string; today: string }) {
  const { firstDay } = useSettings(), rows = [...useTable('care')].sort((a, b) => a.order - b.order), logs = new Set(useTable('careLogs').map(l => l.id)), wk = week(date, firstDay), [edit, setEdit] = useState(false)
  const has = (c: string, d: string) => logs.has(`${c}_${d}`), n = rows.filter(c => has(c.id, date)).length
  const ideas = IDEAS.filter(x => !rows.some(r => r.name === x))
  return <><ul className="tasks">{rows.map((c, i) => <li key={c.id}>{edit ? <><button className="row" aria-label={`Edit ${c.name}`} onClick={() => editCare(c)}><span>{c.name}</span></button><button className="icon" aria-label={`Move ${c.name} up`} disabled={!i} onClick={() => swap('care', rows, i, -1)}><P.ArrowUp /></button><button className="icon" aria-label={`Move ${c.name} down`} disabled={i === rows.length - 1} onClick={() => swap('care', rows, i, 1)}><P.ArrowDown /></button></>
    : <><Check on={has(c.id, date)} label={c.name} onClick={() => { const id = `${c.id}_${date}`; has(c.id, date) ? remove('careLogs', id) : put('careLogs', { id, care: c.id, date }) }}><span className="ht">{c.name}</span></Check><span className="wkd" aria-hidden="true">{wk.map(d => <i key={d} className={has(c.id, d) ? 'on' : d > today ? 'later' : ''} />)}</span></>}</li>)}</ul>
    {(!rows.length || edit) && ideas.length > 0 && <>{!rows.length && <p className="empty">Press the ones you would like on your list, or write your own.</p>}<div className="chips">{ideas.map(x => <button key={x} onClick={() => put('care', { id: uid(), name: x, order: nextOrder(rows) })}><P.Plus /> {x}</button>)}</div></>}
    <p className="foot"><button className="text" onClick={() => editCare()}><P.Plus /> Self-care</button>{rows.length > 0 && <><span>{!edit && (n === rows.length ? 'All done' : `${n} of ${rows.length} today`.replace('today', date === today ? 'today' : 'that day'))}</span><button className="text" onClick={() => setEdit(!edit)}>{edit ? 'Done editing' : 'Edit list'}</button></>}</p></>
}
