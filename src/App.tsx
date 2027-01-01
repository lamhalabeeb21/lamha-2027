import { useEffect, useState, type CSSProperties } from 'react'
import { key } from './date'
import { retry, setSettings, useSettings, useStatus, useTable } from './db'
import { FONTS, PAPERS } from './defaults'
import { editBlock, editEvent, editFolder, editTask } from './forms'
import { Home } from './Home'
import { Customise } from './Customise'
import { FolderPage } from './FolderPage'
import * as P from './icons'
import { FormHost, Icon, Toast, useBlob } from './ui'

const useHash = () => { const [h, s] = useState(() => location.hash.slice(1)); useEffect(() => { const f = () => { s(location.hash.slice(1)); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); return h }

export function App({ account }: { account?: React.ReactNode }) {
  const s = useSettings(), status = useStatus(), hash = useHash(), all = useTable('folders'), img = useBlob(s.paperImage)
  const list = all.filter(f => !f.removed).sort((a, b) => a.order - b.order), folder = list.find(f => f.id === hash)
  const [editing, setEditing] = useState(false), [selected, select] = useState(''), [sheet, setSheet] = useState<'' | 'folders' | 'add'>('')
  useEffect(() => { setSheet(''); if (folder) setEditing(false) }, [hash])
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(''); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const [, serif, sans] = FONTS[s.fonts] ?? FONTS.editorial, paper = PAPERS[s.paper]
  const edit = () => { location.hash = ''; setSheet(''); select(''); setTimeout(() => setEditing(e => !e)) }
  const today = key(new Date())
  const Folders = () => <><ul>{list.map(f => <li key={f.id}><a href={'#' + f.id} aria-current={folder?.id === f.id ? 'page' : undefined} style={{ '--deep': f.deep, '--mid': f.mid, '--pale': f.pale } as any} title={f.name}><i><Icon name={f.icon} size={20} /></i><span>{f.name}</span></a></li>)}</ul>
    <button className="text newf" title="New folder" onClick={() => editFolder(undefined, id => { location.hash = id })}><P.FolderPlus /> <span>New folder</span></button></>
  return <div className={`app paper-${s.paper}${s.collapsed || (editing && !folder) ? ' slim' : ''}${editing && !folder ? ' customising' : ''}`} style={{ '--serif': serif + ",Georgia,serif", '--sans': sans + ',system-ui,sans-serif', '--accent': s.accent, '--on-accent': inkFor(s.accent), '--paper': paper?.[1] ?? '#FBF6EC', ...(s.paper === 'own' && img ? { '--own': `linear-gradient(#FBF6ECB8,#FBF6ECB8),url("${img}")` } : {}) } as CSSProperties}>
    <nav className="side" aria-label="Main">
      <div className="brand"><a href="#" onClick={e => { e.preventDefault(); location.hash = '' }}>LAMHA <span>2027</span></a><button className="icon" aria-label={s.collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSettings({ collapsed: !s.collapsed })}><P.SidebarSimple /></button></div>
      <a className="home" href="#" title="Today" onClick={e => { e.preventDefault(); location.hash = '' }} aria-current={folder ? undefined : 'page'}><i><P.House size={20} weight="duotone" /></i><span>Today</span></a>
      {Folders()}
      <div className="end"><button className="text" title="Customise" aria-pressed={editing} onClick={edit}><P.PaintBrush /> <span>{editing ? 'Finish customising' : 'Customise'}</span></button>{account}</div>
    </nav>
    <button className={'status ' + status} role="status" disabled={status !== 'error'} onClick={retry}><i />{status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : status === 'waiting' ? 'Saved here, offline' : 'Unable to save. Try again'}</button>
    {folder ? <FolderPage key={folder.id} f={folder} /> : <Home {...{ editing, selected, select }} />}
    {editing && !folder && <Customise {...{ selected, select }} close={() => setEditing(false)} />}
    {sheet && <div className="veil" onClick={() => setSheet('')}><div className="sheet" role="dialog" aria-label={sheet === 'add' ? 'Add' : 'Folders'} onClick={e => e.stopPropagation()}>
      {sheet === 'folders' ? <><h2>Folders</h2>{Folders()}{account}</> : <><h2>Add</h2>{([['Task', () => editTask(today)], ['Activity in the timetable', () => editBlock(today, undefined, `${String(Math.min(22, new Date().getHours() + 1)).padStart(2, '0')}:00`)], ['Event, appointment or deadline', () => editEvent(today)]] as const).map(([l, go]) => <button key={l} className="text" onClick={() => { setSheet(''); go() }}><P.Plus /> {l}</button>)}</>}</div></div>}
    {!editing && <nav className="tabs" aria-label="Quick">
      <button aria-current={!folder && !sheet ? 'page' : undefined} onClick={() => { location.hash = ''; setSheet(''); scrollTo(0, 0) }}><P.House />Today</button>
      <button aria-pressed={sheet === 'folders'} onClick={() => setSheet(sheet === 'folders' ? '' : 'folders')}><P.Folder />Folders</button>
      <button className="plus" aria-label="Add" onClick={() => setSheet(sheet === 'add' ? '' : 'add')}><P.Plus weight="bold" /></button>
      <button onClick={() => { location.hash = ''; setSheet(''); setTimeout(() => document.querySelector('.card.calendar')?.scrollIntoView({ block: 'start' }), 80) }}><P.CalendarBlank />Calendar</button>
      <button onClick={edit}><P.PaintBrush />Customise</button></nav>}
    <FormHost /><Toast />
  </div>
}
import { inkOn as inkFor } from './forms'
