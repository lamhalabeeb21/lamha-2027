import { useRef, useState, type CSSProperties } from 'react'
import { fmt, key } from './date'
import { all, patch, put, remove, uid, useTable, type Album, type Folder, type Memory, type Scrap, type ScrapItem } from './db'
import { nextOrder } from './defaults'
import { del, editFolder, inkOn } from './forms'
import { num, SPINES } from './lifeForms'
import { tone } from './Academics'
import { StickerArt, STICKERS } from './art'
import { MemoryArt, PAPERS_ } from './keepArt'
import { Foot, Sec } from './layout'
import * as P from './icons'
import { openForm, readImage, say, Upload, useBlob } from './ui'
import { Viewer } from './Viewer'

const open = (h: string) => { location.hash = h }
const day = (d: string) => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })
const newest = (a: Memory, b: Memory) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
const albumOpts = (): [string, string][] => [['', 'No album'], ...all('albums').map(a => [a.id, a.name] as [string, string])]

async function addPhotos(files: File[], album = '') {
  const today = key(new Date()), out: string[] = []
  for (const f of files) { const image = await readImage(f); if (!image) continue; const d = f.lastModified ? key(new Date(f.lastModified)) : today, id = uid(); put('memories', { id, image, caption: '', date: d > today ? today : d, album }); out.push(id) }
  return out
}
const added = (ids: string[]) => { if (ids.length === 1) editMemory(all('memories').find(m => m.id === ids[0])!); else if (ids.length) say(`${ids.length} photographs added. Press one to give it a caption and date.`, () => ids.forEach(i => remove('memories', i))) }
const editMemory = (m: Memory) => openForm({
  title: 'Memory', save: 'Save memory', values: { ...m, album: m.album ?? '' }, fields: [{ name: 'caption', label: 'Caption', max: 200 }, { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'album', label: 'Album', type: 'select', options: albumOpts(), half: true }, { name: 'image', label: 'Photograph', type: 'image' }],
  onSave: v => { if (!v.image) return 'A memory needs its photograph. Use Delete to remove it.'; put('memories', { ...m, ...v }) },
  onDelete: () => { const its = all('scrapItems').filter(i => i.memory === m.id); remove('memories', m.id); its.forEach(i => remove('scrapItems', i.id)); say(its.length ? 'Photograph deleted, also from your scrapbook pages' : 'Photograph deleted', () => { put('memories', m); its.forEach(i => put('scrapItems', i)) }, 10000) }, deleteLabel: 'Delete photograph',
})
const editAlbum = (a?: Album, done?: (id: string) => void) => openForm({
  title: a ? 'Edit album' : 'New album', save: a ? 'Save album' : 'Create album', values: a ?? { name: '', color: SPINES[all('albums').length % SPINES.length] }, fields: [{ name: 'name', label: 'Album name', required: true, max: 60 }, { name: 'color', label: 'Cover colour', type: 'swatch', options: SPINES }],
  onSave: v => { const id = a?.id ?? uid(); put('albums', { order: nextOrder(all('albums')), ...a, name: v.name.trim(), color: v.color, id }); done?.(id) },
  onDelete: a && (() => { const ms = all('memories').filter(m => m.album === a.id), ps = all('scraps').filter(p => p.album === a.id); remove('albums', a.id); ms.forEach(m => patch('memories', m.id, { album: '' })); ps.forEach(p => patch('scraps', p.id, { album: '' })); open('memory'); say('Album removed. Its photographs and pages are kept.', () => { put('albums', a); ms.forEach(m => put('memories', m)); ps.forEach(p => put('scraps', p)) }, 10000) }), deleteLabel: 'Remove album',
})
const editScrap = (p?: Scrap, album = '') => openForm({
  title: p ? 'Edit page' : 'New scrapbook page', save: p ? 'Save page' : 'Create page', values: p ? { ...p, album: p.album ?? '' } : { title: '', album, paper: 'cream' }, fields: [{ name: 'title', label: 'Page title', required: true, max: 80 }, { name: 'album', label: 'Album', type: 'select', options: albumOpts() }],
  onSave: v => { const id = p?.id ?? uid(); put('scraps', { order: nextOrder(all('scraps')), paper: 'cream', ...p, title: v.title.trim(), album: v.album, id }); if (!p) open('collage-' + id) },
  onDelete: p && (() => { const its = all('scrapItems').filter(i => i.page === p.id); remove('scraps', p.id); its.forEach(i => remove('scrapItems', i.id)); open(p.album ? 'album-' + p.album : 'memory'); say('Page deleted. Your photographs are kept.', () => { put('scraps', p); its.forEach(i => put('scrapItems', i)) }, 10000) }), deleteLabel: 'Delete page',
})

