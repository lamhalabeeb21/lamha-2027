import { addDays, key } from './date'
import { all, get, put, uid, type Folder, type Subject } from './db'

const f = (id: string, name: string, icon: string, deep: string, mid: string, pale: string, order: number): Folder => ({ id, name, icon, deep, mid, pale, order })
export const FOLDERS: Folder[] = [
  f('academics', 'Academics', 'GraduationCap', '#5E1A28', '#B5616A', '#F1DCD6', 0),
  f('faith', 'Faith', 'MoonStars', '#1F4A4A', '#6F9C95', '#DFEAE3', 1),
  f('growth', 'Personal Growth', 'Plant', '#8A4327', '#D0875F', '#F7E1D1', 2),
  f('wellness', 'Wellness', 'Leaf', '#47675A', '#8FB3A3', '#E2EDE5', 3),
  f('reading', 'Reading Room', 'Books', '#3A2A1E', '#8A6A45', '#EADFCB', 4),
  f('future', 'Future Me', 'EnvelopeSimple', '#564664', '#A292B4', '#E9E2EE', 5),
  f('wins', 'Little Wins', 'Medal', '#8A5E14', '#D9A441', '#FAEBCB', 6),
  f('memory', 'Memory Lane', 'Camera', '#7A4A3F', '#C08F7C', '#F0DFD0', 7),
]
export const SUBJECTS: Subject[] = ([
  ['physics', 'Physics', '#5A0F1C', '#8E1B2A', '#C48A8A', true], ['chemistry', 'Chemistry', '#6D2135', '#D9A9AE', '#F6E9DF', true], ['maths', 'Mathematics', '#33465F', '#8FA6BD', '#F3EDDF', true],
  ['computing', 'Computer Science', '#6F7B52', '#A9B79B', '#F7F3E4', false], ['english', 'English', '#A8636B', '#7A5543', '#F1E4CD', false],
] as const).map(([id, name, deep, mid, pale, library], order) => ({ id, name, art: id, deep, mid, pale, library, order }))
// id, title, width out of 12, place on a phone
export const CARDS: [string, string, number, number][] = [
  ['priorities', 'Top three', 5, 0], ['progress', 'Today in bloom', 3, 7], ['collage', 'Pinned up', 4, 8],
  ['timetable', 'Timetable', 4, 1], ['todo', 'To-do', 4, 2], ['calendar', 'Calendar', 4, 6],
  ['prayers', 'Prayers', 7, 3], ['water', 'Water', 5, 4],
  ['habits', 'Habits', 8, 5], ['upcoming', 'Coming up', 4, 9], ['affirmation', 'Affirmation', 12, 10],
]
export const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']
export const FONTS: Record<string, [string, string, string]> = {
  editorial: ['Cormorant & DM Sans', "'Cormorant Garamond Variable'", "'DM Sans Variable'"],
  classic: ['Playfair & Jost', "'Playfair Display Variable'", "'Jost Variable'"],
  soft: ['Lora & Figtree', "'Lora Variable'", "'Figtree Variable'"],
}
export const PAPERS: Record<string, [string, string]> = {
  ivory: ['Ivory', '#FBF6EC'], parchment: ['Parchment', '#F3E9D8'], blush: ['Blush', '#F9ECE6'],
  sage: ['Sage mist', '#EFF1E6'], lined: ['Ruled', '#FBF6EC'], graph: ['Graph', '#FAF6EE'],
}
/** Whole-site colour themes. Two missing tones are mixed from the first. */
export const THEMES: Record<string, { name: string; wall: string; accent: string; paper: string; folders: Record<string, string[]> }> = {
  lamha: { name: 'LAMHA', wall: '#EBCFC2', accent: '#7A2536', paper: 'ivory', folders: Object.fromEntries(FOLDERS.map(x => [x.id, [x.deep, x.mid, x.pale]])) },
  rose: { name: 'Rose garden', wall: '#E9C8CB', accent: '#8C2F4B', paper: 'blush', folders: { academics: ['#7A2340'], faith: ['#5E4A63'], growth: ['#A34F5A'], wellness: ['#5F6F50'], reading: ['#4A2B33'], future: ['#7C5C86'], wins: ['#9A5A30'], memory: ['#8E5560'] } },
  olive: { name: 'Olive grove', wall: '#D3DACB', accent: '#56683F', paper: 'sage', folders: { academics: ['#3F4F2E'], faith: ['#2F5B53'], growth: ['#8A5A2F'], wellness: ['#587350'], reading: ['#4A3A22'], future: ['#6B6240'], wins: ['#86691B'], memory: ['#7A5A45'] } },
  sea: { name: 'Sea glass', wall: '#CCD6DE', accent: '#33566B', paper: 'ivory', folders: { academics: ['#24465C'], faith: ['#1F5A5C'], growth: ['#7A6548'], wellness: ['#447570'], reading: ['#2F3542'], future: ['#56628A'], wins: ['#8F6C30'], memory: ['#6E5A66'] } },
  apricot: { name: 'Apricot tea', wall: '#F0D2B4', accent: '#A04E3A', paper: 'parchment', folders: { academics: ['#8E3B2E'], faith: ['#3F6661'], growth: ['#A85A30'], wellness: ['#5F7553'], reading: ['#5B3A26'], future: ['#84546E'], wins: ['#96660F'], memory: ['#8F5342'] } },
  midnight: { name: 'Midnight library', wall: '#2E3350', accent: '#5F4A70', paper: 'parchment', folders: { academics: ['#4B1D2B'], faith: ['#1C3B47'], growth: ['#6E3B22'], wellness: ['#39523F'], reading: ['#2B1F1A'], future: ['#3A3158'], wins: ['#6F5014'], memory: ['#5B3A36'] } },
}
export const WALLS = ['#EBCFC2', '#E9D9BC', '#D3DACB', '#CCD6DE', '#DCCFDF', '#6A2433', '#2F4A48', '#3B2A25']
export const ACCENTS = ['#7A2536', '#A04E3A', '#8A5E14', '#56683F', '#33566B', '#5F4A70']

