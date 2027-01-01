import { useEffect, useState, type ReactNode } from 'react'
import { changePassword, deleteAccount, known, signOut } from './account'
import { fileFor, makeBackup, makeExport, noteBackup, readBackup, restore, type Backup } from './backup'
import { demo, sb } from './cloud'
import { fmt, key, nice } from './date'
import { all, get, patch, put, setSettings, uid, useSettings, useTable, type Folder, type Reminder } from './db'
import { nextOrder } from './defaults'
import { Entries } from './Entries'
import { hijriText, useQuran } from './faith'
import { del, editFolder, editHabit, editQuran, inkOn } from './forms'
import * as P from './icons'
import { LookFields, Themes } from './LookFields'
import { blocked, deviceOn, deviceState, ready, sendTest, turnOff, turnOn, upcoming } from './remind'
import { Studio } from './studioArt'
import { Icon, openForm, say } from './ui'

export const TABS = [['look', 'Look', 'Palette'], ['folders', 'Folders', 'Folder'], ['habits', 'Habits and targets', 'Target'], ['calendar', 'Calendar', 'CalendarBlank'], ['reminders', 'Reminders', 'Bell'], ['data', 'My data', 'DownloadSimple'], ['account', 'Account', 'LockKey']] as const
const Group = ({ title, children, note }: { title: string; children: ReactNode; note?: string }) => <section className="sgroup"><h2>{title}</h2>{note && <p className="snote">{note}</p>}{children}</section>

export function SettingsPage({ tab = 'look', decorate }: { tab?: string; decorate: () => void }) {
  const s = useSettings(), B = { look: Look, folders: Folders, habits: Habits, calendar: Calendar, reminders: Reminders, data: Data, account: Account }[tab] ?? Look
  return <main className="plan settings"><header className="shead slim-h" style={{ background: s.wall, color: inkOn(s.wall) }}><Studio /><div><h1>Settings</h1></div></header>
    <div className="sbody"><nav aria-label="Settings">{TABS.map(([k, l, ic]) => { const C = P[ic]; return <a key={k} href={'#settings-' + k} aria-current={tab === k ? 'page' : undefined}><C size={20} weight="duotone" /> {l}</a> })}</nav><div className="spane" key={tab}><B decorate={decorate} /></div></div></main>
}

