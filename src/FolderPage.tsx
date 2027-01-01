import { patch, type Folder } from './db'
import { editFolder, inkOn } from './forms'
import * as P from './icons'
import { Icon } from './ui'

const PLAN: Record<string, [string, string[]]> = {
  future: ['Step 7', ['Sealed letters', 'Opening dates', 'Letters already opened']],
  wins: ['Step 7', ['Achievements with photographs', 'Timeline and gallery']],
  memory: ['Step 7', ['Albums', 'Collage pages', 'Captions and stickers']],
}
export function FolderPage({ f }: { f: Folder }) {
  const plan = PLAN[f.id], ink = inkOn(f.deep)
  return <main className="folder" style={{ '--deep': f.deep, '--mid': f.mid, '--pale': f.pale } as any}>
    <header style={{ background: f.deep, color: ink }}><Icon name={f.icon} size={340} weight="thin" /><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></header>
    {plan ? <section><h2>What will live here</h2><p>This cover is ready to look at. The working pages arrive in {plan[0].toLowerCase()} of the build.</p><ul>{plan[1].map(x => <li key={x}>{x}</li>)}</ul></section>
      : <section><h2><label htmlFor="folder-notes">Notes</label></h2><textarea id="folder-notes" rows={10} placeholder="Write anything. It saves as you type." value={f.notes ?? ''} onChange={e => patch('folders', f.id, { notes: e.target.value })} /><p>Checklists, trackers, galleries and tables for your own folders arrive in step 8.</p></section>}
  </main>
}