export function seed(examples: boolean) {
  const s = get('settings', 'app')
  if (s?.seeded) return
  const today = key(new Date())
  put('settings', { id: 'app', name: 'Lamha', waterTarget: 8, affirmation: 'I can take my time and still arrive.', fonts: 'editorial', paper: 'ivory', wall: '#EBCFC2', accent: '#7A2536', firstDay: 1, seeded: true })
  FOLDERS.forEach(x => put('folders', x))
  CARDS.forEach(([id, , span], order) => put('cards', { id, span, order }))
  ;['Read Qur’an', 'Read books', 'Study', 'Complete daily prayers', 'Limit unnecessary screen time'].forEach((name, order) =>
    put('habits', { id: 'h' + order, name, order, kind: order === 3 ? 'prayers' : undefined }))
  put('stickers', { id: uid(), art: 'flower', anchor: 'priorities', x: 92, y: 88, size: 92, rot: 18 })
  put('stickers', { id: uid(), art: 'seal', anchor: 'upcoming', x: 88, y: 5, size: 66, rot: -10 })
  put('stickers', { id: uid(), art: 'butterfly', anchor: 'calendar', x: 93, y: 3, size: 64, rot: 14 })
  if (!examples) return
  // Example entries: flagged so one button removes them all.
  const t = (title: string, priority: any, done: boolean, order: number, deadline?: string) => put('tasks', { id: uid(), title, priority, done, order, date: today, deadline }, true)
  t('Set up my subject folders', 'high', true, 0)
  t('Physics study session', 'high', false, 1, addDays(today, 2))
  t('Pack bag for tomorrow', 'medium', false, 2)
  t('Return library book', 'low', false, 3, addDays(today, 4))
  ;['Finish one study session', 'Read before bed', 'Call a friend'].forEach((text, slot) => put('priorities', { id: `${today}_${slot}`, date: today, slot, text, done: slot === 0 }, true))
  ;[['09:00', '10:30', 'Study', '#B5616A'], ['11:00', '12:00', 'Walk outside', '#8FB3A3'], ['16:00', '17:30', 'Physics', '#8E1B2A'], ['20:30', '21:30', 'Reading', '#8A6A45']]
    .forEach(([start, end, title, color]) => put('blocks', { id: uid(), date: today, start, end, title, color }, true))
  put('events', { id: uid(), date: addDays(today, 1), time: '15:00', title: 'Coffee with a friend', kind: 'event' }, true)
  put('events', { id: uid(), date: addDays(today, 5), title: 'Essay due', kind: 'deadline' }, true)
  put('events', { id: uid(), date: addDays(today, 9), time: '10:30', title: 'Dentist', kind: 'appointment' }, true)
  for (let i = 1; i < 19; i++) ['h0', 'h1', 'h2', 'h4'].forEach((h, n) => {
    if ((i * 7 + n * 5) % 4 || i < 3 - n) { const date = addDays(today, -i); put('habitLogs', { id: `${h}_${date}`, habit: h, date }, true) }
  })
}
export const nextOrder = (rows: { order: number }[]) => rows.reduce((m, r) => Math.max(m, r.order), -1) + 1
export const folders = () => all('folders').filter(x => !x.removed).sort((a, b) => a.order - b.order)
