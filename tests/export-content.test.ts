import JSZip from 'jszip'
import { describe, expect, it, vi } from 'vitest'
import type { ApiConversationWithId } from '../src/api'

const downloadFile = vi.hoisted(() => vi.fn())

// The userscript client touches `document` and constants read `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', { documentElement: { lang: 'en' } })

vi.mock('../src/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('../src/page', () => ({ getUserAvatar: async () => '' }))
vi.mock('../src/temporaryChat', () => ({}))
vi.mock('../src/utils/storage', () => ({ ScriptStorage: { get: () => null } }))
vi.mock('../src/utils/utils', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/utils')>(),
    getColorScheme: () => 'light',
}))
vi.mock('../src/utils/download', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/download')>(),
    downloadFile,
}))

const { exportAllToHtml, withTextDirection } = await import('../src/exporter/html')
const { exportAllToMarkdown } = await import('../src/exporter/markdown')
const { processConversation } = await import('../src/api')
const { exportAllToTavern } = await import('../src/exporter/json')
const { convertToTavern } = await import('../src/utils/conversion')

const INJECTED = '<style>body { display: none }</style><div class="open">'

function conversation(messages: Array<{ role: string, content: unknown, metadata?: unknown, create_time?: number }>): ApiConversationWithId {
    const ids = messages.map((_, i) => `m${i}`)
    const mapping = Object.fromEntries(messages.map((message, i) => [ids[i], {
        id: ids[i],
        parent: ids[i - 1] ?? null,
        children: ids[i + 1] ? [ids[i + 1]] : [],
        message: { id: ids[i], author: { role: message.role }, recipient: 'all', content: message.content, metadata: message.metadata ?? {}, create_time: message.create_time },
    }]))
    return {
        id: 'chat-id',
        title: 'Chat',
        create_time: 1,
        update_time: 2,
        current_node: ids[ids.length - 1],
        mapping,
    } as unknown as ApiConversationWithId
}

async function exportFile(exportAll: typeof exportAllToHtml, conv: ApiConversationWithId): Promise<string> {
    downloadFile.mockClear()
    await exportAll('{title}', [conv])
    const [, , blob] = downloadFile.mock.calls[0]
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    return Object.values(zip.files)[0].async('string')
}

const uploadConversation = conversation([
    {
        role: 'user',
        content: { content_type: 'text', parts: ['Is this good?'] },
        metadata: {
            attachments: [
                { id: 'file_1', name: 'notes <v2>.html', mime_type: 'text/html', size: 1 },
                { id: 'file_2', name: 'photo.png', mime_type: 'image/png', size: 1 },
            ],
        },
    },
    { role: 'tool', content: { content_type: 'multimodal_text', parts: ['FILE CONTENT', '<title>x</title>'] } },
    { role: 'assistant', content: { content_type: 'text', parts: ['Yes.'] } },
])

describe('exportAllToHtml', () => {
    it('escapes text that is not an assistant reply', async () => {
        const html = await exportFile(exportAllToHtml, conversation([
            { role: 'user', content: { content_type: 'text', parts: ['draw it'] } },
            {
                role: 'tool',
                content: {
                    content_type: 'multimodal_text',
                    parts: [{ content_type: 'image_asset_pointer', asset_pointer: 'https://example.com/a.png', width: 1, height: 1 }, INJECTED],
                },
            },
            {
                role: 'user',
                content: { content_type: 'multimodal_text', parts: [{ content_type: 'audio_transcription', text: INJECTED }] },
            },
            { role: 'assistant', content: { content_type: 'code', text: INJECTED } },
        ]))

        expect(html).toContain('<img src="https://example.com/a.png"')
        expect(html).not.toContain(INJECTED)
        // Escaped in the tool message, the transcription and the code block.
        expect(html.match(/&lt;style&gt;body \{ display: none \}&lt;\/style&gt;/g)).toHaveLength(3)
        // The code message renders as a markdown code block.
        expect(html).toContain('<pre dir="ltr"><code dir="ltr">&lt;style&gt;body { display: none }&lt;/style&gt;')
    })

    it('lists uploaded files but not the tool message with their content', async () => {
        const html = await exportFile(exportAllToHtml, uploadConversation)
        expect(html).toContain('<ul class="attachments"><li>📎 notes &lt;v2&gt;.html</li></ul>')
        expect(html).not.toContain('photo.png')
        expect(html).not.toContain('FILE CONTENT')
    })
})