const Img = ({ b, alt = '' }: { b?: Blob; alt?: string }) => { const u = useBlob(b); return u ? <img src={u} alt={alt} loading="lazy" draggable={false} /> : null }

export function MemoryPage({ f }: { f: Folder }) {
  const albums = [...useTable('albums')].sort((a, b) => a.order - b.order), memories = [...useTable('memories')].sort(newest)
  return <main className="acad plan memo" style={tone(f)}>
    <header className="shead" style={{ background: f.deep, color: inkOn(f.deep) }}><MemoryArt /><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <Sec id="albums" title="Albums"><div className="gtop"><h2>Albums</h2><button className="solid" onClick={() => editAlbum(undefined, id => open('album-' + id))}><P.Plus /> Album</button></div>
      {albums.length ? <div className="albums">{albums.map(a => { const ms = memories.filter(m => m.album === a.id); return <button key={a.id} onClick={() => open('album-' + a.id)}><span className="acover" style={{ background: a.color, color: inkOn(a.color) }}><span className="fan">{ms.slice(0, 3).map(m => <i key={m.id}><Img b={m.image} /></i>)}</span><b>{a.name}</b></span><small>{ms.length ? `${ms.length} ${ms.length === 1 ? 'photograph' : 'photographs'}` : 'No photographs yet'}</small></button> })}</div> : <p className="empty">Make one for a trip, a season, or someone you love.</p>}</Sec>
    <Pages album="" all_ /><Photos rows={memories} album="" /><Foot own={f.id} /></main>
}
export function AlbumPage({ id }: { id: string }) {
  const a = useTable('albums').find(x => x.id === id), f = useTable('folders').find(x => x.id === 'memory')!, rows = useTable('memories').filter(m => m.album === id).sort(newest), c = a?.color ?? f.deep
  return <main className="acad plan memo" style={tone({ ...f, deep: c })}><header className="shead slim-h" style={{ background: c, color: inkOn(c) }}><div><button className="back" onClick={() => open('memory')}><P.ArrowLeft /> {f.name}</button><h1>{a?.name ?? 'Not here any more'}</h1>{a && <button className="ghost" onClick={() => editAlbum(a)}><P.PencilSimple /> Edit album</button>}</div></header>{a && <><Pages album={id} /><Photos rows={rows} album={id} /></>}</main>
}
function Pages({ album, all_ }: { album: string; all_?: boolean }) {
  const pages = useTable('scraps').filter(p => all_ || p.album === album).sort((a, b) => b.order - a.order)
  return <Sec id="pages" title="Scrapbook pages"><div className="gtop"><h2>Scrapbook pages</h2><button className="solid" onClick={() => editScrap(undefined, album)}><P.Plus /> Page</button></div>{pages.length ? <div className="sheets">{pages.map(p => <button key={p.id} onClick={() => open('collage-' + p.id)}><Canvas p={p} /><b>{p.title}</b></button>)}</div> : <p className="empty">Arrange photographs, stickers and handwriting on a page of your own.</p>}</Sec>
}
function Photos({ rows, album }: { rows: Memory[]; album: string }) {
  const [at, setAt] = useState(''), [max, setMax] = useState(48), names = new Map(useTable('albums').map(a => [a.id, a.name])), shown = rows.slice(0, max), months = [...new Set(shown.map(m => m.date.slice(0, 7)))]
  return <Sec id="photos" title="Photographs"><div className="gtop"><h2>{album ? 'Photographs' : 'All photographs'}</h2><Upload className="solid" multiple label={<><P.Plus /> Photos</>} onFiles={async fs => added(await addPhotos(fs, album))} /></div>
    {months.map(m => <div key={m}><h3 className="mon">{fmt(m + '-01', { month: 'long', year: 'numeric' })}</h3><div className="polas">{shown.filter(x => x.date.startsWith(m)).map(x => <button key={x.id} className={'t' + num(x.id) % 5} aria-label={x.caption || `Photograph from ${day(x.date)}`} onClick={() => setAt(x.id)}><Img b={x.image} /><span>{x.caption}</span></button>)}</div></div>)}
    {!rows.length && <p className="empty">Your first photographs will be pinned here.</p>}{rows.length > max && <p className="foot"><button className="text" onClick={() => setMax(max + 48)}>Show more</button></p>}
    {at && <Viewer at={at} go={setAt} slides={rows.map(x => ({ id: x.id, image: x.image, title: x.caption, sub: [day(x.date), names.get(x.album ?? '')].filter(Boolean).join(', '), edit: () => editMemory(x) }))} />}</Sec>
}

