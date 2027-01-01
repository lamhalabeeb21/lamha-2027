import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { daysBetween, fmt, mins, nice, useNow, key } from './date'
import { clearSamples, hasSamples, patch, put, setSettings, useSettings, useTable, type Card, type Sticker } from './db'
import { CARDS } from './defaults'
import { Window, StickerArt } from './art'
import { Calendar, Priorities, Progress, Timetable, Todo, Upcoming } from './cards/planning'
import { Affirmation, Collage, Habits, PrayerCard, WaterCard } from './cards/rituals'
import { useExcused, useRamadan } from './faith'
import { del, editBlock, inkOn } from './forms'
import * as P from './icons'
import { say, useBlob } from './ui'

const BODY: Record<string, (p: { today: string }) => React.ReactNode> = { priorities: Priorities, progress: Progress, collage: Collage, timetable: Timetable, todo: Todo, calendar: Calendar, prayers: PrayerCard, water: WaterCard, habits: Habits, upcoming: Upcoming, affirmation: Affirmation }
const SPANS = [3, 4, 5, 6, 7, 8, 12]
const useNarrow = () => { const q = '(max-width:640px)'; const [n, s] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => s(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, []); return n }

export function Home({ editing, selected, select }: { editing: boolean; selected: string; select: (id: string) => void }) {
  const now = useNow(), today = key(now), s = useSettings(), h = now.getHours(), narrow = useNarrow()
  const tasks = useTable('tasks').filter(t => t.date === today && !t.done), cards = useTable('cards'), stickers = useTable('stickers')
  const resting = useExcused()(today), { now: ramadan } = useRamadan(today)
  const mail = useTable('letters').filter(l => l.sealed && !l.opened && l.open <= today)
  const m = h * 60 + now.getMinutes()
  const next = useTable('blocks').filter(b => b.date === today && mins(b.end) > m).sort((a, b) => a.start.localeCompare(b.start))[0]
  useTable('events'); useTable('habitLogs'); useTable('priorities')
  const phone = (c: Card) => narrow && !s.arranged ? CARDS.find(x => x[0] === c.id)?.[3] ?? 99 : c.order
  const list = cards.filter(c => BODY[c.id] && !c.hidden).sort((a, b) => phone(a) - phone(b))
  const hi = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'

  const reorder = (ids: string[]) => { ids.forEach((id, order) => patch('cards', id, { order })); if (!s.arranged) setSettings({ arranged: true }) }
  const shift = (id: string, by: number) => { const ids = list.map(c => c.id), i = ids.indexOf(id), j = i + by; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; reorder(ids) }
  const [moving, setMoving] = useState(''), over = useRef('')
  const dragCard = (e: React.PointerEvent, id: string) => {
    if (!moving) return
    const t = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest<HTMLElement>('[data-card]')).find(x => x?.dataset.card !== undefined)?.dataset.card
    if (e.clientY < 90) scrollBy(0, -14); else if (e.clientY > innerHeight - 90) scrollBy(0, 14)
    if (!t || t === id) { over.current = ''; return }
    if (t === over.current) return // wait until the pointer leaves, so cards do not flicker back and forth
    over.current = t
    const ids = list.map(c => c.id), i = ids.indexOf(id), j = ids.indexOf(t); if (j < 0) return
    ids.splice(i, 1); ids.splice(j, 0, id); reorder(ids)
  }

  return <main className={editing ? 'home editing' : 'home'}>
    <section className="hero" data-anchor="hero" style={{ background: s.wall, color: inkOn(s.wall) }}>
      <div><h1>{hi},<br />{s.name}!</h1>
        <p className="date">{fmt(today, { weekday: 'long' })}, {fmt(today, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p className="glance">{tasks.length ? `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} to go` : 'Nothing left on your list'}{next ? <>. {mins(next.start) <= m ? 'Now' : 'Next'}: <button onClick={() => editBlock(today, next)}>{next.title}{mins(next.start) > m && ` at ${nice(next.start)}`}</button></> : '.'}</p>
        {mail.length > 0 && <p className="glance"><button onClick={() => { location.hash = mail.length === 1 ? 'letter-' + mail[0].id : 'future' }}>{mail.length === 1 ? 'A letter is' : `${mail.length} letters are`} ready to open</button></p>}
        {ramadan && <p className="glance"><button onClick={() => { location.hash = 'ramadan' }}>Ramadan, day {daysBetween(ramadan.start, today) + 1}</button></p>}</div>
      <div className="pane"><Window hour={h + now.getMinutes() / 60} /></div>
      <Stickers rows={stickers.filter(x => x.anchor === 'hero')} {...{ editing, selected, select }} />
    </section>
    {hasSamples() && <p className="sample">The tasks, dates and past habit ticks below are examples so you can judge the design. <button className="text" onClick={() => { clearSamples(); say('Examples cleared. The page is yours.') }}>Clear examples</button></p>}
    <div className="cards">{list.map((c, i) => { const B = BODY[c.id], title = c.id === 'prayers' && resting ? 'Qur’an' : CARDS.find(x => x[0] === c.id)![1]
      return <section key={c.id} data-card={c.id} data-anchor={c.id} className={`card ${c.id}${moving === c.id ? ' lifted' : ''}`} style={{ '--span': c.span, '--tab': c.span > 5 ? 2 : 1, ...(c.tint ? { background: c.tint, '--card': c.tint, color: inkOn(c.tint), '--soft': inkOn(c.tint) } : {}) } as CSSProperties} aria-labelledby={'t-' + c.id}>
        <h2 id={'t-' + c.id}>{title}</h2><div className="in" inert={editing || undefined}><B today={today} /></div>
        {editing && <div className="tools"><button className="icon grab" aria-label={`Drag ${title}`} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setMoving(c.id); over.current = '' }} onPointerMove={e => dragCard(e, c.id)} onPointerUp={() => setMoving('')} onPointerCancel={() => setMoving('')}><P.DotsSixVertical weight="bold" /></button>
          <button className="icon" aria-label={`Move ${title} earlier`} disabled={!i} onClick={() => shift(c.id, -1)}><P.ArrowLeft /></button><button className="icon" aria-label={`Move ${title} later`} disabled={i === list.length - 1} onClick={() => shift(c.id, 1)}><P.ArrowRight /></button>
          <button className="icon wide" aria-label={`Make ${title} narrower`} disabled={c.span === 3} onClick={() => patch('cards', c.id, { span: SPANS[SPANS.indexOf(c.span) - 1] })}><P.ArrowsInLineHorizontal /></button><button className="icon wide" aria-label={`Make ${title} wider`} disabled={c.span === 12} onClick={() => patch('cards', c.id, { span: SPANS[SPANS.indexOf(c.span) + 1] })}><P.ArrowsOutLineHorizontal /></button>
          <label className="icon" title="Card colour"><P.Eyedropper /><input type="color" aria-label={`${title} colour`} value={c.tint ?? '#fffdf7'} onChange={e => patch('cards', c.id, { tint: e.target.value })} /></label>
          {c.tint && <button className="icon" aria-label={`Reset ${title} colour`} onClick={() => patch('cards', c.id, { tint: undefined })}><P.ArrowCounterClockwise /></button>}
          <button className="icon" aria-label={`Hide ${title}`} onClick={() => { patch('cards', c.id, { hidden: true }); say(`${title} hidden`, () => patch('cards', c.id, { hidden: false })) }}><P.EyeSlash /></button></div>}
        <Stickers rows={stickers.filter(x => x.anchor === c.id)} {...{ editing, selected, select }} />
      </section> })}</div>
  </main>
}

