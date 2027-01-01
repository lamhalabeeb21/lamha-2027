import { useState } from 'react'
import { addDays, fmt, key, parse, week } from '../date'
import { get, put, remove, setSettings, uid, useSettings, useTable, type Habit } from '../db'
import { nextOrder, PRAYERS } from '../defaults'
import { useExcused, useQuran, SURAHS } from '../faith'
import { addPages, editHabit, editPhoto, inkOn } from '../forms'
import { PRINTS } from '../art'
import * as P from '../icons'
import { Check, readImage, say, Upload, useBlob } from '../ui'

const SKIES = [['#6C7FA6', '#F2C3AE'], ['#7FB2CC', '#E6F0E4'], ['#9DB9BD', '#F5DC9E'], ['#8C4A63', '#F3A56E'], ['#1B2544', '#4C527C']]
const ORBS = [[50, 82, 11], [50, 34, 11], [70, 56, 12], [50, 90, 15], [56, 42, 12]]
export function Prayers({ today }: { today: string }) {
  const done = useTable('prayers').find(x => x.id === today)?.done ?? []
  const toggle = (n: string) => { const d = get('prayers', today)?.done ?? []; put('prayers', { id: today, done: d.includes(n) ? d.filter(x => x !== n) : [...d, n] }) }
  return <div className="arches">{PRAYERS.map((n, i) => { const on = done.includes(n), [x, y, r] = ORBS[i]
    return <button key={n} role="checkbox" aria-checked={on} onClick={() => toggle(n)}>
      <svg viewBox="0 0 100 130" aria-hidden="true"><defs><linearGradient id={'s' + i} x1="0" y1="0" x2="0" y2="1"><stop stopColor={SKIES[i][0]} /><stop offset="1" stopColor={SKIES[i][1]} /></linearGradient><clipPath id={'c' + i}><path d="M8 126V58Q10 30 50 6Q90 30 92 58V126Z" /></clipPath></defs>
        <g clipPath={`url(#c${i})`}><path className="sky" d="M0 0H100V130H0Z" fill={`url(#s${i})`} /><circle className="sky" cx={x} cy={y} r={r} fill="#FFF3D2" />{i === 4 && <circle className="sky" cx={x + 6} cy={y - 4} r="11" fill="#252F52" />}<path className="sky" d="M0 104Q30 88 56 102T100 98V130H0Z" fill={i === 4 ? '#131B33' : '#00000030'} /></g>
        <path d="M8 126V58Q10 30 50 6Q90 30 92 58V126Z" fill="none" stroke="var(--line-strong)" strokeWidth="2.5" /></svg>
      <i>{on && <P.Check weight="bold" />}</i><span>{n}</span></button> })}
  </div>
}

/** Habits that tick themselves from what is logged elsewhere. */
function useAuto() {
  const { on } = useQuran(), st = new Set(useTable('studies').map(x => x.date)), bk = new Set(useTable('bookLogs').map(x => x.date))
  return (h: Habit, d: string) => (/qur.?an/i.test(h.name) && on(d) > 0) || (/^study/i.test(h.name.trim()) && st.has(d)) || (/^read(ing)?( books?)?$/i.test(h.name.trim()) && bk.has(d))
}
/** Compact Qur'an progress. The homepage also uses it on days when the prayer card rests. */
export function QuranMini({ today }: { today: string }) {
  const { q, read, left, pct, on } = useQuran()
  return <div className="qmini"><p><b className="big">{pct}%</b> {q.surah ? SURAHS[+q.surah - 1] : 'of the Qur’an'}{q.juz && `, Juz ${q.juz}`}</p><JuzBar pct={read / q.total} /><p className="foot"><span>{read} pages read, {left} to go. {on(today)} of {q.goal} today</span><button className="text" onClick={() => addPages(today)}><P.Plus /> Pages</button></p></div>
}
/** Thirty segments, one for each Juz. */
export const JuzBar = ({ pct }: { pct: number }) => <div className="juz" role="progressbar" aria-label="Qur’an progress" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>{Array.from({ length: 30 }, (_, i) => <i key={i}><u style={{ width: Math.max(0, Math.min(1, pct * 30 - i)) * 100 + '%' }} /></i>)}</div>
/** Prayers, or quietly the Qur'an card on a day that is not counted. */
export const PrayerCard = ({ today }: { today: string }) => useExcused()(today) ? <QuranMini today={today} /> : <Prayers today={today} />

