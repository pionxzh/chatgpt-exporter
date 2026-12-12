import type JSZip from 'jszip'
import { fetchAttachmentFile, fetchSandboxFile, getFileAttachments, runConcurrently } from '../api'
import { KEY_FILES_ENABLED } from '../constants'
import type { ApiConversation, ApiConversationWithId, ConversationNodeMessage, DownloadedFile } from '../api'
import { sanitizeFileName } from './filename'
import { ScriptStorage } from './storage'

const FILES_DIR = 'files'
const FILE_CONCURRENCY = 4

/** Files saved next to an export, keyed by their path in it */
export type ConversationFiles = Map<string, Blob>

/** A file the export could not download. The export itself goes on. */
export interface SkippedFile {
    conversationId: string
    title: string
    fileName: string
    reason: string
}

export function getFilesEnabled(): boolean {
    return ScriptStorage.get<boolean>(KEY_FILES_ENABLED) ?? false
}

/**
 * `[label](sandbox:/mnt/data/<name>)`, but not `![alt](...)`. Images go
 * through the image setting instead. The link can hold balanced
 * parentheses, as in `report (1).docx`.
 */
const SandboxFileLinkRegex = /(?<!!)\[[^\]\n]*\]\((sandbox:\/mnt\/data\/(?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"\n]*")?\)/g

interface FileSource {
    download: () => Promise<DownloadedFile>
    /** Used when ChatGPT does not say what the file is called */
    fallbackName: string
    /** Used when the download url has no file id */
    fallbackId: string
    replace: (path: string) => void
}

/** A relative link to `path` that Markdown viewers can follow */
export function toMarkdownUrl(path: string): string {
    return path
        .split('/')
        .map(segment => encodeURIComponent(segment).replace(/[()]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
        .join('/')
}

function replaceSandboxLink(text: string, link: string, url: string): string {
    return text.replace(SandboxFileLinkRegex, (match, matchedLink: string) => {
        if (matchedLink !== link) return match
        // The label cannot hold `](`, so the link starts right after it
        const start = match.indexOf('](') + 2
        return match.slice(0, start) + url + match.slice(start + link.length)
    })
}

function getStringParts(message: ConversationNodeMessage): unknown[] {
    const { content } = message
    if (content.content_type !== 'text' && content.content_type !== 'multimodal_text') return []
    return Array.isArray(content.parts) ? content.parts : []
}

function collectFileSources(conversation: ApiConversation, conversationId: string | undefined): FileSource[] {
    const byKey = new Map<string, FileSource[]>()
    const add = (key: string, source: FileSource) => {
        const sources = byKey.get(key)
        if (sources) sources.push(source)
        else byKey.set(key, [source])
    }

    for (const node of Object.values(conversation.mapping)) {
        const message = node.message
        if (!message?.content) continue

        for (const attachment of getFileAttachments(message)) {
            add(attachment.id, {
                download: () => fetchAttachmentFile(attachment.id, conversation.dot_room_id),
                fallbackName: attachment.name,
                fallbackId: attachment.id,
                replace: (path) => { attachment.export_path = path },
            })
        }

        // Only replies link sandbox files. A prompt can quote such a link as text.
        if (message.author.role !== 'assistant' || !conversationId) continue
        const parts = getStringParts(message)
        parts.forEach((part, index) => {
            if (typeof part !== 'string') return
            for (const [, link] of part.matchAll(SandboxFileLinkRegex)) {
                // A later reply can write another file to the same path
                add(`${message.id}\n${link}`, {
                    download: () => fetchSandboxFile(conversationId, message.id, link),
                    fallbackName: link.split('/').pop() || 'file',
                    fallbackId: message.id,
                    replace: (path) => { parts[index] = replaceSandboxLink(parts[index] as string, link, toMarkdownUrl(path)) },
                })
            }
        })
    }

    return Array.from(byKey.values()).map(sources => ({
        ...sources[0],
        replace: path => sources.forEach(source => source.replace(path)),
    }))
}

function decodeName(name: string): string {
    try {
        return decodeURIComponent(name)
    }
    catch {
        return name
    }
}

/**
 * Returns a copy of the conversation with the files users uploaded and the
 * files code interpreter generated downloaded into `files`, as
 * `files/<file id>/<name>`. The file id keeps the original name free of
 * collisions, and lets one map be shared by every conversation in a zip.
 *
 * Uploads get `export_path` on their attachment. Sandbox links in replies
 * are rewritten to the relative path. A file that cannot be downloaded keeps
 * its original reference and goes into `skipped`, so the export can tell
 * the user.
 */
export async function saveConversationFiles<T extends ApiConversation>(conversation: T, files: ConversationFiles, skipped: SkippedFile[] = []): Promise<T> {
    const copy = structuredClone(conversation)
    const conversationId = (copy as Partial<ApiConversationWithId>).id ?? copy.conversation_id
    const sources = collectFileSources(copy, conversationId)

    await runConcurrently(sources, FILE_CONCURRENCY, async (source) => {
        try {
            const file = await source.download()
            const name = sanitizeFileName(file.fileName || decodeName(source.fallbackName)) || 'file'
            const folder = sanitizeFileName(file.fileId || source.fallbackId) || 'file'
            const path = `${FILES_DIR}/${folder}/${name}`
            files.set(path, file.blob)
            source.replace(path)
        }
        catch (error) {
            console.warn(`[Exporter] Could not save "${source.fallbackName}"`, error)
            skipped.push({
                conversationId: conversationId ?? '',
                title: copy.title || 'Untitled',
                fileName: decodeName(source.fallbackName),
                reason: error instanceof Error && error.message ? error.message : String(error),
            })
        }
    })

    return copy
}

/** Lines for an alert that lists the files a single export left out */
export function formatSkippedFiles(skipped: SkippedFile[]): string {
    return skipped.map(file => `- ${file.fileName}: ${file.reason}`).join('\n')
}

export function addConversationFilesToZip(zip: JSZip, files: ConversationFiles) {
    files.forEach((blob, path) => {
        // JSZip reads a Blob with FileReader, which only browsers have
        zip.file(path, blob.arrayBuffer())
    })
}
