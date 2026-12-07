import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiConversationWithId } from '../src/api'

// The userscript client touches `document` and constants read `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', { cookie: '', documentElement: { lang: 'en' } })

vi.mock('../src/utils/imageCache', () => ({
    getCachedImage: async () => null,
    setCachedImage: async () => {},
}))
// Node has no FileReader
vi.mock('../src/utils/dom', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/dom')>(),
    blobToDataURL: async () => 'data:application/octet-stream;base64,AAAA',
}))

/** Files in storage, by id. Sandbox paths point at them per message. */
const storage: Record<string, { name: string | null, body: string, type: string }> = {
    file_upload: { name: 'notes.pdf', body: 'pdf bytes', type: 'application/pdf' },
    file_report: { name: null, body: 'report v1', type: 'application/octet-stream' },
    file_report2: { name: null, body: 'report v2', type: 'application/octet-stream' },
    file_chart: { name: 'chart.png', body: 'png', type: 'image/png' },
}
const sandbox: Record<string, string> = {
    'm1 /mnt/data/report.docx': 'file_report',
    'm3 /mnt/data/report.docx': 'file_report2',
    'm1 /mnt/data/chart.png': 'file_chart',
    'm1 /mnt/data/my report (final).docx': 'file_report',
}

function signed(id: string) {
    return Response.json({
        status: 'success',
        download_url: `https://chatgpt.com/backend-api/estuary/content?id=${id}&sig=x`,
        file_name: storage[id].name,
    })
}

const fetchMock = vi.fn(async (input: string) => {
    const url = new URL(input, 'https://chatgpt.com/')
    if (url.pathname === '/api/auth/session') return Response.json({ accessToken: 'token' })
    if (url.pathname.includes('/accounts/check')) return Response.json({ accounts: {} })

    const fileId = /\/files\/download\/([^/]+)$/.exec(url.pathname)?.[1]
    if (fileId) {
        return storage[fileId]
            ? signed(fileId)
            : Response.json({ status: 'error', error_code: 'file_not_found', error_message: null })
    }

    if (url.pathname.endsWith('/interpreter/download')) {
        expect(url.pathname).toBe('/backend-api/conversation/chat/interpreter/download')
        const id = sandbox[`${url.searchParams.get('message_id')} ${url.searchParams.get('sandbox_path')}`]
        return id
            ? signed(id)
            : Response.json({ status: 'error', error_code: 'ace_pod_expired', error_message: null })
    }

    if (url.pathname === '/backend-api/estuary/content') {
        const file = storage[url.searchParams.get('id')!]
        return new Response(file.body, { headers: { 'content-type': file.type } })
    }

    throw new Error(`unexpected fetch: ${input}`)
})
vi.stubGlobal('fetch', fetchMock)

const { withImageAssets } = await import('../src/api')
const { toHtml } = await import('../src/utils/markdown')

function message(id: string, role: string, parts: unknown[], metadata: object = {}) {
    return {
        id,
        author: { role },
        recipient: 'all',
        content: { content_type: 'text', parts },
        metadata,
    }
}

/** A prompt with an upload, then replies that link sandbox files */
function conversation(replies: string[], prompt = 'Summarize the attached file'): ApiConversationWithId {
    const messages = [
        message('m0', 'user', [prompt], {
            attachments: [
                { id: 'file_upload', name: 'notes.pdf', mime_type: 'application/pdf' },
                { id: 'file_photo', name: 'photo.png', mime_type: 'image/png' },
            ],
        }),
        ...replies.map((text, i) => message(`m${2 * i + 1}`, 'assistant', [text])),
    ]
    const mapping = Object.fromEntries(messages.map((msg, i) => [msg.id, {
        id: msg.id,
        parent: i === 0 ? null : messages[i - 1].id,
        children: i < messages.length - 1 ? [messages[i + 1].id] : [],
        message: msg,
    }]))
    return {
        id: 'chat',
        title: 'chat',
        create_time: 1,
        update_time: 2,
        current_node: messages.at(-1)!.id,
        mapping,
    } as unknown as ApiConversationWithId
}

function partOf(chat: ApiConversationWithId, id: string): string {
    return (chat.mapping[id].message!.content as { parts: string[] }).parts[0]
}

function requests(pattern: string) {
    return fetchMock.mock.calls.filter(([url]) => url.includes(pattern)).length
}

describe('sandbox images', () => {
    beforeEach(() => {
        fetchMock.mockClear()
    })

    it('replaces sandbox images in replies with data uris and leaves links alone', async () => {
        const raw = conversation(['![Chart](sandbox:/mnt/data/chart.png)\n\n[Download](sandbox:/mnt/data/chart.png)'])

        const result = await withImageAssets(raw)

        expect(partOf(result, 'm1')).toBe('![Chart](data:image/png;base64,AAAA)\n\n[Download](sandbox:/mnt/data/chart.png)')
        expect(partOf(raw, 'm1')).toBe('![Chart](sandbox:/mnt/data/chart.png)\n\n[Download](sandbox:/mnt/data/chart.png)')
    })

    it('keeps a sandbox image that cannot be downloaded', async () => {
        const result = await withImageAssets(conversation(['![Gone](sandbox:/mnt/data/gone.png)']))

        expect(partOf(result, 'm1')).toBe('![Gone](sandbox:/mnt/data/gone.png)')
    })

    it('does not download sandbox links that a prompt quotes', async () => {
        const result = await withImageAssets(conversation([], 'What is ![x](sandbox:/mnt/data/chart.png)?'))

        expect(partOf(result, 'm0')).toBe('What is ![x](sandbox:/mnt/data/chart.png)?')
        expect(requests('/interpreter/download')).toBe(0)
    })

    it('keeps data uri images when compiling markdown to HTML', () => {
        // oxlint-disable-next-line no-script-url
        const html = toHtml('![Chart](data:image/png;base64,AAAA) [bad](javascript:alert(1))')

        expect(html).toContain('<img src="data:image/png;base64,AAAA" alt="Chart" />')
        expect(html).toContain('<a href="">bad</a>')
    })
})
