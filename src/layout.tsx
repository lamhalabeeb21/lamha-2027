import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { get, setSettings, useSettings, type Layout } from './db'
import * as P from './icons'
import { Own, addPart } from './Parts'
import { say } from './ui'

/** The page whose sections can be rearranged. Empty where they cannot. */
export const Page = createContext('')
export const SPANS = [3, 4, 5, 6, 7, 8, 12]
/** Where a section sits on its page, or null when she has hidden it. */
export function usePlace(id: string, title: string, span?: number): { style: CSSProperties; [k: string]: any } | null {
  const page = useContext(Page), l = useSettings().layouts?.[page]
  if (!page) return { style: span ? { '--span': span } as CSSProperties : {} }
  if (l?.hidden?.[id]) return null
  return { 'data-sec': id, 'data-title': title, 'data-span': span ? l?.span?.[id] ?? span : undefined, style: { ...(span ? { '--span': l?.span?.[id] ?? span } : {}), ...(l?.order?.[id] !== undefined ? { order: l.order[id] } : {}) } as CSSProperties }
}
export function Sec({ id, title, className = 'goals', children }: { id: string; title: string; className?: string; children: ReactNode }) {
  const p = usePlace(id, title)
  return p && <section className={className} {...p}>{children}</section>
}

type Row = { id: string; title: string; group: number; span?: number }
/** At the end of every folder: add a section, or put the page in another order. */
export function Foot({ own }: { own?: string }) {
  const page = useContext(Page), s = useSettings(), [open, setOpen] = useState(false)
  return <>{own && <Own folder={own} />}<div className="pfoot" data-sec-foot>{own && <button className="ghost" onClick={() => addPart(own)}><P.Plus /> Add a section</button>}<button className="ghost" onClick={() => setOpen(true)}><P.SlidersHorizontal /> Arrange this page</button></div>{open && <Arrange page={page} l={s.layouts?.[page] ?? {}} close={() => setOpen(false)} />}</>
}
const save = (page: string, l?: Layout) => { const all = { ...get('settings', 'app')!.layouts }; l ? all[page] = l : delete all[page]; setSettings({ layouts: all }) }
function Arrange({ page, l, close }: { page: string; l: Layout; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [rows, setRows] = useState<Row[]>([])
  useEffect(() => { ref.current!.showModal() }, [])
  useEffect(() => { // read the page itself, in the order it is seen
    const groups: Element[] = [], els = [...document.querySelectorAll<HTMLElement>('main [data-sec]')].map((e, i) => { const g = e.parentElement!; if (!groups.includes(g)) groups.push(g); return { e, i, g: groups.indexOf(g), o: +(e.style.order || 0) } })
    setRows(els.sort((a, b) => a.g - b.g || a.o - b.o || a.i - b.i).map(({ e, g }) => ({ id: e.dataset.sec!, title: e.dataset.title!, group: g, span: e.dataset.span ? +e.dataset.span : undefined })))
  }, [l])
  const move = (i: number, by: number) => {
    const a = rows[i], group = rows.filter(r => r.group === a.group), at = group.indexOf(a); group.splice(at, 1); group.splice(at + by, 0, a)
    save(page, { ...l, order: { ...l.order, ...Object.fromEntries(group.map((r, n) => [r.id, n])) } })
  }
  const wide = (r: Row, by: number) => save(page, { ...l, span: { ...l.span, [r.id]: SPANS[SPANS.indexOf(r.span!) + by] } })
  const show = (id: string) => { const { [id]: _, ...hidden } = l.hidden ?? {}; save(page, { ...l, hidden }) }
  const gone = Object.entries(l.hidden ?? {})
  return <dialog ref={ref} className="form" aria-labelledby="arr-t" onClose={close} onClick={e => e.target === ref.current && ref.current!.close()}><div className="acct-in">
    <header><h2 id="arr-t">Arrange this page</h2><button className="icon" aria-label="Close" onClick={() => ref.current!.close()}><P.X /></button></header>
    <ul className="arr">{rows.map((r, i) => <li key={r.id}><span>{r.title}</span>
      {r.span && <><button className="icon wide" aria-label={`Make ${r.title} narrower`} disabled={r.span === 3} onClick={() => wide(r, -1)}><P.ArrowsInLineHorizontal /></button><button className="icon wide" aria-label={`Make ${r.title} wider`} disabled={r.span === 12} onClick={() => wide(r, 1)}><P.ArrowsOutLineHorizontal /></button></>}
      <button className="icon" aria-label={`Move ${r.title} up`} disabled={rows[i - 1]?.group !== r.group} onClick={() => move(i, -1)}><P.ArrowUp /></button><button className="icon" aria-label={`Move ${r.title} down`} disabled={rows[i + 1]?.group !== r.group} onClick={() => move(i, 1)}><P.ArrowDown /></button>
      <button className="icon" aria-label={`Hide ${r.title}`} onClick={() => save(page, { ...l, hidden: { ...l.hidden, [r.id]: r.title } })}><P.EyeSlash /></button></li>)}</ul>
    {gone.length > 0 && <><h3>Hidden</h3>{gone.map(([id, t]) => <button key={id} className="text" onClick={() => show(id)}><P.Eye /> Show {t}</button>)}</>}
    <footer>{(l.order || l.span || gone.length > 0) && <button className="text" onClick={() => { save(page); say('Original layout restored', () => save(page, l)) }}><P.ArrowCounterClockwise /> Original layout</button>}<button className="solid" onClick={() => ref.current!.close()}>Done</button></footer>
  </div></dialog>
}