function Look({ decorate }: { decorate: () => void }) {
  const s = useSettings()
  return <><Group title="Colour themes" note="A theme changes the wall, accent, paper and your eight starting folders together. Your entries stay as they are."><Themes /></Group>
    <Group title="Fine tuning"><LookFields /></Group>
    <Group title="Homepage"><h3><label htmlFor="my-name">Name in the greeting</label></h3><input id="my-name" value={s.name} maxLength={24} onChange={e => setSettings({ name: e.target.value })} /><p className="snote">Stickers, GIFs and the size, colour and order of your homepage cards are changed on the homepage itself, so you see them as you go.</p><button className="solid" onClick={decorate}><P.PaintBrush /> Decorate my homepage</button></Group></>
}
function Folders() {
  const every = useTable('folders'), fs = every.filter(f => !f.removed).sort((a, b) => a.order - b.order), gone = every.filter(f => f.removed)
  const swap = (i: number, by: number) => { const l = [...fs], [f] = l.splice(i, 1); l.splice(i + by, 0, f); l.forEach((x: Folder, order) => x.order !== order && patch('folders', x.id, { order })) }
  return <Group title="My folders" note="Press a folder to change its name, icon or colour. Inside each folder, “Arrange this page” moves, hides and resizes its sections."><div>{fs.map((f, i) => <div className="frow" key={f.id}><button className="fedit" onClick={() => editFolder(f)}><i style={{ background: f.deep, color: inkOn(f.deep) }}><Icon name={f.icon} size={20} /></i><span>{f.name}</span><P.PencilSimple /></button><button className="icon" aria-label={`Move ${f.name} up`} disabled={!i} onClick={() => swap(i, -1)}><P.ArrowUp /></button><button className="icon" aria-label={`Move ${f.name} down`} disabled={i === fs.length - 1} onClick={() => swap(i, 1)}><P.ArrowDown /></button></div>)}</div>
    <button className="solid" onClick={() => editFolder()}><P.FolderPlus /> New folder</button>{gone.length > 0 && <h3>Removed</h3>}{gone.map(f => <button key={f.id} className="text" onClick={() => patch('folders', f.id, { removed: false })}><P.ArrowCounterClockwise /> Bring back {f.name}</button>)}</Group>
}
const Count = ({ id, label, value, min, max, set, unit }: { id: string; label: string; value: number; min: number; max: number; set: (n: number) => void; unit: string }) => {
  const [t, setT] = useState(String(value)); useEffect(() => setT(String(value)), [value])
  const keep = (n: number) => { const v = Math.min(max, Math.max(min, Math.round(n))); v ? set(v) : 0; setT(String(v || value)) }
  return <div className="count"><label htmlFor={id}>{label}</label><div><button className="icon" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => keep(value - 1)}><P.Minus /></button><input id={id} inputMode="numeric" value={t} onChange={e => setT(e.target.value)} onBlur={() => keep(+t || value)} onKeyDown={e => e.key === 'Enter' && keep(+t || value)} /><button className="icon" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => keep(value + 1)}><P.Plus /></button><span>{unit}</span></div></div>
}
function Habits() {
  const s = useSettings(), hs = [...useTable('habits')].sort((a, b) => a.order - b.order), { q } = useQuran(), year = key(new Date()).slice(0, 4)
  const up = (i: number) => hs.forEach((h, n) => patch('habits', h.id, { order: n === i ? i - 1 : n === i - 1 ? i : n }))
  return <><Group title="Default habits" note="These are the habits waiting for you each day."><div>{hs.map((h, i) => <div className="frow" key={h.id}><button className="fedit" onClick={() => editHabit(h)}><i style={{ background: h.color ?? s.accent, color: inkOn(h.color ?? s.accent) }}><P.Check size={18} /></i><span>{h.name}<small>{!h.times || h.times === '7' ? 'Every day' : h.times === '1' ? 'Once a week' : `${h.times} days a week`}</small></span><P.PencilSimple /></button><button className="icon" aria-label={`Move ${h.name} up`} disabled={!i} onClick={() => up(i)}><P.ArrowUp /></button></div>)}</div><button className="solid" onClick={() => editHabit()}><P.Plus /> New habit</button></Group>
    <Group title="Targets"><Count id="t-water" label="Water each day" unit="glasses" value={s.waterTarget} min={1} max={20} set={waterTarget => setSettings({ waterTarget })} /><Count id="t-books" label={`Books in ${year}`} unit="books" value={s.bookGoals?.[year] ?? 50} min={1} max={500} set={n => setSettings({ bookGoals: { ...s.bookGoals, [year]: n } })} />
      <div className="count"><span>Qur’an each day</span><div><button className="text" onClick={editQuran}><P.PencilSimple /> {q.goal} {+q.goal === 1 ? 'page' : 'pages'}, {q.total} in my copy</button></div></div></Group></>
}
function Calendar() {
  const s = useSettings(), today = key(new Date()), shift = s.hijri ?? 0
  return <Group title="Calendar"><h3><label htmlFor="first-day">Week starts on</label></h3><select id="first-day" value={s.firstDay} onChange={e => setSettings({ firstDay: +e.target.value })}><option value={1}>Monday</option><option value={0}>Sunday</option><option value={6}>Saturday</option></select>
    <h3><label htmlFor="clock">Time</label></h3><select id="clock" value={s.clock ?? '12'} onChange={e => setSettings({ clock: e.target.value })}><option value="12">3:30 pm</option><option value="24">15:30</option></select>
    {hijriText(today) && <><h3><label htmlFor="hij">Hijri date</label></h3><p className="snote">Today is {hijriText(today, shift)}. Adjust it if Saudi Arabia’s announced date is different. Ramadan’s own dates are confirmed on the Ramadan page.</p><select id="hij" value={shift} onChange={e => setSettings({ hijri: +e.target.value })}>{[-2, -1, 0, 1, 2].map(n => <option key={n} value={n}>{n === 0 ? 'No change' : `${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? 'day' : 'days'}`}</option>)}</select></>}</Group>
}

