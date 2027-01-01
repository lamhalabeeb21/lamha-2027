import { createRoot } from 'react-dom/client'
import { App } from './App'
import { load } from './db'
import { seed } from './defaults'
import './style.css'
load().then(() => { seed(); createRoot(document.getElementById('root')!).render(<App />) })
