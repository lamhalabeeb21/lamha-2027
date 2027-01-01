import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import * as P from './icons'
import { ICONS } from './icons'

/* ---------- toast with undo ---------- */
let toast: { text: string; undo?: () => void; n: number } | null = null
let timer = 0
const subs = new Set<() => void>()
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function say(text: string, undo?: () => void, ms = 6000) {
  toast = { text, undo, n: Date.now() }; subs.forEach(f => f())
  clearTimeout(timer); timer = window.setTimeout(() => { toast = null; subs.forEach(f => f()) }, ms)
}
export function Toast() {
  const t = useSyncExternalStore(sub, () => toast)
  return <div className="toast" role="status">{t && <div key={t.n}>{t.text}{t.undo && <button onClick={() => { t.undo!(); toast = null; subs.forEach(f => f()) }}>Undo</button>}</div>}</div>
}

/* ---------- one form dialog for every add / edit ---------- */
type Field = { name: string; label: string; type?: 'text' | 'textarea' | 'date' | 'time' | 'number' | 'select' | 'color' | 'swatch' | 'icon' | 'check' | 'image' | 'days'; list?: string[]; options?: [string, string][] | string[]; required?: boolean; half?: boolean; max?: number }
type Form = { title: string; fields: Field[]; values: Record<string, any>; save: string; onSave: (v: any) => string | void; onDelete?: () => void; deleteLabel?: string }
let form: Form | null = null
const fsubs = new Set<() => void>()
const fsub = (f: () => void) => { fsubs.add(f); return () => { fsubs.delete(f) } }
export const openForm = (f: Form | null) => { form = f; fsubs.forEach(x => x()) }

export function FormHost() {
  const f = useSyncExternalStore(fsub, () => form)
  return f ? <FormDialog key={f.title + (f.values.id ?? '')} f={f} /> : null
}
function FormDialog({ f }: { f: Form }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [v, set] = useState(f.values)
  const [err, setErr] = useState('')
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal() }, [])
  const ch = (n: string, x: any) => { set(o => ({ ...o, [n]: x })); setErr('') }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const miss = f.fields.find(x => x.required && !String(v[x.name] ?? '').trim())
    if (miss) return setErr(`${miss.label} is needed.`)
    const m = f.onSave(v)
    m ? setErr(m) : openForm(null)
  }
  return <dialog ref={ref} className="form" onClose={() => openForm(null)} onClick={e => e.target === ref.current && openForm(null)} aria-labelledby="form-title">
    <form onSubmit={submit} noValidate>
      <header><h2 id="form-title">{f.title}</h2><button type="button" className="icon" aria-label="Close" onClick={() => openForm(null)}><P.X /></button></header>
      <div className="fields">{f.fields.map((x, i) => {
        const id = 'f-' + x.name, val = v[x.name] ?? ''
        const common = { id, value: val, autoFocus: i === 0, onChange: (e: any) => ch(x.name, e.target.value) }
        const opts = (x.options ?? []).map(o => typeof o === 'string' ? [o, o] : o)
        const group = x.type === 'swatch' || x.type === 'icon' || x.type === 'image' || x.type === 'days'
        return <div key={x.name} className={x.half ? 'half' : ''}>
          {x.type === 'check' ? <label className="tick" htmlFor={id}><input id={id} type="checkbox" checked={!!v[x.name]} onChange={e => ch(x.name, e.target.checked)} /> {x.label}</label> : <>{group ? <span className="lab" id={id + '-l'}>{x.label}</span> : <label htmlFor={id}>{x.label}</label>}
          {x.type === 'textarea' ? <textarea rows={3} {...common} />
            : x.type === 'select' ? <select {...common}>{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
            : x.type === 'swatch' ? <Swatches label={x.label} value={val} options={x.options as string[]} onPick={c => ch(x.name, c)} />
            : x.type === 'image' ? <ImageField value={v[x.name]} onPick={b => ch(x.name, b)} />
            : x.type === 'days' ? <Days value={v[x.name] ?? []} onPick={d => ch(x.name, d)} />
            : x.type === 'icon' ? <div className="swatches" role="group" aria-labelledby={id + '-l'}>{Object.keys(ICONS).map(k => <button type="button" key={k} className="ic" aria-label={k} aria-pressed={val === k} onClick={() => ch(x.name, k)}><Icon name={k} /></button>)}</div>
            : <input type={x.type ?? 'text'} list={x.list && id + '-list'} maxLength={x.max ?? 200} min={x.type === 'number' ? 1 : undefined} max={x.type === 'number' ? x.max : undefined} {...common} />}{x.list && <datalist id={id + '-list'}>{x.list.map(o => <option key={o} value={o} />)}</datalist>}</>}
        </div>
      })}</div>
      {err && <p className="err" role="alert">{err}</p>}
      <footer>{f.onDelete && <button type="button" className="text" onClick={() => { f.onDelete!(); openForm(null) }}><P.Trash /> {f.deleteLabel ?? 'Delete'}</button>}<button className="solid">{f.save}</button></footer>
    </form>
  </dialog>
}
export const Swatches = ({ value, options, onPick, label }: { value: string; options: string[]; onPick: (c: string) => void; label: string }) =>
  <div className="swatches" role="group" aria-label={label}>{options.map(c => <button type="button" key={c} style={{ background: c }} aria-label={'Colour ' + c} aria-pressed={value?.toLowerCase() === c.toLowerCase()} onClick={() => onPick(c)} />)}
    <label className="own" title="Pick any colour"><P.Eyedropper /><input type="color" aria-label={label + ': any colour'} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#c48a8a'} onChange={e => onPick(e.target.value)} /></label></div>

