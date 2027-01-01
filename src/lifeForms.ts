import { key } from './date'
import { all, get, patch, put, remove, uid, type Book, type Care, type Goal, type Milestone, type Move, type Quote, type Sleep } from './db'
import { nextOrder } from './defaults'
import { del } from './forms'
import { openForm, say } from './ui'

const now = () => key(new Date())
const seen = (xs: (string | undefined)[], base: string[]) => [...new Set([...xs.filter(Boolean) as string[], ...base])]

/* ---------- goals ---------- */
const CATS = ['Faith', 'Studies', 'Reading', 'Wellbeing', 'Creativity', 'Family and friends', 'New skills', 'Money']
/** A goal's deadline also lives in the calendar as a milestone of the year. */
function saveGoal(g: Goal) {
  put('goals', g)
  const id = 'goal' + g.id
  if (g.deadline) put('events', { ...get('events', id), id, goal: g.id, kind: 'deadline', title: g.title, date: g.deadline, milestone: true, done: g.status === 'done' })
  else if (get('events', id)) remove('events', id)
}
export const setGoalStatus = (g: Goal, status: Goal['status']) => { saveGoal({ ...g, status }); if (status === 'done') say('Completed. Well done.', () => saveGoal(g)) }
export const editGoal = (year: string, g?: Goal) => openForm({
  title: g ? 'Edit goal' : `New goal for ${year}`, save: g ? 'Save goal' : 'Add goal', values: g ?? { title: '', description: '', category: '', deadline: '', status: 'active' },
  fields: [{ name: 'title', label: 'Goal', required: true, max: 120 }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'category', label: 'Category', list: seen(all('goals').map(x => x.category), CATS), half: true, max: 40 }, { name: 'deadline', label: 'Deadline', type: 'date', half: true }, { name: 'status', label: 'Status', type: 'select', options: [['active', 'In progress'], ['paused', 'Paused'], ['done', 'Completed']] }],
  onSave: v => saveGoal({ progress: 0, order: nextOrder(all('goals')), year, ...g, title: v.title.trim(), description: v.description, category: v.category?.trim(), deadline: v.deadline, status: v.status, id: g?.id ?? uid() }),
  onDelete: g && (() => { const ms = all('milestones').filter(m => m.goal === g.id); remove('goals', g.id); ms.forEach(m => remove('milestones', m.id)); if (get('events', 'goal' + g.id)) remove('events', 'goal' + g.id); say('Goal deleted', () => { saveGoal(g); ms.forEach(m => put('milestones', m)) }, 10000) }), deleteLabel: 'Delete goal',
})
export const editMilestone = (m: Milestone) => openForm({ title: 'Milestone', save: 'Save', values: m, fields: [{ name: 'text', label: 'Milestone', required: true }], onSave: v => put('milestones', { ...m, text: v.text }), onDelete: () => del('milestones', m, 'Milestone') })

/* ---------- wellness ---------- */
export const MOVES = ['Walking', 'Stretching', 'Yoga or Pilates', 'Strength', 'Cardio', 'Dance', 'Swimming', 'Cycling', 'Sport', 'Other']
export const editMove = (date: string, m?: Move) => openForm({
  title: m ? 'Edit activity' : 'New activity', save: m ? 'Save' : 'Add activity', values: m ?? { name: '', kind: 'Walking', date, minutes: 20, notes: '' },
  fields: [{ name: 'name', label: 'Activity', required: true, max: 80, list: seen(all('moves').map(x => x.name), []) }, { name: 'kind', label: 'Type of movement', type: 'select', options: MOVES }, { name: 'minutes', label: 'Minutes', type: 'number', required: true, half: true, max: 1000 }, { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'notes', label: 'Notes', type: 'textarea' }],
  onSave: v => { const minutes = Math.round(+v.minutes); if (!(minutes > 0 && minutes <= 1440)) return 'Please enter between 1 and 1440 minutes.'; if (v.date > now()) return 'That date has not arrived yet.'; put('moves', { ...v, minutes, id: m?.id ?? uid() }) }, onDelete: m && (() => del('moves', m, 'Activity')),
})
export const editSleep = (date: string, s = get('sleeps', date)) => openForm({
  title: s ? 'Edit night' : 'A night’s sleep', save: 'Save night', values: s ? { ...s, date: s.id } : { date, bed: '', wake: '' },
  fields: [{ name: 'bed', label: 'Went to bed', type: 'time', required: true, half: true }, { name: 'wake', label: 'Woke up', type: 'time', required: true, half: true }, { name: 'date', label: 'The morning I woke up', type: 'date', required: true }],
  onSave: v => { if (v.bed === v.wake) return 'Those two times are the same.'; if (v.date > now()) return 'That morning has not arrived yet.'; if (v.date !== s?.id && get('sleeps', v.date)) return 'That morning is already saved. Press it in the list to change it.'; if (s && s.id !== v.date) remove('sleeps', s.id); put('sleeps', { id: v.date, bed: v.bed, wake: v.wake }) }, onDelete: s && (() => del('sleeps', s as Sleep, 'Night')),
})
export const editCare = (c?: Care) => openForm({ title: c ? 'Edit self-care' : 'New self-care', save: 'Save', values: c ?? { name: '' }, fields: [{ name: 'name', label: 'Something kind to do for yourself', required: true, max: 80 }], onSave: v => put('care', c ? { ...c, name: v.name } : { id: uid(), name: v.name, order: nextOrder(all('care')) }), onDelete: c && (() => del('care', c, 'Self-care')) })

