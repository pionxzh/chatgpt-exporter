import { describe, expect, it, vi } from 'vitest'

// The userscript client touches `document`, and the api module's constants read
// `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', { cookie: '' })

const { RateLimitError, probeApi } = await import('../src/api')

describe('rateLimitError', () => {
    it('takes the wait from Retry-After', () => {
        const error = new RateLimitError('90')

        expect(error.retryAfterMs).toBe(90_000)
        expect(error.retryAfterFromServer).toBe(true)
    })

    it('accepts an HTTP-date Retry-After value', () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('Sat, 12 Dec 2026 19:00:00 GMT'))
        try {
            const error = new RateLimitError('Sat, 12 Dec 2026 19:01:30 GMT')
            expect(error.retryAfterMs).toBe(90_000)
            expect(error.retryAfterFromServer).toBe(true)
        }
        finally {
            now.mockRestore()
        }
    })

    it('falls back to a fixed wait, and says that it did', () => {
        for (const header of [null, '', 'soon', '0', '-5', '90seconds', 'Sat, 01 Jan 2000 00:00:00 GMT']) {
            const error = new RateLimitError(header)

            expect(error.retryAfterMs).toBe(30_000)
            expect(error.retryAfterFromServer).toBe(false)
        }
    })
})

it('reports an HTTP-date wait from the API probe', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('Sat, 12 Dec 2026 19:00:00 GMT'))
    const retryAfter = 'Sat, 12 Dec 2026 19:01:30 GMT'
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input)
        if (url.includes('/api/auth/session')) return Response.json({ accessToken: 'test-token' })
        if (url.includes('/accounts/check/')) return Response.json({ accounts: {} })
        return new Response('', { status: 429, headers: { 'Retry-After': retryAfter } })
    })
    try {
        await expect(probeApi()).resolves.toEqual({
            status: 'rate_limited',
            retryAfterMs: 90_000,
            rateLimitHeaders: { 'retry-after': retryAfter },
        })
    }
    finally {
        fetch.mockRestore()
        now.mockRestore()
    }
})
