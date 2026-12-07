import { describe, expect, it, vi } from 'vitest'
import type { ConversationNodeMessage } from '../src/api'

// The userscript client touches `document` and constants read `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })

const { shouldSkipMessageInExport } = await import('../src/api')

function toolMessage(name: string, metadata: object = {}): ConversationNodeMessage {
    return {
        id: 'tool',
        author: { role: 'tool', name },
        recipient: 'all',
        content: {
            content_type: 'multimodal_text',
            parts: ['Text read from the file', { content_type: 'image_asset_pointer', asset_pointer: 'sediment://file_page' }],
        },
        metadata,
    } as unknown as ConversationNodeMessage
}

describe('shouldSkipMessageInExport', () => {
    it('skips the text and page images read from an uploaded file', () => {
        expect(shouldSkipMessageInExport(toolMessage('api_tool', { command: 'context_stuff' }))).toBe(true)
    })

    it('keeps images that a tool generated', () => {
        expect(shouldSkipMessageInExport(toolMessage('dalle.text2im'))).toBe(false)
    })
})
