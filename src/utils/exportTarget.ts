import type JSZip from 'jszip'
import { unsafeWindow } from 'vite-plugin-monkey/dist/client'
import type { ApiConversationWithId } from '../api'
import { downloadFile } from './download'
import { ensureUniqueFileName } from './filename'
import { addConversationFilesToZip } from './conversationFiles'
import { addImageFilesToZip } from './imageFiles'
import { createZip } from './libraries'
import type { ConversationFiles, SkippedFile } from './conversationFiles'

export interface ExportFailure {
    id: string
    title: string
    reason: string
}

export interface BatchExportResult {
    succeeded: ApiConversationWithId[]
    failed: ExportFailure[]
    abortedByFatalError?: string
    /** Files of exported conversations that could not be downloaded */
    skippedFiles?: SkippedFile[]
}

export interface FolderExportSession {
    /** Case-insensitive filenames already written in the current export run */
    usedFileNames: Set<string>
    /** Conversation IDs already successfully exported in the current export run */
    writtenConversationIds: Set<string>
    /** Content-hashed asset names already written in the current export run */
    writtenAssets: Set<string>
    /** `files/<file id>/<name>` paths already written in the current export run */
    writtenFiles: Set<string>
}

export function createFolderExportSession(): FolderExportSession {
    return {
        usedFileNames: new Set(),
        writtenConversationIds: new Set(),
        writtenAssets: new Set(),
        writtenFiles: new Set(),
    }
}

/**
 * Where Export All puts its files: one ZIP download, or straight into a
 * folder the user picked, replacing older copies.
 *
 * The folder is picked again for every export. Its handle could only be kept
 * in chatgpt.com's IndexedDB, where the page's own scripts can read it too,
 * and the userscript storage holds JSON only.
 */
export type ExportTarget =
    | { kind: 'zip' }
    | { kind: 'folder', directory: FileSystemDirectoryHandle, session?: FolderExportSession }

type DirectoryPicker = (options?: { id?: string, mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>

function getDirectoryPicker(): DirectoryPicker | undefined {
    const page = unsafeWindow as unknown as { showDirectoryPicker?: DirectoryPicker }
    return typeof page?.showDirectoryPicker === 'function' ? page.showDirectoryPicker.bind(unsafeWindow) : undefined
}

/** Only Chromium browsers can write to a folder */
export function canSaveToFolder(): boolean {
    return getDirectoryPicker() !== undefined
}

/**
 * Asks for a folder to write into. Must run from a click. Returns `null` when
 * the user closes the picker.
 */
export async function pickExportFolder(): Promise<FileSystemDirectoryHandle | null> {
    const picker = getDirectoryPicker()
    if (!picker) return null
    try {
        // The id makes the browser open the picker where this export went last time
        return await picker({ id: 'chatgpt-exporter', mode: 'readwrite' })
    }
    catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return null
        throw error
    }
}

/**
 * File names must not depend on which conversations are in the batch, or
 * writing to a folder would replace another conversation's file. Two chats
 * with the same title get `(1)` only within one batch, so the chat id goes
 * into every name.
 */
export function withChatId(fileNameFormat: string): string {
    return fileNameFormat.includes('{chat_id}') ? fileNameFormat : `${fileNameFormat}-{chat_id}`
}

const FATAL_ERRORS = new Set(['NotAllowedError', 'SecurityError', 'AbortError', 'QuotaExceededError'])

/**
 * Lost permission, a full disk and the like fail every file after them too,
 * so the export stops instead of going on.
 */
export function isFatalFileSystemError(error: unknown): boolean {
    return error instanceof Error && FATAL_ERRORS.has(error.name)
}

export function formatExportError(error: unknown): string {
    if (error instanceof Error && error.message) return error.message
    return String(error)
}

/**
 * Chromium throws `TypeError: Name is not allowed.` for names it rejects, and
 * `NotFoundError` when the whole path is too long for Windows.
 */
function isRejectedName(error: unknown): boolean {
    return error instanceof TypeError || (error instanceof Error && error.name === 'NotFoundError')
}

function base64ToBlob(base64: string): Blob {
    return new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))])
}

/**
 * Writes `data` to `path`, a name from `getFileNameWithFormat` or
 * `assets/<name>`, replacing an older copy. If the browser rejects the name,
 * writes to `fallbackName` instead.
 */
