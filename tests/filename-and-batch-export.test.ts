import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ApiConversationWithId } from '../src/api'

const downloadFile = vi.hoisted(() => vi.fn())
const storageMap = vi.hoisted(() => new Map<string, unknown>())

vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: globalThis }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', {
    documentElement: {
        lang: 'en',
        getAttribute: () => 'light',
    },
    title: 'ChatGPT',
})

vi.mock('../src/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('../src/page', () => ({ getUserAvatar: async () => '', checkIfConversationStarted: () => true }))
vi.mock('../src/temporaryChat', () => ({ checkIfTemporaryChatIsExportable: () => true }))
vi.mock('../src/utils/storage', () => ({
    ScriptStorage: {
        get: (key: string) => storageMap.get(key) ?? null,
        set: (key: string, val: unknown) => storageMap.set(key, val),
    },
}))
vi.mock('../src/utils/download', async importOriginal => ({
    ...await importOriginal<typeof import('../src/utils/download')>(),
    downloadFile,
}))

const { MAX_NAME_LENGTH, ensureUniqueFileName, nameSize, sanitizeFileName } = await import('../src/utils/filename')
const { getFileNameWithFormat } = await import('../src/utils/download')
const { createFolderExportSession, withChatId } = await import('../src/utils/exportTarget')
const { exportAllToJson, exportAllToTavern } = await import('../src/exporter/json')
const { exportAllToMarkdown } = await import('../src/exporter/markdown')
const { exportAllToHtml } = await import('../src/exporter/html')
const { KEY_IMAGE_MODE } = await import('../src/constants')

const TEST_TITLES = [
    '普通中文对话',
    'English Conversation',
    '服务器/网络配置',
    '路径\\测试',
    '特殊字符:*?"<>|',
    'emoji 🚀🔥 测试',
    'family 👨‍👩‍👧',
    '10~20',
    '中文（测试）【2026】',
    '   ',
    '.',
    '..',
    'test.',
    'test ',
    'CON',
    'NUL',
    'LPT1',
    '非常长的对话标题'.repeat(100),
]

const NAME_NOT_ALLOWED = 'Failed to execute \'getFileHandle\' on \'FileSystemDirectoryHandle\': Name is not allowed.'

/**
 * Rejects what Chrome 157 on Windows rejected in `getFileHandle`, with the
 * same `TypeError`.
 */
function assertChromiumSafeName(name: string) {
    const reject = () => {
        throw new TypeError(NAME_NOT_ALLOWED)
    }
    if (!name || name === '.' || name === '..') reject()
    if (/[/\\:*?"<>|~]/.test(name)) reject()
    if (/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name)) reject()
    if (/^ |[. ]$/.test(name)) reject()
    if (/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(name)) reject()
}

/** In-memory folder that rejects names as Chromium does and compares them case-insensitively */
function strictChromiumFolder(options: {
    failOnName?: (path: string) => Error | null
} = {}) {
    const files = new Map<string, string>()
    const lowerToActual = new Map<string, string>()
    const dirCalls: string[] = []
    const fileCalls: string[] = []

    const makeDir = (prefix: string): FileSystemDirectoryHandle => ({
        getDirectoryHandle: async (name: string) => {
            assertChromiumSafeName(name)
            const path = `${prefix}${name}`
            dirCalls.push(path)
            return makeDir(`${path}/`)
        },
        getFileHandle: async (name: string) => {
            const path = `${prefix}${name}`
            fileCalls.push(path)
            assertChromiumSafeName(name)
            const err = options.failOnName?.(path)
            if (err) throw err
            return {
                createWritable: async () => {
                    let payload: Blob | undefined
                    return {
                        write: async (chunk: Blob) => {
                            payload = chunk
                        },
                        close: async () => {
                            const key = path.toLowerCase()
                            const existing = lowerToActual.get(key)
                            if (existing && existing !== path) {
                                files.delete(existing)
                            }
                            lowerToActual.set(key, path)
                            files.set(path, await payload!.text())
                        },
                        abort: async () => {},
                    }
                },
            }
        },
    }) as unknown as FileSystemDirectoryHandle

    return { root: makeDir(''), files, dirCalls, fileCalls }
}

function folderTarget(root: FileSystemDirectoryHandle) {
    return { kind: 'folder' as const, directory: root, session: createFolderExportSession() }
}

function makeConversation(id: string, title: string, extra: Partial<ApiConversationWithId> = {}): ApiConversationWithId {
    return {
        id,
        title,
        create_time: 1_700_000_000,
        update_time: 1_700_000_100,
        current_node: 'assistant-1',
        mapping: {
            'user-1': {
                id: 'user-1',
                children: ['assistant-1'],
                message: {
                    id: 'user-1',
                    author: { role: 'user' },
                    content: { content_type: 'text', parts: [`Prompt for ${id}`] },
                    create_time: 1_700_000_000,
                },
            },
            'assistant-1': {
                id: 'assistant-1',
                parent: 'user-1',
                children: [],
                message: {
                    id: 'assistant-1',
                    author: { role: 'assistant' },
                    content: { content_type: 'text', parts: [`Reply for ${id}`] },
                    create_time: 1_700_000_010,
                },
            },
        },
        ...extra,
    } as unknown as ApiConversationWithId
}

afterEach(() => {
    downloadFile.mockClear()
    storageMap.clear()
})

describe('file names', () => {
    it('turns tricky titles into names Chromium accepts', () => {
        const nameOf = (title: string) => getFileNameWithFormat('{title}', 'json', { title })
        for (const title of TEST_TITLES) {
            const name = nameOf(title)
            expect(() => assertChromiumSafeName(name)).not.toThrow()
            expect(name.endsWith('.json')).toBe(true)
            expect(name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH)
            expect(nameSize(name).bytes).toBeLessThanOrEqual(255)
        }

        expect(nameOf('普通中文对话')).toBe('普通中文对话.json')
        expect(nameOf('English Conversation')).toBe('English_Conversation.json')
        expect(nameOf('服务器/网络配置')).toBe('服务器网络配置.json')
        expect(nameOf('特殊字符:*?"<>|')).toBe('特殊字符.json')
        expect(nameOf('emoji 🚀🔥 测试')).toBe('emoji_🚀🔥_测试.json')
        expect(nameOf('family 👨‍👩‍👧')).toBe('family_👨👩👧.json')
        expect(nameOf('10~20')).toBe('10-20.json')
        expect(nameOf('中文（测试）【2026】')).toBe('中文（测试）【2026】.json')
        expect(nameOf('   ')).toBe('Untitled.json')
        expect(nameOf('..')).toBe('Untitled.json')
        expect(nameOf('test.')).toBe('test.json')
        expect(nameOf('CON')).toBe('Untitled.json')
    })

    it('removes invisible characters and turns line breaks into spaces', () => {
        expect(sanitizeFileName('  Hello\t\n​‮﻿\uD800\u007F 世界.  ')).toBe('Hello 世界')
    })

    it('keeps {chat_id} and the extension when the title is very long', () => {
        for (const title of ['非常长的对话标题'.repeat(100), 'long title '.repeat(100)]) {
            const name = getFileNameWithFormat(withChatId('ChatGPT-{title}'), 'json', { title, chatId: 'chat-aaa-111' })
            expect(() => assertChromiumSafeName(name)).not.toThrow()
            expect(name.endsWith('-chat-aaa-111.json')).toBe(true)
            expect(name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH)
            expect(nameSize(name).bytes).toBeLessThanOrEqual(240)
        }
    })

    it('replaces the colons of timestamps and sanitizes the chat id', () => {
        const name = getFileNameWithFormat('{title}-{create_time}-{chat_id}', 'json', {
            title: 'Title',
            chatId: 'chat:123/456',
            createTime: 1_700_000_000,
        })
        expect(name).toBe('Title-2023-11-14T22-13-20.000Z-chat123456.json')
    })

    it('never interprets $ replacement tokens in titles', () => {
        const name = getFileNameWithFormat('ChatGPT-{title}-{chat_id}', 'json', {
            title: 'Cost $100 $& $$',
            chatId: 'id-1',
        })
        expect(name).toBe('ChatGPT-Cost_$100_$&_$$-id-1.json')
    })

    it('numbers names that differ only in case', () => {
        const used = new Set<string>()
        const a = ensureUniqueFileName('Test.json', used, '.json')
        const b = ensureUniqueFileName('test.json', used, '.json')
        const c = ensureUniqueFileName('TEST.json', used, '.json')
        expect([a, b, c]).toEqual(['Test.json', 'test (1).json', 'TEST (2).json'])
    })
})

describe('exporting a batch to a folder', () => {
    it('writes every tricky conversation to its own file', async () => {
        const folder = strictChromiumFolder()
        const conversations = TEST_TITLES.map((title, i) => makeConversation(`chat-${i}`, title))

        const result = await exportAllToJson(withChatId('{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.abortedByFatalError).toBeUndefined()
        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(TEST_TITLES.length)
        expect(folder.files.size).toBe(TEST_TITLES.length)

        const byId = new Map<string, ApiConversationWithId>()
        for (const content of folder.files.values()) {
            const parsed = JSON.parse(content) as ApiConversationWithId
            byId.set(parsed.id, parsed)
        }
        TEST_TITLES.forEach((title, i) => {
            expect(byId.get(`chat-${i}`)?.title).toBe(title)
        })
    })

    it('numbers conversations with the same name', async () => {
        const folder = strictChromiumFolder()
        const conversations = [
            makeConversation('same-1', '重复标题'),
            makeConversation('same-2', '重复标题'),
        ]

        const result = await exportAllToJson('{title}', conversations, [], undefined, 1, 1, folderTarget(folder.root))
        expect(result.failed).toEqual([])
        expect([...folder.files.keys()].sort()).toEqual(['重复标题 (1).json', '重复标题.json'])
    })

    it('replaces the older copy on a later export', async () => {
        const folder = strictChromiumFolder()
        const convV1 = makeConversation('chat-42', '服务器/网络配置')
        const convV2 = makeConversation('chat-42', '服务器/网络配置', { update_time: 1_800_000_000 })

        await exportAllToJson(withChatId('ChatGPT-{title}'), [convV1], [], undefined, 1, 1, folderTarget(folder.root))
        await exportAllToJson(withChatId('ChatGPT-{title}'), [convV2], [], undefined, 1, 1, folderTarget(folder.root))

        expect(folder.files.size).toBe(1)
        const onlyContent = [...folder.files.values()][0]
        expect((JSON.parse(onlyContent) as ApiConversationWithId).update_time).toBe(1_800_000_000)
    })

    it('does not write a conversation twice in one export', async () => {
        const folder = strictChromiumFolder()
        const session = createFolderExportSession()
        const conv = makeConversation('chat-dup', '普通中文对话')

        await exportAllToJson(withChatId('ChatGPT-{title}'), [conv], [], undefined, 1, 2, { kind: 'folder', directory: folder.root, session })
        await exportAllToJson(withChatId('ChatGPT-{title}'), [conv], [], undefined, 2, 2, { kind: 'folder', directory: folder.root, session })

        expect(folder.fileCalls).toHaveLength(1)
    })

    it('goes on with the rest when one conversation fails', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => path.includes('bad-id') ? new Error('Simulated file error') : null,
        })
        const conversations = [
            makeConversation('ok-1', '普通中文对话'),
            makeConversation('bad-id', '异常对话'),
            makeConversation('ok-2', 'English Conversation'),
        ]

        const result = await exportAllToJson(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.abortedByFatalError).toBeUndefined()
        expect(result.succeeded.map(c => c.id)).toEqual(['ok-1', 'ok-2'])
        expect(result.failed).toEqual([
            { id: 'bad-id', title: '异常对话', reason: 'Simulated file error' },
        ])
        expect(folder.files.size).toBe(2)
    })

    it('stops when the folder permission is lost', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => path.includes('c2') ? new DOMException('Permission revoked', 'NotAllowedError') : null,
        })
        const conversations = [
            makeConversation('c1', 'First'),
            makeConversation('c2', 'Second'),
            makeConversation('c3', 'Third'),
        ]

        const result = await exportAllToJson(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.abortedByFatalError).toBe('Permission revoked')
        expect(result.succeeded.map(c => c.id)).toEqual(['c1'])
        expect(result.failed).toEqual([
            { id: 'c2', title: 'Second', reason: 'Permission revoked' },
        ])
        expect(folder.fileCalls.some(name => name.includes('c3'))).toBe(false)
    })

    it('writes images into assets/', async () => {
        storageMap.set(KEY_IMAGE_MODE, 'files')
        const folder = strictChromiumFolder()
        const tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        const conv = makeConversation('img-chat', '图片/附件测试', {
            mapping: {
                m1: {
                    id: 'm1',
                    children: [],
                    message: {
                        id: 'm1',
                        author: { role: 'assistant' },
                        content: {
                            content_type: 'multimodal_text',
                            parts: [
                                'Here is an image:',
                                { content_type: 'image_asset_pointer', asset_pointer: `data:image/png;base64,${tinyPngBase64}` },
                            ],
                        },
                    },
                },
            },
            current_node: 'm1',
        } as Partial<ApiConversationWithId>)

        const result = await exportAllToJson(withChatId('ChatGPT-{title}'), [conv], [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(1)
        expect(folder.dirCalls).toEqual(['assets'])
        const assetKeys = [...folder.files.keys()].filter(k => k.startsWith('assets/'))
        expect(assetKeys).toHaveLength(1)
        expect(assetKeys[0]).toMatch(/^assets\/image-[0-9a-f]+\.png$/)
    })

    it('works for Markdown, HTML and TavernAI JSONL too', async () => {
        const conversations = TEST_TITLES.slice(0, 8).map((title, i) => makeConversation(`fmt-${i}`, title))

        for (const [exporter, ext] of [
            [exportAllToMarkdown, '.md'],
            [exportAllToHtml, '.html'],
            [exportAllToTavern, '.tavern.jsonl'],
        ] as const) {
            const folder = strictChromiumFolder()
            const result = await exporter(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))
            expect(result.failed).toEqual([])
            expect(result.succeeded).toHaveLength(conversations.length)
            expect(folder.files.size).toBe(conversations.length)
            for (const key of folder.files.keys()) {
                expect(key.endsWith(ext)).toBe(true)
            }
        }
    })
})

