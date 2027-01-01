import { Fragment, useState } from 'react'
import { addDays, fmt, key, parse, relative, weekStart, useFollow } from './date'
import { get, patch, put, uid, useSettings, useTable, type Folder, type Goal } from './db'
import { nextOrder } from './defaults'
import { editFolder, editHabit, editMonthGoal, inkOn } from './forms'
import { editGoal, editMilestone, setGoalStatus, swap } from './lifeForms'
import { tone } from './Academics'
import { Habits, habitTone, useHabitLog } from './cards/rituals'
import { GrowthArt, Sprig } from './folderArt'
import { Box } from './Plan'
import { Foot, Sec } from './layout'
import * as P from './icons'
import { Check } from './ui'

const STATUS = { active: 'In progress', paused: 'Paused', done: 'Completed' }
export function GrowthPage({ f, today }: { f: Folder; today: string }) {
  const ink = inkOn(f.deep), all = useTable('goals'), ms = useTable('milestones'), months = useTable('monthGoals')
  const [year, setYear] = useFollow(today.slice(0, 4)), [cat, setCat] = useState(''), [month, setMonth] = useFollow(today.slice(0, 7))
  const goals = all.filter(g => g.year === year).sort((a, b) => a.order - b.order), cats = [...new Set(goals.map(g => g.category).filter(Boolean))] as string[], shown = goals.filter(g => !cats.includes(cat) || g.category === cat)
  const mine = months.filter(g => g.month === month).sort((a, b) => a.order - b.order), step = (n: number) => { const d = parse(month + '-01'); d.setMonth(d.getMonth() + n); setMonth(key(d).slice(0, 7)) }
  return <main className="acad plan growth" style={tone(f)}>
    <header className="shead" style={{ background: f.deep, color: ink }}><GrowthArt /><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <Sec id="yearly" title="Yearly goals"><div className="gtop"><h2>Goals for {year}</h2><span><button className="icon" aria-label="Previous year" onClick={() => setYear(String(+year - 1))}><P.CaretLeft /></button><button className="icon" aria-label="Next year" onClick={() => setYear(String(+year + 1))}><P.CaretRight /></button></span><button className="solid" onClick={() => editGoal(year)}><P.Plus /> Goal</button></div>
      {cats.length > 1 && <div className="chips">{['', ...cats].map(c => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c || 'All'}</button>)}</div>}
      {shown.length ? <div className="garden-goals">{shown.map(g => <GoalCard key={g.id} g={g} today={today} ms={ms.filter(m => m.goal === g.id).sort((a, b) => a.order - b.order)} linked={months.filter(m => m.goal === g.id).sort((a, b) => a.month.localeCompare(b.month))} move={cats.includes(cat) ? undefined : by => swap('goals', goals, goals.indexOf(g), by)} first={goals[0] === g} last={goals.at(-1) === g} />)}</div>
        : <div className="plot"><Sprig v={6} /><div><p>Plant your first goal.</p><p>It grows as you tick off milestones, and flowers when it is complete.</p></div></div>}</Sec>
    <div className="cards">
      <Box id="g-month" title={fmt(month + '-01', { month: 'long', year: 'numeric' })} span={4} tab={2}><div className="mover"><button className="icon" aria-label="Previous month" onClick={() => step(-1)}><P.CaretLeft /></button><button className="icon" aria-label="Next month" onClick={() => step(1)}><P.CaretRight /></button></div>
        <ul className="tasks">{mine.map(g => { const y = all.find(x => x.id === g.goal); return <li key={g.id} className={g.done ? 'done' : ''}><Check on={g.done} label={g.title} onClick={() => patch('monthGoals', g.id, { done: !get('monthGoals', g.id)!.done })} /><button className="row" aria-label={`Edit ${g.title}`} onClick={() => editMonthGoal(month, g)}><span>{g.title}</span>{y && <small>For {y.title}</small>}</button></li> })}</ul>{!mine.length && <p className="empty">Small steps for this month.</p>}<p className="foot"><button className="text" onClick={() => editMonthGoal(month)}><P.Plus /> Monthly goal</button></p></Box>
      <Box id="habits" title="Habits" span={8} tab={2}><Habits today={today} /></Box>
      <HabitStory today={today} />
    </div><Foot own={f.id} /></main>
}

