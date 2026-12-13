// @vitest-environment happy-dom
import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiConversationItem, ApiProjectInfo } from '../src/api'

// Without the GM_* APIs, `ScriptStorage` falls back to localStorage.
vi.mock('vite-plugin-monkey/dist/client', () => ({
    unsafeWindow: globalThis,
    monkeyWindow: globalThis,
    GM_info: {},
    GM_getValue: undefined,
    GM_setValue: undefined,
    GM_deleteValue: undefined,
    GM_listValues: undefined,
    GM_addValueChangeListener: undefined,
    GM_removeValueChangeListener: undefined,
    GM_xmlhttpRequest: undefined,
}))

// ---------------------------------------------------------------------------
// API stub
// ---------------------------------------------------------------------------

function item(id: string): ApiConversationItem {
    return { id, title: id, create_time: '2026-01-01T00:00:00Z', update_time: '2026-01-01T00:00:00Z' }
}

function project(id: string, name: string): ApiProjectInfo {
    return { id, organization_id: 'org', display: { name, description: '' } }
}

function json(body: unknown) {
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function page(items: ApiConversationItem[], total: number | null = items.length) {
    return json({ items, total, limit: 100, offset: 0 })
}

function tooManyRequests(retryAfter?: string) {
    return new Response('', { status: 429, headers: retryAfter != null ? { 'Retry-After': retryAfter } : {} })
}

/** A response the test releases by hand, to hold a load open across a scope change */
function deferred() {
    let release!: (response: Response) => void
    const promise = new Promise<Response>((resolve) => {
        release = resolve
    })
    return { thunk: () => promise, release }
}

type PageSource = Response | ((url: URL) => Promise<Response>)

/**
 * Serves the endpoints the dialog walks, so the component drives the real
 * API code, including pagination, abort signals and rate-limit parsing.
 *
 * `list` and `projectList` are handed out in order, one per requested page.
 */
function stubApi({ list = [], projectList = [], projects = [], mutationSuccess = true, mutation }: {
    list?: PageSource[]
    projectList?: PageSource[]
    projects?: ApiProjectInfo[]
    mutationSuccess?: boolean
    mutation?: PageSource
}) {
    const mainPages = [...list]
    const projectPages = [...projectList]
    const serve = (queue: PageSource[], url: string) => {
        const next = queue.shift() ?? page([], 0)
        return typeof next === 'function' ? next(new URL(url, 'https://chatgpt.com')) : next
    }
    const fetchMock = vi.fn(async (input: string | URL, _options?: RequestInit) => {
        const url = String(input)
        if (url.includes('/api/auth/session')) return json({ accessToken: 'token' })
        if (url.includes('/accounts/check/')) return json({ accounts: {} })
        if (url.includes('/gizmos/snorlax/sidebar')) {
            return json({ cursor: null, items: projects.map(p => ({ gizmo: { gizmo: p } })) })
        }
        if (url.includes('/conversation/')) return mutation ? serve([mutation], url) : json({ success: mutationSuccess })
        // Must follow the sidebar branch: a project's list path holds both segments
        if (url.includes('/conversations')) return serve(url.includes('/gizmos/') ? projectPages : mainPages, url)
        throw new Error(`unexpected request: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

// ---------------------------------------------------------------------------
// Rendering and queries
// ---------------------------------------------------------------------------

// The dialog portals into document.body, so queries search there.
let host: HTMLDivElement

const tick = () => new Promise(resolve => setTimeout(resolve, 0))

/** Lets queued promises, and the effects they trigger in turn, settle */
async function flush() {
    // One pass per link in fetch -> setState -> effect
    await act(tick)
    await act(tick)
    await act(tick)
}

async function openDialog() {
    // Re-imported per test: `listCache` lives at module scope in ExportDialog
    const { ExportDialog } = await import('../src/ui/ExportDialog')
    await act(async () => {
        render(
            <ExportDialog format="markdown" open onOpenChange={() => {}} />,
            host,
        )
    })
    await flush()
}

function button(label: string) {
    const found = [...document.body.querySelectorAll('button')].find(b => b.textContent?.trim() === label)
    if (!found) throw new Error(`no ${label} button: ${document.body.textContent}`)
    return found as HTMLButtonElement
}

/** The `Error: …` row the list renders, or '' when the list shows no error */
function listError() {
    const row = [...document.body.querySelectorAll('.ce-select-list .ce-select-item')]
        .find(el => el.textContent?.startsWith('Error:'))
    return row?.textContent ?? ''
}

function conversationRows() {
    return [...document.body.querySelectorAll('.ce-select-list .ce-select-item')]
        .filter(el => el.querySelector('input[type="checkbox"]'))
}

function conversationTitles() {
    return conversationRows().map(el => el.querySelector('.ce-checkbox-label')?.textContent ?? '')
}

/** The `selected / shown` counter above the list */
function counter() {
    return [...document.body.querySelectorAll('*')]
        .map(el => el.textContent?.trim() ?? '')
        .find(text => /^\d+ \/ \d+$/.test(text)) ?? ''
}

function projectSelect() {
    const select = document.body.querySelector('.ce-project-select select')
    if (!select) throw new Error('no project select')
    return select as HTMLSelectElement
}

/** preact/compat listens for `change` here; `input` is dispatched for parity with the browser */
async function fire(target: HTMLElement) {
    await act(async () => {
        target.dispatchEvent(new Event('input', { bubbles: true }))
        target.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await flush()
}

async function chooseProject(id: string) {
    const select = projectSelect()
    select.value = id
    await fire(select)
}

async function checkFirstConversation() {
    const box = conversationRows()[0]?.querySelector('input[type="checkbox"]') as HTMLInputElement | null
    if (!box) throw new Error(`no conversation to select: ${document.body.textContent}`)
    box.checked = true
    await fire(box)
}

// The first import transforms the dialog's whole module tree, about a second
// alone and past the 5s test timeout when the suite runs in parallel. Later
// imports after `resetModules` reuse the transform and take milliseconds.
beforeAll(async () => {
    await import('../src/ui/ExportDialog')
}, 30_000)

beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    host = document.createElement('div')
    document.body.append(host)
})

afterEach(() => {
    render(null, host)
    host.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('export All conversation-list load', () => {
    it('shows a rate-limited list as an error, not as an empty account', async () => {
        stubApi({ list: [tooManyRequests('60')] })

        await openDialog()

        // Without the error this looks like an account with no conversations.
        expect(counter()).toBe('0 / 0')
        expect(conversationTitles()).toEqual([])
        expect(listError()).toMatch(/rate limited/i)
        // Quoted only because the server sent Retry-After
        expect(listError()).toContain('60s')
        expect(button('Export').disabled).toBe(true)
    })

    it('keeps the conversations it did load visible and exportable under the error', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`c${i}`))
        const fetchMock = stubApi({
            list: [page(first, 101), tooManyRequests('30'), page([item('last')], 101)],
            projects: [project('proj-pinned', 'Pinned')],
            projectList: [json({ items: [item('hidden')], cursor: null })],
        })

        await openDialog()

        expect(conversationTitles()).toHaveLength(100)
        expect(conversationTitles()).toContain('c0')
        expect(listError()).toMatch(/rate limited/i)
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/gizmos/proj-pinned/conversations'))).toBe(false)

        await checkFirstConversation()
        expect(button('Export').disabled).toBe(false)

        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toContain('last')
        expect(conversationTitles()).toContain('hidden')
        expect(listError()).toBe('')
    })

    it('does not quote our own fallback as the wait the server asked for', async () => {
        // Without Retry-After, the 30s wait is our fallback, not the server's.
        stubApi({ list: [tooManyRequests()] })

        await openDialog()

        expect(listError()).toMatch(/rate limited/i)
        expect(listError()).not.toContain('30')
    })

    it('clears the error when the next load succeeds', async () => {
        stubApi({
            list: [tooManyRequests('60')],
            projectList: [json({ items: [item('p1'), item('p2')], cursor: null })],
            projects: [project('proj-1', 'Kitchen')],
        })

        await openDialog()
        expect(listError()).toMatch(/rate limited/i)

        await chooseProject('proj-1')

        expect(listError()).toBe('')
        expect(conversationTitles()).toEqual(['p1', 'p2'])
    })

    it('adds the chats of projects the main list leaves out, such as pinned ones', async () => {
        const fetchMock = stubApi({
            list: [page([item('c1'), item('c2')])],
            projectList: [
                // Its newest chat is in the main list, so no further page is needed
                json({ items: [item('c1')], cursor: 'next' }),
                // Pinned: none of its chats are in the main list
                json({ items: [item('p1'), item('p2')], cursor: null }),
            ],
            projects: [project('proj-shown', 'Shown'), project('proj-pinned', 'Pinned')],
        })

        await openDialog()

        expect(conversationTitles().sort()).toEqual(['c1', 'c2', 'p1', 'p2'])
        const projectPages = fetchMock.mock.calls.map(([url]) => String(url)).filter(url => url.includes('/gizmos/proj-'))
        expect(projectPages).toHaveLength(2)
        expect(projectPages[0]).toContain('proj-shown')
        expect(projectPages[1]).toContain('proj-pinned')
        const projectInventories = fetchMock.mock.calls.filter(([url]) => String(url).includes('/gizmos/snorlax/sidebar'))
        expect(projectInventories).toHaveLength(1)
    })

    it('resumes a project list with the server cursor and correct page size', async () => {
        const first = Array.from({ length: 200 }, (_, i) => item(`p${i}`))
        const projectPages = Array.from({ length: 4 }, (_, i) => json({
            items: first.slice(i * 50, (i + 1) * 50),
            cursor: `cursor-${i + 1}`,
        }))
        const fetchMock = stubApi({
            list: [page([item('main')])],
            projects: [project('proj-1', 'Project')],
            projectList: [
                json({ items: [item('main')], cursor: null }),
                ...projectPages,
                json({ items: [first[199], item('last')], cursor: null }),
            ],
        })
        await openDialog()
        await chooseProject('proj-1')
        expect(conversationTitles()).toHaveLength(200)
        await act(async () => button('Load 50 more').click())
        await flush()
        expect(conversationTitles()).toHaveLength(201)
        expect(conversationTitles()).toContain('last')
        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.includes('/gizmos/proj-1/conversations'))
        expect(requests.at(-1)?.searchParams.get('cursor')).toBe('cursor-4')
        expect(requests.at(-1)?.searchParams.get('limit')).toBe('50')
    })

    it('reports a rate limit while loading more without discarding the loaded list', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 100 }, (_, i) => item(`b${i}`))
        stubApi({ list: [page(first, 300), page(second, 300), tooManyRequests('90')] })
        await openDialog()
        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toHaveLength(200)
        expect(listError()).toContain('90s')
    })

    it('shows other API probe failures as errors and reserves the wait message for 429', async () => {
        stubApi({ list: [page([item('main')]), new Response('', { status: 503 }), tooManyRequests('30')] })
        await openDialog()

        await act(async () => button('Test API').click())
        await flush()
        expect(button('⚠️ Error').disabled).toBe(false)

        await act(async () => button('⚠️ Error').click())
        await flush()
        expect(button('🚫 Rate limited · wait 30s').disabled).toBe(false)
    })

    it('does not apply a load-more response after switching projects', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 100 }, (_, i) => item(`b${i}`))
        const held = deferred()
        const fetchMock = stubApi({
            list: [page(first, 300), page(second, 300), held.thunk],
            projects: [project('proj-1', 'Project')],
            projectList: [
                json({ items: [first[0]], cursor: null }),
                json({ items: [item('p1')], cursor: null }),
            ],
        })
        await openDialog()
        await act(async () => button('Load 100 more').click())
        await flush()
        await chooseProject('proj-1')
        const stale = fetchMock.mock.calls.find(([url]) => String(url).includes('/conversations?offset=200'))
        expect(stale?.[1]?.signal?.aborted).toBe(true)
        held.release(page([item('stale')], 300))
        await flush()
        expect(conversationTitles()).toEqual(['p1'])
        expect(listError()).toBe('')
    })

    it('keeps hidden project rows unique when project pages overlap', async () => {
        stubApi({
            list: [page([])],
            projectList: [
                json({ items: [item('p1')], cursor: 'next' }),
                json({ items: [item('p1'), item('p2')], cursor: null }),
                json({ items: [item('p2'), item('p3')], cursor: null }),
            ],
            projects: [project('proj-1', 'First'), project('proj-2', 'Second')],
        })
        await openDialog()
        expect(conversationTitles().sort()).toEqual(['p1', 'p2', 'p3'])
    })

    it('keeps the whole hidden project page when it crosses the scan limit', async () => {
        const hidden = Array.from({ length: 206 }, (_, i) => item(`hidden-${i}`))
        stubApi({
            list: [page([item('main')])],
            projects: [project('proj-1', 'Pinned')],
            projectList: [
                ...Array.from({ length: 4 }, (_, i) => json({
                    items: hidden.slice(i * 49, (i + 1) * 49),
                    cursor: `cursor-${i + 1}`,
                })),
                json({ items: hidden.slice(196), cursor: null }),
            ],
        })
        await openDialog()
        expect(conversationTitles()).toHaveLength(207)
        expect(conversationTitles()).toContain('hidden-205')
    })

    it('continues the current pinned project and then the next project after the initial scan limit', async () => {
        const hidden = Array.from({ length: 200 }, (_, i) => item(`pinned-${i}`))
        const fetchMock = stubApi({
            list: [page([item('main')])],
            projects: [project('proj-1', 'First pinned'), project('proj-2', 'Second pinned')],
            projectList: [
                ...Array.from({ length: 4 }, (_, i) => json({
                    items: hidden.slice(i * 50, (i + 1) * 50),
                    cursor: `cursor-${i + 1}`,
                })),
                tooManyRequests('30'),
                json({ items: [hidden[199], item('older')], cursor: null }),
                json({ items: [item('second-project')], cursor: null }),
            ],
        })
        await openDialog()
        expect(conversationTitles()).toHaveLength(201)

        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toHaveLength(201)
        expect(listError()).toContain('30s')

        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toEqual(['main', ...hidden.map(c => c.title), 'older', 'second-project'])
        expect(projectSelect().value).toBe('')
        expect(listError()).toBe('')
        expect(document.body.querySelector('.ce-load-more button')).toBeNull()

        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
        expect(requests.filter(url => url.pathname.endsWith('/conversations') && !url.pathname.includes('/gizmos/'))).toHaveLength(1)
        expect(requests.filter(url => url.pathname.endsWith('/proj-1/conversations')).slice(-2)
            .map(url => url.searchParams.get('cursor'))).toEqual(['cursor-4', 'cursor-4'])
        expect(requests.filter(url => url.pathname.endsWith('/proj-2/conversations'))).toHaveLength(1)
    })

    it('discards a pending pinned-project continuation when switching scopes', async () => {
        const held = deferred()
        const fetchMock = stubApi({
            list: [page([item('main')])],
            projects: [project('proj-1', 'Pinned'), project('proj-2', 'Selected')],
            projectList: [tooManyRequests('30'), held.thunk, json({ items: [item('selected')], cursor: null })],
        })
        await openDialog()
        await act(async () => button('Load 100 more').click())
        await flush()

        await chooseProject('proj-2')
        const requests = fetchMock.mock.calls.filter(([url]) => String(url).includes('/gizmos/proj-1/conversations'))
        expect(requests.at(-1)?.[1]?.signal?.aborted).toBe(true)
        held.release(json({ items: [item('stale')], cursor: null }))
        await flush()

        expect(conversationTitles()).toEqual(['selected'])
        expect(listError()).toBe('')
        expect(document.body.querySelector('.ce-load-more button')).toBeNull()
    })

    it.each(['Archive', 'Delete'])('resumes at the corrected offset after %s', async (action) => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 100 }, (_, i) => item(`b${i}`))
        const fetchMock = stubApi({
            list: [page(first, 300), page(second, 300), page([item('next')], 200)],
        })
        vi.stubGlobal('confirm', () => true)
        const alert = vi.fn()
        vi.stubGlobal('alert', alert)
        await openDialog()
        const removed = conversationTitles()[0]
        await checkFirstConversation()
        await act(async () => button(action).click())
        await act(async () => {
            await vi.waitFor(() => expect(alert).toHaveBeenCalled())
        })
        await flush()
        expect(conversationTitles()).toHaveLength(199)
        expect(conversationTitles()).not.toContain(removed)
        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toContain('next')
        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.endsWith('/conversations'))
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('199')
    })

    it('does not shift the main offset for a failed deletion', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 100 }, (_, i) => item(`b${i}`))
        const fetchMock = stubApi({
            list: [page(first, 300), page(second, 300), page([item('next')], 201)],
            mutationSuccess: false,
            projects: [project('proj-1', 'Pinned')],
            projectList: [json({ items: [item('hidden')], cursor: null })],
        })
        vi.stubGlobal('confirm', () => true)
        const alert = vi.fn()
        vi.stubGlobal('alert', alert)
        await openDialog()
        const selected = conversationTitles()[0]
        await checkFirstConversation()
        await act(async () => button('Delete').click())
        await act(async () => {
            await vi.waitFor(() => expect(alert).toHaveBeenCalled())
        })
        await flush()
        expect(conversationTitles()).toContain(selected)
        expect(conversationTitles()).toHaveLength(201)
        await act(async () => button('Load 100 more').click())
        await flush()
        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.endsWith('/conversations') && !url.pathname.includes('/gizmos/'))
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('200')
    })

    it('does not shift the main offset when deleting a hidden project conversation', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 100 }, (_, i) => item(`b${i}`))
        const fetchMock = stubApi({
            list: [page(first, 300), page(second, 300), page([item('next')], 201)],
            projects: [project('proj-1', 'Pinned')],
            projectList: [json({ items: [item('hidden')], cursor: null })],
        })
        vi.stubGlobal('confirm', () => true)
        const alert = vi.fn()
        vi.stubGlobal('alert', alert)
        await openDialog()
        const hiddenRow = conversationRows().find(row => row.querySelector('.ce-checkbox-label')?.textContent === 'hidden')!
        const box = hiddenRow.querySelector('input[type="checkbox"]') as HTMLInputElement
        box.checked = true
        await fire(box)
        await act(async () => button('Delete').click())
        await act(async () => {
            await vi.waitFor(() => expect(alert).toHaveBeenCalled())
        })
        await flush()
        expect(conversationTitles()).toHaveLength(200)
        expect(conversationTitles()).not.toContain('hidden')
        await act(async () => button('Load 100 more').click())
        await flush()
        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.endsWith('/conversations') && !url.pathname.includes('/gizmos/'))
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('200')
    })

    it('retries an initial list failure when the dialog reopens', async () => {
        stubApi({ list: [tooManyRequests('60'), page([item('recovered')])] })
        await openDialog()
        expect(listError()).toContain('60s')
        await act(async () => render(null, host))
        await openDialog()
        expect(conversationTitles()).toEqual(['recovered'])
        expect(listError()).toBe('')
    })

    it('keeps the offset and allows another attempt after malformed load-more pages', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 100 }, (_, i) => item(`b${i}`))
        const fetchMock = stubApi({
            list: [page(first, 300), page(second, 300), json({ items: null, total: 300 }), json({ items: [null], total: 300 }), page([item('last')], 201)],
        })
        await openDialog()
        for (let i = 0; i < 2; i++) {
            await act(async () => button('Load 100 more').click())
            await flush()
            expect(conversationTitles()).toHaveLength(200)
            expect(listError()).toContain('Failed to load conversations')
        }
        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toContain('last')
        expect(listError()).toBe('')
        const offsets = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.endsWith('/conversations'))
            .map(url => url.searchParams.get('offset'))
        expect(offsets).toEqual(['0', '100', '200', '200', '200'])
    })

    it('uses the loaded main row count through overlaps and a cache refresh', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 99 }, (_, i) => item(`b${i}`))
        const fetchMock = stubApi({
            list: [
                json({ items: first, limit: 100, offset: 42, total: 101, cursor: 'ignored' }),
                page([first[99], ...second], 201),
                page([item('tail')], 201),
                page([item('new'), first[0]], 3),
                page([item('next')], 202),
            ],
        })
        await openDialog()
        expect(conversationTitles()).toHaveLength(200)
        await act(async () => render(null, host))
        await openDialog()
        expect(conversationTitles()).toHaveLength(201)
        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toContain('next')
        const offsets = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.endsWith('/conversations'))
            .map(url => url.searchParams.get('offset'))
        expect(offsets).toEqual(['0', '100', '199', '0', '201'])
        expect(document.body.querySelector('.ce-load-more button')).toBeNull()
    })

    it('fills the last initial slot through an overlap and leaves the rest for Load More', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const second = Array.from({ length: 99 }, (_, i) => item(`b${i}`))
        const last = item('last-initial')
        const next = item('first-after-limit')
        const overlapping = [second[98], last, next]
        const fetchMock = stubApi({
            list: [
                page(first, 101),
                page([first[99], ...second], 201),
                async (url) => {
                    const items = overlapping.slice(0, Number(url.searchParams.get('limit')))
                    const total = 199 + items.length + Number(items.length < overlapping.length)
                    return page(items, total)
                },
                page([last, next], 202),
            ],
        })
        await openDialog()
        expect(conversationTitles()).toHaveLength(200)
        expect(conversationTitles().at(-1)).toBe(last.title)
        expect(listError()).toBe('')

        await act(async () => button('Load 100 more').click())
        await flush()
        expect(conversationTitles()).toHaveLength(201)
        expect(conversationTitles().at(-1)).toBe(next.title)

        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.endsWith('/conversations'))
        expect(requests.map(url => url.searchParams.get('offset'))).toEqual(['0', '100', '199', '200'])
        expect(requests[2]?.searchParams.get('limit')).toBe('100')
        expect(document.body.querySelector('.ce-load-more button')).toBeNull()
    })

    it('stops automatic paging when a main page adds no rows and lets the user retry', async () => {
        const first = Array.from({ length: 100 }, (_, i) => item(`a${i}`))
        const fetchMock = stubApi({
            list: [page(first, 101), page(first, 201), page([first[99], item('last')], 102)],
        })
        const requests = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/conversations?'))

        await openDialog()
        expect(requests()).toHaveLength(2)
        expect(conversationTitles()).toHaveLength(100)
        expect(listError()).toContain('Failed to load conversations')

        await act(async () => button('Load 100 more').click())
        await flush()
        expect(requests()).toHaveLength(3)
        expect(listError()).toBe('')
        expect(conversationTitles()).toEqual([...first.map(c => c.title), 'last'])
    })

    it('uses refreshed main rows when deciding which projects are hidden', async () => {
        const existing = item('existing')
        const newest = item('newest')
        const fetchMock = stubApi({
            list: [page([existing]), page([newest, existing])],
            projects: [project('proj-1', 'Project')],
            projectList: [
                json({ items: [existing], cursor: null }),
                json({ items: [newest], cursor: 'older' }),
                json({ items: [item('older')], cursor: null }),
            ],
        })
        await openDialog()
        await act(async () => render(null, host))
        await openDialog()

        expect(conversationTitles()).toEqual(['newest', 'existing'])
        const requests = fetchMock.mock.calls.filter(([url]) => String(url).includes('/gizmos/proj-1/conversations'))
        expect(requests).toHaveLength(2)
    })

    it('detects a cursor cycle that crosses the initial load boundary', async () => {
        const initial = Array.from({ length: 200 }, (_, i) => item(`p${i}`))
        stubApi({
            list: [page([item('main')])],
            projects: [project('proj-1', 'Project')],
            projectList: [
                json({ items: [item('main')], cursor: null }),
                ...Array.from({ length: 4 }, (_, i) => json({
                    items: initial.slice(i * 50, (i + 1) * 50),
                    cursor: `c${i + 1}`,
                })),
                json({ items: [item('last')], cursor: 'c2' }),
            ],
        })
        await openDialog()
        await chooseProject('proj-1')
        await act(async () => button('Load 50 more').click())
        await flush()
        expect(conversationTitles()).toHaveLength(201)
        expect(listError()).toContain('Failed to load conversations')
        expect(document.body.querySelector('.ce-load-more button')).toBeNull()
    })

    it('keeps an oversized project response intact at the initial limit', async () => {
        const initial = Array.from({ length: 201 }, (_, i) => item(`p${i}`))
        const fetchMock = stubApi({
            list: [page([item('main')])],
            projects: [project('proj-1', 'Project')],
            projectList: [
                json({ items: [item('main')], cursor: null }),
                ...Array.from({ length: 3 }, (_, i) => json({
                    items: initial.slice(i * 50, (i + 1) * 50),
                    cursor: `c${i + 1}`,
                })),
                json({ items: initial.slice(150, 199), cursor: 'c4' }),
                json({ items: initial.slice(199), cursor: 'c5' }),
                json({ items: [item('last')], cursor: null }),
            ],
        })
        await openDialog()
        await chooseProject('proj-1')
        expect(conversationTitles()).toHaveLength(201)
        expect(conversationTitles()).toContain('p200')
        await act(async () => button('Load 50 more').click())
        await flush()
        expect(conversationTitles()).toHaveLength(202)
        const requests = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://chatgpt.com'))
            .filter(url => url.pathname.includes('/gizmos/proj-1/conversations'))
        expect(requests.at(-2)?.searchParams.get('limit')).toBe('1')
        expect(requests.at(-1)?.searchParams.get('cursor')).toBe('c5')
    })

    it('refreshes after cancellation once the in-flight deletion settles', async () => {
        const held = deferred()
        const fetchMock = stubApi({
            list: [page([item('remove'), item('keep')]), page([item('keep')])],
            mutation: held.thunk,
        })
        vi.stubGlobal('confirm', () => true)
        vi.stubGlobal('alert', vi.fn())
        await openDialog()
        await checkFirstConversation()
        await act(async () => button('Delete').click())
        await flush()
        await act(async () => button('Cancel').click())
        await flush()
        expect(conversationTitles()).toHaveLength(2)
        held.release(json({ success: true }))
        await flush()
        expect(conversationTitles()).toEqual(['keep'])
        expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/conversation/'))).toHaveLength(1)
    })

    it('recovers from cancellation of a stalled deletion after the timeout', async () => {
        const held = deferred()
        const fetchMock = stubApi({
            list: [page([item('remove')]), page([item('remove')]), page([])],
            mutation: held.thunk,
        })
        vi.stubGlobal('confirm', () => true)
        vi.stubGlobal('alert', vi.fn())
        await openDialog()
        await checkFirstConversation()
        await act(async () => button('Delete').click())
        await flush()
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        await act(() => button('Cancel').click())
        await act(async () => {
            await vi.advanceTimersByTimeAsync(5000)
        })
        vi.useRealTimers()
        await flush()
        const mutation = fetchMock.mock.calls.find(([url]) => String(url).includes('/conversation/'))
        expect(mutation?.[1]?.signal?.aborted).toBe(true)
        expect(conversationTitles()).toEqual(['remove'])
        expect(document.body.querySelector('.ce-progress')).toBeNull()
        held.release(json({ success: true }))
        await flush()
        expect(conversationTitles()).toEqual([])
    })

    it('stops a repeating project cursor instead of making unbounded requests', async () => {
        const fetchMock = stubApi({
            list: [page([])],
            projects: [project('proj-1', 'Project')],
            projectList: [
                json({ items: [item('p1')], cursor: 'loop' }),
                json({ items: [item('p1')], cursor: 'loop' }),
            ],
        })
        await openDialog()
        expect(conversationTitles()).toEqual(['p1'])
        expect(listError()).toContain('Failed to load conversations')
        const requests = fetchMock.mock.calls.filter(([url]) => String(url).includes('/gizmos/proj-1/conversations'))
        expect(requests).toHaveLength(2)
    })

    it('does not let a superseded load write over the current scope', async () => {
        const held = deferred()
        stubApi({
            list: [held.thunk],
            projectList: [json({ items: [item('p1')], cursor: null })],
            projects: [project('proj-1', 'Kitchen')],
        })

        await openDialog()
        // The main list is still in flight when the scope changes
        expect(conversationTitles()).toEqual([])

        await chooseProject('proj-1')
        expect(conversationTitles()).toEqual(['p1'])

        held.release(tooManyRequests('60'))
        await flush()

        // The abandoned load's failure belongs to a scope no longer on screen
        expect(listError()).toBe('')
        expect(conversationTitles()).toEqual(['p1'])
    })
})
