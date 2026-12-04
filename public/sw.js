// Service worker do Placar da Mesa: guarda o app no aparelho para abrir sem internet.
// - Página: tenta a rede primeiro (para pegar versões novas), com limite de 3s; sem rede, usa a cópia salva.
// - Arquivos do app (JS/CSS com hash) e fontes: usa a cópia salva; busca na rede só se não tiver.
const CACHE = 'placar-da-mesa-v1'
const SHELL = ['./', './manifest.webmanifest', './icon.svg']
const NAV_TIMEOUT_MS = 3000

/** Lê o index.html e salva os arquivos que ele usa; apaga arquivos de versões antigas. */
async function cacheShell(html) {
  const cache = await caches.open(CACHE)
  const assets = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => new URL(m[1], self.registration.scope).href)
  await Promise.all(assets.map((u) => cache.match(u).then((hit) => hit || cache.add(u))))
  const keep = new Set(assets)
  for (const req of await cache.keys()) {
    if (req.url.includes('/assets/') && !keep.has(req.url)) await cache.delete(req)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(SHELL)
      const res = await cache.match('./')
      if (res) await cacheShell(await res.text())
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}

async function handleNavigation(request) {
  const cache = await caches.open(CACHE)
  try {
    const res = await withTimeout(fetch(request), NAV_TIMEOUT_MS)
    if (res.ok) {
      const copy = res.clone()
      await cache.put('./', copy.clone())
      copy.text().then(cacheShell).catch(() => {})
    }
    return res
  } catch {
    return (await cache.match('./')) || Response.error()
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok || res.type === 'opaque') cache.put(request, res.clone())
  return res
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(handleNavigation(req))
    return
  }
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'
  if (url.origin === self.location.origin || isFont) {
    event.respondWith(cacheFirst(req))
  }
})
