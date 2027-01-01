import { patch, type Folder } from './db'
import { editFolder, inkOn } from './forms'
import { Foot, Sec } from './layout'
import * as P from './icons'
import { Icon } from './ui'

/** A folder she made herself. */
export function FolderPage({ f }: { f: Folder }) {
  return <main className="folder" style={{ '--deep': f.deep, '--mid': f.mid, '--pale': f.pale } as any}>
    <header style={{ background: f.deep, color: inkOn(f.deep) }}><Icon name={f.icon} size={340} weight="thin" /><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></header>
    <Sec id="notes" title="Notes" className="fnotes"><h2><label htmlFor="folder-notes">Notes</label></h2><textarea id="folder-notes" rows={10} placeholder="Write anything. It saves as you type." value={f.notes ?? ''} onChange={e => patch('folders', f.id, { notes: e.target.value })} /></Sec>
    <Foot own={f.id} />
  </main>
}
