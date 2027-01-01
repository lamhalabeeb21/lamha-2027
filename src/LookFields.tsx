import { bulk, get, setSettings, useSettings } from './db'
import { ACCENTS, FONTS, PAPERS, THEMES, WALLS } from './defaults'
import { mix } from './forms'
import * as P from './icons'
import { readImage, say, Swatches, Upload } from './ui'

/** A theme changes the wall, accent, paper and the eight starting folders together. */
export function wear(id: string) {
  const t = THEMES[id], s = get('settings', 'app')!, before = Object.keys(t.folders).map(f => get('folders', f)).filter(Boolean) as any[]
  const look = { wall: t.wall, accent: t.accent, paper: t.paper, theme: id }, old = { wall: s.wall, accent: s.accent, paper: s.paper, theme: s.theme }
  bulk([['settings', 'app', { ...s, ...look }], ...before.map(f => { const c = t.folders[f.id]; return ['folders', f.id, { ...f, deep: c[0], mid: c[1] ?? mix(c[0], .45), pale: c[2] ?? mix(c[0], .84) }] as any })])
  say(`${t.name} is on`, () => { bulk(before.map(f => ['folders', f.id, { ...get('folders', f.id), deep: f.deep, mid: f.mid, pale: f.pale }])); setSettings(old) }, 10000)
}
export const Themes = () => { const s = useSettings(); return <div className="themes">{Object.entries(THEMES).map(([k, t]) => <button key={k} aria-pressed={(s.theme ?? 'lamha') === k} onClick={() => wear(k)}><span style={{ background: t.wall }}><i style={{ background: PAPERS[t.paper][1] }}><u style={{ background: t.accent }} /></i>{Object.values(t.folders).map((c, i) => <b key={i} style={{ background: c[0] }} />)}</span>{t.name}</button>)}</div> }
export function LookFields() {
  const s = useSettings()
  return <>
    <h3>Wall behind the window</h3><Swatches label="Wall" value={s.wall} options={WALLS} onPick={wall => setSettings({ wall })} />
    <h3>Accent</h3><Swatches label="Accent" value={s.accent} options={ACCENTS} onPick={accent => setSettings({ accent })} />
    <h3>Paper</h3><div className="papers">{Object.entries(PAPERS).map(([k, [n, c]]) => <button key={k} aria-pressed={s.paper === k} onClick={() => setSettings({ paper: k })}><i className={'paper-' + k} style={{ backgroundColor: c }} />{n}</button>)}</div>
    <Upload label={<><P.ImageSquare /> Use my own picture</>} onFiles={async ([f]) => { const b = f && await readImage(f); if (b) setSettings({ paperImage: b, paper: 'own' }) }} />
    {s.paperImage && <button className="text" onClick={() => setSettings({ paper: s.paper === 'own' ? 'ivory' : 'own' })}>{s.paper === 'own' ? 'Stop using my picture' : 'Use my picture again'}</button>}
    <h3>Lettering</h3><div className="fonts">{Object.entries(FONTS).map(([k, [n, a]]) => <button key={k} aria-pressed={s.fonts === k} onClick={() => setSettings({ fonts: k })}><b style={{ fontFamily: a + ',serif' }}>Lamha</b>{n}</button>)}</div>
  </>
}
