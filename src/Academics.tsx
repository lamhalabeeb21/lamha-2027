import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { addDays, daysBetween, fmt, nice, parse, relative, week } from './date'
import { patch, useSettings, useTable, put, type Chapter, type Ev, type Folder, type Subject } from './db'
import { addRevision, editChapter, editFolder, editFormula, editQuestion, editRevision, editStudy, editSubject, editTest, inkOn, merge, readable } from './forms'
import { SubjectArt } from './subjectArt'
import { Box } from './Plan'
import * as P from './icons'
import { Check } from './ui'

export const CHECKS = [['theory', 'Theory completed'], ['notes', 'Notes completed'], ['concepts', 'Important concepts understood'], ['questions', 'Questions practised'], ['exercises', 'Textbook exercises completed'], ['revision', 'Revision completed'], ['test', 'Test or self-assessment completed']] as const
const CLARITY = ['Poor', 'Average', 'Good', 'Excellent']
const tone = (s: { deep: string; mid: string; pale: string }) => { const a = readable(s.deep); return { '--deep': s.deep, '--mid': s.mid, '--pale': s.pale, '--accent': a, '--on-accent': inkOn(a) } as CSSProperties }
const hours = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
const open = (h: string) => { location.hash = h }
const useSubjects = () => merge(useTable('subjects'))
/** Counts come from the ticks themselves, so they can never disagree with the chapters. */
const progress = (cs: Chapter[]) => { const ticks = cs.reduce((n, c) => n + c.checks.length, 0), done = cs.filter(c => c.checks.length === CHECKS.length).length; return { pct: cs.length ? Math.round(ticks / (cs.length * CHECKS.length) * 100) : 0, done, left: cs.length - done, revised: cs.filter(c => c.checks.includes('revision')).length } }
const away = (d: string, today: string) => { const n = daysBetween(today, d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} ago` : `in ${n} days` }

/** Turns a^2 and x_{max} into proper raised and lowered text. Everything else stays exactly as typed. */
export function Math_({ t }: { t: string }) {
  const out: ReactNode[] = [], re = /([\^_])(\{[^}]*\}|[+\-−]?[\p{L}\p{N}]+|.)/gu; let at = 0, k = 0
  for (const x of t.matchAll(re)) { out.push(t.slice(at, x.index)); const v = x[2].startsWith('{') ? x[2].slice(1, -1) : x[2]; out.push(x[1] === '^' ? <sup key={k++}>{v}</sup> : <sub key={k++}>{v}</sub>); at = x.index + x[0].length }
  return <>{out}{t.slice(at)}</>
}

export function Academics({ f, today }: { f: Folder; today: string }) {
  const subjects = useSubjects(), on = subjects.filter(s => !s.removed), gone = subjects.filter(s => s.removed), chapters = useTable('chapters'), studies = useTable('studies'), events = useTable('events'), { firstDay } = useSettings()
  const ids = new Set(on.map(s => s.id)), name = (id?: string) => on.find(s => s.id === id), wk = week(today, firstDay), mine = studies.filter(x => wk.includes(x.date) && ids.has(x.subject)), total = mine.reduce((n, x) => n + x.minutes, 0)
  const tests = events.filter(e => e.kind === 'test' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), rev = events.filter(e => e.kind === 'revision' && !e.done && ids.has(e.subject ?? '')).sort((a, b) => a.date.localeCompare(b.date))
  const per = on.map(s => [s, mine.filter(x => x.subject === s.id).reduce((n, x) => n + x.minutes, 0)] as const), top = Math.max(60, ...per.map(x => x[1]))
  return <main className="acad plan" style={tone(f)}>
    <header className="shead slim-h" style={{ background: f.deep, color: inkOn(f.deep) }}><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <div className="shelf">{on.map(s => { const cs = chapters.filter(c => c.subject === s.id), p = progress(cs); return <button key={s.id} className="tome" style={{ ...tone(s), background: s.deep, color: inkOn(s.deep) }} onClick={() => open('subject-' + s.id)}><SubjectArt art={s.art} /><b>{s.name}</b><small>{cs.length ? `${p.done} of ${cs.length} ${cs.length === 1 ? 'chapter' : 'chapters'}` : 'Ready for your chapters'}</small><i><u style={{ width: p.pct + '%' }} /></i></button> })}
      <button className="tome new" onClick={() => editSubject(undefined, id => open('subject-' + id))}><P.Plus /><b>New subject</b></button></div>
    {gone.length > 0 && <p className="tip">{gone.map(s => <button key={s.id} className="text" onClick={() => put('subjects', { ...s, removed: false })}><P.ArrowCounterClockwise /> Bring back {s.name}</button>)}</p>}
    <div className="cards">
      <Box id="ac-tests" title="Upcoming tests" span={4}><Dates rows={tests} today={today} label={e => name(e.subject)?.name ?? 'No subject yet'} empty="No tests planned." /><p className="foot"><button className="text" onClick={() => editTest('')}><P.Plus /> Test</button></p></Box>
      <Box id="ac-rev" title="To revise" span={4}><Dates rows={rev.slice(0, 6)} today={today} label={e => name(e.subject)?.name ?? ''} empty="Revision dates from your chapters gather here." tick /></Box>
      <Box id="ac-week" title="Study this week" span={4}><p><b className="big">{hours(total)}</b></p><ul className="bars">{per.map(([s, n]) => <li key={s.id}><span>{s.name}</span><i><u style={{ width: n / top * 100 + '%', background: s.deep }} /></i><small>{n ? hours(n) : '–'}</small></li>)}</ul></Box>
    </div></main>
}

function Dates({ rows, today, label, empty, tick }: { rows: Ev[]; today: string; label: (e: Ev) => string; empty: string; tick?: boolean }) {
  return rows.length ? <ul className="tasks">{rows.map(e => <li key={e.id} className={e.done ? 'done' : ''}>{tick && <Check on={!!e.done} label={e.title} onClick={() => patch('events', e.id, { done: !e.done })} />}<button className="row" onClick={() => e.kind === 'test' ? editTest(e.subject ?? '', e) : editRevision(e.chapter!, e)}><span>{e.title}</span><small>{[label(e), relative(e.date, today), e.time && nice(e.time), !e.done && daysBetween(today, e.date) !== 0 && daysBetween(today, e.date) !== 1 && away(e.date, today)].filter(Boolean).join(', ')}</small></button></li>)}</ul> : <p className="empty">{empty}</p>
}
const Missing = () => <main className="acad plan"><header className="shead slim-h" style={{ background: '#5E1A28', color: '#FFF8EC' }}><div><h1>Not here any more</h1><button className="ghost" onClick={() => open('academics')}><P.ArrowLeft /> Academics</button></div></header></main>

export function SubjectPage({ id, today }: { id: string; today: string }) {
  const s = useSubjects().find(x => x.id === id && !x.removed), chapters = useTable('chapters').filter(c => c.subject === id).sort((a, b) => a.order - b.order), events = useTable('events').filter(e => e.subject === id), studies = useTable('studies').filter(x => x.subject === id).sort((a, b) => b.date.localeCompare(a.date)), { firstDay } = useSettings(), formulas = useTable('formulas').filter(x => x.subject === id)
  const [all, setAll] = useState(false)
  if (!s) return <Missing />
  const p = progress(chapters), total = studies.reduce((n, x) => n + x.minutes, 0), wk = week(today, firstDay), mins = (d: string) => studies.reduce((n, x) => n + (x.date === d ? x.minutes : 0), 0), top = Math.max(60, ...wk.map(mins))
  const tests = events.filter(e => e.kind === 'test').sort((a, b) => a.date.localeCompare(b.date)), next = tests.filter(e => e.date >= today), past = tests.filter(e => e.date < today).reverse(), rev = events.filter(e => e.kind === 'revision'), due = rev.filter(e => !e.done).sort((a, b) => a.date.localeCompare(b.date))
  return <main className="acad plan" style={tone(s)}>
    <header className="shead" style={{ background: s.deep, color: inkOn(s.deep) }}><SubjectArt art={s.art} /><div><button className="back" onClick={() => open('academics')}><P.ArrowLeft /> Academics</button><h1>{s.name}</h1><button className="ghost" onClick={() => editSubject(s)}><P.PencilSimple /> Edit subject</button></div></header>
    <div className="facts"><p><b>{p.pct}%</b>complete</p><p><b>{p.done}</b>{p.done === 1 ? 'chapter' : 'chapters'} completed</p><p><b>{p.left}</b>remaining</p><p><b>{chapters.length ? `${p.revised} of ${chapters.length}` : '0'}</b>revised</p><p><b>{total ? hours(total) : '0 h'}</b>studied</p></div>
    <div className="cards">
      <Box id="ac-ch" title="Chapters" span={8} tab={2}><Chapters rows={chapters} /><p className="foot"><button className="solid" onClick={() => editChapter(id)}><P.Plus /> Chapter</button>{chapters.length > 1 && <span>Drag the dots to rearrange</span>}</p></Box>
      <div className="stack" style={{ '--span': 4, '--tab': 2 } as CSSProperties}>
        <Box id="ac-tests" title="Tests" span={12}><Dates rows={next} today={today} label={e => chapters.find(c => c.id === e.chapter)?.title ?? ''} empty="No tests planned." />{past.length > 0 && <><h3>Past tests</h3><ul className="tasks">{past.slice(0, 5).map(e => <li key={e.id}><button className="row" onClick={() => editTest(id, e)}><span>{e.title}</span><small>{fmt(e.date, { day: 'numeric', month: 'short' })}, {e.score && e.outOf ? `${e.score} out of ${e.outOf}, ${Math.round(+e.score / +e.outOf * 100)}%` : e.score ? `scored ${e.score}` : 'add your score'}</small></button></li>)}</ul></>}<p className="foot"><button className="text" onClick={() => editTest(id)}><P.Plus /> Test</button></p></Box>
        <Box id="ac-rev" title="Revision" span={12}><div className="prog"><i style={{ width: (rev.length ? rev.filter(e => e.done).length / rev.length * 100 : 0) + '%' }} /></div><p className="hint">{rev.length ? `${rev.filter(e => e.done).length} of ${rev.length} planned revisions done` : 'Plan revision dates inside each chapter.'}</p>{due.length > 0 && <Dates rows={due.slice(0, 4)} today={today} label={() => ''} empty="" tick />}</Box>
      </div>
      <Box id="ac-hours" title="Study hours" span={s.library ? 5 : 12} tab={2}><p><b className="big">{hours(wk.reduce((n, d) => n + mins(d), 0))}</b> this week</p><div className="cols" role="img" aria-label={wk.map(d => `${fmt(d, { weekday: 'long' })} ${mins(d)} minutes`).join(', ')}>{wk.map(d => <i key={d} title={hours(mins(d))}><u style={{ height: mins(d) / top * 100 + '%' }} /><small>{fmt(d, { weekday: 'short' }).slice(0, 2)}</small></i>)}</div>
        <ul className="tasks">{studies.slice(0, all ? 200 : 3).map(x => <li key={x.id}><button className="row" onClick={() => editStudy(id, x.chapter, x)}><span>{hours(x.minutes)}</span><small>{[relative(x.date, today), chapters.find(c => c.id === x.chapter)?.title, x.note].filter(Boolean).join(', ')}</small></button></li>)}</ul>
        <p className="foot"><button className="solid" onClick={() => editStudy(id)}><P.Plus /> Study time</button>{studies.length > 3 && <button className="text" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `See all ${studies.length}`}</button>}</p></Box>
      {s.library && <Library s={s} chapters={chapters} n={formulas.length} />}
    </div></main>
}

function Chapters({ rows }: { rows: Chapter[] }) {
  const [drag, setDrag] = useState<string | null>(null), list = useRef<HTMLOListElement>(null)
  const live = useRef(rows); live.current = rows
  const place = (id: string, to: number) => { const now = live.current, ids = now.map(c => c.id), i = ids.indexOf(id); if (to < 0 || to >= ids.length || to === i) return; ids.splice(i, 1); ids.splice(to, 0, id); ids.forEach((x, order) => { if (now.find(c => c.id === x)!.order !== order) patch('chapters', x, { order }) }) }
  // Listens on the window: the row itself moves in the page while it is being dragged.
  const grab = (id: string) => {
    setDrag(id)
    const move = (e: PointerEvent) => { const i = live.current.findIndex(c => c.id === id), k = [...list.current?.children ?? []].findIndex(x => { const r = x.getBoundingClientRect(); return e.clientY >= r.top && e.clientY < r.bottom }); if (k < 0 || k === i) return; const r = list.current!.children[k].getBoundingClientRect(), half = r.top + r.height / 2; if (k > i ? e.clientY > half : e.clientY < half) place(id, k) }
    const stop = () => { setDrag(null); removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop) }
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop)
  }
  if (!rows.length) return <div className="blank"><p>Your contents page is waiting.</p><p>Add your first chapter and it will open into its own workspace.</p></div>
  return <ol className="contents" ref={list}>{rows.map((c, i) => <li key={c.id} className={drag === c.id ? 'lift' : ''}>
    <button className="grip" aria-label={`Move ${c.title}. Use up and down arrow keys.`} onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); place(c.id, i + (e.key === 'ArrowUp' ? -1 : 1)) } }} onPointerDown={e => { e.preventDefault(); grab(c.id) }}><P.DotsSixVertical weight="bold" /></button>
    <button className="go" onClick={() => open('chapter-' + c.id)}><span className="no">{i + 1}</span><span className="ti"><b>{c.title}</b>{c.description && <small>{c.description}</small>}</span><span className="st"><span className="pips" role="img" aria-label={`${c.checks.length} of 7 steps done`}>{CHECKS.map(([k]) => <i key={k} className={c.checks.includes(k) ? 'on' : ''} />)}</span><small>{c.checks.length === 7 ? 'Completed' : c.clarity ?? ''}</small></span></button>
    <button className="icon" aria-label={`Edit ${c.title}`} onClick={() => editChapter(c.subject, c)}><P.PencilSimple /></button></li>)}</ol>
}

function Library({ s, chapters, n }: { s: Subject; chapters: Chapter[]; n: number }) {
  const [q, setQ] = useState(''), [ch, setCh] = useState(''), k = q.trim().toLowerCase()
  const rows = useTable('formulas').filter(x => x.subject === s.id && (!ch || x.chapter === ch) && (!k || [x.name, x.formula, x.explanation, x.notes].join(' ').toLowerCase().includes(k))).sort((a, b) => a.order - b.order)
  return <Box id="ac-lib" title="Formulas and concepts" span={7} tab={2}>
    {n > 0 && <div className="find"><input id="lib-q" type="search" aria-label="Search the library" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /><select id="lib-ch" aria-label="Chapter" value={ch} onChange={e => setCh(e.target.value)}><option value="">All chapters</option>{chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>}
    <div className="formulas">{rows.map(x => <FormulaCard key={x.id} x={x} chapter={chapters.find(c => c.id === x.chapter)?.title} />)}</div>
    {!rows.length && <p className="empty">{n ? 'Nothing matches that.' : 'Your own library, ready for its first formula or concept.'}</p>}
    <p className="foot"><button className="solid" onClick={() => editFormula(s.id)}><P.Plus /> Formula or concept</button></p></Box>
}
const FormulaCard = ({ x, chapter }: { x: import('./db').Formula; chapter?: string }) => <button className="formula" onClick={() => editFormula(x.subject, x.chapter, x)}><small>{x.name}{chapter && `, ${chapter}`}</small>{x.formula && <b><Math_ t={x.formula} /></b>}{x.explanation && <span>{x.explanation}</span>}{x.notes && <em>{x.notes}</em>}</button>

export function ChapterPage({ id, today }: { id: string; today: string }) {
  const c = useTable('chapters').find(x => x.id === id), subs = useSubjects(), sibs = useTable('chapters').filter(x => x.subject === c?.subject).sort((a, b) => a.order - b.order), questions = useTable('questions').filter(q => q.chapter === id).sort((a, b) => a.order - b.order), formulas = useTable('formulas').filter(x => x.chapter === id), rev = useTable('events').filter(e => e.kind === 'revision' && e.chapter === id).sort((a, b) => a.date.localeCompare(b.date)), studied = useTable('studies').filter(x => x.chapter === id).reduce((n, x) => n + x.minutes, 0)
  const s = subs.find(x => x.id === c?.subject && !x.removed)
  if (!c || !s) return <Missing />
  const i = sibs.findIndex(x => x.id === id), next = rev.find(e => !e.done), n = c.checks.length
  const toggle = (k: string) => patch('chapters', id, { checks: c.checks.includes(k) ? c.checks.filter(x => x !== k) : [...c.checks, k] })
  return <main className="acad chapter plan" style={tone(s)}>
    <header className="shead" style={{ background: s.deep, color: inkOn(s.deep) }}><SubjectArt art={s.art} /><div><button className="back" onClick={() => open('subject-' + s.id)}><P.ArrowLeft /> {s.name}</button><h1>{c.title}</h1>{c.description && <p>{c.description}</p>}<button className="ghost" onClick={() => editChapter(s.id, c)}><P.PencilSimple /> Edit chapter</button></div></header>
    <div className="facts"><p><b>{n} of 7</b>steps done</p><p><b>{c.clarity ?? '–'}</b>concept clarity</p><p><b>{next ? relative(next.date, today) : '–'}</b>next revision{next && next.date < today && ', overdue'}</p><p><b>{studied ? hours(studied) : '0 h'}</b>studied</p></div>
    <div className="cards">
      <Box id="ac-steps" title="Checklist" span={6} tab={2}><div className="prog"><i style={{ width: n / 7 * 100 + '%' }} /></div><ul className="tasks">{CHECKS.map(([k, l]) => <li key={k}><Check on={c.checks.includes(k)} label={l} onClick={() => toggle(k)}><span className="ht">{l}</span></Check></li>)}</ul></Box>
      <div className="stack" style={{ '--span': 6, '--tab': 2 } as CSSProperties}>
        <Box id="ac-clear" title="How clear is it?" span={12}><div className="pick" role="group" aria-label="Concept clarity">{CLARITY.map(x => <button key={x} aria-pressed={c.clarity === x} onClick={() => patch('chapters', id, { clarity: c.clarity === x ? undefined : x })}>{x}</button>)}</div></Box>
        <Box id="ac-rev" title="Revision dates" span={12}>{next ? <p className="where">Next: {fmt(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}<span>{away(next.date, today)}</span></p> : <p className="empty">When will you look at this again?</p>}
          <div className="chips">{([['Tomorrow', 1], ['In 3 days', 3], ['In a week', 7], ['In a month', 30]] as const).map(([l, d]) => <button key={d} onClick={() => addRevision(c, addDays(today, d))}>{l}</button>)}<button onClick={() => editRevision(id)}>Pick a date</button></div>
          {rev.length > 0 && <ul className="tasks">{rev.map(e => <li key={e.id} className={e.done ? 'done' : ''}><Check on={!!e.done} label={`Revised ${fmt(e.date, { day: 'numeric', month: 'long' })}`} onClick={() => patch('events', e.id, { done: !e.done })} /><button className="row" onClick={() => editRevision(id, e)}><span>{fmt(e.date, { weekday: 'short', day: 'numeric', month: 'short', year: parse(e.date).getFullYear() === parse(today).getFullYear() ? undefined : 'numeric' })}</span></button></li>)}</ul>}<p className="foot"><span>These also appear in your calendar.</span></p></Box>
      </div>
      <Box id="ac-notes" title="Personal notes" span={12} tab={2}><textarea id="chapter-notes" aria-label="Personal notes" className="ruled" rows={9} placeholder="Explain it in your own words" value={c.notes ?? ''} onChange={e => patch('chapters', id, { notes: e.target.value })} /></Box>
      <Box id="ac-lib" title="Important formulas" span={6} tab={2}><div className="formulas">{formulas.map(x => <FormulaCard key={x.id} x={x} />)}</div>{!formulas.length && <p className="empty">Formulas you add here {s.library ? `also join your ${s.name} library.` : 'stay with this chapter.'}</p>}<p className="foot"><button className="text" onClick={() => editFormula(s.id, id)}><P.Plus /> Formula</button></p></Box>
      <Box id="ac-qs" title="Important questions" span={6} tab={2}><ul className="tasks">{questions.map(q => <li key={q.id} className={q.done ? 'done' : ''}><Check on={q.done} label={q.text} onClick={() => patch('questions', q.id, { done: !q.done })} /><button className="row" aria-label={`Edit ${q.text}`} onClick={() => editQuestion(id, q)}><span>{q.text}</span></button></li>)}</ul>{!questions.length && <p className="empty">Save the ones worth trying again.</p>}<p className="foot"><button className="text" onClick={() => editQuestion(id)}><P.Plus /> Question</button></p></Box>
    </div>
    <nav className="turn" aria-label="Chapters"><span>{i > 0 && <button className="text" onClick={() => open('chapter-' + sibs[i - 1].id)}><P.ArrowLeft /> {sibs[i - 1].title}</button>}</span><button className="text" onClick={() => editStudy(s.id, id)}><P.Plus /> Study time</button><span>{i < sibs.length - 1 && <button className="text" onClick={() => open('chapter-' + sibs[i + 1].id)}>{sibs[i + 1].title} <P.ArrowRight /></button>}</span></nav>
  </main>
}
