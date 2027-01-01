// Keeps a copy of the app itself (never her data) so it opens offline.
const C = 'lamha-app-1'
const same = u => new URL(u, self.registration.scope).origin === location.origin
async function keep() {
  const c = await caches.open(C), page = await fetch('./', { cache: 'no-store' })
  if (!page.ok) return
  const html = await page.clone().text(), list = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m => m[1])
  const css = await Promise.all(list.filter(x => x.endsWith('.css')).map(async x => { const u = new URL(x, self.registration.scope), t = await (await fetch(u)).text(); return [...t.matchAll(/url\(["']?([^"')]+\.woff2)/g)].map(m => new URL(m[1], u).href) }))
  const want = [...list.map(x => new URL(x, self.registration.scope).href), ...css.flat()]
  await Promise.all(want.map(async u => { if (!await c.match(u)) await c.add(u) }))
  await c.put('./', page)
  for (const r of await c.keys()) if (r.url.includes('/assets/') && !want.includes(r.url)) await c.delete(r)
}
self.addEventListener('install', e => e.waitUntil(keep().then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET' || !same(r.url)) return
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(x => { e.waitUntil(keep().catch(() => {})); return x }).catch(async () => await caches.match('./') ?? Response.error())); return }
  e.respondWith(caches.match(r).then(x => x ?? fetch(r)))
})

/* Reminders: the push itself is empty. What to say was left on this device by the planner. */
self.addEventListener('push', e => e.waitUntil((async () => {
  const now = Date.now()
  let due = []
  try { const r = await (await caches.open('lamha-reminders')).match('./reminders.json'); due = (r ? await r.json() : []).filter(x => x.at <= now + 45e3 && x.at > now - 15 * 60e3) } catch { /* say something general instead */ }
  const last = due.length ? Math.max(...due.map(x => x.at)) : 0, mine = due.filter(x => x.at === last)
  await self.registration.showNotification('LAMHA', { body: mine.length ? [...new Set(mine.map(x => x.text))].join('\n') : 'A gentle reminder', icon: './icon-192.png', badge: './icon-192.png', tag: 'lamha-' + (last || now), data: { to: mine[0]?.to ?? '' } })
})()))
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL('./#' + (e.notification.data?.to ?? ''), self.registration.scope).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { const c = l[0]; if (!c) return self.clients.openWindow(url); await c.focus(); c.postMessage({ to: e.notification.data?.to ?? '' }) }))
})
