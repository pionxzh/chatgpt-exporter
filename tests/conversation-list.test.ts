import { describe, expect, it, vi } from 'vitest'
import { refreshConversationList } from '../src/utils/conversationList'
import type { ApiConversationItem } from '../src/api'

function item(id: string, update_time: string): ApiConversationItem {
    return { id, title: id, create_time: update_time, update_time }
}

/** Serves the newest rows first, with the same continuation signal as the list endpoint. */
function pages(server: ApiConversationItem[]) {
    return vi.fn(async (offset: number, limit: number) => {
        const items = server.slice(offset, offset + limit)
        return { items, hasMore: offset + items.length < server.length }
    })
}

const cached = { items: [item('c', '3'), item('b', '2'), item('a', '1')], hasMore: true }

describe('refreshConversationList', () => {
    it('stops at the first unchanged conversation and moves updated rows to the top', async () => {
        const fetchPage = pages([item('new', '5'), item('a', '4'), ...cached.items.slice(0, 2)])

        const { items, hasMore } = await refreshConversationList(cached, fetchPage, 3, 1000)

        expect(items.map(c => [c.id, c.update_time])).toEqual([['new', '5'], ['a', '4'], ['c', '3'], ['b', '2']])
        expect(hasMore).toBe(true)
        expect(fetchPage).toHaveBeenCalledTimes(1)
    })

    it('pages on while every item on a page changed', async () => {
        const fetchPage = pages([item('x', '7'), item('y', '6'), item('z', '5'), ...cached.items])

        const { items } = await refreshConversationList(cached, fetchPage, 2, 1000)

        expect(items.map(c => c.id)).toEqual(['x', 'y', 'z', 'c', 'b', 'a'])
        expect(fetchPage).toHaveBeenCalledTimes(2)
    })

    it('preserves the cached list when the newest row is unchanged', async () => {
        const refreshed = await refreshConversationList(cached, pages(cached.items), 2, 1000)

        expect(refreshed).toEqual(cached)
    })

    it('keeps the refreshed prefix when the limit is reached without an overlap', async () => {
        const server = Array.from({ length: 10 }, (_, i) => item(`n${i}`, String(100 - i)))
        const fetchPage = pages(server)

        const result = await refreshConversationList(cached, fetchPage, 2, 4)

        expect(result).toEqual({ items: server.slice(0, 4), hasMore: true })
        expect(fetchPage).toHaveBeenCalledTimes(2)
    })

    it('deduplicates overlapping refresh pages and starts the next page at the loaded count', async () => {
        const x = item('x', '7')
        const y = item('y', '6')
        const z = item('z', '5')
        const fetchPage = vi.fn<(offset: number, limit: number) => Promise<typeof cached>>()
            .mockResolvedValueOnce({ items: [x, y], hasMore: true })
            .mockResolvedValueOnce({ items: [y, z], hasMore: true })
            .mockResolvedValueOnce({ items: [z, cached.items[0]], hasMore: true })

        const result = await refreshConversationList(cached, fetchPage, 2, 1000)

        expect(result.items).toEqual([x, y, z, ...cached.items])
        expect(fetchPage.mock.calls).toEqual([[0, 2], [2, 2], [3, 2]])
    })
})
