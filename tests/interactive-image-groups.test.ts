import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { describe, expect, it, vi } from 'vitest'
import type { ApiConversationWithId } from '../src/api'

const downloadFile = vi.hoisted(() => vi.fn())

// The userscript client touches `document` and constants read `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', { documentElement: { lang: 'en' } })

vi.mock('../src/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('../src/page', () => ({ getUserAvatar: async () => '', checkIfConversationStarted: () => true }))
vi.mock('../src/temporaryChat', () => ({ checkIfTemporaryChatIsExportable: () => true }))
vi.mock('../src/utils/storage', () => ({ ScriptStorage: { get: () => null } }))
vi.mock('../src/utils/utils', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/utils')>(),
    getColorScheme: () => 'light',
}))
vi.mock('../src/utils/download', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/download')>(),
    downloadFile,
}))

const { exportAllToMarkdown } = await import('../src/exporter/markdown')

async function exportMarkdown(conversation: ApiConversationWithId): Promise<string> {
    downloadFile.mockClear()
    await exportAllToMarkdown('{title}', [conversation])
    const [, , blob] = downloadFile.mock.calls[0]
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    return Object.values(zip.files)[0].async('string')
}

const imageLink = (title: string, image: number, page: number) => `[![${title}](https://example.com/url-${image})](https://example.com/url-${page})`

describe('image groups in interactive replies', () => {
    it('shows the image each widget found, in the place of its marker', async () => {
        // A real interactive reply with every text replaced by a placeholder. Its
        // Markdown has three image groups without a content reference, and three
        // `AsyncImage` widgets with one image each for the same queries.
        const conversation = JSON.parse(readFileSync(new URL('./fixtures/interactive-image-groups.json', import.meta.url), 'utf8'))
        const markdown = await exportMarkdown(conversation)

        const images = [imageLink('title 1', 15, 14), imageLink('title 3', 19, 18), imageLink('title 5', 23, 22)]
        const positions = images.map(image => markdown.indexOf(image))
        expect(positions.every(position => position >= 0)).toBe(true)
        expect(positions).toEqual([...positions].sort((a, b) => a - b))
        expect(markdown).not.toContain('image_group')
    })

    it('keeps the widget results of a reply merged into the one before it', async () => {
        const query = 'a quiet cafe'
        const assistant = (id: string, parent: string, text: string, metadata: object = {}) => ({
            id,
            parent,
            children: [] as string[],
            message: { id, author: { role: 'assistant' }, recipient: 'all', channel: 'final', content: { content_type: 'text', parts: [text] }, metadata },
        })
        const first = assistant('a1', 'u', 'Here are some places.')
        const second = assistant('a2', 'a1', `\n\n\uE200image_group\uE202{"query":["${query}"]}\uE201`, {
            model_dil_v2: {
                fallbackMarkdown: `\uE200image_group\uE202{"query":["${query}"]}\uE201`,
                appData: { opGenui: { componentResults: { w1: { componentName: 'AsyncImage', state: { images: [{ image_search_query: query, title: 'Cafe', url: 'https://example.com/cafe', content_url: 'https://example.com/cafe.jpg' }] } } } } },
            },
        })
        first.children.push('a2')
        const conversation = {
            id: 'fixture',
            title: 'Fixture',
            create_time: 1,
            update_time: 2,
            current_node: 'a2',
            mapping: {
                u: { id: 'u', children: ['a1'], message: { id: 'u', author: { role: 'user' }, content: { content_type: 'text', parts: ['Where to go?'] } } },
                a1: first,
                a2: second,
            },
        } as unknown as ApiConversationWithId

        const markdown = await exportMarkdown(conversation)

        expect(markdown).toContain('[![Cafe](https://example.com/cafe.jpg)](https://example.com/cafe)')
    })
})
