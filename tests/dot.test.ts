// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))

const createdAt = '2026-12-01T12:00:00Z'
const updatedAt = '2026-12-02T12:00:00Z'

vi.stubGlobal('location', new URL('https://chatgpt.com/dots/abc123~def456'))

const { fetchAttachmentFile, fetchConversation, getCurrentChatId, processConversation } = await import('../src/api')
const { checkIfConversationStarted } = await import('../src/page')
const { transformAuthor } = await import('../src/utils/author')

function message(id: string, text: string, fromDot = false) {
    return {
        id,
        role: 'user',
        account_user_id: fromDot ? 'dot-member' : 'human-member',
        content: { text, attachments: [] },
        created_at: createdAt,
        updated_at: updatedAt,
        deleted_at: null as string | null,
    }
}

/** Opens a Dot page. Each test uses its own Dot, since loaded history stays cached. */
function openDot(dotId: string) {
    vi.stubGlobal('location', new URL(`https://chatgpt.com/dots/${dotId}`))
}

function mockDotHistory(dotId: string, pages: Record<string, { items: unknown[], prev_cursor?: string | null }>) {
    const fetch = vi.fn(async (url: string) => {
        const { pathname, searchParams } = new URL(url)
        switch (pathname) {
            case '/api/auth/session':
                return Response.json({ accessToken: 'test' })
            case '/backend-api/accounts/check/v4-2023-04-27':
                return Response.json({ accounts: {} })
            case `/backend-api/tbo/${dotId}`:
                return Response.json({ id: dotId, display_name: 'Sample Dot', messaging_room_id: 'room-1' })
            case '/backend-api/messaging/rooms/room-1':
                return Response.json({
                    created_at: createdAt,
                    updated_at: updatedAt,
                    members: [
                        { account_user_id: 'human-member' },
                        { account_user_id: 'dot-member', aeon_id: dotId },
                    ],
                })
            case '/backend-api/messaging/rooms/room-1/messages':
                return Response.json(pages[searchParams.get('before') ?? 'latest'])
            default:
                throw new Error(`Unexpected request to ${pathname}`)
        }
    })
    vi.stubGlobal('fetch', fetch)
    return fetch
}

/** The `before` cursor of each history request, null for the newest page */
function historyCursors(fetch: ReturnType<typeof mockDotHistory>) {
    return fetch.mock.calls
        .map(([url]) => new URL(url))
        .filter(url => url.pathname.endsWith('/messages'))
        .map(url => url.searchParams.get('before'))
}

