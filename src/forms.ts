import { addDays, fmt, hhmm, key, mins } from './date'
import { all, get, patch, put, remove, uid, type Block, type Chapter, type Ev, type Folder, type Formula, type Habit, type MonthGoal, type Period, type Photo, type Question, type RamadanItem, type Reading, type Study, type Subject, type Tables, type Task } from './db'
import { FOLDERS, nextOrder, SUBJECTS } from './defaults'
import { QURAN, SURAHS, type Ramadan } from './faith'
import { editGoal } from './lifeForms'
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
export const KINDS: Record<Ev['kind'], string> = { event: 'Event', appointment: 'Appointment', deadline: 'Deadline', reminder: 'Reminder', test: 'Test', revision: 'Revision' }
const PLAIN = Object.entries(KINDS).filter(([k]) => k !== 'test' && k !== 'revision') as [string, string][]
export const editEvent = (date: string, e?: Ev) => e?.goal && get('goals', e.goal) ? editGoal(e.date.slice(0, 4), get('goals', e.goal)) : e?.kind === 'test' ? editTest(e.subject ?? '', e) : e?.kind === 'revision' ? editRevision(e.chapter!, e) : openForm({
  title: e ? 'Edit date' : 'New date', save: e ? 'Save' : 'Add to calendar', values: e ?? { title: '', kind: 'event', date, time: '', notes: '' },
  fields: [{ name: 'title', label: 'What is it?', required: true }, { name: 'kind', label: 'Type', type: 'select', options: PLAIN },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'time', label: 'Time (optional)', type: 'time', half: true }, { name: 'notes', label: 'Notes', type: 'textarea' }, { name: 'milestone', label: 'An important milestone for my year', type: 'check' }],
  onSave: v => put('events', { ...v, id: e?.id ?? uid() }), onDelete: e && (() => del('events', e, KINDS[e.kind])),
})
/** One form for anything on a given day, used by the week and the calendar. */
export const addTo = (date: string) => openForm({
  title: 'Add to ' + fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }), save: 'Add', values: { what: 'task', title: '', start: '', end: '' },
  fields: [{ name: 'title', label: 'What is it?', required: true }, { name: 'what', label: 'Type', type: 'select', options: [['task', 'Task'], ['block', 'Activity in the timetable'], ...PLAIN, ['test', 'Test']] },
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
export const editMonthGoal = (month: string, g?: MonthGoal, link = '') => openForm({
  title: g ? 'Edit goal' : 'New goal for ' + fmt(month + '-01', { month: 'long' }), save: g ? 'Save goal' : 'Add goal', values: g ?? { title: '', goal: link }, fields: [{ name: 'title', label: 'Goal', required: true }, { name: 'goal', label: 'Part of a yearly goal', type: 'select', options: [['', 'Not linked'], ...all('goals').filter(x => x.year === month.slice(0, 4)).map(x => [x.id, x.title] as [string, string])] }],
  onSave: v => put('monthGoals', g ? { ...g, title: v.title, goal: v.goal } : { id: uid(), month, title: v.title, goal: v.goal, done: false, order: nextOrder(all('monthGoals')) }), onDelete: g && (() => del('monthGoals', g, 'Goal')),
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
/* ---------- academics ---------- */
const subjectOpts = (): [string, string][] => [['', 'Not set'], ...subjectsNow().map(s => [s.id, s.name] as [string, string])]
const chapterOpts = (subject: string, none = 'Whole subject'): [string, string][] => [['', none], ...all('chapters').filter(c => c.subject === subject).sort((a, b) => a.order - b.order).map(c => [c.id, c.title] as [string, string])]
export const editSubject = (s?: Subject, done?: (id: string) => void) => openForm({
  title: s ? 'Edit subject' : 'New subject', save: s ? 'Save subject' : 'Create subject', values: s ? { ...s } : { name: '', deep: '#5F4A70', library: true },
  fields: [{ name: 'name', label: 'Subject', required: true, max: 32 }, { name: 'deep', label: 'Cover colour', type: 'swatch', options: [...SUBJECTS.map(x => x.deep), ...FOLDERS.slice(1, 7).map(x => x.deep)] },
    ...(s ? [{ name: 'mid', label: 'Second colour', type: 'swatch' as const, options: [...SUBJECTS.map(x => x.mid), ...COLORS.slice(2, 8)] }, { name: 'pale', label: 'Light colour', type: 'swatch' as const, options: [...SUBJECTS.map(x => x.pale), '#DFEAE3', '#E9E2EE'] }] : []), { name: 'library', label: 'Keep a formula and concept library', type: 'check' }],
  onSave: v => { const id = s?.id ?? uid(), preset = [...SUBJECTS, ...FOLDERS].find(x => x.deep === v.deep); put('subjects', { order: nextOrder(subjectsNow()), ...s, ...v, id, name: v.name.trim(), mid: v.mid ?? preset?.mid ?? mix(v.deep, .45), pale: v.pale ?? preset?.pale ?? mix(v.deep, .84) }); done?.(id) },
  onDelete: s && (() => { put('subjects', { ...s, removed: true }); say(`${s.name} removed`, () => put('subjects', { ...s, removed: false }), 10000); location.hash = 'academics' }), deleteLabel: 'Remove subject',
})
export const editChapter = (subject: string, c?: Chapter) => openForm({
  title: c ? 'Edit chapter' : 'New chapter', save: c ? 'Save chapter' : 'Add chapter', values: c ?? { title: '', description: '' },
  fields: [{ name: 'title', label: 'Chapter name', required: true, max: 120 }, { name: 'description', label: 'Description (optional)', type: 'textarea' }],
  onSave: v => put('chapters', c ? { ...c, title: v.title.trim(), description: v.description } : { id: uid(), subject, title: v.title.trim(), description: v.description, checks: [], order: nextOrder(all('chapters').filter(x => x.subject === subject)) }),
  onDelete: c && (() => {
    const qs = all('questions').filter(q => q.chapter === c.id), rv = all('events').filter(e => e.chapter === c.id && e.kind === 'revision')
    remove('chapters', c.id); qs.forEach(q => remove('questions', q.id)); rv.forEach(e => remove('events', e.id)); location.hash = 'subject-' + c.subject
    say(`${c.title} deleted`, () => { put('chapters', c); qs.forEach(q => put('questions', q)); rv.forEach(e => put('events', e)) }, 10000)
  }), deleteLabel: 'Delete chapter',
})
export const editTest = (subject: string, e?: Ev) => openForm({
  title: e ? 'Edit test' : 'New test', save: e ? 'Save test' : 'Add test', values: e ?? { title: '', date: key(new Date()), time: '', subject, chapter: '', score: '', outOf: '', notes: '' },
  fields: [{ name: 'title', label: 'Test', required: true }, { name: 'subject', label: 'Subject', type: 'select', options: subjectOpts() }, ...(subject ? [{ name: 'chapter', label: 'Chapter', type: 'select' as const, options: chapterOpts(subject) }] : []),
    { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'time', label: 'Time (optional)', type: 'time', half: true }, { name: 'score', label: 'My score (afterwards)', half: true, max: 8 }, { name: 'outOf', label: 'Out of', half: true, max: 8 }, { name: 'notes', label: 'Notes', type: 'textarea' }, { name: 'milestone', label: 'An important milestone for my year', type: 'check' }],
  onSave: v => { if ((v.score && !(+v.score >= 0)) || (v.outOf && !(+v.outOf > 0))) return 'Scores need to be numbers.'; put('events', { ...v, id: e?.id ?? uid(), kind: 'test', chapter: v.subject === subject ? v.chapter : '' }) },
  onDelete: e && (() => del('events', e, 'Test')),
})
export const addRevision = (c: Chapter, date: string) => { const id = uid(); put('events', { id, kind: 'revision', title: 'Revise ' + c.title, date, subject: c.subject, chapter: c.id }); say(`Revision set for ${fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}`, () => remove('events', id)) }
export const editRevision = (chapter: string, e?: Ev) => openForm({
  title: e ? 'Edit revision' : 'Plan a revision', save: 'Save', values: e ?? { date: addDays(key(new Date()), 7), done: false }, fields: [{ name: 'date', label: 'Revision date', type: 'date', required: true }, { name: 'done', label: 'Revised', type: 'check' }],
  onSave: v => { const c = get('chapters', chapter); put('events', { id: uid(), kind: 'revision', title: 'Revise ' + (c?.title ?? ''), subject: c?.subject, chapter, ...e, date: v.date, done: !!v.done }) }, onDelete: e && (() => del('events', e, 'Revision')),
})
export const editStudy = (subject: string, chapter = '', r?: Study) => openForm({
  title: r ? 'Edit study time' : 'Add study time', save: r ? 'Save' : 'Add time', values: r ?? { minutes: 45, date: key(new Date()), chapter, note: '' },
  fields: [{ name: 'minutes', label: 'Minutes', type: 'number', required: true, half: true, max: 1000 }, { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'chapter', label: 'Chapter', type: 'select', options: chapterOpts(subject) }, { name: 'note', label: 'What I worked on (optional)' }],
  onSave: v => { const minutes = Math.round(+v.minutes); if (!(minutes > 0 && minutes <= 1440)) return 'Please enter between 1 and 1440 minutes.'; if (v.date > key(new Date())) return 'That date has not arrived yet.'; put('studies', { ...v, minutes, subject, id: r?.id ?? uid() }) },
  onDelete: r && (() => del('studies', r, 'Study time')),
})
export const editFormula = (subject: string, chapter = '', x?: Formula) => openForm({
  title: x ? 'Edit formula or concept' : 'New formula or concept', save: x ? 'Save' : 'Add to library', values: x ?? { name: '', formula: '', explanation: '', chapter, notes: '' },
  fields: [{ name: 'name', label: 'Name', required: true }, { name: 'formula', label: 'Formula. Use ^ for powers and _ for small letters below: a^2, x_{max}' }, { name: 'explanation', label: 'Explanation', type: 'textarea' }, { name: 'chapter', label: 'Related chapter', type: 'select', options: chapterOpts(subject, 'None') }, { name: 'notes', label: 'Important notes', type: 'textarea' }],
  onSave: v => put('formulas', { order: nextOrder(all('formulas')), ...v, subject, id: x?.id ?? uid() }), onDelete: x && (() => del('formulas', x, 'Formula')),
})
export const editQuestion = (chapter: string, x?: Question) => openForm({
  title: x ? 'Edit question' : 'Important question', save: x ? 'Save question' : 'Add question', values: x ?? { text: '' }, fields: [{ name: 'text', label: 'Question', type: 'textarea', required: true }],
  onSave: v => put('questions', x ? { ...x, text: v.text } : { id: uid(), chapter, text: v.text, done: false, order: nextOrder(all('questions')) }), onDelete: x && (() => del('questions', x, 'Question')),
})
/** The five starting subjects exist without being stored; editing one saves it. */
export const merge = (rows: Subject[]) => [...SUBJECTS.map(s => rows.find(r => r.id === s.id) ?? s), ...rows.filter(r => !SUBJECTS.some(s => s.id === r.id))].sort((a, b) => a.order - b.order)
export const subjectsNow = () => merge(all('subjects'))
/** Darkens a colour until it reads clearly as text on the cream cards. */
export const readable = (hex: string) => { let c = hex; const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }; for (let i = 0; i < 20 && 1.03 / (lum(c) + .05) < 5.2; i++) c = '#' + [1, 3, 5].map(j => Math.round(parseInt(c.slice(j, j + 2), 16) * .92).toString(16).padStart(2, '0')).join(''); return c }
export const editHabit = (h?: Habit) => openForm({
  title: h ? 'Edit habit' : 'New habit', save: h ? 'Save habit' : 'Add habit', values: h ?? { name: '', times: '7' }, fields: [{ name: 'name', label: 'Habit', required: true }, { name: 'times', label: 'How often I hope to do it', type: 'select', options: [['7', 'Every day'], ...[6, 5, 4, 3, 2].map(n => [String(n), `${n} days a week`] as [string, string]), ['1', 'Once a week']] }, { name: 'color', label: 'Colour', type: 'swatch', options: FOLDERS.map(x => x.deep) }],
  onSave: v => put('habits', h ? { ...h, name: v.name, times: v.times, color: v.color } : { id: uid(), name: v.name, times: v.times, color: v.color, order: nextOrder(all('habits')) }), onDelete: h && (() => del('habits', h, 'Habit')),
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
/** A block's colour, deepened just enough for its light text to read clearly. */
export const firm = (hex: string) => { if (inkOn(hex) !== '#FFF8EC') return hex; let c = hex; const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }; for (let i = 0; i < 12 && .996 / (lum(c) + .05) < 4.6; i++) c = '#' + [1, 3, 5].map(j => Math.round(parseInt(c.slice(j, j + 2), 16) * .97).toString(16).padStart(2, '0')).join(''); return c }
export const carry = (rows: Task[], to: string) => { rows.forEach(t => patch('tasks', t.id, { date: to })); say(`${rows.length} ${rows.length === 1 ? 'task' : 'tasks'} moved`, () => rows.forEach(t => put('tasks', t, t.sample))) }
export const tomorrow = (d: string) => addDays(d, 1)
