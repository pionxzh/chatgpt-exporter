import JSZip from 'jszip'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiConversationWithId } from '../src/api'
import type { SkippedFile } from '../src/utils/conversationFiles'

const downloadFile = vi.hoisted(() => vi.fn())
const settings = vi.hoisted(() => ({ filesEnabled: false }))

// The userscript client touches `document` and constants read `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', { cookie: '', documentElement: { lang: 'en' } })

vi.mock('../src/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('../src/page', () => ({}))
vi.mock('../src/temporaryChat', () => ({}))
vi.mock('../src/utils/storage', () => ({
    ScriptStorage: { get: (key: string) => key === 'exporter:enable_files' ? settings.filesEnabled : null },
}))
vi.mock('../src/utils/download', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/download')>(),
    downloadFile,
}))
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
}
const sandbox: Record<string, string> = {
    'm1 /mnt/data/report.docx': 'file_report',
    'm3 /mnt/data/report.docx': 'file_report2',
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

const { saveConversationFiles } = await import('../src/utils/conversationFiles')
const { exportAllToMarkdown } = await import('../src/exporter/markdown')
const { exportAllToJson } = await import('../src/exporter/json')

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

async function text(blob: Blob | undefined) {
    return blob ? blob.text() : undefined
}

describe('saveConversationFiles', () => {
    beforeEach(() => {
        fetchMock.mockClear()
    })

    it('saves uploads and generated files under their file id', async () => {
        const files = new Map<string, Blob>()
        const raw = conversation(['Here is [the report](sandbox:/mnt/data/report.docx).'])

        const result = await saveConversationFiles(raw, files)

        expect([...files.keys()].sort()).toEqual([
            'files/file_report/report.docx',
            'files/file_upload/notes.pdf',
        ])
        expect(await text(files.get('files/file_upload/notes.pdf'))).toBe('pdf bytes')
        expect(await text(files.get('files/file_report/report.docx'))).toBe('report v1')
        expect(partOf(result, 'm1')).toBe('Here is [the report](files/file_report/report.docx).')
        const attachments = result.mapping.m0.message!.metadata.attachments!
        expect(attachments[0].export_path).toBe('files/file_upload/notes.pdf')
        // Images go through the image setting
        expect(attachments[1].export_path).toBeUndefined()
        expect(raw.mapping.m0.message!.metadata.attachments![0].export_path).toBeUndefined()
    })

    it('downloads one path again when a later reply writes it again', async () => {
        const files = new Map<string, Blob>()
        const result = await saveConversationFiles(conversation([
            '[v1](sandbox:/mnt/data/report.docx)',
            '[v2](sandbox:/mnt/data/report.docx)',
        ]), files)

        expect(partOf(result, 'm1')).toBe('[v1](files/file_report/report.docx)')
        expect(partOf(result, 'm3')).toBe('[v2](files/file_report2/report.docx)')
        expect(await text(files.get('files/file_report2/report.docx'))).toBe('report v2')
    })

    it('decodes the path and encodes the new link', async () => {
        const files = new Map<string, Blob>()
        const result = await saveConversationFiles(conversation(['[r](sandbox:/mnt/data/my%20report%20(final).docx)']), files)

        expect(files.has('files/file_report/my report (final).docx')).toBe(true)
        expect(partOf(result, 'm1')).toBe('[r](files/file_report/my%20report%20%28final%29.docx)')
    })

    it('keeps the reference to a file that cannot be downloaded', async () => {
        const files = new Map<string, Blob>()
        const raw = conversation(['[gone](sandbox:/mnt/data/gone.pdf)'])
        raw.mapping.m0.message!.metadata.attachments![0].id = 'file_deleted'

        const skipped: SkippedFile[] = []

        const result = await saveConversationFiles(raw, files, skipped)

        expect(files.size).toBe(0)
        expect(partOf(result, 'm1')).toBe('[gone](sandbox:/mnt/data/gone.pdf)')
        expect(result.mapping.m0.message!.metadata.attachments![0].export_path).toBeUndefined()
        expect(skipped).toEqual(expect.arrayContaining([
            { conversationId: 'chat', title: 'chat', fileName: 'notes.pdf', reason: 'file_not_found' },
            { conversationId: 'chat', title: 'chat', fileName: 'gone.pdf', reason: 'ace_pod_expired' },
        ]))
        expect(skipped).toHaveLength(2)
    })
})

describe('exports with files', () => {
    beforeEach(() => {
        settings.filesEnabled = true
        downloadFile.mockClear()
    })

    async function exportZip(exportAll: typeof exportAllToMarkdown) {
        await exportAll('{title}', [conversation(['[the report](sandbox:/mnt/data/report.docx)'])])
        const [, , blob] = downloadFile.mock.calls[0]
        return JSZip.loadAsync(await blob.arrayBuffer())
    }

    it('puts the files in the Markdown zip and links them', async () => {
        const zip = await exportZip(exportAllToMarkdown)

        expect(await zip.file('files/file_upload/notes.pdf')?.async('string')).toBe('pdf bytes')
        expect(await zip.file('files/file_report/report.docx')?.async('string')).toBe('report v1')
        const markdown = await zip.file('chat.md')!.async('string')
        expect(markdown).toContain('- 📎 [notes.pdf](files/file_upload/notes.pdf)')
        expect(markdown).toContain('[the report](files/file_report/report.docx)')
    })

    it('puts the files in the JSON zip', async () => {
        const zip = await exportZip(exportAllToJson)

        expect(await zip.file('files/file_upload/notes.pdf')?.async('string')).toBe('pdf bytes')
        const json = JSON.parse(await zip.file('chat.json')!.async('string'))
        expect(json.mapping.m0.message.metadata.attachments[0].export_path).toBe('files/file_upload/notes.pdf')
    })

    it('reports the files it could not save with the batch result', async () => {
        const result = await exportAllToJson('{title}', [conversation(['[gone](sandbox:/mnt/data/gone.pdf)'])])

        expect(result.succeeded).toHaveLength(1)
        expect(result.skippedFiles).toEqual([
            { conversationId: 'chat', title: 'chat', fileName: 'gone.pdf', reason: 'ace_pod_expired' },
        ])
    })

    it('downloads nothing when the setting is off', async () => {
        settings.filesEnabled = false
        fetchMock.mockClear()

        const zip = await exportZip(exportAllToMarkdown)

        expect(zip.file(/^files\//)).toHaveLength(0)
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