/* ---------- reminders ---------- */
const EVERY = [0, 1, 2, 3, 4, 5, 6], IDEAS: [string, string, Partial<Reminder>][] = [['Plan my day', 'Notebook', { time: '07:30' }], ['Time for a glass of water', 'Drop', { time: '10:00', every: '120', until: '20:00' }], ['Tick off my habits', 'Check', { time: '20:30' }], ['Read a few pages', 'Quotes', { time: '21:00' }], ['Wind down for bed', 'MoonStars', { time: '22:30' }]]
const editReminder = (r?: Reminder, from: Partial<Reminder> = {}) => openForm({
  title: r ? 'Edit reminder' : 'New reminder', save: r ? 'Save reminder' : 'Add reminder', values: r ? { every: '', until: '', ...r } : { text: '', time: '09:00', days: EVERY, every: '', until: '', ...from },
  fields: [{ name: 'text', label: 'Remind me to', required: true, max: 80 }, { name: 'time', label: 'At', type: 'time', required: true, half: true }, { name: 'every', label: 'Repeat', type: 'select', half: true, options: [['', 'Once that day'], ['30', 'Every 30 minutes'], ['60', 'Every hour'], ['90', 'Every 1½ hours'], ['120', 'Every 2 hours'], ['180', 'Every 3 hours'], ['240', 'Every 4 hours']] }, { name: 'until', label: 'Until (when it repeats)', type: 'time' }, { name: 'days', label: 'On', type: 'days' }],
  onSave: v => { if (!v.days.length) return 'Please choose at least one day.'; if (v.every && !(v.until > v.time)) return 'A repeating reminder needs a later time to stop.'; put('reminders', { order: nextOrder(all('reminders')), on: true, ...r, ...v, text: v.text.trim(), until: v.every ? v.until : '', id: r?.id ?? uid() }) },
  onDelete: r && (() => del('reminders', r, 'Reminder')),
})
const daysText = (d: number[]) => d.length === 7 ? 'every day' : [1, 2, 3, 4, 5].every(x => d.includes(x)) && d.length === 5 ? 'Monday to Friday' : d.length === 2 && d.includes(0) && d.includes(6) ? 'weekends' : [1, 2, 3, 4, 5, 6, 0].filter(x => d.includes(x)).map(x => fmt(`2027-02-${String(7 + x).padStart(2, '0')}`, { weekday: 'short' })).join(', ')
function Reminders() {
  const s = useSettings(), rows = [...useTable('reminders')].sort((a, b) => a.time.localeCompare(b.time)), left = IDEAS.filter(([t]) => !rows.some(r => r.text === t)); useTable('events'); useTable('tasks'); useTable('letters')
  const next = upcoming()[0]
  return <><Group title="My reminders">{rows.map(r => <div className="frow" key={r.id}><button className="fedit" onClick={() => editReminder(r)}><span>{r.text}<small>{nice(r.time)}{r.every ? `, then every ${+r.every < 60 ? r.every + ' minutes' : +r.every === 60 ? 'hour' : +r.every / 60 + ' hours'} until ${nice(r.until!)}` : ''}, {daysText(r.days)}</small></span><P.PencilSimple /></button><button className="switch" role="switch" aria-checked={r.on} aria-label={r.text} onClick={() => patch('reminders', r.id, { on: !r.on })}><i /></button></div>)}
      <div className="ideas">{left.map(([t, ic, v]) => { const C = (P as any)[ic]; return <button key={t} onClick={() => editReminder(undefined, { text: t, ...v })}><C size={20} weight="duotone" /> {t}</button> })}<button onClick={() => editReminder()}><P.Plus size={20} /> Something of my own</button></div></Group>
    <Group title="From my planner"><h3><label htmlFor="r-ev">Events and appointments with a time</label></h3><select id="r-ev" value={s.remindEvents ?? ''} onChange={e => setSettings({ remindEvents: e.target.value })}><option value="">No reminder</option><option value="0">When they start</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select>
      <h3><label htmlFor="r-due">Deadlines and tests</label></h3><select id="r-due" value={s.remindDue ?? ''} onChange={e => setSettings({ remindDue: e.target.value })}><option value="">No reminder</option>{['16:00', '18:00', '20:00'].map(t => <option key={t} value={t}>The day before, at {nice(t)}</option>)}</select>
      <label className="tick"><input type="checkbox" checked={!!s.remindLetters} onChange={e => setSettings({ remindLetters: e.target.checked })} /> Tell me when a letter to myself is ready</label></Group>
    <Group title="Privacy" note="Notifications can appear on a locked screen. Until you tick this, every one says only “A gentle reminder”. Prayers, private days and the words of your letters are never included."><label className="tick"><input type="checkbox" checked={!!s.remindWords} onChange={e => setSettings({ remindWords: e.target.checked })} /> Show what each reminder is about</label></Group>
    <Device />{next && <p className="snote">Next reminder: {new Date(next.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at {nice(new Date(next.at).toTimeString().slice(0, 5))}.</p>}</>
}
function Device() {
  const [on, setOn] = useState(deviceOn()), [state, setState] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [test, setTest] = useState(''), why = blocked()
  const look = () => { if (sb) ready().then(setState) }
  useEffect(look, [])
  const flip = async () => { setBusy(true); setErr(''); if (on) { await turnOff(); setOn(false) } else { const e = await turnOn(); setErr(e); setOn(!e) } setBusy(false) }
  const tryIt = async () => { setTest('Sent. It should arrive within a minute or two, even if you close LAMHA.'); try { await sendTest() } catch { setTest('The test could not be sent. Check your connection and try again.'); return } setTimeout(async () => { const d = await deviceState(); if (d?.last && !(d.last >= 200 && d.last < 300)) setTest(`The notification service answered with code ${d.last || 'none'}. Turn notifications off and on again on this device, then try once more.`) }, 90000) }
  return <Group title="Notifications on this device" note="While LAMHA is open, reminders appear at the bottom of the page. With notifications on, they also arrive when it is closed. Each device has its own switch.">
    {why === 'preview' ? <p className="tip">This is the preview. The switch is on your real site.</p>
      : state === 'no' || state === 'partly' ? <Setup partly={state === 'partly'} again={look} />
      : why === 'home' ? <div className="tip"><b>First, add LAMHA to your Home Screen</b><ol className="steps"><li>Press the Share button, then “Add to Home Screen”.</li><li>Open LAMHA from its new icon and come back to this page.</li></ol></div>
      : why === 'browser' ? <p className="tip">This browser cannot show notifications. Chrome on your laptop can, and so can your iPhone and iPad once LAMHA is on the Home Screen.</p>
      : why === 'denied' ? <p className="tip">Notifications are blocked for this site. Allow them in your browser’s site settings or your device’s notification settings, then refresh this page.</p>
      : state === 'offline' ? <p className="tip">Connect to the internet to change this. <button className="text" onClick={look}>Try again</button></p>
      : state && <><div className="frow"><span className="sw">Notifications</span><button className="switch" role="switch" aria-checked={on} aria-label="Notifications on this device" disabled={busy} onClick={flip}><i /></button></div>{on && <button className="text" onClick={tryIt}><P.BellRinging /> Send me a test</button>}{test && <p className="snote" role="status">{test}</p>}<p className="snote">Open LAMHA at least once every two months to keep them coming.</p></>}
    {err && <p className="err" role="alert">{err}</p>}</Group>
}
function Setup({ partly, again }: { partly: boolean; again: () => void }) {
  const [done, setDone] = useState(false)
  const copy = async () => { const t = (await import('../supabase/setup.sql?raw')).default; try { await navigator.clipboard.writeText(t); setDone(true) } catch { const u = URL.createObjectURL(new Blob([t], { type: 'text/plain' })), a = document.createElement('a'); a.href = u; a.download = 'lamha-setup.txt'; a.click(); setDone(true) } }
  return <div className="tip"><b>{partly ? 'Your database could not switch on its timer' : 'One step in Supabase first'}</b><p>{partly ? 'Run the script once more. If it still says reminders could not be switched on, tell Claude.' : 'Your database needs its newest script. Nothing you have saved is touched.'}</p>
    <ol className="steps"><li><button className="text" onClick={copy}><P.Copy /> {done ? 'Copied. Copy again' : 'Copy the script'}</button></li><li>In Supabase, open your project, then SQL Editor, and start a new query.</li><li>Paste, then press Run. It should answer “LAMHA is ready”.</li></ol><button className="solid" onClick={again}>I have done it</button></div>
}

/* ---------- data ---------- */
const size = (n: number) => n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`
/** An installed iPhone or iPad app has no downloads, so the share sheet is used there. */
const shares = (f: File) => matchMedia('(display-mode: standalone)').matches && /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0 && !!navigator.canShare?.({ files: [f] })
const download = (f: File) => { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000) }
function Data() {
  const s = useSettings(), [busy, setBusy] = useState(''), [file, setFile] = useState<File | null>(null), [err, setErr] = useState(''), [b, setB] = useState<Backup | null>(null), [sure, setSure] = useState(false)
  const make = async (kind: 'backup' | 'export') => { setBusy(kind); setErr(''); setFile(null); try { const f = await (kind === 'backup' ? makeBackup() : makeExport()); if (shares(f)) setFile(f); else { download(f); say(`${f.name}, ${size(f.size)}, is in your downloads`) } if (kind === 'backup' && !shares(f)) noteBackup() } catch { setErr('That file could not be made on this device. Try again on your laptop.') } setBusy('') }
  const open = async (f?: File) => { if (!f) return; setErr(''); setB(null); setSure(false); setBusy('read'); try { setB(await readBackup(f)) } catch (e: any) { setErr(e.message) } setBusy('') }
  const go = async (replace: boolean) => { setBusy('restore'); try { const r = await restore(b!, replace); setB(null); setSure(false); say(r.n ? `${r.n} entries restored` : 'Nothing was missing', r.n || replace ? r.undo : undefined, 20000) } catch { setErr('The backup could not be restored, so nothing was changed. This device may be out of space.') } setBusy('') }
  return <><Group title="Backups" note="A backup holds everything: entries, photographs and how LAMHA looks. Keep it somewhere safe, because anyone who has the file can read it."><p>{s.backupAt ? `Last backup: ${new Date(s.backupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'You have not made a backup yet.'}</p>
      <div className="two"><button className="solid" disabled={!!busy} onClick={() => make('backup')}><P.DownloadSimple /> {busy === 'backup' ? 'Gathering…' : 'Download a backup'}</button><label className="ghost upload">{busy === 'read' ? 'Checking…' : <><P.UploadSimple /> Restore a backup</>}<input type="file" accept=".zip,application/zip" disabled={!!busy} onChange={e => { open(e.target.files?.[0]); e.target.value = '' }} /></label></div>
      {b && <div className="tip"><b>Backup from {new Date(b.made).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</b><p>{b.rows.length} entries and {b.pictures} {b.pictures === 1 ? 'picture' : 'pictures'}.{b.missing ? ` ${b.missing} ${b.missing === 1 ? 'picture is' : 'pictures are'} missing from the file.` : ''}</p>
        {sure ? <><p>Everything in LAMHA now, on all your devices, will be swapped for this backup. Anything added since then goes.</p><div className="two"><button className="solid" disabled={!!busy} onClick={() => go(true)}>{busy ? 'Restoring…' : 'Yes, replace everything'}</button><button className="text" onClick={() => setSure(false)}>Go back</button></div></>
          : <div className="two"><button className="solid" disabled={!!busy} onClick={() => go(false)}>Add back what is missing</button><button className="text" onClick={() => setSure(true)}>Replace everything</button><button className="text" onClick={() => setB(null)}>Cancel</button></div>}</div>}
      {err && <p className="err" role="alert">{err}</p>}</Group>
    <Group title="A copy to read" note="Your entries as tables for Excel, Numbers or Google Sheets, with your pictures alongside. Letters still sealed stay sealed."><button className="ghost" disabled={!!busy} onClick={() => make('export')}><P.Table /> {busy === 'export' ? 'Gathering…' : 'Export my data'}</button></Group>
    {file && <div className="tip"><b>{file.name}</b><p>{size(file.size)}, ready to save.</p><button className="solid" onClick={async () => { try { await navigator.share({ files: [file] }); if (/backup/.test(file.name)) noteBackup(); setFile(null) } catch { /* she closed the sheet */ } }}><P.UploadSimple /> Save it</button></div>}
    <Group title="Delete single entries" note="Find anything you have saved and delete it. You can undo straight afterwards."><Entries /></Group></>
}

/* ---------- account ---------- */
function Account() {
  const me = known(), [warn, setWarn] = useState(false), [busy, setBusy] = useState(false), [f, set] = useState({ now: '', next: '' }), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [del_, setDel] = useState(false), [pw, setPw] = useState(''), [word, setWord] = useState(''), [derr, setDerr] = useState('')
  if (demo || !sb) return <Group title="Account"><p className="tip">This is the preview, so there is no account here. On your real site this page changes your password, signs you out and deletes your account.</p></Group>
  return <><Group title="Account"><p>Signed in as <b>{me?.email}</b></p>{warn ? <><p className="err" role="alert">Some changes have not reached the cloud yet. Signing out now would lose them.</p><div className="two"><button className="solid" onClick={() => setWarn(false)}>Stay signed in</button><button className="text" onClick={() => signOut(true)}>Sign out and lose them</button></div></> : <button className="solid" disabled={busy} onClick={async () => { setBusy(true); if (!await signOut()) { setBusy(false); setWarn(true) } }}><P.SignOut /> {busy ? 'Saving first…' : 'Sign out on this device'}</button>}</Group>
    <Group title="Change my password"><form className="sform" onSubmit={async e => { e.preventDefault(); setErr(''); setMsg(''); const x = await changePassword(f.now, f.next); x ? setErr(x) : (set({ now: '', next: '' }), setMsg('Your new password is set.')) }}><input type="email" autoComplete="username" value={me?.email ?? ''} readOnly hidden /><label htmlFor="pw-now">Current password</label><input id="pw-now" type="password" autoComplete="current-password" value={f.now} onChange={e => set({ ...f, now: e.target.value })} /><label htmlFor="pw-new">New password</label><input id="pw-new" type="password" autoComplete="new-password" value={f.next} onChange={e => set({ ...f, next: e.target.value })} />{err && <p className="err" role="alert">{err}</p>}{msg && <p role="status">{msg}</p>}<button className="solid">Save new password</button></form></Group>
    <Group title="Delete my account" note="This removes your account, every entry and every photograph from LAMHA’s database. It cannot be undone, and only a backup you have downloaded can bring anything back.">{!del_ ? <button className="text" onClick={() => setDel(true)}><P.Trash /> Delete my account and data</button>
      : <form className="sform" onSubmit={async e => { e.preventDefault(); if (word.trim().toLowerCase() !== 'delete') return setDerr('Please write the word delete to confirm.'); setBusy(true); setDerr(''); const x = await deleteAccount(pw); setBusy(false); setDerr(x) }}><p>Sign out on your other devices first, so no copy stays on them.</p><label htmlFor="d-pw">Your password</label><input id="d-pw" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /><label htmlFor="d-w">Write the word delete</label><input id="d-w" autoComplete="off" autoCapitalize="none" value={word} onChange={e => setWord(e.target.value)} />{derr && <p className="err" role="alert">{derr}</p>}<div className="two"><button className="danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete everything for good'}</button><button type="button" className="text" onClick={() => { setDel(false); setPw(''); setWord(''); setDerr('') }}>Keep my account</button></div></form>}</Group></>
}
