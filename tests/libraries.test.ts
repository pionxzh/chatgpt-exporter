import { describe, expect, it, vi } from 'vitest'

// A blocked CDN leaves the `@require` globals undefined
vi.mock('jszip', () => ({ default: undefined }))
vi.mock('@zumer/snapdom', () => ({ snapdom: undefined }))
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: globalThis }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.mock('../src/utils/storage', () => ({ ScriptStorage: { get: () => null } }))
vi.mock('../src/i18n', () => ({ default: { t: (key: string, options?: { library?: string }) => `${key}: ${options?.library}` } }))

const { LibraryLoadError, createZip, getSnapdom } = await import('../src/utils/libraries')
const { runBatchExport } = await import('../src/utils/exportTarget')

describe('missing CDN libraries', () => {
    it('names the library that did not load', () => {
        expect(createZip).toThrow(LibraryLoadError)
        expect(createZip).toThrow('Library Load Failed: JSZip')
        expect(getSnapdom).toThrow('Library Load Failed: SnapDOM')
    })

    it('stops a ZIP batch export with the load error', async () => {
        await expect(runBatchExport({
            conversations: [{ id: 'a', title: 'A' } as never],
            extWithDot: '.md',
            zipName: 'export.zip',
            buildConversation: () => ({ fileName: 'a.md', content: '' }),
        })).rejects.toThrow('Library Load Failed: JSZip')
    })
})