describe('names the browser still rejects', () => {
    it('saves the conversation under its id instead', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => /[🚀🔥✨]/u.test(path) ? new TypeError(NAME_NOT_ALLOWED) : null,
        })
        const conversations = [makeConversation('conv-emoji-only-123', '🚀🔥✨')]

        const result = await exportAllToJson('{title}', conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.failed).toEqual([])
        expect([...folder.files.keys()]).toEqual(['conv-emoji-only-123.json'])
        expect(folder.fileCalls).toEqual(['🚀🔥✨.json', 'conv-emoji-only-123.json'])
    })

    it('keeps a compound extension', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => path !== '67a1b2c3-d4e5.tavern.jsonl' ? new TypeError(NAME_NOT_ALLOWED) : null,
        })
        const conversations = [makeConversation('67a1b2c3-d4e5', '特殊标题（测试）🚀')]

        const result = await exportAllToTavern(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.failed).toEqual([])
        expect(folder.fileCalls).toEqual([
            'ChatGPT-特殊标题（测试）🚀-67a1b2c3-d4e5.tavern.jsonl',
            '67a1b2c3-d4e5.tavern.jsonl',
        ])
    })

    it('also when the path is too long for Windows', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => path.length > 40 ? new DOMException('A requested file or directory could not be found', 'NotFoundError') : null,
        })
        const conversations = [makeConversation('short-id-99', 'A title long enough to pass the limit')]

        const result = await exportAllToMarkdown(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.failed).toEqual([])
        expect([...folder.files.keys()]).toEqual(['short-id-99.md'])
    })

    it('reports the conversation when its id is rejected too', async () => {
        const folder = strictChromiumFolder({
            failOnName: () => new TypeError(NAME_NOT_ALLOWED),
        })
        const conversations = [makeConversation('id-1', 'Title')]

        const result = await exportAllToMarkdown(withChatId('{title}'), conversations, [], undefined, 1, 1, folderTarget(folder.root))

        expect(result.succeeded).toEqual([])
        expect(result.failed).toEqual([{ id: 'id-1', title: 'Title', reason: NAME_NOT_ALLOWED }])
        expect(folder.fileCalls).toEqual(['Title-id-1.md', 'id-1.md'])
    })
})
