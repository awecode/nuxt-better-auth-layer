import { getSessionCookie } from 'better-auth/cookies'

// A response to a request with a session cookie can carry that user's data
// (the SSR auth payload, or an API that reads the session). Never let a CDN
// store it, even if the page or route opted into edge caching.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (getSessionCookie(event.headers) === null)
      return
    removeResponseHeader(event, 'Cloudflare-CDN-Cache-Control')
    removeResponseHeader(event, 'CDN-Cache-Control')
    removeResponseHeader(event, 'Cache-Tag')
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
  })
})
