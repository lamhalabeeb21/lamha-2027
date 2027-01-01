import { useState, type CSSProperties } from 'react'
import { daysBetween, fmt, useFollow } from './date'
import { patch, setSettings, useSettings, useTable, type Book, type Folder } from './db'
import { editFolder, inkOn } from './forms'
import { editBook, editQuote, num, SHELVES, shelve, toPage } from './lifeForms'
import { tone } from './Academics'
import { LibraryArt } from './folderArt'
import { Box } from './Plan'
import { Foot } from './layout'
import * as P from './icons'
import { openForm, readImage, Upload, useBlob } from './ui'

const open = (h: string) => { location.hash = h }
/** Her own cover, or one designed from the title and colour until she adds it. */
const ART = [
  <><path d="M12 12H188V288H12ZM20 20H180V280H20Z" /><path d="M100 206l9 16-9 16-9-16Z" fill="currentColor" /><path d="M30 222H80M120 222H170" /></>,
  <><path d="M40 300V212Q44 166 100 138Q156 166 160 212V300M54 300V216Q58 180 100 158Q142 180 146 216V300" /><circle cx="100" cy="226" r="20" fill="currentColor" /></>,
  <>{[190, 208, 226, 244, 262, 280].map((y, i) => <path key={y} d={`M-10 ${y}Q${25 + i * 4} ${y - 20} 60 ${y}T130 ${y}T210 ${y}`} />)}<circle cx="150" cy="158" r="17" fill="currentColor" /></>,
  <><path d="M100 300Q106 220 98 150" />{[0, 1, 2, 3].map(i => <g key={i} fill="currentColor"><path d={`M101 ${268 - i * 30}Q128 ${262 - i * 30} 142 ${232 - i * 30}Q112 ${234 - i * 30} 101 ${268 - i * 30}ZM101 ${254 - i * 30}Q74 ${248 - i * 30} 60 ${218 - i * 30}Q90 ${220 - i * 30} 101 ${254 - i * 30}Z`} /></g>)}</>,
  <><path d="M118 168a44 44 0 1 0 28 72a36 36 0 1 1-28-72Z" fill="currentColor" />{[[40, 180], [164, 186], [56, 262], [160, 272], [30, 226]].map(([x, y]) => <path key={x} fill="currentColor" d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z`} />)}</>,
]
export function Cover({ b }: { b: Book }) {
  const u = useBlob(b.cover)
  return <span className="cover" style={{ background: b.color, color: inkOn(b.color) }}>{u ? <img src={u} alt="" /> : <><svg viewBox="0 0 200 300" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">{ART[num(b.title) % 5]}</svg><span><b>{b.title}</b><small>{b.author}</small></span></>}</span>
}
const Stars = ({ b }: { b: Book }) => <span className="stars" role="img" aria-label={`${b.rating} out of 5`}>{[1, 2, 3, 4, 5].map(n => <P.Star key={n} weight={n <= (b.rating ?? 0) ? 'fill' : 'regular'} />)}</span>
const part = (b: Book) => b.pages ? Math.min(100, Math.round((b.page ?? 0) / b.pages * 100)) : 0
const SORTS: [string, string, (a: Book, b: Book) => number][] = [['new', 'Newest first', (a, b) => b.order - a.order], ['title', 'Title', (a, b) => a.title.localeCompare(b.title)], ['author', 'Author', (a, b) => (a.author || '~').localeCompare(b.author || '~')], ['genre', 'Genre', (a, b) => (a.genre || '~').localeCompare(b.genre || '~')], ['rating', 'Rating', (a, b) => (b.rating ?? 0) - (a.rating ?? 0)], ['pages', 'Pages', (a, b) => (b.pages ?? 0) - (a.pages ?? 0)], ['finish', 'Finished', (a, b) => (b.finish || '').localeCompare(a.finish || '')]]

export function ReadingRoom({ f, today }: { f: Folder; today: string }) {
  const books = useTable('books'), s = useSettings(), view = s.bookView ?? 'shelf', [only, setOnly] = useState(''), [q, setQ] = useState(''), [sort, setSort] = useState('new')
  const k = q.trim().toLowerCase(), list = books.filter(b => (!only || b.shelf === only) && (!k || [b.title, b.author, b.genre].join(' ').toLowerCase().includes(k))).sort(SORTS.find(x => x[0] === sort)![2]), now = books.filter(b => b.shelf === 'reading')
  const groups = SHELVES.map(([id, name]) => [id, name, list.filter(b => b.shelf === id)] as const).filter(x => only ? x[0] === only : x[2].length)
  return <main className="acad plan room" style={tone(f)}>
    <header className="shead" style={{ background: f.deep, color: inkOn(f.deep) }}><LibraryArt /><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <div className="cards">
      {now.length > 0 && <Box id="b-now" title="Currently reading" span={12} tab={2}><div className="nowr">{now.map(b => <div key={b.id}><button onClick={() => open('book-' + b.id)} aria-label={`Open ${b.title}`}><Cover b={b} /></button><div><b>{b.title}</b><small>{b.author}</small><PageStep b={b} /></div></div>)}</div></Box>}
      <section className="lib" style={{ '--span': 12, '--tab': 2 } as CSSProperties}>
        <div className="gtop"><h2>My library</h2><div className="seg" role="group" aria-label="View">{[['shelf', 'Bookshelf'], ['covers', 'Covers'], ['table', 'Table']].map(([v, l]) => <button key={v} aria-pressed={view === v} onClick={() => setSettings({ bookView: v })}>{l}</button>)}</div><button className="solid" onClick={() => editBook(undefined, (only || 'want') as Book['shelf'], id => open('book-' + id))}><P.Plus /> Book</button></div>
        {books.length > 0 && <><div className="chips">{[['', 'All'], ...SHELVES].map(([id, l]) => <button key={id} aria-pressed={only === id} onClick={() => setOnly(id)}>{l} {books.filter(b => !id || b.shelf === id).length}</button>)}</div><div className="find"><input id="book-q" type="search" aria-label="Search books" placeholder="Title, author or genre" value={q} onChange={e => setQ(e.target.value)} /><select id="book-sort" aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></>}
        {!books.length ? <div className="case"><h3>Your shelves</h3><div className="spines bare"><p>Waiting for the first book.</p></div><div className="spines bare" /></div> : !list.length ? <p className="empty">{k ? 'No book matches that.' : 'Nothing on this shelf yet.'}</p>
          : view === 'shelf' ? <div className="case">{groups.map(([id, name, bs]) => <section key={id} aria-label={name}><h3>{name}</h3><div className="spines">{bs.map(b => { const n = num(b.id + b.title); return <button key={b.id} className={'s' + n % 4} title={b.title} aria-label={`${b.title}${b.author ? ' by ' + b.author : ''}`} style={{ background: b.color, color: inkOn(b.color), width: 38 + Math.min(30, (b.pages ?? 260) / 20), height: 146 + n % 42, marginTop: 48 - n % 42 }} onClick={() => open('book-' + b.id)}><span>{b.title}</span></button> })}</div></section>)}</div>
          : view === 'covers' ? <div className="covers">{list.map(b => <button key={b.id} onClick={() => open('book-' + b.id)}><Cover b={b} /><b>{b.title}</b><small>{b.author}</small>{b.rating ? <Stars b={b} /> : <small>{SHELVES.find(x => x[0] === b.shelf)![1]}</small>}</button>)}</div>
          : <div className="tablew"><table><thead><tr>{[['title', 'Title'], ['author', 'Author'], ['genre', 'Genre'], ['', 'Shelf'], ['pages', 'Pages'], ['', 'Started'], ['finish', 'Finished'], ['rating', 'Rating']].map(([v, l]) => <th key={l} className={'c-' + l} aria-sort={v && v === sort ? 'other' : undefined}>{v ? <button onClick={() => setSort(v)}>{l}{v === sort && <P.ArrowDown />}</button> : l}</th>)}</tr></thead>
            <tbody>{list.map(b => <tr key={b.id}><td className="c-Title"><button onClick={() => open('book-' + b.id)}>{b.title}</button></td><td className="c-Author">{b.author}</td><td className="c-Genre">{b.genre}</td><td className="c-Shelf"><select aria-label={`Shelf for ${b.title}`} value={b.shelf} onChange={e => shelve(b, e.target.value as Book['shelf'])}>{SHELVES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td><td className="c-Pages">{b.pages}</td><td className="c-Started">{b.start && fmt(b.start, { day: 'numeric', month: 'short', year: '2-digit' })}</td><td className="c-Finished">{b.finish && fmt(b.finish, { day: 'numeric', month: 'short', year: '2-digit' })}</td><td className="c-Rating">{b.rating ? <Stars b={b} /> : ''}</td></tr>)}</tbody></table></div>}
      </section>
      <Challenge books={books} today={today} />
    </div><Foot own={f.id} /></main>
}

function Challenge({ books, today }: { books: Book[]; today: string }) {
  const goals = useSettings().bookGoals ?? {}, [year, setYear] = useFollow(today.slice(0, 4)), goal = goals[year] ?? 50, done = books.filter(b => b.shelf === 'done' && b.finish?.startsWith(year)).sort((a, b) => a.finish!.localeCompare(b.finish!)), left = Math.max(0, goal - done.length), [m, setM] = useState(-1), undated = books.filter(b => b.shelf === 'done' && !b.finish).length
  const per = Array.from({ length: 12 }, (_, i) => done.filter(b => +b.finish!.slice(5, 7) === i + 1)), top = Math.max(4, ...per.map(x => x.length)), pages = (bs: Book[]) => bs.reduce((n, b) => n + (b.pages ?? 0), 0), shown = m < 0 ? done : per[m], monthsLeft = daysBetween(today, year + '-12-31') / 30.4, rated = done.filter(b => b.rating)
  const edit = () => openForm({ title: `Reading goal for ${year}`, save: 'Save goal', values: { n: goal }, fields: [{ name: 'n', label: 'Books I would like to read', type: 'number', required: true, max: 1000 }], onSave: v => { const n = Math.round(+v.n); if (!(n > 0 && n <= 1000)) return 'Please choose between 1 and 1000 books.'; setSettings({ bookGoals: { ...goals, [year]: n } }) } })
  return <><Box id="b-goal" title={`${goal} books in ${year}`} span={12} tab={2}><div className="mover"><button className="icon" aria-label="Previous reading year" onClick={() => { setYear(String(+year - 1)); setM(-1) }}><P.CaretLeft /></button><button className="icon" aria-label="Next reading year" onClick={() => { setYear(String(+year + 1)); setM(-1) }}><P.CaretRight /></button></div>
      <div className="fifty" role="progressbar" aria-label="Books completed" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, done.length)}>{Array.from({ length: Math.min(200, Math.max(goal, done.length)) }, (_, i) => { const b = done[i], n = i * 7 % 11 * 2; return <i key={i} title={b?.title} className={b ? 'on' : ''} style={{ height: 44 + n % 22, background: b?.color }} /> })}</div>
      <div className="trio"><p><b className="big">{done.length}</b>completed</p><p><b className="big">{left}</b>to go</p><p><b className="big">{Math.min(100, Math.round(done.length / goal * 100))}%</b>of your goal</p>{left > 0 && year === today.slice(0, 4) && monthsLeft > 1 && <p><b className="big">{Math.ceil(left / monthsLeft)}</b>a month would get you there</p>}</div>
      <p className="foot"><button className="text" onClick={edit}><P.PencilSimple /> Change goal</button>{undated > 0 && <span>{undated} completed without a finish date, so not counted here</span>}</p></Box>
    <Box id="b-months" title="Month by month" span={6} tab={2}><div className="cols">{per.map((x, i) => <button key={i} aria-pressed={m === i} aria-label={`${fmt(`${year}-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' })}, ${x.length} ${x.length === 1 ? 'book' : 'books'}`} onClick={() => setM(m === i ? -1 : i)}><em>{x.length || ''}</em><u style={{ height: x.length / top * 74 + '%' }} /><small>{'JFMAMJJASOND'[i]}</small></button>)}</div><div className="trio"><p><b className="big">{pages(shown).toLocaleString('en-GB')}</b>pages in {m < 0 ? 'finished books' : 'that month’s books'}</p>{rated.length > 0 && m < 0 && <p><b className="big">{(rated.reduce((n, b) => n + b.rating!, 0) / rated.length).toFixed(1)}</b>average rating</p>}</div></Box>
    <Box id="b-hist" title={m < 0 ? 'Reading history' : `Finished in ${fmt(`${year}-${String(m + 1).padStart(2, '0')}-01`, { month: 'long' })}`} span={6} tab={2}><ul className="tasks hist">{[...shown].reverse().map(b => <li key={b.id}><button className="row" onClick={() => open('book-' + b.id)}><i style={{ background: b.color }} /><span>{b.title}<small>{[fmt(b.finish!, { day: 'numeric', month: 'long' }), b.author].filter(Boolean).join(', ')}</small></span>{b.rating ? <Stars b={b} /> : null}</button></li>)}</ul>{!shown.length && <p className="empty">{m < 0 ? 'Finished books will gather here.' : 'No books finished that month.'}</p>}</Box></>
}

function PageStep({ b }: { b: Book }) {
  const [v, set] = useState<string | null>(null), save = () => { if (v === null) return; const n = Math.round(+v); if (v !== '' && n >= 0) toPage(b, b.pages ? Math.min(b.pages, n) : n); set(null) }
  return <div className="pstep">{b.pages ? <><div className="prog"><i style={{ width: part(b) + '%' }} /></div></> : null}<form onSubmit={e => { e.preventDefault(); save() }}><label htmlFor={'pg' + b.id}>Page</label><input id={'pg' + b.id} type="number" inputMode="numeric" min={0} max={b.pages} value={v ?? b.page ?? ''} onChange={e => set(e.target.value)} onBlur={save} />{b.pages && <span>of {b.pages}, {part(b)}%</span>}</form><button className="text" onClick={() => shelve(b, 'done')}><P.Check /> Finished it</button></div>
}

export function BookPage({ id, today }: { id: string; today: string }) {
  const b = useTable('books').find(x => x.id === id), quotes = useTable('quotes').filter(q => q.book === id).sort((a, c) => a.order - c.order), logs = useTable('bookLogs').filter(l => l.book === id), f = useTable('folders').find(x => x.id === 'reading')!
  if (!b) return <main className="acad plan"><header className="shead slim-h" style={{ background: f.deep, color: inkOn(f.deep) }}><div><h1>Not here any more</h1><button className="ghost" onClick={() => open('reading')}><P.ArrowLeft /> {f.name}</button></div></header></main>
  const t = { deep: b.color, mid: b.color, pale: f.pale }
  return <main className="acad plan bookp" style={tone(t)}>
    <header className="bhead" style={{ background: f.deep, color: inkOn(f.deep) }}><button className="back" onClick={() => open('reading')}><P.ArrowLeft /> {f.name}</button><div className="stand"><Cover b={b} /></div><div><h1>{b.title}</h1>{b.author && <p className="date">{b.author}</p>}{b.genre && <p>{b.genre}</p>}
      <div className="rate" role="group" aria-label="My rating">{[1, 2, 3, 4, 5].map(n => <button key={n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} aria-pressed={(b.rating ?? 0) >= n} onClick={() => patch('books', id, { rating: b.rating === n ? undefined : n })}><P.Star weight={(b.rating ?? 0) >= n ? 'fill' : 'regular'} /></button>)}</div>
      <p className="acts"><button className="ghost" onClick={() => editBook(b)}><P.PencilSimple /> Edit book</button><Upload className="ghost" label={<><P.ImageSquare /> {b.cover ? 'Change cover' : 'Add cover'}</>} onFiles={async x => { const c = x[0] && await readImage(x[0]); if (c) patch('books', id, { cover: c }) }} /></p></div></header>
    <div className="cards">
      <Box id="b-state" title="Where it lives" span={5} tab={2}><div className="chips">{SHELVES.map(([v, l]) => <button key={v} aria-pressed={b.shelf === v} onClick={() => shelve(b, v)}>{l}</button>)}</div>{b.shelf === 'reading' && <PageStep b={b} />}
        <dl>{([['Started', b.start && fmt(b.start, { day: 'numeric', month: 'long', year: 'numeric' })], ['Finished', b.finish && fmt(b.finish, { day: 'numeric', month: 'long', year: 'numeric' })], ['Pages', b.pages], ['Read on', logs.length ? `${logs.length} ${logs.length === 1 ? 'day' : 'days'}${logs.some(l => l.date === today) ? ', including today' : ''}` : '']] as const).map(([k, v]) => v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null)}</dl></Box>
      <Box id="b-review" title="My review" span={7} tab={2}><textarea id="review" className="ruled" aria-label="My review" rows={7} placeholder="What stayed with you?" value={b.review ?? ''} onChange={e => patch('books', id, { review: e.target.value })} /></Box>
      <Box id="b-quotes" title="Favourite quotes" span={12} tab={2}><div className="quotes">{quotes.map(q => <button key={q.id} onClick={() => editQuote(id, q)}><P.Quotes weight="fill" /><span>{q.text}</span>{q.page && <small>Page {q.page}</small>}</button>)}</div>{!quotes.length && <p className="empty">Keep the lines you love here.</p>}<p className="foot"><button className="solid" onClick={() => editQuote(id)}><P.Plus /> Quote</button></p></Box>
    </div></main>
}
