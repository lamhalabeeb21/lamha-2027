import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { addDays, fmt, key, nice, parse, week, weekStart } from './date'
import { get, patch, put, useSettings, useTable } from './db'
import { Agenda, Priorities, Timetable, Todo } from './cards/planning'
import { Affirmation, HabitDay, PrayerCard, WaterCard } from './cards/rituals'
import { useExcused } from './faith'
import { firm, addTo, editBlock, editEvent, editMonthGoal, editTask, inkOn, KINDS } from './forms'
import { Foot, usePlace } from './layout'
import * as P from './icons'
import { Check } from './ui'

const to = (h: string) => { location.hash = h }
export function Box({ id, title, span, tab = 1, children, tall }: { id: string; title: string; span: number; tab?: number; children: ReactNode; tall?: boolean }) {
  const p = usePlace(id, title, span)
  return p && <section className={`card ${id}${tall ? ' tall' : ''}`} {...p} style={{ ...p.style, '--tab': tab } as CSSProperties} aria-labelledby={'b-' + id}><h2 id={'b-' + id}>{title}</h2><div className="in">{children}</div></section>
}

function Top({ title, sub, children, below }: { title: string; sub: ReactNode; children: ReactNode; below?: ReactNode }) {
  const { wall } = useSettings()
  return <header className="top" style={{ background: wall, color: inkOn(wall) }}><div className="t"><h1>{title}</h1><p className="date">{sub}</p></div><div className="ctl">{children}</div>{below}</header>
}
const Arrows = ({ what, back, next, home, atHome, homeLabel }: { what: string; back: () => void; next: () => void; home: () => void; atHome: boolean; homeLabel: string }) =>
  <div className="arrows"><button className="icon" aria-label={`Previous ${what}`} onClick={back}><P.CaretLeft /></button><button className="pill" disabled={atHome} onClick={home}>{homeLabel}</button><button className="icon" aria-label={`Next ${what}`} onClick={next}><P.CaretRight /></button></div>
const Views = ({ on, date }: { on: 'plan' | 'week'; date: string }) => <div className="seg" role="group" aria-label="View"><button aria-pressed={on === 'plan'} onClick={() => to('plan-' + date)}>Day</button><button aria-pressed={on === 'week'} onClick={() => to('week-' + date)}>Week</button></div>

