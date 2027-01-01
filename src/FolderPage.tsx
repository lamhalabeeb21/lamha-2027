import { patch, type Folder } from './db'
import { SUBJECTS } from './defaults'
import { editFolder, inkOn } from './forms'
import * as P from './icons'
import { Icon } from './ui'

const PLAN: Record<string, [string, string[]]> = {
  academics: ['Step 5', ['Chapters you add yourself', 'Seven checklists per chapter', 'Concept clarity rating', 'Formula library', 'Revision dates', 'Tests and study hours']],
  faith: ['Step 4', ['Daily prayers and consistency', 'Private excused days', 'Qur’an pages and goal', 'Prayer history calendar', 'Ramadan, when it begins']],
  growth: ['Step 6', ['Goals for 2027 with milestones', 'Monthly goals linked to them', 'Full habit history and charts']],
  wellness: ['Step 6', ['Movement', 'Sleep', 'Hydration', 'Self-care checklist']],
  reading: ['Step 6', ['Bookshelf, cards and table', 'Covers, quotes and reviews', '50-book challenge', 'Monthly reading']],
  future: ['Step 7', ['Sealed letters', 'Opening dates', 'Letters already opened']],
  wins: ['Step 7', ['Achievements with photographs', 'Timeline and gallery']],
  memory: ['Step 7', ['Albums', 'Collage pages', 'Captions and stickers']],
}
export function FolderPage({ f }: { f: Folder }) {
  const plan = PLAN[f.id], ink = inkOn(f.deep)
  return <main className="folder" style={{ '--deep': f.deep, '--mid': f.mid, '--pale': f.pale } as any}>
    <header style={{ background: f.deep, color: ink }}><Icon name={f.icon} size={340} weight="thin" /><h1>{f.name}</h1><button className="ghost" onClick={() => editFolder(f)}><P.PencilSimple /> Name, icon and colour</button></header>
    {f.id === 'academics' && <div className="books">{SUBJECTS.map(s => <div key={s.name} style={{ background: s.deep, color: inkOn(s.deep) }}><i style={{ background: s.mid }} /><i style={{ background: s.pale }} /><b>{s.name}</b></div>)}</div>}
    {plan ? <section><h2>What will live here</h2><p>This cover is ready to look at. The working pages arrive in {plan[0].toLowerCase()} of the build.</p><ul>{plan[1].map(x => <li key={x}>{x}</li>)}</ul></section>
      : <section><h2><label htmlFor="folder-notes">Notes</label></h2><textarea id="folder-notes" rows={10} placeholder="Write anything. It saves as you type." value={f.notes ?? ''} onChange={e => patch('folders', f.id, { notes: e.target.value })} /><p>Checklists, trackers, galleries and tables for your own folders arrive in step 8.</p></section>}
  </main>
}
