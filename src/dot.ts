import type { ApiConversationWithId, ConversationNode, ConversationNodeMessage, MessageAttachment } from './api'

export const DOT_CHAT_ID_PREFIX = '__dot__'
const PAGE_SIZE = 32

interface DotProfile {
    id: string
    display_name: string
    messaging_room_id: string | null
}

interface DotRoom {
    created_at: string
    updated_at: string
    members: Array<{ account_user_id: string, aeon_id?: string | null }>
}

interface DotMessage {
    id: string
    account_user_id: string
    role: string
    created_at: string
    updated_at: string
    deleted_at?: string | null
    preview?: string
    content?: {
        text?: string | null
        attachments?: Array<{
            type: string
            file_id?: string
            file?: {
                name?: string
                mime_type?: string
                image_metadata?: { width?: number, height?: number }
            }
        }>
    } | null
}

interface DotHistoryPage {
    items: DotMessage[]
    prev_cursor?: string | null
}

/**
 * An export error to show the user. The message is an English translation
 * key, and the menu translates it. This keeps i18n, which loads the
 * userscript storage, out of api.ts and this module.
 */
export class DotExportError extends Error {}

export async function loadDotConversation(
    dotId: string,
    request: <T>(path: string) => Promise<T>,
): Promise<ApiConversationWithId> {
    try {
        const dot = await request<DotProfile>(`/tbo/${encodeURIComponent(dotId)}`)
        if (!dot?.messaging_room_id) throw new DotExportError('This Dot conversation has no messages to export.')

        const roomPath = `/messaging/rooms/${encodeURIComponent(dot.messaging_room_id)}`
        const room = await request<DotRoom>(roomPath)
        if (!Array.isArray(room?.members)) throw new TypeError('The Dot room has no member data.')
        const dotSenders = new Set(room.members.filter(member => member.aeon_id).map(member => member.account_user_id))
        if (!room.members.some(member => member.aeon_id === dot.id && member.account_user_id)) {
            throw new Error('The Dot is missing from the room members.')
        }

        const history = await loadHistory(dotId, roomPath, request)

        // Exports change the conversation they get, such as swapping image
        // pointers for data URLs, so build a new one from the raw messages.
        const root: ConversationNode = { id: '__dot_root__', children: [] }
        const nodes = [root]
        let parent = root
        for (const item of history) {
            if (item.deleted_at || (item.role !== 'user' && item.role !== 'assistant')) continue
            const message = toConversationMessage(item, dotSenders, dot.display_name)
            if (!message) continue

            const node: ConversationNode = { id: message.id, parent: parent.id, children: [], message }
            parent.children.push(node.id)
            nodes.push(node)
            parent = node
        }
        if (parent === root) throw new DotExportError('This Dot conversation has no messages to export.')

        const id = `${DOT_CHAT_ID_PREFIX}${dotId}`
        return {
            id,
            conversation_id: id,
            dot_room_id: dot.messaging_room_id,
            title: dot.display_name || 'Dot conversation',
            create_time: Date.parse(room.created_at) / 1000,
            update_time: Date.parse(room.updated_at) / 1000,
            current_node: parent.id,
            mapping: Object.fromEntries(nodes.map(node => [node.id, node])),
            moderation_results: [],
            is_archived: false,
        }
    }
    catch (error) {
        if (error instanceof DotExportError) throw error
        throw new DotExportError('Could not load the full Dot conversation history.', { cause: error })
    }
}

/** Raw messages of each Dot, oldest first, kept until the page reloads */
const historyCache = new Map<string, DotMessage[]>()
const historyRequests = new Map<string, Promise<DotMessage[]>>()

/**
 * Pages back from the newest message until it reaches messages an earlier
 * export loaded, so a repeated export usually fetches one page. Clicks that
 * come while a load runs share it.
 */
function loadHistory(dotId: string, roomPath: string, request: <T>(path: string) => Promise<T>) {
    let pending = historyRequests.get(dotId)
    if (!pending) {
        pending = fetchHistory(roomPath, request, historyCache.get(dotId) ?? [])
            .then((history) => {
                historyCache.set(dotId, history)
                return history
            })
            .finally(() => historyRequests.delete(dotId))
        historyRequests.set(dotId, pending)
    }
    return pending
}

async function fetchHistory(roomPath: string, request: <T>(path: string) => Promise<T>, cached: DotMessage[]) {
    const known = new Set(cached.map(item => item.id))
    const pages: DotMessage[][] = []
    const seenMessages = new Set<string>()
    const seenCursors = new Set<string>()
    const query = new URLSearchParams({ limit: String(PAGE_SIZE) })
    while (true) {
        const page = await request<DotHistoryPage>(`${roomPath}/messages?${query}`)
        if (!Array.isArray(page?.items) || page.items.some(item => !item?.id)) {
            throw new Error('Invalid Dot history page.')
        }
        pages.push(page.items.filter((item) => {
            if (seenMessages.has(item.id)) return false
            seenMessages.add(item.id)
            return true
        }))
        if (page.items.some(item => known.has(item.id))) break

        // The newest page comes first, and each page lists its messages
        // oldest first. `before` takes a message id and leaves that message
        // out. Rooms send prev_cursor as null while older messages exist,
        // so the oldest id on the page is the cursor. An empty page ends.
        const before = page.prev_cursor ?? page.items[0]?.id
        if (!before) break
        if (seenCursors.has(before)) throw new Error('The Dot history cursor repeated.')
        seenCursors.add(before)
        query.set('before', before)
    }

    // The fetched pages replace the cached messages from their oldest one
    // on, so a message deleted since then drops out.
    const fetched = pages.reverse().flat()
    const start = fetched.length ? cached.findIndex(item => item.id === fetched[0].id) : -1
    return start < 0 ? fetched : [...cached.slice(0, start), ...fetched]
}

function toConversationMessage(item: DotMessage, dotSenders: Set<string>, dotName: string): ConversationNodeMessage | null {
    const files: MessageAttachment[] = []
    const parts: Extract<ConversationNodeMessage['content'], { content_type: 'multimodal_text' }>['parts'] = []
    const text = item.content?.text?.trim() ? item.content.text : item.preview
    if (text?.trim()) parts.push(text)

    for (const attachment of item.content?.attachments ?? []) {
        const { file_id: id, file } = attachment
        if (attachment.type !== 'file' || !id || !file) continue

        if (file.mime_type?.startsWith('image/')) {
            parts.push({
                content_type: 'image_asset_pointer',
                asset_pointer: `sediment://${id}`,
                height: file.image_metadata?.height ?? 0,
                width: file.image_metadata?.width ?? 0,
                size_bytes: 0,
                fovea: 0,
            })
        }
        else if (file.name) {
            files.push({ id, name: file.name, mime_type: file.mime_type })
        }
    }
    if (parts.length === 0 && files.length === 0) return null

    // The messaging API gives Dot replies role "user" too, so room
    // membership decides who sent each message.
    const fromDot = item.role === 'assistant' || dotSenders.has(item.account_user_id)
    return {
        id: item.id,
        author: fromDot
            ? { role: 'assistant', name: dotName || undefined, metadata: {} }
            : { role: 'user', metadata: {} },
        content: parts.length === 1 && typeof parts[0] === 'string'
            ? { content_type: 'text', parts: [parts[0]] }
            : { content_type: 'multimodal_text', parts },
        metadata: files.length ? { attachments: files } : undefined,
        create_time: Date.parse(item.created_at) / 1000,
        update_time: Date.parse(item.updated_at) / 1000,
        status: 'finished_successfully',
        weight: 1,
    }
}