/* ---------- books ---------- */
export const SHELVES: [Book['shelf'], string][] = [['reading', 'Currently Reading'], ['want', 'Want to Read'], ['done', 'Completed'], ['paused', 'DNF / Paused']]
export const SPINES = ['#6E1F2C', '#1F4A4A', '#9A5B2E', '#33465F', '#6F7B52', '#5F4A70', '#B5717A', '#3A2A1E', '#B08A3C', '#7E9AA6', '#D8C3A0', '#47675A']
export const num = (t: string) => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
const GENRES = ['Fantasy', 'Romance', 'Classics', 'Mystery', 'Historical fiction', 'Literary fiction', 'Science fiction', 'Young adult', 'Poetry', 'Islamic', 'Biography', 'Non-fiction', 'Self-development']
export const editBook = (b?: Book, shelf: Book['shelf'] = 'want', done?: (id: string) => void) => openForm({
  title: b ? 'Edit book' : 'New book', save: b ? 'Save book' : 'Add to library', values: b ? { ...b, pages: b.pages ?? '' } : { title: '', author: '', genre: '', shelf, pages: '', start: '', finish: '', color: SPINES[all('books').length % SPINES.length] },
  fields: [{ name: 'title', label: 'Title', required: true, max: 160 }, { name: 'author', label: 'Author', list: seen(all('books').map(x => x.author), []) }, { name: 'shelf', label: 'Shelf', type: 'select', options: SHELVES, half: true }, { name: 'pages', label: 'Number of pages', type: 'number', half: true, max: 20000 }, { name: 'genre', label: 'Genre', list: seen(all('books').map(x => x.genre), GENRES), max: 50 },
    { name: 'start', label: 'Started', type: 'date', half: true }, { name: 'finish', label: 'Finished', type: 'date', half: true }, { name: 'cover', label: 'Cover', type: 'image' }, { name: 'color', label: 'Spine colour', type: 'swatch', options: SPINES }],
  onSave: v => {
    const pages = v.pages === '' || v.pages == null ? undefined : Math.round(+v.pages)
    if (pages !== undefined && !(pages > 0)) return 'Pages need to be 1 or more.'
    if (v.start && v.finish && v.finish < v.start) return 'The finish date is before the start date.'
    if (v.start > now() || v.finish > now()) return 'Please choose dates up to today.'
    const id = b?.id ?? uid()
    put('books', { order: nextOrder(all('books')), ...b, ...v, title: v.title.trim(), author: v.author?.trim(), genre: v.genre?.trim(), pages, page: pages && b?.page ? Math.min(pages, b.page) : b?.page, id }); done?.(id)
  },
  onDelete: b && (() => { const qs = all('quotes').filter(q => q.book === b.id), ls = all('bookLogs').filter(l => l.book === b.id); remove('books', b.id); qs.forEach(q => remove('quotes', q.id)); ls.forEach(l => remove('bookLogs', l.id)); if (location.hash.startsWith('#book-')) location.hash = 'reading'; say(`${b.title} deleted`, () => { put('books', b); qs.forEach(q => put('quotes', q)); ls.forEach(l => put('bookLogs', l)) }, 10000) }), deleteLabel: 'Delete book',
})
/** Moves a book, filling in today's date where that is clearly what happened. */
export function shelve(b: Book, shelf: Book['shelf']) {
  if (shelf === b.shelf) return
  const t = now(), c: Partial<Book> = { shelf }
  if (shelf === 'reading') { c.finish = ''; if (!b.start) c.start = t }
  if (shelf === 'done') { if (!b.finish) c.finish = t; if (b.pages) c.page = b.pages }
  const log = `${b.id}_${t}`, was = get('bookLogs', log), rest = shelf === 'done' && b.shelf === 'reading' && b.pages ? b.pages - (b.page ?? 0) : 0
  patch('books', b.id, c); if (rest > 0 && c.finish === t) put('bookLogs', { id: log, book: b.id, date: t, pages: (was?.pages ?? 0) + rest })
  say(`Moved to ${SHELVES.find(s => s[0] === shelf)![1]}`, () => { put('books', b); if (rest > 0 && c.finish === t) was ? put('bookLogs', was) : remove('bookLogs', log) })
}
export function toPage(b: Book, page: number) {
  const t = now(), id = `${b.id}_${t}`, was = get('bookLogs', id), by = page - (b.page ?? 0); if (!by) return
  const pages = (was?.pages ?? 0) + by
  patch('books', b.id, { page }); pages > 0 ? put('bookLogs', { id, book: b.id, date: t, pages }) : was && remove('bookLogs', id)
}
export const editQuote = (book: string, q?: Quote) => openForm({ title: q ? 'Edit quote' : 'Favourite quote', save: 'Save quote', values: q ?? { text: '', page: '' }, fields: [{ name: 'text', label: 'Quote', type: 'textarea', required: true }, { name: 'page', label: 'Page (optional)', max: 12 }], onSave: v => put('quotes', q ? { ...q, ...v } : { id: uid(), book, text: v.text, page: v.page, order: nextOrder(all('quotes')) }), onDelete: q && (() => del('quotes', q, 'Quote')) })
export const swap = (t: 'care' | 'habits' | 'goals', rows: { id: string }[], i: number, by: number) => { const ids = rows.map(r => r.id), [x] = ids.splice(i, 1); ids.splice(i + by, 0, x); ids.forEach((id, order) => patch(t, id, { order })) }