export const Icon = ({ name, ...r }: { name: string; size?: number; weight?: any }) => { const C = ICONS[name] ?? P.Folder; return <C weight="duotone" {...r} /> }
export const Check = ({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children?: ReactNode }) =>
  <button className="check" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick}><i>{on && <P.Check weight="bold" />}</i>{children}</button>

const Days = ({ value, onPick }: { value: number[]; onPick: (d: number[]) => void }) => <div className="days7" role="group" aria-label="Days">{[1, 2, 3, 4, 5, 6, 0].map(d => { const n = new Date(2027, 1, 7 + d).toLocaleDateString('en-GB', { weekday: 'long' }); return <button type="button" key={d} aria-label={n} aria-pressed={value.includes(d)} onClick={() => onPick(value.includes(d) ? value.filter(x => x !== d) : [...value, d])}>{n.slice(0, 2)}</button> })}</div>
function ImageField({ value, onPick }: { value?: Blob; onPick: (b?: Blob) => void }) {
  const u = useBlob(value)
  return <div className="imgf">{u && <img src={u} alt="Chosen picture" />}<Upload label={<><P.ImageSquare /> {value ? 'Change picture' : 'Choose a picture'}</>} onFiles={async f => { const b = f[0] && await readImage(f[0]); if (b) onPick(b) }} />{value && <button type="button" className="text" onClick={() => onPick(undefined)}>Remove</button>}</div>
}
/** Object URL for a stored image, released when no longer shown. */
export function useBlob(b?: Blob) {
  const u = useMemo(() => b ? URL.createObjectURL(b) : '', [b])
  useEffect(() => () => { if (u) setTimeout(() => URL.revokeObjectURL(u), 2000) }, [u])
  return u
}
/** Shrinks photographs before saving. GIFs and stickers keep their animation and transparency. */
export async function readImage(file: File, keep = false): Promise<Blob | null> {
  if (!file.type.startsWith('image/')) { say('That file is not an image.'); return null }
  if (file.type === 'image/gif' || file.type === 'image/svg+xml' || (keep && file.size < 1.5e6)) {
    if (file.size > 8e6) { say('That file is over 8 MB. Please choose a smaller one.'); return null }
    return file
  }
  const url = URL.createObjectURL(file)
  try {
    const im = new Image(); im.src = url; await im.decode()
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight))
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k)
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
    return await new Promise(r => c.toBlob(r, keep ? 'image/png' : 'image/jpeg', .82))
  } catch { say('This browser could not open that image. Try a JPEG or PNG.'); return null }
  finally { URL.revokeObjectURL(url) }
}
export const Upload = ({ label, onFiles, multiple, className = 'text' }: { label: ReactNode; onFiles: (f: File[]) => void; multiple?: boolean; className?: string }) =>
  <label className={className + ' upload'}>{label}<input type="file" accept="image/*" multiple={multiple} onChange={e => { onFiles([...e.target.files ?? []]); e.target.value = '' }} /></label>