export function WaterCard({ today }: { today: string }) {
  const { waterTarget: goal } = useSettings(), n = useTable('water').find(x => x.id === today)?.glasses ?? 0
  const set = (v: number) => put('water', { id: today, glasses: Math.max(0, Math.min(30, v)) })
  return <div className="water">
    <div className="glasses">{Array.from({ length: Math.max(goal, n) }, (_, i) => <button key={i} aria-label={`Set to ${i + 1} glasses`} aria-pressed={i < n} onClick={() => set(i + 1 === n ? i : i + 1)}><svg viewBox="0 0 40 52"><path className="fill" d="M7 16Q14 12 20 16T33 16L30 47H10Z" /><path d="M4 4H36L31 49H9Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg></button>)}</div>
    <p className="foot"><span><b className="big">{n}</b> of {goal} glasses</span><span className="step"><button className="icon" aria-label="Remove a glass" disabled={!n} onClick={() => set(n - 1)}><P.Minus /></button><button className="solid" onClick={() => set(n + 1)}><P.Plus /> Glass</button></span></p>
    <label className="goal" htmlFor="water-goal">Daily target <select id="water-goal" value={goal} onChange={e => setSettings({ waterTarget: +e.target.value })}>{Array.from({ length: 15 }, (_, i) => <option key={i}>{i + 2}</option>)}</select></label>
  </div>
}

/** One day's habits as a plain checklist. */
export function HabitDay({ today }: { today: string }) {
  const habits = [...useTable('habits')].sort((a, b) => a.order - b.order), logs = new Set(useTable('habitLogs').map(l => l.id)), n = useTable('prayers').find(p => p.id === today)?.done.length ?? 0, logged = useAuto(), off = useExcused()(today)
  const auto = (h: Habit) => logged(h, today), has = (h: Habit) => h.kind === 'prayers' ? n === 5 : auto(h) || logs.has(`${h.id}_${today}`), shown = habits.filter(h => !(off && h.kind === 'prayers'))
  return <><ul className="tasks">{shown.map(h => <li key={h.id}>{h.kind === 'prayers' ? <><span className="check" aria-hidden="true" aria-checked={n === 5}><i>{n === 5 && <P.Check weight="bold" />}</i></span><span className="row"><span>{h.name}</span><small>{n} of 5, from your prayers</small></span></>
    : <Check on={has(h)} label={h.name} onClick={() => { const id = `${h.id}_${today}`; if (auto(h)) { say('Ticked from what you logged on this day.'); return } has(h) ? remove('habitLogs', id) : put('habitLogs', { id, habit: h.id, date: today }) }}><span className="ht">{h.name}</span></Check>}</li>)}</ul>
    <p className="foot"><span>{shown.filter(has).length} of {shown.length} done</span></p></>
}

/** One place that knows whether a habit was done on a day, for the homepage and Personal Growth alike. */
export function useHabitLog(today: string) {
  const logs = useTable('habitLogs'), prayers = useTable('prayers'), excused = useExcused(), logged = useAuto()
  const set = new Set(logs.map(l => l.id)), full = new Map(prayers.map(p => [p.id, p.done.length]))
  // The prayers habit reads the prayer tracker, so nothing is ticked twice.
  const has = (h: Habit, d: string) => h.kind === 'prayers' ? full.get(d) === 5 : set.has(`${h.id}_${d}`) || logged(h, d)
  const skip = (h: Habit, d: string) => h.kind === 'prayers' && !has(h, d) && excused(d)
  const toggle = (h: Habit, d: string) => { const id = `${h.id}_${d}`; set.has(id) ? remove('habitLogs', id) : put('habitLogs', { id, habit: h.id, date: d }) }
  const run = (h: Habit) => { let n = 0, d = has(h, today) ? today : addDays(today, -1); while (has(h, d) || skip(h, d)) { if (has(h, d)) n++; d = addDays(d, -1) } return n }
  return { has, skip, run, toggle, logged, excused, full }
}
export const habitTone = (h: Habit) => h.color ? { '--accent': h.color, '--on-accent': inkOn(h.color) } as any : undefined

export function Habits({ today }: { today: string }) {
  const { firstDay } = useSettings(), habits = [...useTable('habits')].sort((a, b) => a.order - b.order)
  const [view, setView] = useState<'week' | 'month'>('week'), [at, setAt] = useState(0)
  const { has, skip, run, toggle, logged, excused, full } = useHabitLog(today)
  const pct = (days: string[]) => { const p = days.filter(d => d <= today), t = p.reduce((s, d) => s + habits.filter(h => !skip(h, d)).length, 0); return t ? Math.round(p.reduce((s, d) => s + habits.filter(h => has(h, d)).length, 0) / t * 100) : 0 }
  const anchor = parse(today); if (view === 'month') { anchor.setDate(1); anchor.setMonth(anchor.getMonth() + at) } else anchor.setDate(anchor.getDate() + at * 7)
  const days = week(key(anchor), firstDay)
  const mdays = Array.from({ length: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate() }, (_, i) => key(new Date(anchor.getFullYear(), anchor.getMonth(), i + 1)))
  const shown = view === 'week' ? days : mdays
  return <>
    <div className="bar"><div className="seg" role="group" aria-label="Habit view">{(['week', 'month'] as const).map(v => <button key={v} aria-pressed={view === v} onClick={() => { setView(v); setAt(0) }}>{v === 'week' ? 'Week' : 'Month'}</button>)}</div>
      <div className="month"><button className="icon" aria-label={`Previous ${view}`} onClick={() => setAt(at - 1)}><P.CaretLeft /></button><strong>{view === 'month' ? fmt(mdays[0], { month: 'long', year: 'numeric' }) : at === 0 ? 'This week' : `${fmt(days[0], { day: 'numeric', month: 'short' })} to ${fmt(days[6], { day: 'numeric', month: 'short' })}`}</strong><button className="icon" aria-label={`Next ${view}`} disabled={at >= 0} onClick={() => setAt(at + 1)}><P.CaretRight /></button></div></div>
    {view === 'week' ? <div className="habits"><div className="head"><span />{days.map(d => <span key={d} className={d === today ? 'on' : ''}>{fmt(d, { weekday: 'short' }).slice(0, 2)}<b>{parse(d).getDate()}</b></span>)}</div>
      {habits.map(h => { const r = run(h); return <div className="h" key={h.id} style={habitTone(h)}><button className="row" onClick={() => editHabit(h)} aria-label={`Edit ${h.name}`}><span>{h.name}</span><small>{h.kind === 'prayers' && !excused(today) ? `${full.get(today) ?? 0} of 5 today, from your prayer tracker` : r > 1 && +(h.times ?? 7) === 7 ? `${r} days in a row` : `${days.filter(d => has(h, d)).length} of ${h.times ?? 7} days this week`}</small></button>
        {days.map(d => <button key={d} className="dot" role="checkbox" aria-checked={has(h, d)} disabled={d > today || h.kind === 'prayers' || logged(h, d)} aria-label={`${h.name}, ${fmt(d, { weekday: 'long' })}`} onClick={() => toggle(h, d)}><i>{has(h, d) && <P.Check weight="bold" />}</i></button>)}</div> })}</div>
      : <div className="heat">{habits.map(h => <div key={h.id} style={habitTone(h)}><span>{h.name}</span><div>{mdays.map(d => <i key={d} className={has(h, d) ? 'on' : d > today ? 'later' : ''} title={fmt(d, { day: 'numeric', month: 'long' }) + (has(h, d) ? ', done' : '')} />)}</div><b>{mdays.filter(d => has(h, d)).length} days</b></div>)}</div>}
    <p className="foot stats"><span><b className="big">{pct([today])}%</b> today</span><span><b className="big">{pct(shown)}%</b> {at === 0 ? `this ${view}` : `that ${view}`}</span>{view === 'week' && <span><b className="big">{pct(Array.from({ length: parse(today).getDate() }, (_, i) => addDays(today, -i)))}%</b> this month</span>}<button className="text" onClick={() => editHabit()}><P.Plus /> Habit</button></p>
  </>
}

function Pic({ b, alt }: { b: Blob; alt: string }) { return <img src={useBlob(b)} alt={alt} /> }
export function Collage() {
  const photos = [...useTable('photos')].sort((a, b) => b.order - a.order)
  const add = async (fs: File[]) => { for (const f of fs) { const image = await readImage(f); if (image) put('photos', { id: uid(), image, caption: '', order: nextOrder(photos) + fs.indexOf(f) }) } }
  const [all, setAll] = useState(false), shown = all ? photos : photos.slice(0, 3)
  return <><div className={'pins n' + Math.min(3, photos.length || 3) + (all ? ' all' : '')}>{photos.length ? shown.map(p => <button key={p.id} onClick={() => editPhoto(p)} aria-label={p.caption || 'Edit photograph'}><Pic b={p.image} alt={p.caption} />{p.caption && <span>{p.caption}</span>}</button>)
    : PRINTS.map((x, i) => <div key={i} className="print">{x}</div>)}</div>
    <p className="foot"><Upload multiple onFiles={add} label={<><P.ImageSquare /> {photos.length ? 'Add photographs' : 'Pin up my own photographs'}</>} />{photos.length > 3 && <button className="text" onClick={() => setAll(!all)}>{all ? 'Show three' : `See all ${photos.length}`}</button>}</p></>
}

export function Affirmation() {
  const { affirmation } = useSettings()
  return <textarea id="affirmation" className="affirm" aria-label="Daily affirmation" rows={1} maxLength={180} placeholder="Write an affirmation for today" value={affirmation} onChange={e => setSettings({ affirmation: e.target.value })} />
}
