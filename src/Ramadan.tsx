import { useState } from 'react'
import { addDays, daysBetween, fmt, parse } from './date'
import { get, patch, put, useTable, type RamadanDay, type RamadanItem } from './db'
import { resolve, suggest, tally, useExcused, useQuran, useRamadan, type Ramadan } from './faith'
import { addPages, editItem, editRamadan } from './forms'
import { JuzBar, Prayers } from './cards/rituals'
import { Box } from './Plan'
import * as P from './icons'
import { Check, say } from './ui'

/** The moon as it looks on a given night of the month: new, full on the 15th, then waning. */
export function Moon({ day, r = 50 }: { day: number; r?: number }) {
  const age = Math.min(29.5, Math.max(.9, day)) / 29.53, waxing = age <= .5, k = Math.cos(age * 2 * Math.PI), rx = Math.abs(k) * r
  const d = waxing ? `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} 0 ${-r}Z` : `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${k > 0 ? 1 : 0} 0 ${-r}Z`
  return <><circle r={r} fill="#2B3862" /><path d={d} fill="#F6E3B0" /></>
}
const Lantern = ({ x, y, s = 1, lit }: { x: number; y: number; s?: number; lit: boolean }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M0-400V-34" stroke="#B9924A" strokeWidth="2" />{lit && <circle cy="8" r="52" fill="#F0C56A" opacity=".13" />}<path d="M-9-28Q0-44 9-28Z" fill="#B9924A" /><path d="M-20-16Q0-34 20-16L24 20 12 40H-12L-24 20Z" fill="#C99B45" /><path d="M-13-9Q0-20 13-9L16 18 8 32H-8L-16 18Z" fill={lit ? '#FFEDB8' : '#5E6283'} /><path d="M0-16V32M-15 4H15" stroke="#C99B45" strokeWidth="2.5" /><path d="M-9 40H9L5 48H-5Z" fill="#B9924A" /></g>
const Night = ({ day }: { day: number }) => <svg className="night" viewBox="0 0 640 380" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
  {[[60, 60], [130, 140], [210, 50], [300, 110], [520, 50], [600, 150], [90, 210], [250, 190], [570, 230]].map(([x, y], i) => <path key={x} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z`} fill="#F3DDA4" opacity={i % 2 ? .6 : 1} />)}
  <g transform="translate(416 98) rotate(-18)"><Moon day={day} r={54} /></g>
  <path d="M0 330h40v-62h16v22h30v-46h12l8-22 8 22h12v46h40v-30a44 44 0 0 1 88 0v30h36v-96h10l7-26 7 26h10v96h30v-40a62 62 0 0 1 124 0v40h34v-112h10l8-30 8 30h10v112h40v-26h50v96H0Z" fill="#0C1430" /><path d="M0 332H640V380H0Z" fill="#0C1430" />
  {[210, 416].map(x => <path key={x} d={`M${x} ${x === 210 ? 217 : 189}v-20`} stroke="#E2B85C" strokeWidth="3" />)}{[150, 196, 242, 380, 430, 540].map(x => <path key={x} d={`M${x} 330v-16q7-12 14 0v16Z`} fill="#E2B85C" opacity=".8" />)}
  <Lantern x={290} y={74} s={.8} lit /><Lantern x={566} y={92} lit /><Lantern x={500} y={52} s={.6} lit /></svg>

export function RamadanPage({ today, year }: { today: string; year?: string }) {
  const all = useRamadan(today), rows = useTable('ramadan'), r = year?.length === 4 ? resolve(year, rows) : all.now ?? all.next
  if (!r) return <main className="ramadan plan"><header className="rtop"><Night day={1} /><h1>Ramadan</h1><p>This browser cannot suggest the date. Enter it here once it is announced.</p><button className="solid" onClick={() => editRamadan({ year: '1448', start: '2027-02-08', days: 30, end: '2027-03-09', confirmed: false, khatm: 1 })}>Set the date</button></header></main>
  return <Inside key={r.year} r={r} today={today} />
}

function Inside({ r, today }: { r: Ramadan; today: string }) {
  const phase = today < r.start ? 'before' : today > r.end ? 'after' : 'now'
  const list = Array.from({ length: r.days }, (_, i) => addDays(r.start, i)), [sel, setSel] = useState('')
  const date = list.includes(sel) ? sel : phase === 'now' ? today : phase === 'after' ? r.start : '', n = date ? daysBetween(r.start, date) + 1 : 0
  const days = useTable('ramadanDays'), map = new Map(days.map(d => [d.id, d])), day = map.get(date), prayers = new Map(useTable('prayers').map(p => [p.id, p])), excused = useExcused(), q = useQuran()
  const set = (c: Partial<RamadanDay>) => put('ramadanDays', { ...(get('ramadanDays', date) ?? { id: date, year: r.year }), ...c })
  const gone = list.filter(d => d <= today), fasted = gone.filter(d => map.get(d)?.fast === 'yes').length, tar = gone.filter(d => map.get(d)?.taraweeh).length, off = date ? excused(date) : false
  const read = list.reduce((s, d) => s + q.on(d), 0), aim = q.q.total * r.khatm, left = Math.max(0, aim - read), leftDays = Math.max(1, daysBetween(today < r.start ? r.start : today, r.end) + 1), daily = Math.ceil((left + (phase === 'now' ? q.on(today) : 0)) / leftDays)
  const ask = phase !== 'after' && !r.confirmed && daysBetween(today, r.start) <= 3
  const confirm = (start: string) => { const was = r.row; put('ramadan', { ...was, id: r.year, start, days: r.days, khatm: r.khatm, confirmed: true }); say(`Ramadan begins on ${fmt(start, { weekday: 'long', day: 'numeric', month: 'long' })}`) }
  const length = (d: number) => { put('ramadan', { ...r.row, id: r.year, start: r.start, days: d, khatm: r.khatm, confirmed: true }); say(d === 30 ? 'A thirtieth day is added.' : 'Ramadan ends on the 29th day.') }
  const owed = gone.filter(d => d < today && map.get(d)?.fast !== 'yes' && (excused(d) || map.get(d)?.fast === 'no')).length, pr = tally(list, prayers, excused, today)
  return <main className="ramadan plan">
    <header className="rtop"><Night day={n || 1} /><div><h1>{phase === 'now' ? `Day ${n}` : `Ramadan ${r.year}`}</h1>
      <p className="date">{phase === 'now' ? <>{n} Ramadan {r.year}<br />{fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</> : phase === 'before' ? <>{r.confirmed ? 'Begins' : 'Expected'} {fmt(r.start, { weekday: 'long', day: 'numeric', month: 'long' })}</> : <>{fmt(r.start, { day: 'numeric', month: 'long' })} to {fmt(r.end, { day: 'numeric', month: 'long', year: 'numeric' })}</>}</p>
      {phase === 'before' && <p>{daysBetween(today, r.start)} {daysBetween(today, r.start) === 1 ? 'day' : 'days'} to go. Use this page now to set your intentions. Daily tracking opens by itself on the first day.</p>}
      {phase === 'after' && <p>Kept in your archive. Everything here can still be read and corrected.</p>}
      <button className="ghost" onClick={() => editRamadan(r)}><P.PencilSimple /> Dates and goals</button></div></header>
    {ask && <section className="ask"><p><b>{phase === 'before' ? 'Has the moon been sighted?' : 'Did Ramadan begin as expected?'}</b> The Umm al-Qura calendar suggests {fmt(suggest(+r.year)?.start ?? r.start, { weekday: 'long', day: 'numeric', month: 'long' })}. Please go by Saudi Arabia’s announcement.</p><div><button className="solid" onClick={() => confirm(r.start)}>Yes, {fmt(r.start, { weekday: 'long', day: 'numeric', month: 'short' })}</button><button className="ghost" onClick={() => confirm(addDays(r.start, 1))}>It is {fmt(addDays(r.start, 1), { weekday: 'long', day: 'numeric', month: 'short' })}</button><button className="text" onClick={() => editRamadan(r)}>Another date</button></div></section>}
    {phase === 'now' && daysBetween(r.start, today) === 28 && <section className="ask"><p><b>Will there be a thirtieth day?</b> It depends on tonight’s moon sighting.</p><div><button className={r.days === 30 ? 'solid' : 'ghost'} onClick={() => length(30)}>30 days</button><button className={r.days === 29 ? 'solid' : 'ghost'} onClick={() => length(29)}>29 days, Eid tomorrow</button></div></section>}
    <div className="cards">
      <Box id="themonth" title="The month" span={12} tab={2}><div className="moons">{list.map((d, i) => { const x = map.get(d), p = prayers.get(d)?.done.length ?? 0, pg = q.on(d); return <button key={d} disabled={d > today} aria-pressed={d === date} className={d === today ? 'today' : ''} onClick={() => setSel(d)} aria-label={`Day ${i + 1}, ${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}${x?.fast === 'yes' ? ', fasted' : ''}, ${p} prayers, ${pg} pages`}><svg viewBox="-54 -54 108 108" aria-hidden="true"><Moon day={i + 1} /></svg><b>{i + 1}</b><small>{parse(d).getDate()} {fmt(d, { month: 'short' })}</small><span>{x?.fast === 'yes' && <i className="f" title="Fasted" />}{p === 5 && <i className="p" title="All five prayers" />}{x?.taraweeh && <i className="t" title="Taraweeh" />}{pg > 0 && <i className="q" title="Qur’an" />}</span></button> })}</div>
        <p className="foot key"><span><i className="f" /> Fasted</span><span><i className="p" /> Five prayers</span><span><i className="t" /> Taraweeh</span><span><i className="q" /> Qur’an</span></p></Box>
      {date && <><Box id="fast" title={date === today ? 'Fasting today' : `Fasting, day ${n}`} span={4}>
          {off && <p className="hint">This day is not counted.</p>}
          <div className="pick" role="group" aria-label="Fasting"><button aria-pressed={day?.fast === 'yes'} onClick={() => set({ fast: day?.fast === 'yes' ? undefined : 'yes' })}>{date === today ? 'I am fasting' : 'I fasted'}</button><button aria-pressed={day?.fast === 'no'} onClick={() => set({ fast: day?.fast === 'no' ? undefined : 'no' })}>Not fasting</button></div>
          <p className="foot"><span><b className="big">{fasted}</b>{fasted === 1 ? 'fast' : 'fasts'} kept</span></p>
          {r.row?.makeup && <p className="foot"><span><b className="big">{Math.max(0, owed - (r.row.madeUp ?? 0))}</b>to make up later</span><span className="step"><button className="icon" aria-label="Undo one made up" disabled={!r.row.madeUp} onClick={() => patch('ramadan', r.year, { madeUp: (r.row!.madeUp ?? 0) - 1 })}><P.Minus /></button><button className="text" disabled={(r.row.madeUp ?? 0) >= owed} onClick={() => patch('ramadan', r.year, { madeUp: (r.row!.madeUp ?? 0) + 1 })}>One made up</button></span></p>}</Box>
        <Box id="suhoor" title="Suhoor" span={4}><div className="pick" role="group" aria-label="Did I wake up for Suhoor?"><button aria-pressed={day?.suhoor === 'yes'} onClick={() => set({ suhoor: day?.suhoor === 'yes' ? undefined : 'yes' })}>I woke up</button><button aria-pressed={day?.suhoor === 'no'} onClick={() => set({ suhoor: day?.suhoor === 'no' ? undefined : 'no' })}>Slept through</button></div><textarea id="suhoor-note" aria-label="Suhoor notes" rows={2} placeholder="Notes, if you need them" value={day?.suhoorNote ?? ''} onChange={e => set({ suhoorNote: e.target.value })} /></Box>
        <Box id="taraweeh" title="Taraweeh" span={4}><div className="pick one"><button role="checkbox" aria-checked={!!day?.taraweeh} aria-pressed={!!day?.taraweeh} onClick={() => set({ taraweeh: !day?.taraweeh })}>{day?.taraweeh ? 'Prayed' : 'Mark as prayed'}</button></div><p className="foot"><span><b className="big">{tar}</b>{tar === 1 ? 'night' : 'nights'} so far</span></p></Box>
        <Box id="prayers" title="Prayers" span={6} tab={2}><Prayers today={date} /><p className="foot"><span>{pr.pct === null ? 'Consistency appears after your first prayer' : `${pr.pct}% this Ramadan`}</span></p></Box></>}
      <Box id="quran" title="Qur’an this Ramadan" span={date ? 6 : 12} tab={2}><JuzBar pct={Math.min(1, read / aim)} /><div className="trio">{date && <p><b className="big">{q.on(date)}</b>{date === today ? 'today' : `on day ${n}`}</p>}<p><b className="big">{read}</b>this month</p><p><b className="big">{left}</b>to finish{r.khatm > 1 && ` ${r.khatm} times`}</p>{phase !== 'after' && <p><b className="big">{daily}</b>a day to reach it</p>}</div>{date && <p className="foot"><button className="solid" onClick={() => addPages(date)}><P.Plus /> Add pages</button></p>}</Box>
      <Items year={r.year} kind="goal" title="My Ramadan goals" empty="What would you like this month to hold?" />
      <Items year={r.year} kind="learning" title="Islamic learning" empty="A book, a tafsir, a lecture, a duʿa to learn." />
      <Items year={r.year} kind="reminder" title="Important reminders" empty="Zakat, charity, Eid plans." />
      {date && <Box id="reflect" title={`Reflection, day ${n}`} span={12} tab={2}><textarea id="reflection" className="ruled" aria-label="Reflection" rows={5} placeholder="Only if you feel like writing" value={day?.reflection ?? ''} onChange={e => set({ reflection: e.target.value })} /></Box>}
    </div></main>
}
function Items({ year, kind, title, empty }: { year: string; kind: RamadanItem['kind']; title: string; empty: string }) {
  const rows = useTable('ramadanItems').filter(i => i.year === year && i.kind === kind).sort((a, b) => a.order - b.order)
  return <Box id={'r-' + kind} title={title} span={4}><ul className="tasks">{rows.map(i => <li key={i.id} className={i.done ? 'done' : ''}><Check on={i.done} label={i.text} onClick={() => patch('ramadanItems', i.id, { done: !i.done })} /><button className="row" aria-label={`Edit ${i.text}`} onClick={() => editItem(year, kind, i)}><span>{i.text}</span></button></li>)}</ul>{!rows.length && <p className="empty">{empty}</p>}<p className="foot"><button className="text" onClick={() => editItem(year, kind)}><P.Plus /> Add</button></p></Box>
}