/* ---------- scrapbook page ---------- */
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
type Live = { x: number; y: number; w: number; rot: number }
function Canvas({ p, sel, pick, act }: { p: Scrap; sel?: string; pick?: (id: string) => void; act?: (i: ScrapItem, c: Partial<ScrapItem>) => void }) {
  const items = useTable('scrapItems').filter(i => i.page === p.id).sort((a, b) => a.z - b.z), bg = (PAPERS_[p.paper] ?? PAPERS_.cream)[1]
  return <div className={'canvas pp-' + p.paper} style={{ backgroundColor: bg, color: inkOn(bg) }} onPointerDown={e => e.target === e.currentTarget && pick?.('')}>{items.map(i => <Piece key={i.id} i={i} on={sel === i.id} pick={pick} act={act} />)}{pick && !items.length && <p className="hintp">A blank page. Add a photograph or a sticker to begin.</p>}</div>
}
function Piece({ i, on, pick, act }: { i: ScrapItem; on: boolean; pick?: (id: string) => void; act?: (i: ScrapItem, c: Partial<ScrapItem>) => void }) {
  const mem = useTable('memories').find(m => m.id === i.memory), [live, setLive] = useState<Live | null>(null), from = useRef({ px: 0, py: 0, cx: 0, cy: 0, d: 1, a: 0, W: 1, H: 1 }), v = live ?? i
  const src = i.image ?? mem?.image
  if (i.memory && !mem) return null
  const inner = i.art ? <StickerArt art={i.art} /> : i.text !== undefined ? <span className="hand">{i.text}</span> : <Img b={src} alt={mem?.caption} />
  const cls = `piece ${i.memory ? 'ph ' + (i.frame ?? 'white') : i.text !== undefined ? 'tx' : 'st'}${on ? ' on' : ''}`, style = { left: v.x + '%', top: v.y + '%', width: v.w + '%', transform: `translate(-50%,-50%) rotate(${v.rot}deg)`, ...(i.color ? { color: i.color } : {}), ...(i.text !== undefined ? { fontSize: v.w * .14 + 'cqw' } : {}) } as CSSProperties
  if (!pick || !act) return <span className={cls} style={style}>{inner}</span>
  const down = (e: React.PointerEvent) => { const R = e.currentTarget.closest('.canvas')!.getBoundingClientRect(), cx = R.left + i.x / 100 * R.width, cy = R.top + i.y / 100 * R.height; from.current = { px: e.clientX, py: e.clientY, cx, cy, d: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)), a: Math.atan2(e.clientY - cy, e.clientX - cx), W: R.width, H: R.height }; e.currentTarget.setPointerCapture(e.pointerId); pick(i.id); setLive({ x: i.x, y: i.y, w: i.w, rot: i.rot }) }
  const up = () => { if (live && (live.x !== i.x || live.y !== i.y || live.w !== i.w || live.rot !== i.rot)) act(i, live); setLive(null) }
  const move = (e: React.PointerEvent) => { if (!live) return; const o = from.current; setLive({ ...live, x: clamp(i.x + (e.clientX - o.px) / o.W * 100, 0, 100), y: clamp(i.y + (e.clientY - o.py) / o.H * 100, 0, 100) }) }
  const turn = (e: React.PointerEvent) => { if (!live) return; const o = from.current, r = i.rot + (Math.atan2(e.clientY - o.cy, e.clientX - o.cx) - o.a) * 180 / Math.PI, near = Math.round(r / 90) * 90; setLive({ ...live, w: clamp(i.w * Math.hypot(e.clientX - o.cx, e.clientY - o.cy) / o.d, 4, 100), rot: Math.round(Math.abs(r - near) < 3 ? near : r) }) }
  return <div className={cls} style={style}><button aria-label={`${i.art ? STICKERS[i.art]?.[0] + ' sticker' : i.text ?? (mem ? mem.caption || 'Photograph' : 'My sticker')}. Arrow keys move it.`} aria-pressed={on} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setLive(null)} onFocus={() => pick(i.id)}
    onKeyDown={e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); act(i, { x: clamp(i.x + k[0], 0, 100), y: clamp(i.y + k[1], 0, 100) }) } if (e.key === 'Delete' || e.key === 'Backspace') del('scrapItems', i, 'Piece') }}>{inner}</button>
    {on && <i className="corner" title="Drag to resize and turn" onPointerDown={down} onPointerMove={turn} onPointerUp={up} onPointerCancel={() => setLive(null)}><P.ArrowClockwise weight="bold" /></i>}</div>
}