function messageTexts(result: ReturnType<typeof processConversation>) {
    return result.conversationNodes.map(({ message }) => message?.content.content_type === 'text' && message.content.parts[0])
}

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('exporting Dot conversations', () => {
    it('exports every page in order and identifies Dot replies by room membership', async () => {
        openDot('dot-order')
        const question = message('question', 'Can you help?')
        const answer = message('answer', 'Yes, I can.', true)
        const update = message('update', 'The work is ready.', true)
        const deleted = { ...message('deleted', 'Deleted draft'), deleted_at: updatedAt }
        // Matches the live API: prev_cursor stays null, `before` leaves out the
        // message it names, and the history ends with an empty page.
        const fetch = mockDotHistory('dot-order', {
            latest: { items: [answer, update], prev_cursor: null },
            answer: { items: [question, deleted], prev_cursor: null },
            question: { items: [], prev_cursor: null },
        })

        expect(checkIfConversationStarted()).toBe(true)
        const result = processConversation(await fetchConversation(await getCurrentChatId()))
        expect(result.title).toBe('Sample Dot')
        expect(result.conversationNodes.map(({ message }) => [message?.author.role, message?.content])).toEqual([
            ['user', { content_type: 'text', parts: ['Can you help?'] }],
            ['assistant', { content_type: 'text', parts: ['Yes, I can.'] }],
            ['assistant', { content_type: 'text', parts: ['The work is ready.'] }],
        ])
        expect(result.conversationNodes.map(({ message }) => transformAuthor(message!.author))).toEqual(['You', 'Sample Dot', 'Sample Dot'])

        expect(historyCursors(fetch)).toEqual([null, 'answer', 'question'])
    })

    it('fails clearly when the history cursor repeats', async () => {
        openDot('dot-cursor')
        const page = { items: [message('answer', 'Hello.', true)], prev_cursor: 'again' }
        mockDotHistory('dot-cursor', { latest: page, again: page })

        await expect(getCurrentChatId().then(fetchConversation)).rejects.toThrow(/Dot conversation history/i)
    })

    it('fetches only the newest page when the history is already loaded', async () => {
        openDot('dot-repeat')
        const question = message('question', 'Can you help?')
        const answer = message('answer', 'Yes, I can.', true)
        const pages: Record<string, { items: unknown[], prev_cursor?: string | null }> = {
            latest: { items: [question, answer], prev_cursor: null },
            question: { items: [], prev_cursor: null },
        }
        const fetch = mockDotHistory('dot-repeat', pages)
        await fetchConversation(await getCurrentChatId())
        expect(historyCursors(fetch)).toEqual([null, 'question'])

        fetch.mockClear()
        pages.latest = { items: [answer, message('follow-up', 'Thanks.')], prev_cursor: null }
        const result = processConversation(await fetchConversation(await getCurrentChatId()))

        expect(historyCursors(fetch)).toEqual([null])
        expect(messageTexts(result)).toEqual(['Can you help?', 'Yes, I can.', 'Thanks.'])
    })

    it('pages back until new messages reach the loaded history', async () => {
        openDot('dot-gap')
        const question = message('question', 'Can you help?')
        const pages: Record<string, { items: unknown[], prev_cursor?: string | null }> = {
            latest: { items: [question], prev_cursor: null },
            question: { items: [], prev_cursor: null },
        }
        const fetch = mockDotHistory('dot-gap', pages)
        await fetchConversation(await getCurrentChatId())

        fetch.mockClear()
        pages.latest = { items: [message('third', 'Third.', true), message('fourth', 'Fourth.', true)], prev_cursor: null }
        pages.third = { items: [message('first', 'First.', true), message('second', 'Second.', true)], prev_cursor: null }
        pages.first = { items: [question], prev_cursor: null }
        const result = processConversation(await fetchConversation(await getCurrentChatId()))

        expect(historyCursors(fetch)).toEqual([null, 'third', 'first'])
        expect(messageTexts(result)).toEqual(['Can you help?', 'First.', 'Second.', 'Third.', 'Fourth.'])
    })

    it('shares one history load between overlapping exports', async () => {
        openDot('dot-overlap')
        const fetch = mockDotHistory('dot-overlap', {
            latest: { items: [message('question', 'Can you help?')], prev_cursor: null },
            question: { items: [], prev_cursor: null },
        })

        const chatId = await getCurrentChatId()
        const [first, second] = await Promise.all([fetchConversation(chatId), fetchConversation(chatId)])

        expect(historyCursors(fetch)).toEqual([null, 'question'])
        // Exports change the conversation they get, so each one needs its own.
        expect(first).not.toBe(second)
        expect(first.mapping.question).not.toBe(second.mapping.question)
    })

    it('does not use recent chats for Dot pages without a conversation', async () => {
        vi.stubGlobal('location', new URL('https://chatgpt.com/dots/thread/example'))
        const fetch = mockDotHistory('dot-none', {})

        expect(checkIfConversationStarted()).toBe(false)
        await expect(getCurrentChatId()).rejects.toThrow('Please start a conversation first')
        expect(fetch).not.toHaveBeenCalled()
    })

    it('downloads attachments through the Dot room', async () => {
        const url = 'https://files.example.test/download'
        const fetch = vi.fn(async (request: string) => {
            if (request === 'https://chatgpt.com/api/auth/session') {
                return Response.json({ accessToken: 'test' })
            }
            if (request === 'https://chatgpt.com/backend-api/accounts/check/v4-2023-04-27') {
                return Response.json({ accounts: {} })
            }
            if (request === 'https://chatgpt.com/backend-api/messaging/rooms/room-1/files/file-1') {
                return Response.json({ file_id: 'file-1', name: 'Attachment.jpg', download_url: url, status: 'ROOM_PUBLISHED' })
            }
            if (request === url) return new Response('sample', { headers: { 'Content-Type': 'image/jpeg' } })
            return new Response(null, { status: 422, statusText: 'Unprocessable Content' })
        })
        vi.stubGlobal('fetch', fetch)

        const file = await fetchAttachmentFile('file-1', 'room-1')

        expect(file.fileName).toBe('Attachment.jpg')
        expect(file.fileId).toBe('file-1')
        expect(file.contentType).toBe('image/jpeg')
    })
})