describe('withTextDirection', () => {
    it('lets each block take its own direction and keeps code left to right', async () => {
        const { toHtml } = await import('../src/utils/markdown')
        const html = withTextDirection(toHtml([
            '# Title',
            '',
            'A paragraph with `code` and <p>raw html</p>.',
            '',
            '3. item',
            '',
            '- item',
            '',
            '  loose item',
            '',
            '> quote',
            '',
            '| a |',
            '| - |',
            '| b |',
            '',
            '```js',
            'const pre = "<pre>"',
            '```',
        ].join('\n')))

        expect(html).toContain('<h1 dir="auto">Title</h1>')
        expect(html).toContain('<p dir="auto">A paragraph with <code dir="ltr">code</code> and raw html.</p>')
        expect(html).toContain('<ol dir="auto" start="3">')
        expect(html).toContain('<ul dir="auto">\n<li>\n<p>item</p>\n<p>loose item</p>')
        // Nested blocks inherit, or dir="auto" on the quote would skip their text.
        expect(html).toContain('<blockquote dir="auto">\n<p>quote</p>')
        expect(html).toContain('<table dir="auto">')
        expect(html).toContain('<th>a</th>')
        expect(html).toContain('<pre dir="ltr"><code dir="ltr" class="language-js">const pre = &quot;&lt;pre&gt;&quot;')
    })
})

describe('exportAllToMarkdown', () => {
    it('lists uploaded files after the message', async () => {
        const markdown = await exportFile(exportAllToMarkdown, uploadConversation)
        expect(markdown).toContain('Is this good?\n\n- 📎 notes <v2>.html\n\n#### ChatGPT:')
        expect(markdown).not.toContain('photo.png')
        expect(markdown).not.toContain('FILE CONTENT')
    })

    it('renders a code message as a code block', async () => {
        const markdown = await exportFile(exportAllToMarkdown, conversation([
            { role: 'assistant', content: { content_type: 'code', text: 'print(1)' } },
        ]))
        expect(markdown).toContain('#### ChatGPT:\nCode:\n\n```\nprint(1)\n```')
    })
})

describe('exportAllToTavern', () => {
    it('creates one Tavern JSONL file per conversation in a zip', async () => {
        const first = conversation([
            { role: 'user', content: { content_type: 'text', parts: ['Hello'] }, create_time: 1 },
            { role: 'assistant', content: { content_type: 'text', parts: ['Hi'] }, create_time: 2 },
        ])
        first.id = 'chat-one'
        first.title = 'First Chat'

        const second = conversation([
            { role: 'user', content: { content_type: 'text', parts: ['Second'] }, create_time: 3 },
            { role: 'assistant', content: { content_type: 'text', parts: ['Reply'] }, create_time: 4 },
        ])
        second.id = 'chat-two'
        second.title = 'Second Chat'

        downloadFile.mockClear()
        await exportAllToTavern('{title}', [first, second])

        expect(downloadFile).toHaveBeenCalledTimes(1)
        const [zipName, mimeType, blob] = downloadFile.mock.calls[0]
        expect(zipName).toBe('chatgpt-export-tavern.zip')
        expect(mimeType).toBe('application/zip')

        const zip = await JSZip.loadAsync(await blob.arrayBuffer())
        expect(Object.keys(zip.files).sort()).toEqual([
            'First_Chat.tavern.jsonl',
            'Second_Chat.tavern.jsonl',
        ])

        const firstContent = await zip.file('First_Chat.tavern.jsonl')!.async('string')
        expect(firstContent).toBe(convertToTavern(processConversation(first)))
    })

    it('keeps duplicate filenames unique without changing the Tavern suffix', async () => {
        const first = conversation([{ role: 'user', content: { content_type: 'text', parts: ['One'] }, create_time: 1 }])
        const second = conversation([{ role: 'user', content: { content_type: 'text', parts: ['Two'] }, create_time: 2 }])
        first.id = 'chat-one'
        second.id = 'chat-two'
        first.title = second.title = 'Same Title'

        downloadFile.mockClear()
        await exportAllToTavern('{title}', [first, second], undefined, 'My Project', 2, 3)

        const [zipName, , blob] = downloadFile.mock.calls[0]
        expect(zipName).toBe('chatgpt-export-tavern-project-my-project-part-02-of-03.zip')
        const zip = await JSZip.loadAsync(await blob.arrayBuffer())
        expect(Object.keys(zip.files).sort()).toEqual([
            'Same_Title (1).tavern.jsonl',
            'Same_Title.tavern.jsonl',
        ])
    })
})
