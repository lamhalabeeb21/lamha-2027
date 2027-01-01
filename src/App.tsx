import { useEffect, useState, type CSSProperties } from 'react'
import { setClock, useToday } from './date'
import { retry, setSettings, useSettings, useStatus, useTable } from './db'
import { FONTS, PAPERS } from './defaults'
import { editBlock, editEvent, editFolder, editTask } from './forms'
import { Home } from './Home'
import { Customise } from './Customise'
import { Academics, ChapterPage, SubjectPage } from './Academics'
import { BookPage, ReadingRoom } from './Reading'
import { GrowthPage } from './Growth'
import { WellnessPage } from './Wellness'
import { FaithPage } from './Faith'
import { RamadanPage } from './Ramadan'
import { useRamadan } from './faith'
import { FuturePage, LetterPage } from './Future'
import { WinsPage } from './Wins'
import { AlbumPage, CollagePage, MemoryPage } from './Memory'
import { SettingsPage } from './Settings'
import { Page } from './layout'
import { planSoon, startReminders } from './remind'
import { FolderPage } from './FolderPage'
import { CalendarPage, DayPage, WeekPage } from './Plan'
import * as P from './icons'
import { FormHost, Icon, Toast, useBlob } from './ui'

/** Which folder each inner page belongs to. */
const HOME: Record<string, string> = { subject: 'academics', chapter: 'academics', book: 'reading', letter: 'future', album: 'memory', collage: 'memory' }
const useHash = () => { const [h, s] = useState(() => location.hash.slice(1)); useEffect(() => { const f = () => { s(location.hash.slice(1)); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); return h }

export function App({ account }: { account?: React.ReactNode }) {
  const s = useSettings(), status = useStatus(), hash = useHash(), all = useTable('folders'), img = useBlob(s.paperImage)
  const list = all.filter(f => !f.removed).sort((a, b) => a.order - b.order), folder = list.find(f => f.id === hash)
  const [editing, setEditing] = useState(false), [selected, select] = useState(''), [sheet, setSheet] = useState<'' | 'folders' | 'add'>('')
  useEffect(() => { setSheet(''); if (hash) setEditing(false) }, [hash])
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(''); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const [, serif, sans] = FONTS[s.fonts] ?? FONTS.editorial, paper = PAPERS[s.paper]
  const today = useToday()
  setClock(s.clock)
  const reminders = useTable('reminders'), events = useTable('events'), due = useTable('tasks'), letters = useTable('letters')
  useEffect(startReminders, [])
  // Pressing + with nothing written puts the cursor in the box.
  useEffect(() => { const f = (e: Event) => { const i = (e.target as HTMLElement).matches?.('form.add') && (e.target as HTMLElement).querySelector('input'); if (i && !i.value.trim()) i.focus() }; document.addEventListener('submit', f, true); return () => document.removeEventListener('submit', f, true) }, [])
  useEffect(planSoon, [reminders, events, due, letters, s.remindEvents, s.remindDue, s.remindLetters, s.remindWords])
  const ramadan = useRamadan(today).now
  const edit = () => { location.hash = ''; setSheet(''); select(''); setTimeout(() => setEditing(e => !e)) }
  const [, page, sub] = /^(plan|week|calendar|ramadan|settings)(?:-(\d{4}-\d{2}-\d{2}|\d{4}|[a-z]+))?$/.exec(hash) ?? []
  const day = /^\d/.test(sub ?? '') ? sub : undefined
  const [, study, sid] = /^(subject|chapter|book|letter|album|collage)-([a-z0-9]+)$/i.exec(hash) ?? []
  const NAV = [['', 'Today', 'House'], ['plan', 'Daily plan', 'Notebook'], ['week', 'Week', 'Columns'], ['calendar', 'Calendar', 'CalendarBlank']] as const
  const Folders = () => <><ul>{list.map(f => <li key={f.id}><a href={'#' + f.id} aria-current={folder?.id === f.id || (study && f.id === HOME[study]) ? 'page' : undefined} style={{ '--deep': f.deep, '--mid': f.mid, '--pale': f.pale } as any} title={f.name}><i><Icon name={f.icon} size={20} /></i><span>{f.name}</span></a></li>)}</ul>
    <button className="text newf" title="New folder" onClick={() => editFolder(undefined, id => { location.hash = id })}><P.FolderPlus /> <span>New folder</span></button></>
  return <div className={`app paper-${s.paper}${s.collapsed || (editing && !folder && !page && !study) ? ' slim' : ''}${editing && !folder ? ' customising' : ''}`} style={{ '--serif': serif + ",Georgia,serif", '--sans': sans + ',system-ui,sans-serif', '--accent': s.accent, '--on-accent': inkFor(s.accent), '--paper': paper?.[1] ?? '#FBF6EC', ...(s.paper === 'own' && img ? { '--own': `linear-gradient(#FBF6ECB8,#FBF6ECB8),url("${img}")` } : {}) } as CSSProperties}>
    <nav className="side" aria-label="Main">
      <div className="brand"><a href="#" onClick={e => { e.preventDefault(); location.hash = '' }}>LAMHA <span>2027</span></a><button className="icon" aria-label={s.collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSettings({ collapsed: !s.collapsed })}><P.SidebarSimple /></button></div>
      {NAV.map(([h, l, ic]) => { const C = P[ic]; return <a key={h} className="home" href={'#' + h} title={l} onClick={e => { e.preventDefault(); location.hash = h }} aria-current={!folder && !study && (page ?? '') === h ? 'page' : undefined}><i><C size={20} weight="duotone" /></i><span>{l}</span></a> })}{ramadan && <a className="home ram" href="#ramadan" title="Ramadan" aria-current={page === 'ramadan' ? 'page' : undefined}><i><P.MoonStars size={20} weight="duotone" /></i><span>Ramadan</span></a>}<hr />
      {Folders()}
      <div className="end"><button className="text" title="Customise" aria-pressed={editing} onClick={edit}><P.PaintBrush /> <span>{editing ? 'Finish customising' : 'Customise'}</span></button><a className="text" href="#settings" title="Settings" aria-current={page === 'settings' ? 'page' : undefined}><P.GearSix /> <span>Settings</span></a>{account}</div>
    </nav>
    <button className={'status ' + status} role="status" disabled={status !== 'error'} onClick={retry}><i />{status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : status === 'waiting' ? 'Saved here, offline' : 'Unable to save. Try again'}</button>
    <Page.Provider value={study ? '' : folder?.id ?? (page === 'plan' ? 'plan' : '')}>{study === 'subject' ? <SubjectPage key={sid} id={sid} today={today} /> : study === 'chapter' ? <ChapterPage key={sid} id={sid} today={today} /> : study === 'book' ? <BookPage key={sid} id={sid} today={today} /> : study === 'letter' ? <LetterPage key={sid} id={sid} today={today} /> : study === 'album' ? <AlbumPage key={sid} id={sid} /> : study === 'collage' ? <CollagePage key={sid} id={sid} /> : folder?.id === 'future' ? <FuturePage f={folder} today={today} /> : folder?.id === 'wins' ? <WinsPage f={folder} today={today} /> : folder?.id === 'memory' ? <MemoryPage f={folder} /> : folder?.id === 'reading' ? <ReadingRoom f={folder} today={today} /> : folder?.id === 'growth' ? <GrowthPage f={folder} today={today} /> : folder?.id === 'wellness' ? <WellnessPage f={folder} today={today} /> : folder?.id === 'academics' ? <Academics f={folder} today={today} /> : folder?.id === 'faith' ? <FaithPage f={folder} today={today} /> : page === 'ramadan' ? <RamadanPage key={day} today={today} year={day} /> : folder ? <FolderPage key={folder.id} f={folder} /> : page === 'settings' ? <SettingsPage tab={sub} decorate={edit} /> : page === 'plan' ? <DayPage today={today} date={day ?? today} /> : page === 'week' ? <WeekPage today={today} date={day ?? today} /> : page === 'calendar' ? <CalendarPage today={today} date={day} /> : <Home {...{ editing, selected, select }} />}</Page.Provider>
    {editing && !folder && !page && !study && <Customise {...{ selected, select }} close={() => setEditing(false)} />}
    {sheet && <div className="veil" onClick={() => setSheet('')}><div className="sheet" role="dialog" aria-label={sheet === 'add' ? 'Add' : 'Folders'} onClick={e => e.stopPropagation()}>
      {sheet === 'folders' ? <><h2>Folders</h2>{ramadan && <a className="home ram" href="#ramadan"><i><P.MoonStars size={20} weight="duotone" /></i><span>Ramadan</span></a>}{Folders()}<button className="text newf" onClick={edit}><P.PaintBrush /> <span>Customise the homepage</span></button><a className="text newf" href="#settings"><P.GearSix /> <span>Settings</span></a>{account}</> : <><h2>Add</h2>{([['Task', () => editTask(today)], ['Activity in the timetable', () => editBlock(today, undefined, `${String(Math.min(22, new Date().getHours() + 1)).padStart(2, '0')}:00`)], ['Event, appointment or deadline', () => editEvent(today)]] as const).map(([l, go]) => <button key={l} className="text" onClick={() => { setSheet(''); go() }}><P.Plus /> {l}</button>)}</>}</div></div>}
    {!editing && <nav className="tabs" aria-label="Quick">
      <button aria-current={!folder && !sheet && !page && !study ? 'page' : undefined} onClick={() => { location.hash = ''; setSheet(''); scrollTo(0, 0) }}><P.House />Today</button>
      <button aria-current={(page === 'plan' || page === 'week') && !sheet ? 'page' : undefined} onClick={() => { setSheet(''); location.hash = 'plan' }}><P.Notebook />Plan</button>
      <button className="plus" aria-label="Add" onClick={() => setSheet(sheet === 'add' ? '' : 'add')}><P.Plus weight="bold" /></button>
      <button aria-pressed={sheet === 'folders'} onClick={() => setSheet(sheet === 'folders' ? '' : 'folders')}><P.Folder />Folders</button>
      <button aria-current={page === 'calendar' && !sheet ? 'page' : undefined} onClick={() => { setSheet(''); location.hash = 'calendar' }}><P.CalendarBlank />Calendar</button></nav>}
    <FormHost /><Toast />
  </div>
}
import { inkOn as inkFor } from './forms'