export function DayPage({ today, date }: { today: string; date: string }) {
  const { firstDay } = useSettings(), tasks = useTable('tasks'), events = useTable('events').filter(e => e.date === date).sort((a, b) => (a.time || '').localeCompare(b.time || '')), future = date > today
  const resting = useExcused()(date)
  const next = addDays(date, 1), rel = date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : date === addDays(today, -1) ? 'Yesterday' : ''
  return <main className="plan">
    <Top title={fmt(date, { weekday: 'long' })} sub={<>{fmt(date, { day: 'numeric', month: 'long', year: 'numeric' })}{rel && `, ${rel.toLowerCase()}`}</>}
      below={<nav className="strip" aria-label="Days this week">{week(date, firstDay).map(d => { const t = tasks.filter(x => x.date === d), n = t.filter(x => x.done).length; return <button key={d} aria-current={d === date ? 'date' : undefined} className={d === today ? 'today' : ''} onClick={() => to('plan-' + d)} aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} of ${t.length} tasks done`}>{fmt(d, { weekday: 'short' })}<b>{parse(d).getDate()}</b><i><u style={{ width: t.length ? n / t.length * 100 + '%' : 0 }} /></i></button> })}</nav>}>
      <Views on="plan" date={date} /><Arrows what="day" back={() => to('plan-' + addDays(date, -1))} next={() => to('plan-' + next)} home={() => to('plan')} atHome={date === today} homeLabel="Today" /></Top>
    <div className="cards" key={date}>
      {events.length > 0 && <div className="onday">{events.map(e => <button key={e.id} className={e.kind} onClick={() => editEvent(date, e)}><b>{e.title}</b> {[KINDS[e.kind], e.time && nice(e.time)].filter(Boolean).join(', ')}</button>)}</div>}
      <Box id="priorities" title="Top three" span={7}><Priorities today={date} /></Box>
      <Box id="timetable" title="Timetable" span={5} tall><Timetable today={date} /></Box>
      <Box id="todo" title="To-do" span={7}><Todo today={date} /></Box>
      {!future && <><Box id="habits" title="Habits" span={5}><HabitDay today={date} /></Box><Box id="prayers" title={resting ? 'Qur’an' : 'Prayers'} span={7} tab={2}><PrayerCard today={date} /></Box></>}
      {!future && <Box id="water" title="Water" span={5}><WaterCard today={date} /></Box>}
      <Box id="tomorrow" title={date === today ? 'Tomorrow' : fmt(next, { weekday: 'long' })} span={future ? 5 : 7}><Todo today={next} id="next-task" /></Box>
      <Box id="notes" title="Planning notes" span={future ? 7 : 12} tab={2}><Notes date={date} /></Box>
      <Box id="affirmation" title="Affirmation" span={12} tab={2}><Affirmation /></Box>
    </div>
  <Foot /></main>
}
function Notes({ date }: { date: string }) {
  const n = useTable('notes').find(x => x.id === date)
  return <textarea id="plan-notes" aria-label="Planning notes" className="ruled" rows={5} placeholder="Anything to remember while you plan" value={n?.text ?? ''} onChange={e => put('notes', { id: date, text: e.target.value })} />
}

const TINTS = ['#F7E5DA', '#F6EBD3', '#E3ECE5', '#DEE9EE', '#E9E2EE', '#F3E0DF', '#EFEBD8']
export function WeekPage({ today, date }: { today: string; date: string }) {
  const { firstDay } = useSettings(), days = week(date, firstDay), tasks = useTable('tasks'), blocks = useTable('blocks'), events = useTable('events')
  const mine = tasks.filter(t => t.date >= days[0] && t.date <= days[6]), done = mine.filter(t => t.done).length
  const a = days[0], b = days[6], same = a.slice(0, 7) === b.slice(0, 7)
  return <main className="plan">
    <Top title={`${fmt(a, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} to ${fmt(b, { day: 'numeric', month: same ? 'long' : 'short' })}`} sub={mine.length ? `${done} of ${mine.length} tasks done` : 'A fresh week'}>
      <Views on="week" date={days.includes(today) ? today : days[0]} /><Arrows what="week" back={() => to('week-' + addDays(a, -7))} next={() => to('week-' + addDays(a, 7))} home={() => to('week')} atHome={days.includes(today)} homeLabel="This week" /></Top>
    <div className="week">{days.map((d, i) => {
      const ev = events.filter(e => e.date === d).sort((x, y) => (x.time || '').localeCompare(y.time || '')), bl = blocks.filter(x => x.date === d).sort((x, y) => x.start.localeCompare(y.start)), t = tasks.filter(x => x.date === d).sort((x, y) => +x.done - +y.done || x.order - y.order), due = tasks.filter(x => x.deadline === d && x.date !== d && !x.done)
      return <section key={d} className={d === today ? 'today' : ''} aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}>
        <header style={{ background: TINTS[i] }}><button onClick={() => to('plan-' + d)} title="Open this day"><b>{parse(d).getDate()}</b><span>{fmt(d, { weekday: 'long' })}</span></button><button className="icon" aria-label={`Add to ${fmt(d, { weekday: 'long' })}`} onClick={() => addTo(d)}><P.Plus /></button></header>
        {ev.map(e => <button key={e.id} className="ev" onClick={() => editEvent(d, e)}><b>{e.title}</b><small>{[KINDS[e.kind], e.time && nice(e.time)].filter(Boolean).join(', ')}</small></button>)}
        {due.map(x => <button key={x.id} className="ev" onClick={() => editTask(d, x)}><b>{x.title}</b><small>Task due</small></button>)}
        {bl.map(x => <button key={x.id} className="bl" style={{ background: firm(x.color), color: inkOn(x.color) }} onClick={() => editBlock(d, x)}><b>{x.title}</b><small>{nice(x.start)} to {nice(x.end)}</small></button>)}
        {t.map(x => <div key={x.id} className={'tk' + (x.done ? ' done' : '')}><Check on={x.done} label={x.title} onClick={() => patch('tasks', x.id, { done: !x.done })} /><button className="row" aria-label={`Edit ${x.title}`} onClick={() => editTask(d, x)}><span>{x.title}</span></button></div>)}
        {!ev.length && !bl.length && !t.length && !due.length && <p className="empty">Free</p>}
      </section> })}</div>
  </main>
}

const SEASON = ['#DEE9EE', '#F3E0DF', '#E3ECE5', '#F7E5DA', '#EAF0DC', '#F6EBD3', '#FBE9C4', '#F6DFCB', '#EFE3CF', '#F1D9CD', '#E6DDE6', '#DBE4E2']
export function CalendarPage({ today, date }: { today: string; date?: string }) {
  const s = useSettings(), events = useTable('events'), tasks = useTable('tasks'), goals = useTable('monthGoals')
  // A bare #calendar is the whole year; a dated one is that month.
  const start = today.slice(0, 4) === '2026' ? '2027' : today.slice(0, 4)
  const [year, setYear] = useState(date?.slice(0, 4) ?? start)
  useEffect(() => { if (date) setYear(date.slice(0, 4)) }, [date])
  const marks = events.filter(e => e.milestone), has = new Set([...events.map(e => e.date), ...tasks.filter(t => t.deadline && !t.done).map(t => t.deadline!)])
  const cells = (m: string) => { const a = weekStart(m, s.firstDay); return Array.from({ length: 42 }, (_, i) => addDays(a, i)).filter((_, i, x) => x[i - i % 7].slice(0, 7) <= m.slice(0, 7)) }
  const Views = <div className="seg" role="group" aria-label="View"><button aria-pressed={!date} onClick={() => to('calendar')}>Year</button><button aria-pressed={!!date} onClick={() => to('calendar-' + (today.slice(0, 4) === year ? today : year + '-01-01'))}>Month</button></div>
  if (!date) {
    const list = marks.filter(e => e.date.slice(0, 4) === year).sort((a, b) => a.date.localeCompare(b.date))
    return <main className="plan"><Top title={year} sub={list.length ? `${list.length} ${list.length === 1 ? 'milestone' : 'milestones'} this year` : 'Your year at a glance'}>{Views}<Arrows what="year" back={() => setYear(String(+year - 1))} next={() => setYear(String(+year + 1))} home={() => setYear(start)} atHome={year === start} homeLabel="This year" /></Top>
      <div className="year">{Array.from({ length: 12 }, (_, i) => { const m = `${year}-${String(i + 1).padStart(2, '0')}-01`, g = goals.filter(x => x.month === m.slice(0, 7)), ms = list.filter(e => e.date.slice(0, 7) === m.slice(0, 7))
        return <section key={m} style={{ background: SEASON[i] }}><button className="mname" onClick={() => to('calendar-' + (today.slice(0, 7) === m.slice(0, 7) ? today : m))}><h2>{fmt(m, { month: 'long' })}</h2>{g.length > 0 && <small>{g.filter(x => x.done).length} of {g.length} goals</small>}</button>
          <div className="mini" aria-hidden="true">{cells(m).slice(0, 7).map(d => <span key={d}>{fmt(d, { weekday: 'narrow' })}</span>)}</div>
          <div className="mini">{cells(m).map(d => d.slice(0, 7) !== m.slice(0, 7) ? <span key={d} /> : <button key={d} className={(d === today ? 'today ' : '') + (marks.some(e => e.date === d) ? 'mark ' : '') + (has.has(d) ? 'has' : '')} aria-label={fmt(d, { day: 'numeric', month: 'long' }) + (has.has(d) ? ', has dates' : '')} onClick={() => to('calendar-' + d)}>{parse(d).getDate()}</button>)}</div>
          {ms.map(e => <button key={e.id} className="ms" onClick={() => editEvent(e.date, e)}><P.Flag weight="fill" /><span>{parse(e.date).getDate()} {e.title}</span></button>)}</section> })}</div>
      <p className="tip">To add a milestone, open any date, add to it, and tick “An important milestone for my year”. <button className="text" onClick={() => editEvent(today.slice(0, 4) === year ? today : year + '-01-01')}><P.Plus /> Add a date</button></p></main>
  }
  const m = date.slice(0, 7), first = m + '-01', move = (n: number) => { const d = parse(first); d.setMonth(d.getMonth() + n); const k = key(d); to('calendar-' + (k.slice(0, 7) === today.slice(0, 7) ? today : k)) }
  const mine = goals.filter(g => g.month === m).sort((a, b) => a.order - b.order), mt = tasks.filter(t => t.date.slice(0, 7) === m), left = mt.filter(t => !t.done).sort((a, b) => a.date.localeCompare(b.date)), pct = mt.length ? Math.round((mt.length - left.length) / mt.length * 100) : 0
  const soon = events.filter(e => e.date.slice(0, 7) === m && e.date >= (today > first ? today : first)).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 7)
  return <main className="plan"><Top title={fmt(first, { month: 'long' })} sub={m.slice(0, 4)}>{Views}<Arrows what="month" back={() => move(-1)} next={() => move(1)} home={() => to('calendar-' + today)} atHome={m === today.slice(0, 7)} homeLabel="This month" /></Top>
    <div className="big-month"><div className="dows">{cells(first).slice(0, 7).map(d => <span key={d}>{fmt(d, { weekday: 'short' })}</span>)}</div>
      <div className="days">{cells(first).map(d => { const ev = events.filter(e => e.date === d).sort((a, b) => (a.time || '').localeCompare(b.time || '')), t = tasks.filter(x => x.deadline === d && !x.done), n = tasks.filter(x => x.date === d && !x.done).length, rows = [...ev.map(e => [e.id, e.title, e.kind + (e.milestone ? ' mark' : '')]), ...t.map(x => [x.id, x.title, 'deadline'])]
        return <button key={d} className={(d.slice(0, 7) !== m ? 'out ' : '') + (d === today ? 'today' : '')} aria-pressed={d === date} onClick={() => to('calendar-' + d)} aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${rows.length} dates, ${n} tasks`}><b>{parse(d).getDate()}</b>{rows.slice(0, 3).map(r => <span key={r[0]} className={r[2]}>{r[1]}</span>)}{rows.length > 3 && <small>{rows.length - 3} more</small>}{n > 0 && <small className="n">{n} {n === 1 ? 'task' : 'tasks'}</small>}</button> })}</div></div>
    <div className="cards">
      <Box id="chosen" title={date === today ? 'Today' : fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })} span={4}><Agenda date={date} today={today} full /><p className="foot"><button className="text" onClick={() => to('plan-' + date)}>Open daily plan <P.ArrowRight /></button></p></Box>
      <Box id="goals" title={`Goals for ${fmt(first, { month: 'long' })}`} span={4}><ul className="tasks">{mine.map(g => <li key={g.id} className={g.done ? 'done' : ''}><Check on={g.done} label={g.title} onClick={() => patch('monthGoals', g.id, { done: !get('monthGoals', g.id)!.done })} /><button className="row" aria-label={`Edit ${g.title}`} onClick={() => editMonthGoal(m, g)}><span>{g.title}</span></button></li>)}</ul>{!mine.length && <p className="empty">What would make this a good month?</p>}<p className="foot"><button className="text" onClick={() => editMonthGoal(m)}><P.Plus /> Goal</button></p></Box>
      <Box id="mtasks" title="Tasks this month" span={4}>{mt.length ? <><p><b className="big">{pct}%</b> {mt.length - left.length} of {mt.length} done</p><div className="prog"><i style={{ width: pct + '%' }} /></div></> : <p className="empty">No tasks planned yet.</p>}<ul className="tasks">{left.slice(0, 6).map(t => <li key={t.id}><Check on={false} label={t.title} onClick={() => patch('tasks', t.id, { done: true })} /><button className="row" aria-label={`Edit ${t.title}`} onClick={() => editTask(t.date, t)}><span>{t.title}</span><small>{fmt(t.date, { weekday: 'short', day: 'numeric', month: 'short' })}</small></button></li>)}</ul>{left.length > 6 && <p className="foot"><span>and {left.length - 6} more</span></p>}</Box>
      {soon.length > 0 && <Box id="upcoming" title="Still to come this month" span={12} tab={2}><ul className="soon wide">{soon.map(e => <li key={e.id}><button onClick={() => editEvent(e.date, e)}><time dateTime={e.date}><b>{parse(e.date).getDate()}</b>{fmt(e.date, { weekday: 'short' })}</time><span>{e.title}<small>{[KINDS[e.kind], e.time && nice(e.time)].filter(Boolean).join(', ')}</small></span></button></li>)}</ul></Box>}
    </div></main>
}
