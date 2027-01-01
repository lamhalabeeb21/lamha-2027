import { createRoot } from 'react-dom/client'
import { demo } from './cloud'
import { Gate } from './Gate'
import './style.css'
createRoot(document.getElementById('root')!).render(<Gate />)
// Lets the planner open without internet. Not in the preview, whose host does not allow it.
if (!demo && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
