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

const { ensureUniqueFileName, sanitizeFilename, sanitizeRelativePath, strictSanitizeFilename, utf8ByteLength } = await import('../src/utils/filename')
const { getFileNameWithFormat } = await import('../src/utils/download')
const { createFolderExportSession, withChatId, writeFileToFolder } = await import('../src/utils/exportTarget')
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

const WINDOWS_RESERVED_RE = /^(?:con|prn|aux|nul|com[0-9\u00B9\u00B2\u00B3]|lpt[0-9\u00B9\u00B2\u00B3]|conin\$|conout\$|clock\$)(?:\.|$)/i

/**
 * Mirrors Chromium's File System Access API `IsSafePathComponent` validation,
 * throwing the exact `TypeError` message when a name is rejected.
 */
function assertChromiumSafeName(name: string, method: 'getFileHandle' | 'getDirectoryHandle') {
    const reject = () => {
        throw new TypeError(`Failed to execute '${method}' on 'FileSystemDirectoryHandle': Name is not allowed.`)
    }
    if (!name || name === '.' || name === '..') reject()
    if (/[\/\\:*?"<>|~]/.test(name)) reject()
    if (/\p{C}|[\u2028\u2029]/u.test(name)) reject()
    if (/\p{Default_Ignorable_Code_Point}/u.test(name)) reject()
    if (/^[ ]|[. ]$/.test(name)) reject()
    if (WINDOWS_RESERVED_RE.test(name)) reject()
    if (utf8ByteLength(name) > 255) reject()
}

/** In-memory FileSystemDirectoryHandle enforcing Chromium name rules & case-insensitive keys */
function strictChromiumFolder(options: {
    failOnName?: (path: string) => Error | null
} = {}) {
    const files = new Map<string, string>()
    const lowerToActual = new Map<string, string>()
    const dirCalls: string[] = []
    const fileCalls: string[] = []

    const makeDir = (prefix: string): FileSystemDirectoryHandle => ({
        getDirectoryHandle: async (name: string) => {
            assertChromiumSafeName(name, 'getDirectoryHandle')
            const path = `${prefix}${name}`
            dirCalls.push(path)
            const err = options.failOnName?.(path)
            if (err) throw err
            return makeDir(`${path}/`)
        },
        getFileHandle: async (name: string) => {
            assertChromiumSafeName(name, 'getFileHandle')
            const path = `${prefix}${name}`
            fileCalls.push(path)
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

describe('sanitizeFilename and getFileNameWithFormat regression suite', () => {
    it('sanitizes all 16 tricky titles into Chromium-safe, readable filenames', () => {
        for (const title of TEST_TITLES) {
            const sanitized = sanitizeFilename(title, { extension: 'json' })
            expect(() => assertChromiumSafeName(sanitized, 'getFileHandle')).not.toThrow()
            expect(sanitized.endsWith('.json')).toBe(true)
            expect(utf8ByteLength(sanitized)).toBeLessThanOrEqual(240)
        }

        expect(sanitizeFilename('普通中文对话', { extension: 'json' })).toBe('普通中文对话.json')
        expect(sanitizeFilename('English Conversation', { extension: 'json' })).toBe('English_Conversation.json')
        expect(sanitizeFilename('服务器/网络配置', { extension: 'json' })).toBe('服务器_网络配置.json')
        expect(sanitizeFilename('路径\\测试', { extension: 'json' })).toBe('路径_测试.json')
        expect(sanitizeFilename('特殊字符:*?"<>|', { extension: 'json' })).toBe('特殊字符.json')
        expect(sanitizeFilename('emoji 🚀🔥 测试', { extension: 'json' })).toBe('emoji_🚀🔥_测试.json')
        expect(sanitizeFilename('中文（测试）【2026】', { extension: 'json' })).toBe('中文（测试）【2026】.json')
        expect(sanitizeFilename('   ', { extension: 'json' })).toBe('Untitled.json')
        expect(sanitizeFilename('.', { extension: 'json' })).toBe('Untitled.json')
        expect(sanitizeFilename('..', { extension: 'json' })).toBe('Untitled.json')
        expect(sanitizeFilename('test.', { extension: 'json' })).toBe('test.json')
        expect(sanitizeFilename('test ', { extension: 'json' })).toBe('test.json')
        expect(sanitizeFilename('CON', { extension: 'json' })).toBe('_CON.json')
        expect(sanitizeFilename('NUL', { extension: 'json' })).toBe('_NUL.json')
        expect(sanitizeFilename('LPT1', { extension: 'json' })).toBe('_LPT1.json')
    })

    it('sanitizes Chromium-blocked hidden chars, DEL, tildes, unpaired surrogates, and ISO colons', () => {
        const name = getFileNameWithFormat('{title}-{create_time}-{update_time}-{chat_id}', 'json', {
            title: '10~20\x7F测试\u200B\u202E\uFEFF\uD800 🚀🔥',
            chatId: 'chat:123/456',
            createTime: 1_700_000_000,
            updateTime: 1_700_000_100,
        })
        expect(() => assertChromiumSafeName(name, 'getFileHandle')).not.toThrow()
        expect(name).toContain('🚀🔥')
        expect(name).toContain('10-20')
        expect(name).toContain('2023-11-14T22-13-20.000Z')
        expect(name).not.toContain(':')
        expect(name).not.toContain('/')
    })

    it('preserves {chat_id} and extension when title is extremely long', () => {
        const longTitle = '非常长的对话标题'.repeat(100)
        const name1 = getFileNameWithFormat(withChatId('ChatGPT-{title}'), 'json', {
            title: longTitle,
            chatId: 'chat-aaa-111',
        })
        const name2 = getFileNameWithFormat(withChatId('ChatGPT-{title}'), 'json', {
            title: longTitle,
            chatId: 'chat-bbb-222',
        })
        expect(() => assertChromiumSafeName(name1, 'getFileHandle')).not.toThrow()
        expect(() => assertChromiumSafeName(name2, 'getFileHandle')).not.toThrow()
        expect(name1).toContain('chat-aaa-111')
        expect(name2).toContain('chat-bbb-222')
        expect(name1).not.toBe(name2)
        expect(name1.endsWith('.json')).toBe(true)
    })

    it('never interprets $ replacement tokens in titles', () => {
        const name = getFileNameWithFormat('ChatGPT-{title}-{chat_id}', 'json', {
            title: 'Cost $100 $& $$',
            chatId: 'id-1',
        })
        expect(name).toBe('ChatGPT-Cost_$100_$&_$$-id-1.json')
    })

    it('deduplicates colliding and case-insensitive filenames safely within 255 bytes', () => {
        const used = new Set<string>()
        const a = ensureUniqueFileName('Test.json', used, '.json')
        const b = ensureUniqueFileName('test.json', used, '.json')
        const c = ensureUniqueFileName('TEST.json', used, '.json')
        expect([a, b, c]).toEqual(['Test.json', 'test (1).json', 'TEST (2).json'])
    })

    it('splits relative paths cleanly without empty or traversal segments', () => {
        expect(sanitizeRelativePath('/assets//../image-1.png')).toEqual({
            dirs: ['assets'],
            fileName: 'image-1.png',
        })
        expect(sanitizeRelativePath('a\\b/c:d.json')).toEqual({
            dirs: ['a', 'b'],
            fileName: 'c d.json',
        })
    })
})

describe('batch folder export with strict Chromium FileSystemDirectoryHandle', () => {
    it('exports all 16 tricky conversations as JSON files without errors or overwrites', async () => {
        const folder = strictChromiumFolder()
        const conversations = TEST_TITLES.map((title, i) => makeConversation(`chat-${i}`, title))
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson(withChatId('{title}'), conversations, [], undefined, 1, 1, target)

        expect(result.abortedByFatalError).toBeUndefined()
        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(TEST_TITLES.length)
        expect(folder.files.size).toBe(TEST_TITLES.length)

        // Every file must be readable JSON preserving original title & id untouched
        const byId = new Map<string, ApiConversationWithId>()
        for (const [name, content] of folder.files.entries()) {
            expect(name).not.toContain('/')
            expect(name.endsWith('.json')).toBe(true)
            const parsed = JSON.parse(content) as ApiConversationWithId
            byId.set(parsed.id, parsed)
        }
        expect(byId.size).toBe(TEST_TITLES.length)
        TEST_TITLES.forEach((title, i) => {
            expect(byId.get(`chat-${i}`)?.title).toBe(title)
        })
    })

    it('keeps duplicate titles unique even when chatId is identical or omitted', async () => {
        const folder = strictChromiumFolder()
        const conversations = [
            makeConversation('same-1', '重复标题'),
            makeConversation('same-2', '重复标题'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson('{title}', conversations, [], undefined, 1, 1, target)
        expect(result.failed).toEqual([])
        expect([...folder.files.keys()].sort()).toEqual(['重复标题 (1).json', '重复标题.json'])
    })

    it('does not overwrite colliding max-length filenames when deduplication suffix exceeds 240 bytes', async () => {
        const folder = strictChromiumFolder()
        const longTitle = '非常长的对话标题'.repeat(100)
        const conversations = [
            makeConversation('long-1', longTitle),
            makeConversation('long-2', longTitle),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson('{title}', conversations, [], undefined, 1, 1, target)
        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(2)
        expect(folder.files.size).toBe(2)
        for (const name of folder.files.keys()) {
            expect(utf8ByteLength(name)).toBeLessThanOrEqual(255)
        }
        const ids = [...folder.files.values()].map(raw => (JSON.parse(raw) as ApiConversationWithId).id).sort()
        expect(ids).toEqual(['long-1', 'long-2'])
    })

    it('overwrites existing files cleanly on re-export without creating duplicates', async () => {
        const folder = strictChromiumFolder()
        const convV1 = makeConversation('chat-42', '服务器/网络配置')
        const convV2 = makeConversation('chat-42', '服务器/网络配置', { update_time: 1_800_000_000 })

        await exportAllToJson(withChatId('ChatGPT-{title}'), [convV1], [], undefined, 1, 1, {
            kind: 'folder',
            directory: folder.root,
            session: createFolderExportSession(),
        })
        await exportAllToJson(withChatId('ChatGPT-{title}'), [convV2], [], undefined, 1, 1, {
            kind: 'folder',
            directory: folder.root,
            session: createFolderExportSession(),
        })

        expect(folder.files.size).toBe(1)
        const onlyContent = [...folder.files.values()][0]
        expect((JSON.parse(onlyContent) as ApiConversationWithId).update_time).toBe(1_800_000_000)
    })

    it('does not rewrite a conversation already written in the same multi-batch session', async () => {
        const folder = strictChromiumFolder()
        const session = createFolderExportSession()
        const conv = makeConversation('chat-dup', '普通中文对话')

        await exportAllToJson(withChatId('ChatGPT-{title}'), [conv], [], undefined, 1, 2, { kind: 'folder', directory: folder.root, session })
        await exportAllToJson(withChatId('ChatGPT-{title}'), [conv], [], undefined, 2, 2, { kind: 'folder', directory: folder.root, session })

        expect(folder.fileCalls).toHaveLength(1)
    })

    it('isolates single-conversation write errors and continues exporting the rest', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => path.includes('bad-id') ? new Error('Simulated file error') : null,
        })
        const conversations = [
            makeConversation('ok-1', '普通中文对话'),
            makeConversation('bad-id', '异常对话'),
            makeConversation('ok-2', 'English Conversation'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, target)

        expect(result.abortedByFatalError).toBeUndefined()
        expect(result.succeeded.map(c => c.id)).toEqual(['ok-1', 'ok-2'])
        expect(result.failed).toEqual([
            { id: 'bad-id', title: '异常对话', reason: 'Simulated file error' },
        ])
        expect(folder.files.size).toBe(2)
    })

    it('stops immediately on fatal permission errors without retrying remaining records', async () => {
        const folder = strictChromiumFolder({
            failOnName: path => path.includes('c2') ? new DOMException('Permission revoked', 'NotAllowedError') : null,
        })
        const conversations = [
            makeConversation('c1', 'First'),
            makeConversation('c2', 'Second'),
            makeConversation('c3', 'Third'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, target)

        expect(result.abortedByFatalError).toBe('Permission revoked')
        expect(result.succeeded.map(c => c.id)).toEqual(['c1'])
        expect(result.failed).toEqual([
            { id: 'c2', title: 'Second', reason: 'Permission revoked' },
        ])
        // Third conversation was not attempted after permission loss
        expect(folder.fileCalls.some(name => name.includes('c3'))).toBe(false)
    })

    it('creates assets subdirectory via getDirectoryHandle for multimodal image files mode', async () => {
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
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson(withChatId('ChatGPT-{title}'), [conv], [], undefined, 1, 1, target)

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(1)
        expect(folder.dirCalls).toEqual(['assets'])
        const assetKeys = [...folder.files.keys()].filter(k => k.startsWith('assets/'))
        expect(assetKeys).toHaveLength(1)
        expect(assetKeys[0]).toMatch(/^assets\/image-[0-9a-f]+\.png$/)
    })

    it('works across Markdown, HTML, and TavernAI JSONL formats without regressions', async () => {
        const conversations = TEST_TITLES.slice(0, 6).map((title, i) => makeConversation(`fmt-${i}`, title))

        for (const [exporter, ext] of [
            [exportAllToMarkdown, '.md'],
            [exportAllToHtml, '.html'],
            [exportAllToTavern, '.tavern.jsonl'],
        ] as const) {
            const folder = strictChromiumFolder()
            const result = await exporter(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, {
                kind: 'folder',
                directory: folder.root,
                session: createFolderExportSession(),
            })
            expect(result.failed).toEqual([])
            expect(result.succeeded).toHaveLength(conversations.length)
            expect(folder.files.size).toBe(conversations.length)
            for (const key of folder.files.keys()) {
                expect(key.endsWith(ext)).toBe(true)
            }
        }
    })

    it('sanitizes nested paths passed directly to writeFileToFolder', async () => {
        const folder = strictChromiumFolder()
        const written = await writeFileToFolder(folder.root, '/sub:dir//CON.json', '{"ok":true}')
        expect(written).toBe('sub dir/_CON.json')
        expect(folder.dirCalls).toEqual(['sub dir'])
        expect(folder.files.get('sub dir/_CON.json')).toBe('{"ok":true}')
    })
})

describe('unicode \\p{C} stripping, strict sanitization, and getFileHandle fallback', () => {
    it('strips all Unicode \\p{C} categories (control, format, PUA, unassigned, lone surrogates) and collapses whitespace', () => {
        // Control (Cc), Format (Cf), Private Use (Co: \uE200, \uF8FF, \u{F0000}), Unassigned (Cn: \u0378, \uFFFF), Surrogate (Cs: \uD800)
        const tricky = '  ..Hello\t\n  \uE200\uF8FF\u{F0000}\u0378\uFFFF\u200B\u202E\uD800世界...  '
        const cleaned = sanitizeFilename(tricky, { extension: 'json', preserveSpaces: true })
        expect(cleaned).toBe('Hello 世界.json')
        expect(() => assertChromiumSafeName(cleaned, 'getFileHandle')).not.toThrow()

        // Superscript Windows reserved device names
        expect(sanitizeFilename('COM¹', { extension: 'json' })).toBe('_COM¹.json')
        expect(sanitizeFilename('LPT²', { extension: 'json' })).toBe('_LPT².json')
    })

    it('strictSanitizeFilename keeps only Chinese, English, digits, -, _, and space while returning null when empty', () => {
        expect(strictSanitizeFilename('普通中文（测试）🚀_1-2!@#.json')).toBe('普通中文测试_1-2.json')
        expect(strictSanitizeFilename('Hello  World! #2026.tavern.jsonl')).toBe('Hello World 2026.tavern.jsonl')
        expect(strictSanitizeFilename('🚀🔥✨!@#$.json')).toBeNull()
        expect(strictSanitizeFilename('CON🚀.json')).toBe('_CON.json')
    })

    it('retries with strict sanitization when getFileHandle throws Name is not allowed', async () => {
        const folder = strictChromiumFolder({
            failOnName: (path) => {
                // Simulate browser rejecting emoji or fullwidth punctuation
                if (/[🚀🔥（）【】]/u.test(path)) {
                    return new TypeError('Failed to execute \'getFileHandle\' on \'FileSystemDirectoryHandle\': Name is not allowed.')
                }
                return null
            },
        })
        const conversations = [
            makeConversation('conv-strict-1', '普通中文（测试）🚀'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson(withChatId('{title}'), conversations, [], undefined, 1, 1, target)

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(1)
        expect([...folder.files.keys()]).toEqual(['普通中文测试-conv-strict-1.json'])
        expect(folder.fileCalls).toEqual([
            '普通中文（测试）🚀-conv-strict-1.json',
            '普通中文测试-conv-strict-1.json',
        ])
    })

    it('falls back to conversation ID when strict sanitization produces an empty stem', async () => {
        const folder = strictChromiumFolder({
            failOnName: (path) => {
                if (/[🚀🔥✨]/u.test(path)) {
                    return new TypeError('Failed to execute \'getFileHandle\' on \'FileSystemDirectoryHandle\': Name is not allowed.')
                }
                return null
            },
        })
        const conversations = [
            makeConversation('conv-emoji-only-123', '🚀🔥✨'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson('{title}', conversations, [], undefined, 1, 1, target)

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(1)
        expect([...folder.files.keys()]).toEqual(['conv-emoji-only-123.json'])
        expect(folder.fileCalls).toEqual([
            '🚀🔥✨.json',
            'conv-emoji-only-123.json',
        ])
    })

    it('falls back to conversation ID when strict sanitized name is also rejected with Name is not allowed', async () => {
        const folder = strictChromiumFolder({
            failOnName: (path) => {
                // Reject any name that is not purely the conversation ID file
                if (path !== '67a1b2c3-d4e5.tavern.jsonl') {
                    return new TypeError('Failed to execute \'getFileHandle\' on \'FileSystemDirectoryHandle\': Name is not allowed.')
                }
                return null
            },
        })
        const conversations = [
            makeConversation('67a1b2c3-d4e5', '特殊标题（测试）🚀'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToTavern(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, target)

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(1)
        expect([...folder.files.keys()]).toEqual(['67a1b2c3-d4e5.tavern.jsonl'])
        expect(folder.fileCalls).toEqual([
            'ChatGPT-特殊标题（测试）🚀-67a1b2c3-d4e5.tavern.jsonl',
            'ChatGPT-特殊标题测试-67a1b2c3-d4e5.tavern.jsonl',
            '67a1b2c3-d4e5.tavern.jsonl',
        ])
    })

    it('avoids overwriting an existing file when strict fallback collides with an earlier conversation', async () => {
        const folder = strictChromiumFolder({
            failOnName: (path) => {
                if (path.includes('🚀')) {
                    return new TypeError('Failed to execute \'getFileHandle\' on \'FileSystemDirectoryHandle\': Name is not allowed.')
                }
                return null
            },
        })
        const conversations = [
            makeConversation('id-1', '测试'),
            makeConversation('id-2', '测试🚀'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToJson('{title}', conversations, [], undefined, 1, 1, target)

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(2)
        expect([...folder.files.keys()].sort()).toEqual(['测试 (1).json', '测试.json'])
        const ids = [...folder.files.values()].map(raw => (JSON.parse(raw) as ApiConversationWithId).id).sort()
        expect(ids).toEqual(['id-1', 'id-2'])
    })

    it('falls back to conversation ID directly when already-strict name is rejected', async () => {
        const folder = strictChromiumFolder({
            failOnName: (path) => {
                if (path !== 'short-id-99.md') {
                    return new TypeError('Failed to execute \'getFileHandle\' on \'FileSystemDirectoryHandle\': Name is not allowed.')
                }
                return null
            },
        })
        const conversations = [
            makeConversation('short-id-99', 'Already_Clean_Title'),
        ]
        const target = { kind: 'folder' as const, directory: folder.root, session: createFolderExportSession() }

        const result = await exportAllToMarkdown(withChatId('ChatGPT-{title}'), conversations, [], undefined, 1, 1, target)

        expect(result.failed).toEqual([])
        expect(result.succeeded).toHaveLength(1)
        expect([...folder.files.keys()]).toEqual(['short-id-99.md'])
        // Strict candidate equals original name, so no redundant retry before ID fallback
        expect(folder.fileCalls).toEqual([
            'ChatGPT-Already_Clean_Title-short-id-99.md',
            'short-id-99.md',
        ])
    })
})
