import { sb } from './cloud'
import { unsent, wipe } from './db'
import { ready, turnOff } from './remind'
import { dropPictures, stop, syncNow } from './sync'

const ME = 'lamha-user'
export const remember = (v?: { id: string; email: string }) => { try { v ? localStorage.setItem(ME, JSON.stringify(v)) : localStorage.removeItem(ME) } catch { /* private browsing */ } }
export const known = (): { id: string; email: string } | null => { try { return JSON.parse(localStorage.getItem(ME) ?? 'null') } catch { return null } }

/** Signs out. Answers false if some changes would be lost and it was not forced. */
export async function signOut(force = false) {
  if (!force) { try { await syncNow() } catch { /* checked next */ } if (unsent()) return false }
  await Promise.race([turnOff(), new Promise(r => setTimeout(r, 4000))])
  stop(); await wipe(); remember()
  await sb!.auth.signOut({ scope: 'local' }); location.hash = ''; location.reload()
  return true
}
export async function changePassword(now: string, next: string): Promise<string> {
  const me = known(); if (!me) return 'Please sign in again first.'
  if (next.length < 10) return 'Please use at least 10 characters for your new password.'
  const a = await sb!.auth.signInWithPassword({ email: me.email, password: now }); if (a.error) return a.error.code === 'invalid_credentials' ? 'Your current password is not right.' : 'That did not work. Check your connection and try again.'
  const { error } = await sb!.auth.updateUser({ password: next }); return error ? error.message : ''
}
/** Deletes everything, here and online. Pictures go first, because only their owner may remove them. */
export async function deleteAccount(password: string): Promise<string> {
  const me = known(); if (!me) return 'Please sign in again first.'
  const a = await sb!.auth.signInWithPassword({ email: me.email, password })
  if (a.error) return a.error.code === 'invalid_credentials' ? 'That password is not right, so nothing was deleted.' : 'That did not work, so nothing was deleted. Check your connection and try again.'
  const there = await sb!.rpc('delete_my_account', { really: false })
  if (there.error) return await ready() === 'no' ? 'Your database needs the newest setup script first. You will find it under Reminders. Nothing was deleted.' : 'That did not work, so nothing was deleted. Check your connection and try again.'
  stop()
  try { await dropPictures(me.id); const r = await sb!.rpc('delete_my_account', { really: true }); if (r.error) throw r.error }
  catch { return 'Only part of this could be done. Check your connection, refresh the page and press delete again to finish.' }
  await turnOff().catch(() => {}); await wipe(); remember(); await sb!.auth.signOut({ scope: 'local' }).catch(() => {})
  location.hash = ''; location.reload(); return ''
}
