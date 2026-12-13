import type { ApiConversationItem, ConversationListPage } from '../api'

type FetchPage = (offset: number, limit: number) => Promise<ConversationListPage>

/**
 * The main list is sorted by update time. When the first unchanged row is
 * found, keep the cached tail. Without an overlap, keep the fetched prefix
 * so a subsequent load starts immediately after the refreshed rows.
 */
export async function refreshConversationList(
    cached: ConversationListPage,
    fetchPage: FetchPage,
    pageSize: number,
    maxItems: number,
): Promise<ConversationListPage> {
    const known = new Map(cached.items.map(c => [c.id, c.update_time]))
    const head = new Map<string, ApiConversationItem>()
    let hasMore = false

    while (head.size < maxItems) {
        const offset = head.size
        const page = await fetchPage(offset, pageSize)
        for (const item of page.items) {
            if (known.has(item.id) && known.get(item.id) === item.update_time) {
                return {
                    items: [...head.values(), ...cached.items.filter(c => !head.has(c.id))],
                    hasMore: cached.hasMore,
                }
            }
            if (!head.has(item.id)) head.set(item.id, item)
        }
        hasMore = page.hasMore
        if (!hasMore) break
        if (head.size === offset) throw new Error('Conversation list refresh did not advance')
    }

    return { items: [...head.values()], hasMore }
}
