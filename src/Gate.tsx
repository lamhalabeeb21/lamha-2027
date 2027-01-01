import { useEffect, useRef, useState } from 'react'
import { App } from './App'
import { Window } from './art'
import { demo, sb } from './cloud'
import { get, load, unsent, useSettings, useStatus, wipe } from './db'
import { seed } from './defaults'
import { start, stop, syncNow, tidy, lastSync } from './sync'
import * as P from './icons'
import { say } from './ui'

const ME = 'lamha-user'
const remember = (v?: { id: string; email: string }) => { try { v ? localStorage.setItem(ME, JSON.stringify(v)) : localStorage.removeItem(ME) } catch { /* private browsing */ } }
const known = (): { id: string; email: string } | null => { try { return JSON.parse(localStorage.getItem(ME) ?? 'null') } catch { return null } }

type View = 'opening' | 'login' | 'app' | 'recover' | 'stuck' | 'unset'
export function Gate() {
  const [view, setView] = useState<View>('opening'), opened = useRef(''), recovering = useRef(false)

  async function enter(u: { id: string; email: string }) {
    if (opened.current === u.id) return
    opened.current = u.id; setView('opening')
    await load(u.id); start(u.id); remember(u)
    // A new device must fetch the planner before anything is shown, or blank defaults could replace it.
    try { if (!get('settings', 'app')) { await syncNow(); seed(false) } }
    catch { opened.current = ''; stop(); setView('stuck'); return }
    if (!get('settings', 'app')) { opened.current = ''; stop(); setView('stuck'); return }
    syncNow().then(() => setTimeout(() => tidy().catch(() => {}), 8000)).catch(() => {})
    navigator.storage?.persist?.().catch(() => {})
    setView(recovering.current ? 'recover' : 'app')
  }
  async function begin() {
    if (demo) { await load(); seed(true); setView('app'); return }
    if (!sb) { setView('unset'); return }
    const { data, error } = await sb.auth.getSession(), u = data.session?.user, k = known()
    if (u) return enter({ id: u.id, email: u.email ?? '' })
    if (k && error && (!navigator.onLine || error.name === 'AuthRetryableFetchError')) return enter(k) // offline: open this device's copy
    setView('login')
  }
  useEffect(() => {
    const off = sb?.auth.onAuthStateChange((e, s) => {
      // Supabase asks for no awaiting inside this callback.
      setTimeout(() => {
        if (e === 'PASSWORD_RECOVERY') { recovering.current = true; setView('recover') }
        else if (e === 'SIGNED_IN' && s) enter({ id: s.user.id, email: s.user.email ?? '' })
        else if (e === 'SIGNED_OUT' && opened.current) { opened.current = ''; stop(); setView('login') }
      })
    }).data.subscription
    begin()
    return () => off?.unsubscribe()
  }, [])

  if (view === 'app') return <App account={sb ? <Account /> : undefined} />
  if (view === 'opening') return <Door><h1>LAMHA <em>2027</em></h1><p role="status">Opening your planner…</p></Door>
  if (view === 'unset') return <Door><h1>LAMHA <em>2027</em></h1><p>This site has not been connected to its database yet.</p></Door>
  if (view === 'stuck') return <Door><h1>Almost there</h1><p>Your planner could not be reached, so nothing was opened or changed. Check your internet connection and try again.</p><button className="solid" onClick={() => { setView('opening'); begin() }}>Try again</button></Door>
  return <Login key={view} first={view === 'recover' ? 'new' : 'in'} finished={() => { recovering.current = false; setView('app') }} />
}

const Door = ({ children }: { children: React.ReactNode }) => { const n = new Date(); return <div className="door"><div className="pane"><Window hour={n.getHours() + n.getMinutes() / 60} /></div><main>{children}</main></div> }

