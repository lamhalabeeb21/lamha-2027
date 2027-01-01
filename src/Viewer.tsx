import { useEffect, useRef, type ReactNode } from 'react'
import * as P from './icons'
import { useBlob } from './ui'

export type Slide = { id: string; image?: Blob; art?: ReactNode; title: string; sub: string; text?: string; edit: () => void }
/** Full-size look at a photograph or a win, with arrows to the next one. */
export function Viewer({ slides, at, go }: { slides: Slide[]; at: string; go: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null), i = slides.findIndex(s => s.id === at), s = slides[i], src = useBlob(s?.image), step = (n: number) => slides[i + n] && go(slides[i + n].id)
  useEffect(() => { if (s && !ref.current?.open) ref.current?.showModal() }, [s])
  if (!s) return null
  return <dialog ref={ref} className="viewer" aria-label={s.title || 'Photograph'} onClose={() => go('')} onClick={e => e.target === ref.current && ref.current!.close()} onKeyDown={e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1) }}>
    <div className="vpic">{src ? <img src={src} alt={s.title} /> : s.art}</div>
    <div className="vtext"><button className="icon" aria-label="Previous" disabled={!i} onClick={() => step(-1)}><P.CaretLeft /></button><div>{s.title && <b>{s.title}</b>}<small>{s.sub}</small>{s.text && <p>{s.text}</p>}<button className="text" onClick={() => { ref.current!.close(); s.edit() }}><P.PencilSimple /> Edit</button></div><button className="icon" aria-label="Next" disabled={i === slides.length - 1} onClick={() => step(1)}><P.CaretRight /></button></div>
    <button className="icon vx" aria-label="Close" onClick={() => ref.current!.close()}><P.X /></button></dialog>
}