function GoalCard({ g, ms, linked, today, move, first, last }: { g: Goal; ms: import('./db').Milestone[]; linked: import('./db').MonthGoal[]; today: string; move?: (by: number) => void; first: boolean; last: boolean }) {
  const [text, set] = useState(''), done = g.status === 'done', v = done ? 100 : ms.length ? Math.round(ms.filter(m => m.done).length / ms.length * 100) : g.progress
  return <article className={'goalc ' + g.status}><div className="gh"><Sprig v={v} done={done} /><div><small>{[g.category, STATUS[g.status]].filter(Boolean).join(', ')}</small><h3>{g.title}</h3>{g.deadline && <p className="by">{done ? 'Deadline was' : 'By'} {fmt(g.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}<p><b className="big">{v}%</b></p></div></div>
    {g.description && <p className="desc">{g.description}</p>}
    {!ms.length && !done && <label className="range" htmlFor={'p' + g.id}>Progress <input id={'p' + g.id} type="range" min="0" max="100" step="5" value={g.progress} onChange={e => patch('goals', g.id, { progress: +e.target.value })} /></label>}
    <ul className="tasks">{ms.map(m => <li key={m.id} className={m.done ? 'done' : ''}><Check on={m.done} label={m.text} onClick={() => patch('milestones', m.id, { done: !m.done })} /><button className="row" aria-label={`Edit ${m.text}`} onClick={() => editMilestone(m)}><span>{m.text}</span></button></li>)}</ul>
    <form className="add" onSubmit={e => { e.preventDefault(); if (!text.trim()) return; put('milestones', { id: uid(), goal: g.id, text: text.trim(), done: false, order: nextOrder(ms) }); set('') }}><input id={'m' + g.id} aria-label={`New milestone for ${g.title}`} placeholder="Add a milestone" maxLength={200} value={text} onChange={e => set(e.target.value)} /><button className="icon" aria-label="Add milestone"><P.Plus /></button></form>
    {linked.length > 0 && <div className="links">{linked.map(m => <button key={m.id} className={m.done ? 'on' : ''} onClick={() => editMonthGoal(m.month, m)}>{m.done && <><P.Check weight="bold" /> </>}{fmt(m.month + '-01', { month: 'short' })}: {m.title}</button>)}</div>}
    <p className="foot"><button className="text" onClick={() => setGoalStatus(g, done ? 'active' : 'done')}>{done ? 'Open again' : 'Complete'}</button><span className="step">{!done && <button className="icon" aria-label={`Add a monthly goal for ${g.title}`} title="Add a monthly goal" onClick={() => editMonthGoal(today.slice(0, 4) === g.year ? today.slice(0, 7) : g.year + '-01', undefined, g.id)}><P.CalendarBlank /></button>}{move && <><button className="icon" aria-label={`Move ${g.title} earlier`} disabled={first} onClick={() => move(-1)}><P.ArrowLeft /></button><button className="icon" aria-label={`Move ${g.title} later`} disabled={last} onClick={() => move(1)}><P.ArrowRight /></button></>}<button className="icon" aria-label={`Edit ${g.title}`} onClick={() => editGoal(g.year, g)}><P.PencilSimple /></button></span></p>
  </article>
}

/** One habit at a time: the whole year, the last twelve weeks, and its best moments. */
function HabitStory({ today }: { today: string }) {
  const { firstDay } = useSettings(), habits = [...useTable('habits')].sort((a, b) => a.order - b.order), [id, setId] = useState(''), { has, skip, run, toggle, logged } = useHabitLog(today), i = Math.max(0, habits.findIndex(h => h.id === id)), h = habits[i]
  const [year, setYear] = useFollow(today.slice(0, 4)), [openM, setOpenM] = useState(-1)
  if (!h) return <Box id="g-story" title="Habit history" span={12} tab={2}><p className="empty">Your habits will tell their story here.</p><p className="foot"><button className="solid" onClick={() => editHabit()}><P.Plus /> Habit</button></p></Box>
  const rows = Array.from({ length: 12 }, (_, m) => Array.from({ length: new Date(+year, m + 1, 0).getDate() }, (_, d) => key(new Date(+year, m, d + 1)))), past = rows.flat().filter(d => d <= today)
  let best = 0, n = 0; for (const d of past) { if (has(h, d)) best = Math.max(best, ++n); else if (!skip(h, d)) n = 0 }
  const now = run(h), total = past.filter(d => has(h, d)).length, goal = +(h.times ?? 7), start = weekStart(today, firstDay), weeks = Array.from({ length: 12 }, (_, k) => addDays(start, (k - 11) * 7)).map(w => [w, Array.from({ length: 7 }, (_, d) => addDays(w, d)).filter(d => d <= today && has(h, d)).length] as const), met = weeks.filter(w => w[1] >= goal).length
  const auto = (d: string) => h.kind === 'prayers' || logged(h, d)
  return <Box id="g-story" title="Habit history" span={12} tab={2}><div style={habitTone(h)}>
    <div className="chips">{habits.map((x, k) => <button key={x.id} aria-pressed={k === i} onClick={() => setId(x.id)}>{x.name}</button>)}</div>
    <div className="story"><div><div className="trio"><p><b className="big">{total}</b>{total === 1 ? 'day' : 'days'} in {year}</p>{now > 1 && goal === 7 && <p><b className="big">{now}</b>days in a row</p>}{best > 1 && goal === 7 && <p><b className="big">{best}</b>longest run</p>}{met > 0 && goal < 7 && <p><b className="big">{met}</b>{met === 1 ? 'week' : 'weeks'} at your {goal}-day goal</p>}</div>
      <h3>Last twelve weeks</h3><div className="cols" role="img" aria-label={`Days done each week: ${weeks.map(w => w[1]).join(', ')}`}>{weeks.map(([w, c]) => <i key={w} title={`Week of ${fmt(w, { day: 'numeric', month: 'short' })}: ${c} ${c === 1 ? 'day' : 'days'}`}><em>{c || ''}</em><u style={{ height: c / 7 * 74 + '%' }} /><small>{fmt(w, { day: 'numeric' })}</small></i>)}</div>
      <p className="foot"><button className="text" onClick={() => editHabit(h)}><P.PencilSimple /> Edit habit</button><span className="step"><button className="icon" aria-label={`Move ${h.name} up the list`} disabled={i === 0} onClick={() => { setId(h.id); swap('habits', habits, i, -1) }}><P.ArrowUp /></button><button className="icon" aria-label={`Move ${h.name} down the list`} disabled={i === habits.length - 1} onClick={() => { setId(h.id); swap('habits', habits, i, 1) }}><P.ArrowDown /></button></span></p></div>
      <div><div className="month"><button className="icon" aria-label="Previous year of this habit" onClick={() => setYear(String(+year - 1))}><P.CaretLeft /></button><strong>{year}</strong><button className="icon" aria-label="Next year of this habit" disabled={year >= today.slice(0, 4)} onClick={() => setYear(String(+year + 1))}><P.CaretRight /></button></div>
        <div className="ydots">{rows.map((ds, m) => { const c = ds.filter(d => d <= today && has(h, d)).length; const shut = ds[0] > today, pad = (new Date(+year, m, 1).getDay() - firstDay + 7) % 7; return <Fragment key={m}><div><button className="mo" disabled={shut} aria-expanded={openM === m} aria-label={`${fmt(ds[0], { month: 'long' })}, ${c} ${c === 1 ? 'day' : 'days'}`} onClick={() => setOpenM(openM === m ? -1 : m)}>{fmt(ds[0], { month: 'short' })}</button><div>{ds.map(d => <button key={d} tabIndex={-1} disabled={d > today || auto(d)} className={has(h, d) && d <= today ? 'on' : ''} title={`${relative(d, today)}${has(h, d) ? ', done' : ''}`} aria-label={`${h.name}, ${fmt(d, { day: 'numeric', month: 'long' })}${has(h, d) ? ', done' : ''}`} onClick={() => toggle(h, d)} />)}</div><b>{c || ''}</b></div>{openM === m && <div className="mbig">{ds.slice(0, 7).map((_, k) => <small key={k}>{new Date(2027, 1, 7 + (firstDay + k) % 7).toLocaleDateString('en-GB', { weekday: 'narrow' })}</small>)}{ds.map((d, k) => <button key={d} style={k ? undefined : { gridColumnStart: pad + 1 }} role="checkbox" aria-checked={has(h, d) && d <= today} disabled={d > today || auto(d)} aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => toggle(h, d)}>{k + 1}</button>)}{ds.some(d => d <= today && auto(d)) && <p className="hint">Some days are ticked by what you logged elsewhere, so they change there.</p>}</div>}</Fragment> })}</div></div></div></div></Box>
}