function Stickers({ rows, ...r }: { rows: Sticker[]; editing: boolean; selected: string; select: (id: string) => void }) { return <>{rows.map(s => <One key={s.id} s={s} {...r} />)}</> }
/** A sticker belongs to the card it sits on, so it stays put on every screen size. */
function One({ s, editing, selected, select }: { s: Sticker; editing: boolean; selected: string; select: (id: string) => void }) {
  const src = useBlob(s.image), [by, setBy] = useState<[number, number] | null>(null), start = useRef([0, 0]), on = selected === s.id
  const drop = (e: React.PointerEvent) => {
    if (!by) return
    setBy(null)
    if (Math.hypot(...by) < 3) return
    const self = e.currentTarget.parentElement!
    const box = document.elementsFromPoint(e.clientX, e.clientY).filter(x => !self.contains(x)).map(x => x.closest<HTMLElement>('[data-anchor]')).find(Boolean) ?? e.currentTarget.closest<HTMLElement>('[data-anchor]')!
    const own = e.currentTarget.parentElement!.getBoundingClientRect(), R = box.getBoundingClientRect()
    const cx = own.left + own.width / 2, cy = own.top + own.height / 2
    const lim = (n: number) => Math.max(0, Math.min(100, n))
    put('stickers', { ...s, anchor: box.dataset.anchor!, x: lim((cx - R.left) / R.width * 100), y: lim((cy - R.top) / R.height * 100) })
  }
  const name = s.art ?? 'image'
  return <div className={'sticker' + (on && editing ? ' on' : '')} style={{ left: s.x + '%', top: s.y + '%', width: s.size, height: s.size, marginLeft: -s.size / 2, marginTop: -s.size / 2, transform: by ? `translate(${by[0]}px,${by[1]}px)` : undefined }}>
    <button tabIndex={editing ? 0 : -1} aria-hidden={!editing} aria-label={`Sticker: ${name}`} style={{ transform: `rotate(${s.rot}deg)` }}
      onPointerDown={e => { if (!editing) return; e.currentTarget.setPointerCapture(e.pointerId); start.current = [e.clientX, e.clientY]; setBy([0, 0]); select(s.id) }} onPointerMove={e => by && setBy([e.clientX - start.current[0], e.clientY - start.current[1]])} onPointerUp={drop} onPointerCancel={() => setBy(null)}
      onKeyDown={e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); select(s.id); patch('stickers', s.id, { x: Math.max(0, Math.min(100, s.x + k[0] * 2)), y: Math.max(0, Math.min(100, s.y + k[1] * 2)) }) } if (e.key === 'Delete') del('stickers', s, 'Sticker') }}>
      {s.art ? <StickerArt art={s.art} /> : <img src={src} alt="" draggable={false} />}</button>
  </div>
}
