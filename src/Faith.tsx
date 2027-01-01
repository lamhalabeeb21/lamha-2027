import { useState } from 'react'
import { addDays, daysBetween, fmt, key, parse, week, weekStart, useFollow } from './date'
import { put, setSettings, useSettings, useTable, type Folder } from './db'
import { PRAYERS } from './defaults'
import { covers, hijri, hijriText, SURAHS, tally, useExcused, useQuran, useRamadan } from './faith'
import { addPages, editFolder, editPeriod, editQuran, inkOn } from './forms'
import { JuzBar, Prayers } from './cards/rituals'
import { Box } from './Plan'
import { Foot } from './layout'
import * as P from './icons'
import { say } from './ui'

const Arcade = () => <svg className="arcade" viewBox="0 0 560 330" aria-hidden="true">
  <defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#E9B98E" /><stop offset="1" stopColor="#F8E6C4" /></linearGradient><clipPath id="arcs">{[30, 210, 390].map(x => <path key={x} d={`M${x} 330V170Q${x + 4} 96 ${x + 70} 46Q${x + 136} 96 ${x + 140} 170V330Z`} />)}</clipPath></defs>
  <g clipPath="url(#arcs)"><path fill="url(#dusk)" d="M0 0H560V330H0Z" /><circle cx="286" cy="150" r="36" fill="#FFF6DD" /><path d="M0 262Q90 214 190 250T380 236T560 256V330H0Z" fill="var(--mid)" /><path d="M0 296Q140 258 290 290T560 284V330H0Z" fill="#2c5f5b" />
    <path d="M70 300V214h14v86ZM72 214l5-26 5 26Z" fill="#244f4d" /><path d="M420 300v-34a30 30 0 0 1 60 0v34ZM449 236l1-16 1 16Z" fill="#244f4d" /></g>
  {[30, 210, 390].map(x => <path key={x} d={`M${x} 330V170Q${x + 4} 96 ${x + 70} 46Q${x + 136} 96 ${x + 140} 170V330`} fill="none" stroke="#E8D5A8" strokeWidth="5" />)}
  {[100, 460].map(x => <g key={x}><path d={`M${x} 52V108`} stroke="#E8D5A8" strokeWidth="2" /><path d={`M${x - 11} 116h22l5 22-9 14h-14l-9-14Z`} fill="#D2A84E" /><path d={`M${x - 5} 120h10l2 17-4 9h-6l-4-9Z`} fill="#FFF2CC" /><path d={`M${x - 7} 116l7-9 7 9Z`} fill="#B08D3E" /></g>)}
</svg>

/** A day as five petals, one for each prayer. */
export const Rosette = ({ done, rest }: { done: string[]; rest?: boolean }) => <svg viewBox="-20 -20 40 40" aria-hidden="true">{PRAYERS.map((n, i) => <path key={n} d="M0-3Q-9-10 0-19Q9-10 0-3Z" transform={`rotate(${i * 72})`} className={done.includes(n) ? 'on' : rest ? 'rest' : ''} />)}</svg>

