// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))

const dotId = 'abc123~def456'
const createdAt = '2026-12-01T12:00:00Z'
const updatedAt = '2026-12-02T12:00:00Z'

vi.stubGlobal('location', new URL(`https://chatgpt.com/dots/${dotId}`))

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

function mockDotHistory(pages: Record<string, { items: unknown[], prev_cursor?: string | null }>) {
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

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('exporting Dot conversations', () => {
    it('exports every page in order and identifies Dot replies by room membership', async () => {
        vi.stubGlobal('location', new URL(`https://chatgpt.com/dots/${dotId}`))
        const question = message('question', 'Can you help?')
        const answer = message('answer', 'Yes, I can.', true)
        const update = message('update', 'The work is ready.', true)
        const deleted = { ...message('deleted', 'Deleted draft'), deleted_at: updatedAt }
        // Matches the live API: prev_cursor stays null, `before` leaves out the
        // message it names, and the history ends with an empty page.
        const fetch = mockDotHistory({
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

        const beforeValues = fetch.mock.calls
            .map(([url]) => new URL(url))
            .filter(url => url.pathname.endsWith('/messages'))
            .map(url => url.searchParams.get('before'))
        expect(beforeValues).toEqual([null, 'answer', 'question'])
    })

    it('fails clearly when the history cursor repeats', async () => {
        vi.stubGlobal('location', new URL(`https://chatgpt.com/dots/${dotId}`))
        const page = { items: [message('answer', 'Hello.', true)], prev_cursor: 'again' }
        mockDotHistory({ latest: page, again: page })

        await expect(getCurrentChatId().then(fetchConversation)).rejects.toThrow(/Dot conversation history/i)
    })

    it('does not use recent chats for Dot pages without a conversation', async () => {
        vi.stubGlobal('location', new URL('https://chatgpt.com/dots/thread/example'))
        const fetch = mockDotHistory({})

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
