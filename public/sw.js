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
