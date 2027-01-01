import { useState } from 'react'
import { patch, put, setSettings, uid, useSettings, useTable } from './db'
import { ACCENTS, CARDS, FONTS, PAPERS, WALLS } from './defaults'
import { STICKERS, StickerArt } from './art'
import { del, editFolder } from './forms'
import * as P from './icons'
import { Icon, readImage, Swatches, Upload } from './ui'

export function Customise({ selected, select, close }: { selected: string; select: (s: string) => void; close: () => void }) {
  const s = useSettings(), cards = useTable('cards'), st = useTable('stickers').find(x => x.id === selected)
  const [tab, setTab] = useState<'look' | 'stickers' | 'cards' | 'folders'>('look')
  const every = useTable('folders'), fs = every.filter(f => !f.removed).sort((a, b) => a.order - b.order), gone = every.filter(f => f.removed)
  const swap = (i: number) => fs.forEach((f, n) => patch('folders', f.id, { order: n === i ? i - 1 : n === i - 1 ? i : n }))
  const hidden = cards.filter(c => c.hidden)
  // New stickers land on whichever card is nearest the middle of the screen.
  const add = (x: { art?: string; image?: Blob }) => {
    const mid = innerHeight * .4
    const a = [...document.querySelectorAll<HTMLElement>('[data-anchor]')].map(e => ({ e, r: e.getBoundingClientRect() })).sort((p, q) => Math.abs(p.r.top + Math.min(p.r.height, 300) / 2 - mid) - Math.abs(q.r.top + Math.min(q.r.height, 300) / 2 - mid))[0]
    const id = uid(); put('stickers', { id, anchor: a?.e.dataset.anchor ?? 'hero', x: 70, y: 40, size: 84, rot: -6, ...x }); select(id)
  }
  return <aside className="panel" aria-label="Customise">
    <header><h2>Customise</h2><button className="solid" onClick={close}>Done</button></header>
    <div className="seg" role="group" aria-label="What to customise">{([['look', 'Look'], ['stickers', 'Stickers'], ['cards', 'Cards'], ['folders', 'Folders']] as const).map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
    <div className="scroll">
      {tab === 'look' && <>
        <h3>Wall behind the window</h3><Swatches label="Wall" value={s.wall} options={WALLS} onPick={wall => setSettings({ wall })} />
        <h3>Accent</h3><Swatches label="Accent" value={s.accent} options={ACCENTS} onPick={accent => setSettings({ accent })} />
        <h3>Paper</h3><div className="papers">{Object.entries(PAPERS).map(([k, [n, c]]) => <button key={k} aria-pressed={s.paper === k} onClick={() => setSettings({ paper: k })}><i className={'paper-' + k} style={{ backgroundColor: c }} />{n}</button>)}</div>
        <Upload label={<><P.ImageSquare /> Use my own picture</>} onFiles={async ([f]) => { const b = f && await readImage(f); if (b) setSettings({ paperImage: b, paper: 'own' }) }} />
        {s.paperImage && <button className="text" onClick={() => setSettings({ paper: s.paper === 'own' ? 'ivory' : 'own' })}>{s.paper === 'own' ? 'Stop using my picture' : 'Use my picture again'}</button>}
        <h3>Lettering</h3><div className="fonts">{Object.entries(FONTS).map(([k, [n, a]]) => <button key={k} aria-pressed={s.fonts === k} onClick={() => setSettings({ fonts: k })}><b style={{ fontFamily: a + ',serif' }}>Lamha</b>{n}</button>)}</div>
        <h3><label htmlFor="my-name">Name in the greeting</label></h3><input id="my-name" value={s.name} maxLength={24} onChange={e => setSettings({ name: e.target.value })} />
        <h3><label htmlFor="first-day">Week starts on</label></h3><select id="first-day" value={s.firstDay} onChange={e => setSettings({ firstDay: +e.target.value })}><option value={1}>Monday</option><option value={0}>Sunday</option><option value={6}>Saturday</option></select>
      </>}
      {tab === 'stickers' && <>
        {st ? <div className="tune"><label htmlFor="st-size">Size</label><input id="st-size" type="range" min="36" max="220" value={st.size} onChange={e => patch('stickers', st.id, { size: +e.target.value })} /><label htmlFor="st-rot">Tilt</label><input id="st-rot" type="range" min="-90" max="90" value={st.rot} onChange={e => patch('stickers', st.id, { rot: +e.target.value })} /><button className="text" onClick={() => { del('stickers', st, 'Sticker'); select('') }}><P.Trash /> Remove this sticker</button></div>
          : <p className="hint">Tap one to add it, then drag it anywhere. Tap a placed sticker to resize, tilt or remove it.</p>}
        <div className="tray">{Object.entries(STICKERS).map(([k, [n]]) => <button key={k} aria-label={`Add ${n}`} title={n} onClick={() => add({ art: k })}><StickerArt art={k} /></button>)}</div>
        <Upload label={<><P.Plus /> My own sticker or GIF</>} onFiles={async ([f]) => { const b = f && await readImage(f, true); if (b) add({ image: b }) }} />
      </>}
      {tab === 'cards' && <><p className="hint">Each card now has its own controls: drag to move, change the width, recolour or hide.</p>
        <h3>Hidden cards</h3>{hidden.length ? hidden.map(c => <button key={c.id} className="text" onClick={() => patch('cards', c.id, { hidden: false })}><P.Eye /> Show {CARDS.find(x => x[0] === c.id)?.[1]}</button>) : <p className="hint">None at the moment.</p>}
        <h3>Start again</h3><button className="text" onClick={() => { CARDS.forEach(([id, , span], order) => put('cards', { id, span, order })); setSettings({ arranged: false }) }}><P.ArrowCounterClockwise /> Restore the original layout</button></>}
      {tab === 'folders' && <>{fs.map((f, i) => <div className="frow" key={f.id}><i style={{ background: f.deep }}><Icon name={f.icon} size={18} /></i><span>{f.name}</span><button className="icon" aria-label={`Move ${f.name} up`} disabled={!i} onClick={() => swap(i)}><P.ArrowUp /></button><button className="icon" aria-label={`Edit ${f.name}`} onClick={() => editFolder(f)}><P.PencilSimple /></button></div>)}
        <button className="text" onClick={() => editFolder()}><P.FolderPlus /> New folder</button>
        {gone.map(f => <button key={f.id} className="text" onClick={() => patch('folders', f.id, { removed: false })}><P.ArrowCounterClockwise /> Bring back {f.name}</button>)}</>}
    </div>
  </aside>
}
