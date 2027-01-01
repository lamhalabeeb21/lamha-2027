import { useState } from 'react'
import { fmt, key } from './date'
import { all, put, setSettings, uid, useSettings, useTable, type Folder, type Win } from './db'
import { del, editFolder, inkOn } from './forms'
import { num } from './lifeForms'
import { tone } from './Academics'
import { Medal, WinsArt } from './keepArt'
import { Foot, Sec } from './layout'
import * as P from './icons'
import { openForm, useBlob } from './ui'
import { Viewer } from './Viewer'

const CATS = ['Studies', 'Faith', 'Courage', 'Kindness', 'Health', 'Creativity', 'Reading', 'Everyday'], TONES = ['#8E2F3C', '#1F4A4A', '#8A4327', '#5F4A70', '#33465F', '#6F7B52', '#B5717A', '#47675A']
const hue = (c?: string) => { const i = CATS.indexOf(c ?? ''); return TONES[i < 0 ? num(c ?? '') % TONES.length : i] }
const editWin = (w?: Win) => openForm({
  title: w ? 'Edit win' : 'A little win', save: w ? 'Save' : 'Add win', values: w ? { ...w } : { title: '', date: key(new Date()), category: '', text: '' },
  fields: [{ name: 'title', label: 'What did I do?', required: true, max: 140 }, { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'category', label: 'Category', half: true, max: 40, list: [...new Set([...all('wins').map(x => x.category).filter(Boolean) as string[], ...CATS])] }, { name: 'text', label: 'A few words about it', type: 'textarea' }, { name: 'image', label: 'Photograph (optional)', type: 'image' }],
  onSave: v => { if (v.date > key(new Date())) return 'That date has not arrived yet.'; put('wins', { ...v, title: v.title.trim(), category: v.category?.trim(), id: w?.id ?? uid() }) }, onDelete: w && (() => del('wins', w, 'Win')),
})
const Pic = ({ w }: { w: Win }) => { const u = useBlob(w.image); return u ? <img src={u} alt="" loading="lazy" /> : <span className="mbg" style={{ background: `color-mix(in srgb, ${hue(w.category)} 16%, #FFF8E8)` }}><Medal r={hue(w.category)} /></span> }
const day = (d: string) => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })

export function WinsPage({ f, today }: { f: Folder; today: string }) {
  const wins = [...useTable('wins')].sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0)), view = useSettings().winView ?? 'gallery', [cat, setCat] = useState(''), [at, setAt] = useState(''), cats = [...new Set(wins.map(w => w.category).filter(Boolean))] as string[], on = cats.includes(cat) ? cat : '', list = wins.filter(w => !on || w.category === on), months = [...new Set(list.map(w => w.date.slice(0, 7)))], year = wins.filter(w => w.date.startsWith(today.slice(0, 4))).length
  return <main className="acad plan winsp" style={tone(f)}>
    <header className="shead" style={{ background: f.deep, color: inkOn(f.deep) }}><WinsArt /><div><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></div></header>
    <Sec id="wins" title="My wins"><div className="gtop"><h2>{year ? `${year} ${year === 1 ? 'win' : 'wins'} in ${today.slice(0, 4)}` : 'My wins'}</h2>{wins.length > 0 && <div className="seg" role="group" aria-label="View">{[['gallery', 'Gallery'], ['timeline', 'Timeline']].map(([v, l]) => <button key={v} aria-pressed={view === v} onClick={() => setSettings({ winView: v })}>{l}</button>)}</div>}<button className="solid" onClick={() => editWin()}><P.Plus /> Win</button></div>
      {cats.length > 1 && <div className="chips">{['', ...cats].map(c => <button key={c} aria-pressed={on === c} onClick={() => setCat(c)}>{c || 'All'}</button>)}</div>}
      {!wins.length ? <div className="plot"><Medal /><div><p>No win is too small.</p><p>Finished a hard chapter, made someone smile, got up early. Put it here.</p></div></div>
        : view === 'gallery' ? <div className="wgal">{list.map(w => <button key={w.id} onClick={() => setAt(w.id)}><Pic w={w} /><b>{w.title}</b><small>{[day(w.date), w.category].filter(Boolean).join(', ')}</small>{w.text && <span>{w.text}</span>}</button>)}</div>
        : <div className="tline">{months.map(m => <section key={m}><h3>{fmt(m + '-01', { month: 'long', year: 'numeric' })}</h3>{list.filter(w => w.date.startsWith(m)).map(w => <button key={w.id} onClick={() => setAt(w.id)}><i style={{ background: hue(w.category) }} /><time>{fmt(w.date, { day: 'numeric', month: 'short' })}</time><span><b>{w.title}</b>{w.category && <small>{w.category}</small>}{w.text && <em>{w.text}</em>}</span>{w.image && <Pic w={w} />}</button>)}</section>)}</div>}</Sec>
    {at && <Viewer at={at} go={setAt} slides={list.map(w => ({ id: w.id, image: w.image, art: <Medal r={hue(w.category)} />, title: w.title, sub: [day(w.date), w.category].filter(Boolean).join(', '), text: w.text, edit: () => editWin(w) }))} />}
  <Foot own={f.id} /></main>
}