type Mode = 'in' | 'up' | 'forgot' | 'new' | 'mail'
const plain = (e: { message: string; code?: string; status?: number }) => {
  const m = e.message
  if (e.code === 'invalid_credentials' || /invalid login/i.test(m)) return 'That email and password do not match. Please try again.'
  if (e.code === 'email_not_confirmed' || /not confirmed/i.test(m)) return 'Please open the confirmation email first, then sign in.'
  if (/already has an owner|database error saving|signups? not allowed/i.test(m)) return 'This planner already has its owner, so new accounts are closed. Try signing in.'
  if (/rate limit|too many|security purposes/i.test(m) || e.status === 429) return 'Too many attempts just now. Please wait a few minutes.'
  if (/fetch|network|load failed/i.test(m)) return 'No connection. Check your internet and try again.'
  return m
}
function Login({ first, finished }: { first: Mode; finished: () => void }) {
  const [mode, setMode] = useState<Mode>(first), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [see, setSee] = useState(false), [sentFor, setSentFor] = useState('')
  const go = (m: Mode) => { setMode(m); setErr(''); setPw('') }
  const here = location.origin + location.pathname
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    if (mode !== 'new' && !/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Please enter your email address.')
    if ((mode === 'up' || mode === 'new') && pw.length < 10) return setErr('Please use at least 10 characters for your password.')
    if (mode === 'in' && !pw) return setErr('Please enter your password.')
    setBusy(true)
    try {
      if (mode === 'in') { const { error } = await sb!.auth.signInWithPassword({ email: email.trim(), password: pw }); if (error) setErr(plain(error)) }
      if (mode === 'up') { const { data, error } = await sb!.auth.signUp({ email: email.trim(), password: pw, options: { emailRedirectTo: here } }); if (error) setErr(plain(error)); else if (!data.session) { setSentFor('confirm your account'); go('mail') } }
      if (mode === 'forgot') { const { error } = await sb!.auth.resetPasswordForEmail(email.trim(), { redirectTo: here }); if (error) setErr(plain(error)); else { setSentFor('choose a new password'); go('mail') } }
      if (mode === 'new') { const { error } = await sb!.auth.updateUser({ password: pw }); if (error) setErr(plain(error)); else { finished(); say('Your new password is set.') } }
    } catch (x: any) { setErr(plain(x)) } finally { setBusy(false) }
  }
  const title = { in: 'Welcome back', up: 'Make it yours', forgot: 'Forgotten password', new: 'Choose a new password', mail: 'Check your email' }[mode]
  return <Door><h1>{title}</h1>
    {mode === 'mail' ? <><p>If {email.trim()} can be used here, a link to {sentFor} is on its way. Look in spam too. Open it on this device.</p><button className="text" onClick={() => go('in')}><P.ArrowLeft /> Back to sign in</button></>
      : <form onSubmit={submit} noValidate>
        {mode === 'up' && <p>Only one account can ever be made here: yours.</p>}{mode === 'forgot' && <p>Enter your email and a link to set a new one will be sent to you.</p>}
        {mode !== 'new' && <><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="username" autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} /></>}
        {mode !== 'forgot' && <><label htmlFor="password">{mode === 'new' ? 'New password' : 'Password'}</label><div className="pw"><input id="password" type={see ? 'text' : 'password'} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onChange={e => setPw(e.target.value)} /><button type="button" className="icon" aria-label={see ? 'Hide password' : 'Show password'} onClick={() => setSee(!see)}>{see ? <P.EyeSlash /> : <P.Eye />}</button></div></>}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="solid" disabled={busy}>{busy ? 'One moment…' : { in: 'Sign in', up: 'Create my account', forgot: 'Send the link', new: 'Save new password', mail: '' }[mode]}</button>
        {mode === 'in' && <div className="alt"><button type="button" className="text" onClick={() => go('up')}>Create my account</button><button type="button" className="text" onClick={() => go('forgot')}>Forgotten password</button></div>}
        {(mode === 'up' || mode === 'forgot') && <button type="button" className="text" onClick={() => go('in')}><P.ArrowLeft /> Back to sign in</button>}
      </form>}
  </Door>
}

function Account() {
  const ref = useRef<HTMLDialogElement>(null), status = useStatus(), [warn, setWarn] = useState(''), [busy, setBusy] = useState(false)
  useSettings()
  async function out(force = false) {
    setBusy(true)
    if (!force) { try { await syncNow() } catch { /* checked next */ } if (unsent()) { setBusy(false); setWarn('Some changes have not reached the cloud yet. Signing out now would lose them.'); return } }
    stop(); await wipe(); remember()
    await sb!.auth.signOut({ scope: 'local' }); location.hash = ''; location.reload()
  }
  return <><button className="text acct" title="Account" onClick={() => { setWarn(''); ref.current!.showModal() }}><P.UserCircle /> <span>Account</span></button>
    <dialog ref={ref} className="form" aria-labelledby="acct-t" onClick={e => e.target === ref.current && ref.current!.close()}><div className="acct-in">
      <header><h2 id="acct-t">Account</h2><button className="icon" aria-label="Close" onClick={() => ref.current!.close()}><P.X /></button></header>
      <p>Signed in as <b>{known()?.email}</b></p>
      <p>{status === 'saved' ? `Everything is saved online${lastSync ? `, last checked at ${new Date(lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}.` : status === 'waiting' ? 'Your changes are safe on this device and will be sent when you are back online.' : status === 'saving' ? 'Saving your latest changes…' : 'Some changes could not be saved online yet. They are still on this device.'}</p>
      {warn && <p className="err" role="alert">{warn}</p>}
      <footer>{warn && <button className="text" disabled={busy} onClick={() => out(true)}>Sign out and lose them</button>}<button className="solid" disabled={busy} onClick={() => warn ? ref.current!.close() : out()}>{busy ? 'Saving first…' : warn ? 'Stay signed in' : 'Sign out'}</button></footer>
      <p className="hint">Signing out also removes the planner’s copy from this device.</p>
    </div></dialog></>
}
