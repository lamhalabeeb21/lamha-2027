import { addDays, fmt, hhmm, key, mins } from './date'
import { all, get, patch, put, remove, uid, type Block, type Ev, type Folder, type Habit, type MonthGoal, type Period, type Photo, type RamadanItem, type Reading, type Tables, type Task } from './db'
import { FOLDERS, nextOrder } from './defaults'
import { QURAN, SURAHS, type Ramadan } from './faith'
import { openForm, say } from './ui'

export const COLORS = ['#B5616A', '#8E1B2A', '#D0875F', '#D9A441', '#6F7B52', '#8FB3A3', '#6F9C95', '#8FA6BD', '#33465F', '#A292B4', '#8A6A45']
export function del<K extends keyof Tables>(t: K, row: Tables[K], what: string) { remove(t, row.id); say(`${what} deleted`, () => put(t, row, row.sample)) }

export const editTask = (date: string, t?: Task) => openForm({
  title: t ? 'Edit task' : 'New task', save: t ? 'Save task' : 'Add task', values: t ?? { title: '', priority: 'medium', date, deadline: '' },
  fields: [{ name: 'title', label: 'Task', required: true }, { name: 'priority', label: 'Priority', type: 'select', options: [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] },
    { name: 'date', label: 'Do it on', type: 'date', required: true, half: true }, { name: 'deadline', label: 'Deadline (optional)', type: 'date', half: true }],
  onSave: v => put('tasks', t ? { ...t, ...v } : { ...v, id: uid(), done: false, order: nextOrder(all('tasks')) }),
  onDelete: t && (() => del('tasks', t, 'Task')),
})
export const editBlock = (date: string, b?: Block, start = '09:00') => openForm({
  title: b ? 'Edit activity' : 'New activity', save: b ? 'Save activity' : 'Add activity',
  values: b ?? { title: '', date, start, end: hhmm(Math.min(1439, mins(start) + 60)), color: COLORS[0] },
  fields: [{ name: 'title', label: 'Activity', required: true }, { name: 'start', label: 'Starts', type: 'time', required: true, half: true }, { name: 'end', label: 'Ends', type: 'time', required: true, half: true },
    { name: 'date', label: 'Day', type: 'date', required: true }, { name: 'color', label: 'Colour', type: 'swatch', options: COLORS }],
  onSave: v => { if (mins(v.end) <= mins(v.start)) return 'The end time needs to be after the start time.'; put('blocks', { ...v, id: b?.id ?? uid() }) },
  onDelete: b && (() => del('blocks', b, 'Activity')),
})
export const KINDS: Record<Ev['kind'], string> = { event: 'Event', appointment: 'Appointment', deadline: 'Deadline', reminder: 'Reminder' }
export const editEvent = (date: string, e?: Ev) => openForm({
  title: e ? 'Edit date' : 'New date', save: e ? 'Save' : 'Add to calendar', values: e ?? { title: '', kind: 'event', date, time: '', notes: '' },
  fields: [{ name: 'title', label: 'What is it?', required: true }, { name: 'kind', label: 'Type', type: 'select', options: Object.entries(KINDS) },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'time', label: 'Time (optional)', type: 'time', half: true }, { name: 'notes', label: 'Notes', type: 'textarea' }, { name: 'milestone', label: 'An important milestone for my year', type: 'check' }],
  onSave: v => put('events', { ...v, id: e?.id ?? uid() }), onDelete: e && (() => del('events', e, KINDS[e.kind])),
})
/** One form for anything on a given day, used by the week and the calendar. */
export const addTo = (date: string) => openForm({
  title: 'Add to ' + fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }), save: 'Add', values: { what: 'task', title: '', start: '', end: '' },
  fields: [{ name: 'title', label: 'What is it?', required: true }, { name: 'what', label: 'Type', type: 'select', options: [['task', 'Task'], ['block', 'Activity in the timetable'], ...Object.entries(KINDS) as [string, string][]] },
    { name: 'start', label: 'Time (not for tasks)', type: 'time', half: true }, { name: 'end', label: 'Ends (activities only)', type: 'time', half: true }],
  onSave: v => {
    const title = v.title.trim(), id = uid()
    if (v.what === 'task') put('tasks', { id, title, priority: 'medium', date, done: false, order: nextOrder(all('tasks')) })
    else if (v.what === 'block') {
      if (!v.start) return 'An activity needs a start time.'
      const end = v.end || hhmm(Math.min(1439, mins(v.start) + 60))
      if (mins(end) <= mins(v.start)) return 'The end time needs to be after the start time.'
      put('blocks', { id, date, start: v.start, end, title, color: COLORS[0] })
    } else put('events', { id, date, time: v.start, title, kind: v.what })
  },
})
export const editMonthGoal = (month: string, g?: MonthGoal) => openForm({
  title: g ? 'Edit goal' : 'New goal for ' + fmt(month + '-01', { month: 'long' }), save: g ? 'Save goal' : 'Add goal', values: g ?? { title: '' }, fields: [{ name: 'title', label: 'Goal', required: true }],
  onSave: v => put('monthGoals', g ? { ...g, title: v.title } : { id: uid(), month, title: v.title, done: false, order: nextOrder(all('monthGoals')) }), onDelete: g && (() => del('monthGoals', g, 'Goal')),
})
const SURAH_OPTS: [string, string][] = [['', 'Not set'], ...SURAHS.map((s, i) => [String(i + 1), `${i + 1}. ${s}`] as [string, string])]
const JUZ_OPTS: [string, string][] = [['', 'Not set'], ...Array.from({ length: 30 }, (_, i) => [String(i + 1), `Juz ${i + 1}`] as [string, string])]
const quranNow = () => get('quran', 'main') ?? QURAN
export const addPages = (date: string, r?: Reading) => { const q = quranNow(); openForm({
  title: r ? 'Edit reading' : 'Qur’an reading', save: r ? 'Save reading' : 'Add pages', values: r ?? { pages: q.goal, date, surah: q.surah, juz: q.juz },
  fields: [{ name: 'pages', label: 'Pages read', type: 'number', required: true, max: 2000, half: true }, { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'surah', label: 'Surah you reached', type: 'select', options: SURAH_OPTS }, { name: 'juz', label: 'Juz', type: 'select', options: JUZ_OPTS }],
  onSave: v => {
    const pages = Math.round(+v.pages)
    if (!(pages > 0)) return 'Please enter at least one page.'
    if (v.date > key(new Date())) return 'That date has not arrived yet.'
    put('readings', { id: r?.id ?? uid(), date: v.date, pages, surah: v.surah, juz: v.juz, round: r?.round ?? q.round })
    if (!r) put('quran', { ...q, surah: v.surah, juz: v.juz })
  }, onDelete: r && (() => del('readings', r, 'Reading')),
}) }
export const editQuran = () => openForm({
  title: 'My Qur’an', save: 'Save', values: { ...quranNow() },
  fields: [{ name: 'surah', label: 'Current Surah', type: 'select', options: SURAH_OPTS }, { name: 'juz', label: 'Current Juz', type: 'select', options: JUZ_OPTS }, { name: 'goal', label: 'Pages a day', type: 'number', required: true, half: true, max: 604 },
    { name: 'total', label: 'Pages in my copy', type: 'number', required: true, half: true, max: 3000 }, { name: 'by', label: 'I would like to finish by (optional)', type: 'date' }],
  onSave: v => { if (!(+v.goal > 0) || !(+v.total > 0)) return 'Page numbers need to be 1 or more.'; put('quran', { ...quranNow(), ...v, goal: Math.round(+v.goal), total: Math.round(+v.total) }) },
})
export const editPeriod = (p?: Period, ending = false) => { const today = key(new Date()); openForm({
  title: p ? 'Edit dates' : 'Start date', save: 'Save', values: p ? { ...p, end: p.end ?? (ending ? today : '') } : { start: today, end: '' },
  fields: [{ name: 'start', label: 'First day', type: 'date', required: true, half: true }, { name: 'end', label: 'Last day (when it ends)', type: 'date', half: true }],
  onSave: v => {
    const end = v.end || undefined
    if (v.start > today || (end && end > today)) return 'Please choose dates up to today.'
    if (end && end < v.start) return 'The last day needs to be after the first day.'
    if (all('periods').some(x => x.id !== p?.id && v.start <= (x.end ?? today) && (end ?? today) >= x.start)) return 'These dates overlap with ones already saved.'
    put('periods', { id: p?.id ?? uid(), start: v.start, end })
  }, onDelete: p && (() => del('periods', p, 'Entry')),
}) }
export const editRamadan = (r: Ramadan) => openForm({
  title: `Ramadan ${r.year}`, save: 'Save', values: { id: r.year, start: r.start, days: String(r.days), khatm: r.khatm, makeup: r.row?.makeup },
  fields: [{ name: 'start', label: 'First day of fasting', type: 'date', required: true }, { name: 'days', label: 'Length', type: 'select', options: [['29', '29 days'], ['30', '30 days']] }, { name: 'khatm', label: 'Times I hope to finish the Qur’an', type: 'number', required: true, max: 30 }, { name: 'makeup', label: 'Keep a count of fasts to make up later', type: 'check' }],
  onSave: v => { if (!(+v.khatm > 0)) return 'Please enter 1 or more.'; put('ramadan', { ...r.row, id: r.year, start: v.start, days: +v.days, khatm: Math.round(+v.khatm), makeup: !!v.makeup, confirmed: r.confirmed || v.start !== r.start }) },
})
export const editItem = (year: string, kind: RamadanItem['kind'], i?: RamadanItem) => openForm({
  title: { goal: 'Ramadan goal', learning: 'Something I am learning', reminder: 'Reminder' }[kind], save: 'Save', values: i ?? { text: '' }, fields: [{ name: 'text', label: 'Write it here', type: 'textarea', required: true }],
  onSave: v => put('ramadanItems', i ? { ...i, text: v.text } : { id: uid(), year, kind, text: v.text, done: false, order: nextOrder(all('ramadanItems')) }), onDelete: i && (() => del('ramadanItems', i, 'Entry')),
})
export const editHabit = (h?: Habit) => openForm({
  title: h ? 'Edit habit' : 'New habit', save: h ? 'Save habit' : 'Add habit', values: h ?? { name: '' }, fields: [{ name: 'name', label: 'Habit', required: true }],
  onSave: v => put('habits', h ? { ...h, name: v.name } : { id: uid(), name: v.name, order: nextOrder(all('habits')) }), onDelete: h && (() => del('habits', h, 'Habit')),
})
export const editPhoto = (p: Photo) => openForm({
  title: 'Photograph', save: 'Save caption', values: p, fields: [{ name: 'caption', label: 'Caption', max: 60 }],
  onSave: v => patch('photos', p.id, { caption: v.caption }), onDelete: () => del('photos', p, 'Photograph'), deleteLabel: 'Remove photograph',
})
export const editFolder = (f?: Folder, done?: (id: string) => void) => openForm({
  title: f ? 'Edit folder' : 'New folder', save: f ? 'Save folder' : 'Create folder', values: f ?? { name: '', icon: 'Flower', deep: '#5F4A70' },
  fields: [{ name: 'name', label: 'Folder name', required: true, max: 32 }, { name: 'icon', label: 'Icon', type: 'icon' }, { name: 'deep', label: 'Colour', type: 'swatch', options: FOLDERS.map(x => x.deep) }],
  onSave: v => {
    const changed = v.deep !== f?.deep
    const preset = FOLDERS.find(x => x.deep.toLowerCase() === v.deep.toLowerCase())
    const tones = changed ? { deep: v.deep, mid: preset?.mid ?? mix(v.deep, .45), pale: preset?.pale ?? mix(v.deep, .84) } : {}
    const id = f?.id ?? uid()
    put('folders', { ...(f ?? { id, order: nextOrder(all('folders')), mid: '', pale: '' }), name: v.name.trim(), icon: v.icon, deep: v.deep, ...tones } as Folder)
    done?.(id)
  },
  onDelete: f && (() => { patch('folders', f.id, { removed: true }); say(`${f.name} removed`, () => patch('folders', f.id, { removed: false })); location.hash = '' }), deleteLabel: 'Delete folder',
})
export const mix = (hex: string, k: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 250 * k).toString(16).padStart(2, '0')).join('')
/** Readable text colour for any chosen background. */
export const inkOn = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b > .2 ? '#3B2A25' : '#FFF8EC' }
export const carry = (rows: Task[], to: string) => { rows.forEach(t => patch('tasks', t.id, { date: to })); say(`${rows.length} ${rows.length === 1 ? 'task' : 'tasks'} moved`, () => rows.forEach(t => put('tasks', t, t.sample))) }
export const tomorrow = (d: string) => addDays(d, 1)