export function FaithPage({ f, today }: { f: Folder; today: string }) {
  const s = useSettings(), rows = useTable('prayers'), map = new Map(rows.map(p => [p.id, p])), excused = useExcused(), shift = s.hijri ?? 0
  const [date, setDate] = useFollow(today), [month, setMonth] = useFollow(today.slice(0, 7) + '-01')
  const ram = useRamadan(today), ink = inkOn(f.deep)
  const mdays = Array.from({ length: new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate() }, (_, i) => addDays(month, i)), lead = daysBetween(weekStart(month, s.firstDay), month)
  const go = (n: number) => { const d = parse(month); d.setMonth(d.getMonth() + n); setMonth(key(d)) }
  const wk = week(date, s.firstDay), w = tally(wk, map, excused, today), m = tally(mdays, map, excused, today)
  const each = PRAYERS.map(n => { const days = mdays.filter(d => d <= today && (map.get(d)?.done.includes(n) || (d !== today && !excused(d) && rows.some(r => r.done.length && r.id <= d)))); return [n, days.filter(d => map.get(d)?.done.includes(n)).length, days.length] as const })
  return <main className="folder faith plan" style={{ '--deep': f.deep, '--mid': f.mid, '--pale': f.pale, '--accent': f.deep, '--on-accent': ink } as any}>
    <header style={{ background: f.deep, color: ink }}><Arcade /><h1>{f.name}</h1><p className="date">{hijriText(today, shift) || fmt(today, { day: 'numeric', month: 'long', year: 'numeric' })}</p><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></header>
    <div className="cards">
      <Box id="prayers" title={date === today ? 'Today’s prayers' : fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })} span={7} tab={2}>
        <div className="mover"><button className="icon" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><P.CaretLeft /></button>{date !== today && <button className="text" onClick={() => setDate(today)}>Today</button>}<button className="icon" aria-label="Next day" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><P.CaretRight /></button></div>
        <Prayers today={date} />{excused(date) && <p className="foot"><span>This day is not counted. Anything you mark is still kept.</span></p>}</Box>
      <Box id="steady" title="Consistency" span={5} tab={2}>
        <div className="pair"><p><b className="big">{w.pct === null ? '–' : w.pct + '%'}</b>{wk.includes(today) ? 'this week' : 'that week'}</p><p><b className="big">{m.pct === null ? '–' : m.pct + '%'}</b>{fmt(month, { month: 'long' })}</p></div>
        <ul className="bars">{each.map(([n, a, b]) => <li key={n}><span>{n}</span><i><u style={{ width: b ? a / b * 100 + '%' : 0 }} /></i><small>{b ? `${a} of ${b}` : '–'}</small></li>)}</ul></Box>
      <Box id="petals" title="Prayer history" span={7} tab={2}>
        <div className="month"><button className="icon" aria-label="Previous month" onClick={() => go(-1)}><P.CaretLeft /></button><strong>{fmt(month, { month: 'long', year: 'numeric' })}</strong><button className="icon" aria-label="Next month" disabled={month.slice(0, 7) >= today.slice(0, 7)} onClick={() => go(1)}><P.CaretRight /></button></div>
        <div className="garden">{week(today, s.firstDay).map(d => <span key={d}>{fmt(d, { weekday: 'short' }).slice(0, 2)}</span>)}{Array.from({ length: lead }, (_, i) => <span key={'x' + i} />)}{mdays.map(d => { const n = map.get(d)?.done ?? [], rest = excused(d); return <button key={d} disabled={d > today} aria-pressed={d === date} className={d === today ? 'today' : ''} onClick={() => { setDate(d); document.querySelector('.card.prayers')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }} aria-label={`${fmt(d, { day: 'numeric', month: 'long' })}, ${rest && n.length < 5 ? 'not counted' : `${n.length} of 5`}`}><Rosette done={n} rest={rest} /><small>{parse(d).getDate()}</small></button> })}</div>
        <p className="foot"><span>Each petal is one prayer. Press a day to open it.</span></p></Box>
      <Mine today={today} />
      <QuranCard today={today} />
      <History today={today} />
      <section className="card ramcard" style={{ '--span': 12, '--tab': 2 } as any}><div className="in"><h2>Ramadan{(ram.now ?? ram.next) && ` ${(ram.now ?? ram.next)!.year}`}</h2>
        {ram.now ? <p>It is day {daysBetween(ram.now.start, today) + 1}.</p> : ram.next ? <p>{ram.next.confirmed ? 'Begins' : 'Expected'} on {fmt(ram.next.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, in {daysBetween(today, ram.next.start)} {daysBetween(today, ram.next.start) === 1 ? 'day' : 'days'}. {!ram.next.confirmed && 'You can confirm it once Saudi Arabia announces the moon sighting.'}</p> : <p>This browser cannot work out the date. Open the page to enter it yourself.</p>}
        <p className="foot"><button className="solid" onClick={() => { location.hash = 'ramadan' }}>{ram.now ? 'Open today' : 'Prepare for it'}</button>{ram.past.length > 0 && <span className="old">{ram.past.map(r => <button key={r.year} className="text" onClick={() => { location.hash = 'ramadan-' + r.year }}>Ramadan {r.year}</button>)}</span>}</p></div>
        <svg viewBox="0 0 200 150" aria-hidden="true"><path d="M120 24a50 50 0 1 0 42 82a42 42 0 1 1-42-82Z" fill="#E2B85C" />{[[40, 30], [170, 30], [60, 110], [186, 70]].map(([x, y]) => <path key={x} d={`M${x} ${y - 8}l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z`} fill="#F3DDA4" />)}</svg></section>
      {hijri(today) && <p className="tip hij"><label htmlFor="hij">If the Hijri date above differs from Saudi Arabia’s announced date, adjust it</label> <select id="hij" value={shift} onChange={e => setSettings({ hijri: +e.target.value })}>{[-2, -1, 0, 1, 2].map(n => <option key={n} value={n}>{n === 0 ? 'No change' : `${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? 'day' : 'days'}`}</option>)}</select></p>}
    </div><Foot own={f.id} /></main>
}

/** Private. Dates stay hidden until she asks to see them, every time. */
function Mine({ today }: { today: string }) {
  const rows = [...useTable('periods')].sort((a, b) => b.start.localeCompare(a.start)), open = rows.find(p => !p.end && covers(p, today, today)), [show, setShow] = useState(false)
  return <Box id="mine" title="Just for me" span={5} tab={2}>
    {open ? <><p>Prayers are resting. These days are not counted and never show as missed.</p><button className="solid" onClick={() => editPeriod(open, true)}>It has ended</button></>
      : <><p>Days you record here are left out of your prayer consistency. Nothing is predicted, and your homepage never mentions it.</p><button className="solid" onClick={() => editPeriod()}>I’m on my period.</button></>}
    {rows.length > 0 && <><button className="text" aria-expanded={show} onClick={() => setShow(!show)}>{show ? <P.EyeSlash /> : <P.Eye />} {show ? 'Hide my dates' : 'Show my dates'}</button>
      {show && <ul className="tasks">{rows.map(p => <li key={p.id}><button className="row" onClick={() => editPeriod(p)}><span>{fmt(p.start, { day: 'numeric', month: 'short', year: 'numeric' })} {p.end ? `to ${fmt(p.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'onwards'}</span><small>{p.end ? `${daysBetween(p.start, p.end) + 1} days` : 'No end date yet'}</small></button></li>)}</ul>}</>}
  </Box>
}

function QuranCard({ today }: { today: string }) {
  const { q, read, left, pct, on } = useQuran(), n = on(today)
  const need = q.by && q.by >= today ? Math.ceil(left / (daysBetween(today, q.by) + 1)) : 0
  return <Box id="quran" title="Qur’an" span={7} tab={2}>
    <p className="where">{q.surah ? `Surah ${SURAHS[+q.surah - 1]}` : 'Choose your Surah'}{q.juz && <span>Juz {q.juz}</span>}</p>
    <JuzBar pct={read / q.total} />
    <div className="trio"><p><b className="big">{pct}%</b>of the way</p><p><b className="big">{read}</b>pages read</p><p><b className="big">{left}</b>pages to go</p><p><b className="big">{n}<small> of {q.goal}</small></b>today</p></div>
    {need > 0 && left > 0 && <p className="hint">{need} {need === 1 ? 'page' : 'pages'} a day will finish it by {fmt(q.by!, { day: 'numeric', month: 'long' })}.</p>}
    {left === 0 && <p className="hint">You have completed the whole Qur’an, alhamdulillah. <button className="text" onClick={() => { put('quran', { ...q, round: q.round + 1, surah: '', juz: '' }); say('A new reading has begun. Your history is kept.', () => put('quran', q)) }}>Begin again</button></p>}
    <p className="foot"><button className="solid" onClick={() => addPages(today)}><P.Plus /> Add pages</button><button className="text" onClick={editQuran}><P.PencilSimple /> Goal, Surah and page count</button></p>
  </Box>
}
function History({ today }: { today: string }) {
  const { q, all, on } = useQuran(), [more, setMore] = useState(false), days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)), top = Math.max(q.goal, ...days.map(on)), rows = [...all].sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  return <Box id="qhist" title="Reading history" span={5} tab={2}>
    <div className="cols" role="img" aria-label={`Pages read in the last 14 days: ${days.map(on).join(', ')}`}>{days.map(d => <i key={d} title={`${fmt(d, { day: 'numeric', month: 'short' })}: ${on(d)} pages`}><u style={{ height: on(d) / top * 100 + '%' }} /><small>{parse(d).getDate()}</small></i>)}</div>
    <ul className="tasks">{rows.slice(0, more ? 200 : 2).map(r => <li key={r.id}><button className="row" onClick={() => addPages(r.date, r)}><span>{r.pages} {r.pages === 1 ? 'page' : 'pages'}</span><small>{[fmt(r.date, { weekday: 'short', day: 'numeric', month: 'short' }), r.surah && SURAHS[+r.surah - 1], r.juz && 'Juz ' + r.juz].filter(Boolean).join(', ')}</small></button></li>)}</ul>
    {!rows.length && <p className="empty">Your readings will gather here.</p>}{rows.length > 2 && <p className="foot"><button className="text" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `See all ${rows.length}`}</button></p>}
  </Box>
}