export function CollagePage({ id }: { id: string }) {
  const p = useTable('scraps').find(x => x.id === id), f = useTable('folders').find(x => x.id === 'memory')!, items = useTable('scrapItems').filter(i => i.page === id).sort((a, b) => a.z - b.z), [sel, pick] = useState(''), [tab, setTab] = useState('photos'), [only, setOnly] = useState(true), album = useTable('albums').find(a => a.id === p?.album)
  const mems = [...useTable('memories')].sort(newest).filter(m => !album || !only || m.album === album.id)
  const back = <button className="back" onClick={() => open(album ? 'album-' + album.id : 'memory')}><P.ArrowLeft /> {album?.name ?? f.name}</button>
  if (!p) return <main className="acad plan scrapp" style={tone(f)}>{back}<h1>Not here any more</h1></main>
  const it = items.find(i => i.id === sel), act = (i: ScrapItem, c: Partial<ScrapItem>) => patch('scrapItems', i.id, c), top = Math.max(0, ...items.map(i => i.z)) + 1
  const add = (c: Partial<ScrapItem>, k = 0) => { const n = items.length + k, nid = uid(); put('scrapItems', { id: nid, page: id, x: 26 + n * 17 % 50, y: 32 + n * 23 % 40, w: 30, rot: n * 5 % 13 - 6, z: top + k, ...c }); pick(nid) }
  const words = (i?: ScrapItem) => openForm({ title: 'Handwriting', save: i ? 'Save' : 'Add to page', values: i ?? { text: '', color: inkOn(PAPERS_[p.paper]?.[1] ?? '#FBF3E3') }, fields: [{ name: 'text', label: 'Words', type: 'textarea', required: true }, { name: 'color', label: 'Ink', type: 'swatch', options: ['#3B2A25', '#8E2F3C', '#1F4A4A', '#33465F', '#5F4A70', '#8A4327', '#FFF8EC', '#F0CF8E'] }], onSave: v => i ? act(i, { text: v.text, color: v.color }) : add({ text: v.text, color: v.color, w: 40, rot: -3 }) })
  const layer = (by: number) => { const ids = items.map(i => i.id), a = ids.indexOf(sel), b = clamp(a + by, 0, ids.length - 1); if (a === b) return; ids.splice(b, 0, ids.splice(a, 1)[0]); ids.forEach((x, z) => patch('scrapItems', x, { z: z + 1 })) }
  const arrange = () => { const ph = items.filter(i => i.memory); if (!ph.length) return; const cols = Math.ceil(Math.sqrt(ph.length * 1.35)), rows = Math.ceil(ph.length / cols), w = Math.min(92 / cols * 1.04, 75 / rows * .9); ph.forEach((i, n) => { const r = Math.floor(n / cols), inRow = r === rows - 1 ? ph.length - r * cols : cols, j = num(i.id + n); patch('scrapItems', i.id, { x: 50 + (n % cols - (inRow - 1) / 2) * 92 / cols + j % 3 - 1, y: (r + .5) * 92 / rows + 4 + j % 4 - 2, w, rot: j % 11 - 5 }) }); say('Arranged', () => ph.forEach(i => put('scrapItems', i))) }
  return <main className="acad plan scrapp" style={tone(f)}>{back}<div className="gtop"><h1>{p.title}</h1><button className="text" onClick={() => editScrap(p)}><P.PencilSimple /> Edit page</button>{items.filter(i => i.memory).length > 1 && <button className="text" onClick={arrange}><P.MagicWand /> Arrange for me</button>}</div>
    <div className="studio"><div><Canvas p={p} sel={sel} pick={pick} act={act} />
      <div className="ptools" role="toolbar" aria-label="Selected piece">{it ? <><button className="icon" aria-label="Smaller" onClick={() => act(it, { w: clamp(it.w * .88, 4, 100) })}><P.Minus /></button><button className="icon" aria-label="Bigger" onClick={() => act(it, { w: clamp(it.w * 1.13, 4, 100) })}><P.Plus /></button><button className="icon" aria-label="Turn left" onClick={() => act(it, { rot: it.rot - 5 })}><P.ArrowCounterClockwise /></button><button className="icon" aria-label="Turn right" onClick={() => act(it, { rot: it.rot + 5 })}><P.ArrowClockwise /></button><button className="text" onClick={() => layer(1)}><P.ArrowUp /> Forward</button><button className="text" onClick={() => layer(-1)}><P.ArrowDown /> Back</button>
        {it.memory && <select id="frame" aria-label="Frame" value={it.frame ?? 'white'} onChange={e => act(it, { frame: e.target.value })}>{[['white', 'White border'], ['polaroid', 'Polaroid'], ['tape', 'Taped'], ['round', 'Rounded'], ['arch', 'Arched'], ['none', 'No frame']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}{it.text !== undefined && <button className="text" onClick={() => words(it)}><P.PencilSimple /> Edit words</button>}<button className="text" onClick={() => { del('scrapItems', it, 'Piece'); pick('') }}><P.Trash /> Remove</button></> : <span>{items.length ? 'Press a piece to move, resize or turn it.' : ''}</span>}</div></div>
      <aside className="tray2"><div className="seg" role="group" aria-label="Add to page">{[['photos', 'Photos'], ['stickers', 'Stickers'], ['paper', 'Paper']].map(([v, l]) => <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>{l}</button>)}</div>
        {tab === 'photos' && <>{album && <label className="tick"><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} /> Only from {album.name}</label>}<div className="picks">{mems.slice(0, 60).map(m => <button key={m.id} aria-label={`Add ${m.caption || 'photograph from ' + day(m.date)}`} onClick={() => add({ memory: m.id })}><Img b={m.image} /></button>)}</div><Upload className="text" multiple label={<><P.ImageSquare /> Upload photographs</>} onFiles={async fs => (await addPhotos(fs, p.album)).forEach((m, k) => add({ memory: m }, k))} /></>}
        {tab === 'stickers' && <><div className="picks st">{Object.entries(STICKERS).map(([k, [n]]) => <button key={k} aria-label={`Add ${n}`} title={n} onClick={() => add({ art: k, w: 14 })}><StickerArt art={k} /></button>)}</div><Upload className="text" multiple label={<><P.ImageSquare /> My own stickers or GIFs</>} onFiles={async fs => { let k = 0; for (const x of fs) { const image = await readImage(x, true); if (image) add({ image, w: 18 }, k++) } }} /><button className="text" onClick={() => words()}><P.PencilSimple /> Handwriting</button></>}
        {tab === 'paper' && <div className="papers">{Object.entries(PAPERS_).map(([k, [n, c]]) => <button key={k} aria-pressed={p.paper === k} onClick={() => patch('scraps', id, { paper: k })}><i className={'pp-' + k} style={{ backgroundColor: c }} />{n}</button>)}</div>}</aside></div></main>
}
