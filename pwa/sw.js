/* global self, URL, Response */
import { addPlugins, cleanupOutdatedCaches, createHandlerBoundToURL, matchPrecache, precacheAndRoute } from 'workbox-precaching'
import { createPartialResponse } from 'workbox-range-requests'
import { NavigationRoute, registerRoute } from 'workbox-routing'

const scope = self.registration.scope
// Match audio ranges BEFORE Workbox's regular precache handler.
registerRoute(({ request, url }) => request.headers.has('range') && url.href.startsWith(`${scope}guides/`) && url.pathname.endsWith('.mp3'),
  async ({ request }) => {
    const full = await matchPrecache(request.url)
    return full ? createPartialResponse(request, full) : Response.error()
  })
// A download interceptor or SPA rewrite can replace a media response with
// an empty 204 or an HTML page. Never mark such a package offline-ready.
addPlugins([{ cacheWillUpdate: async ({ request, response }) => {
  if (new URL(request.url).pathname.endsWith('.mp3') &&
    (response.status !== 200 || response.headers.get('content-type')?.includes('text/html') || !(await response.clone().blob()).size)) return null
  return response.status === 200 ? response : null
} }])
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
// Bind HTML to this worker's build so HTML and hashed chunks always match.
registerRoute(new NavigationRoute(createHandlerBoundToURL(new URL('index.html', scope).href), { denylist: [/^\/api(?:\/|\?|$)/, /\.[^/]+(?:\?|$)/] }))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('message', event => {
  if (event.data !== 'APPLY_UPDATE') return
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (windows.some(w => w.url.startsWith(scope) && w.id !== event.source?.id)) {
      event.source?.postMessage('CLOSE_OTHER_TABS'); return
    }
    await self.skipWaiting()
  })())
})