import { describe, expect, it, vi } from 'vitest'

type Event = { headers: Headers, res: Map<string, string> }

vi.stubGlobal('defineNitroPlugin', (plugin: unknown) => plugin)
vi.stubGlobal('removeResponseHeader', (event: Event, name: string) => event.res.delete(name.toLowerCase()))
vi.stubGlobal('setResponseHeader', (event: Event, name: string, value: string) => event.res.set(name.toLowerCase(), value))

const plugin = (await import('../server/plugins/no-cdn-cache-with-session')).default as (app: unknown) => void

let beforeResponse: (event: Event) => void
plugin({ hooks: { hook: (_name: string, fn: typeof beforeResponse) => { beforeResponse = fn } } })

function cachedResponse(cookie?: string): Event {
  const headers = new Headers()
  if (cookie)
    headers.set('cookie', cookie)
  return {
    headers,
    res: new Map([
      ['cloudflare-cdn-cache-control', 'public, max-age=31536000'],
      ['cdn-cache-control', 'public, max-age=60'],
      ['cache-tag', 'article-1'],
      ['cache-control', 'public, max-age=60'],
    ]),
  }
}

describe('no CDN cache with a session cookie', () => {
  it('leaves guest responses cacheable', () => {
    const event = cachedResponse('other=1')
    beforeResponse(event)
    expect(event.res.get('cloudflare-cdn-cache-control')).toBe('public, max-age=31536000')
    expect(event.res.get('cache-tag')).toBe('article-1')
  })

  it('strips CDN headers and forces private when a session cookie is present', () => {
    const event = cachedResponse('better-auth.session_token=abc')
    beforeResponse(event)
    expect(event.res.has('cloudflare-cdn-cache-control')).toBe(false)
    expect(event.res.has('cdn-cache-control')).toBe(false)
    expect(event.res.has('cache-tag')).toBe(false)
    expect(event.res.get('cache-control')).toBe('private, no-store')
  })

  it('treats the secure cookie name as a session too', () => {
    const event = cachedResponse('__Secure-better-auth.session_token=abc')
    beforeResponse(event)
    expect(event.res.has('cloudflare-cdn-cache-control')).toBe(false)
  })
})