export async function writeFileToFolder(
    root: FileSystemDirectoryHandle,
    path: string,
    data: Blob | string,
    fallbackName?: string,
): Promise<void> {
    const dirs = path.split('/')
    let name = dirs.pop()!
    let directory = root
    for (const dir of dirs) {
        directory = await directory.getDirectoryHandle(dir, { create: true })
    }

    let handle: FileSystemFileHandle
    try {
        handle = await directory.getFileHandle(name, { create: true })
    }
    catch (error) {
        if (!fallbackName || fallbackName === name || !isRejectedName(error)) throw error
        console.warn(`[Exporter] "${name}" was rejected, saving as "${fallbackName}"`, error)
        name = fallbackName
        handle = await directory.getFileHandle(name, { create: true })
    }

    const writable = await handle.createWritable()
    try {
        await writable.write(data instanceof Blob ? data : new Blob([data]))
        await writable.close()
    }
    catch (error) {
        // Closing would replace the older copy with a partial file
        await writable.abort().catch(() => {})
        throw error
    }
}

export async function downloadZip(zip: JSZip, zipName: string): Promise<void> {
    const blob = await zip.generateAsync({
        type: 'blob',
        // A DOS-made zip makes macOS `unzip` garble non-ASCII file names
        platform: 'UNIX',
        compression: 'DEFLATE',
        compressionOptions: {
            level: 9,
        },
    })
    downloadFile(zipName, 'application/zip', blob)
}

export interface BuiltConversationFile {
    fileName: string
    content: string
    assets?: Map<string, string>
    files?: ConversationFiles
    skippedFiles?: SkippedFile[]
}

export interface RunBatchExportOptions {
    conversations: ApiConversationWithId[]
    extWithDot: string
    zipName: string
    target?: ExportTarget
    buildConversation: (conversation: ApiConversationWithId) => Promise<BuiltConversationFile> | BuiltConversationFile
}

/**
 * Exports a batch of conversations with per-conversation isolation so a single
 * malformed record or file error does not abort the entire batch.
 * Global filesystem errors (e.g. revoked permission, quota exceeded) stop the
 * batch cleanly without retrying infinitely while preserving prior successes.
 */
export async function runBatchExport({
    conversations,
    extWithDot,
    zipName,
    target = { kind: 'zip' },
    buildConversation,
}: RunBatchExportOptions): Promise<BatchExportResult> {
    const succeeded: ApiConversationWithId[] = []
    const failed: ExportFailure[] = []
    const skippedFiles: SkippedFile[] = []
    let abortedByFatalError: string | undefined

    const isFolder = target.kind === 'folder'
    const session = isFolder ? (target.session ?? createFolderExportSession()) : null
    const usedNames = session ? session.usedFileNames : new Set<string>()
    const writtenIds = session ? session.writtenConversationIds : new Set<string>()
    const writtenAssets = session ? session.writtenAssets : new Set<string>()
    const writtenFiles = session ? session.writtenFiles : new Set<string>()

    const zip = isFolder ? null : createZip()
    const zipAssets = new Map<string, string>()
    const zipFiles: ConversationFiles = new Map()

    for (const conversation of conversations) {
        // Avoid rewriting a conversation already successfully written in this export run
        if (conversation.id && writtenIds.has(conversation.id)) {
            continue
        }

        try {
            const { fileName, content, assets, files, skippedFiles: skipped } = await buildConversation(conversation)
            const uniqueFileName = ensureUniqueFileName(fileName, usedNames, extWithDot)

            if (isFolder) {
                if (assets && assets.size > 0) {
                    for (const [assetName, base64] of assets.entries()) {
                        if (writtenAssets.has(assetName)) continue
                        await writeFileToFolder(target.directory, `assets/${assetName}`, base64ToBlob(base64))
                        writtenAssets.add(assetName)
                    }
                }
                for (const [path, blob] of files ?? []) {
                    if (writtenFiles.has(path)) continue
                    await writeFileToFolder(target.directory, path, blob)
                    writtenFiles.add(path)
                }
                const fallbackName = conversation.id ? `${conversation.id}${extWithDot}` : undefined
                await writeFileToFolder(target.directory, uniqueFileName, content, fallbackName)
            }
            else {
                zip!.file(uniqueFileName, content)
                if (assets && assets.size > 0) {
                    assets.forEach((base64, assetName) => {
                        zipAssets.set(assetName, base64)
                    })
                }
                files?.forEach((blob, path) => zipFiles.set(path, blob))
            }

            if (conversation.id) writtenIds.add(conversation.id)
            succeeded.push(conversation)
            if (skipped) skippedFiles.push(...skipped)
        }
        catch (error) {
            const reason = formatExportError(error)
            console.error(`[Exporter] Failed to export conversation "${conversation.title || 'Untitled'}" (${conversation.id}):`, error)
            failed.push({
                id: conversation.id || '',
                title: conversation.title || 'Untitled',
                reason,
            })

            if (isFolder && isFatalFileSystemError(error)) {
                abortedByFatalError = reason
                break
            }
        }
    }

    if (!isFolder && succeeded.length > 0) {
        addImageFilesToZip(zip!, zipAssets)
        addConversationFilesToZip(zip!, zipFiles)
        await downloadZip(zip!, zipName)
    }

    return { succeeded, failed, abortedByFatalError, skippedFiles }
}
