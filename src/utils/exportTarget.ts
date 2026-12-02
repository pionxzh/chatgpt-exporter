import JSZip from 'jszip'
import { unsafeWindow } from 'vite-plugin-monkey/dist/client'
import type { ApiConversationWithId } from '../api'
import { downloadFile } from './download'
import { MAX_FILENAME_BYTES, buildIdFallbackFileName, ensureUniqueFileName, sanitizeRelativePath, splitFileNameExtension, strictSanitizeFilename } from './filename'
import { addImageFilesToZip } from './imageFiles'

export interface ExportFailure {
    id: string
    title: string
    reason: string
}

export interface BatchExportResult {
    succeeded: ApiConversationWithId[]
    failed: ExportFailure[]
    abortedByFatalError?: string
}

export interface FolderExportSession {
    /** Case-insensitive filenames already written in the current export run */
    usedFileNames: Set<string>
    /** Conversation IDs already successfully exported in the current export run */
    writtenConversationIds: Set<string>
    /** Content-hashed asset names already written in the current export run */
    writtenAssets: Set<string>
}

export function createFolderExportSession(): FolderExportSession {
    return {
        usedFileNames: new Set(),
        writtenConversationIds: new Set(),
        writtenAssets: new Set(),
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

/**
 * Returns true for global filesystem failures (lost folder permission, user
 * cancellation, security error, quota exceeded) where continuing the loop
 * would only fail every remaining file.
 */
export function isFatalFileSystemError(error: unknown): boolean {
    if (error instanceof DOMException) {
        return (
            error.name === 'NotAllowedError'
            || error.name === 'SecurityError'
            || error.name === 'AbortError'
            || error.name === 'QuotaExceededError'
        )
    }
    if (error && typeof error === 'object' && 'name' in error) {
        const name = String((error as { name?: unknown }).name)
        return (
            name === 'NotAllowedError'
            || name === 'SecurityError'
            || name === 'AbortError'
            || name === 'QuotaExceededError'
        )
    }
    return false
}

export function formatExportError(error: unknown): string {
    if (error instanceof Error && error.message) return error.message
    return String(error)
}

/**
 * Returns true when Chromium's File System Access API rejects a path component
 * with `TypeError: Failed to execute 'getFileHandle' ...: Name is not allowed.`
 * (and never matches fatal permission/security/quota/abort errors).
 */
export function isNameNotAllowedError(error: unknown): boolean {
    if (!error || isFatalFileSystemError(error)) return false
    const message = formatExportError(error)
    return /name is not allowed/i.test(message)
}

export interface WriteFileToFolderOptions {
    /** Conversation ID used as the final fallback filename stem if `getFileHandle` still rejects the name. */
    fallbackId?: string
    /** Explicit extension with leading dot (e.g. `'.json'`, `'.md'`, `'.tavern.jsonl'`). */
    extWithDot?: string
    /** Case-insensitive filenames already used in this export session, preventing fallback collisions. */
    usedNames?: Set<string>
}

function claimUniqueCandidate(candidate: string, extWithDot: string, usedNames?: Set<string>): string {
    if (!usedNames) return candidate
    return ensureUniqueFileName(candidate, usedNames, extWithDot)
}

async function getDirectoryHandleWithFallback(
    directory: FileSystemDirectoryHandle,
    dirName: string,
): Promise<{ handle: FileSystemDirectoryHandle, name: string }> {
    try {
        const handle = await directory.getDirectoryHandle(dirName, { create: true })
        return { handle, name: dirName }
    }
    catch (firstError) {
        if (!isNameNotAllowedError(firstError)) throw firstError

        const strictDir = strictSanitizeFilename(dirName, { extension: '', maxBytes: MAX_FILENAME_BYTES })
        if (strictDir && strictDir.toLowerCase() !== dirName.toLowerCase()) {
            try {
                const handle = await directory.getDirectoryHandle(strictDir, { create: true })
                return { handle, name: strictDir }
            }
            catch (strictError) {
                if (!isNameNotAllowedError(strictError)) throw strictError
            }
        }

        const fallbackDir = 'folder'
        if (fallbackDir !== dirName.toLowerCase() && fallbackDir !== strictDir?.toLowerCase()) {
            const handle = await directory.getDirectoryHandle(fallbackDir, { create: true })
            return { handle, name: fallbackDir }
        }

        throw firstError
    }
}

async function getFileHandleWithFallback(
    directory: FileSystemDirectoryHandle,
    fileName: string,
    options: WriteFileToFolderOptions = {},
): Promise<{ handle: FileSystemFileHandle, name: string }> {
    try {
        const handle = await directory.getFileHandle(fileName, { create: true })
        return { handle, name: fileName }
    }
    catch (firstError) {
        if (!isNameNotAllowedError(firstError)) throw firstError

        console.warn(`[Exporter] File name rejected by browser ("${fileName}"), retrying with strict sanitization:`, firstError)

        const { stem, ext } = splitFileNameExtension(fileName, options.extWithDot)
        const extWithDot = ext ? `.${ext}` : ''

        // Tier 1 fallback: strict allowlist (Chinese, English, digits, -, _, space)
        const rawStrict = strictSanitizeFilename(stem, { extension: ext })
        let attemptedStrict: string | null = null
        if (rawStrict && rawStrict.toLowerCase() !== fileName.toLowerCase()) {
            const strictCandidate = claimUniqueCandidate(rawStrict, extWithDot, options.usedNames)
            attemptedStrict = strictCandidate
            try {
                const handle = await directory.getFileHandle(strictCandidate, { create: true })
                return { handle, name: strictCandidate }
            }
            catch (strictError) {
                if (!isNameNotAllowedError(strictError)) throw strictError
                console.warn(`[Exporter] Strictly sanitized file name rejected ("${strictCandidate}"), falling back to conversation ID:`, strictError)
            }
        }

        // Tier 2 fallback: conversation ID (or default safe stem if unavailable)
        const rawFallback = buildIdFallbackFileName(options.fallbackId, ext)
        const rawFallbackLower = rawFallback.toLowerCase()
        if (
            rawFallbackLower !== fileName.toLowerCase()
            && rawFallbackLower !== attemptedStrict?.toLowerCase()
        ) {
            const fallbackCandidate = claimUniqueCandidate(rawFallback, extWithDot, options.usedNames)
            const handle = await directory.getFileHandle(fallbackCandidate, { create: true })
            return { handle, name: fallbackCandidate }
        }

        throw firstError
    }
}

function base64ToBlob(base64: string): Blob {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return new Blob([bytes])
}

/**
 * Writes a single file into `root`, traversing subdirectories one level at a
 * time via `getDirectoryHandle()` and passing only a sanitized single-level
 * filename to `getFileHandle()`. If `getFileHandle()` still throws
 * `Name is not allowed`, retries with strict sanitization and finally falls
 * back to `options.fallbackId` (conversation ID).
 */
export async function writeFileToFolder(
    root: FileSystemDirectoryHandle,
    rawPath: string,
    data: Blob | string,
    options: WriteFileToFolderOptions = {},
): Promise<string> {
    const { dirs, fileName } = sanitizeRelativePath(rawPath)
    let directory = root
    const resolvedDirs: string[] = []
    for (const dir of dirs) {
        const resolved = await getDirectoryHandleWithFallback(directory, dir)
        directory = resolved.handle
        resolvedDirs.push(resolved.name)
    }
    const { handle, name: resolvedFileName } = await getFileHandleWithFallback(directory, fileName, options)
    const writable = await handle.createWritable()
    const payload = data instanceof Blob ? data : new Blob([data])
    try {
        await writable.write(payload)
        await writable.close()
    }
    catch (error) {
        // Closing would replace the older copy with a partial file
        await writable.abort().catch(() => {})
        throw error
    }
    return resolvedDirs.length > 0 ? `${resolvedDirs.join('/')}/${resolvedFileName}` : resolvedFileName
}

/** Downloads `zip` as `zipName`, or writes its files into the folder */
export async function saveZip(zip: JSZip, zipName: string, target: ExportTarget = { kind: 'zip' }): Promise<void> {
    if (target.kind === 'folder') {
        await writeZipToFolder(zip, target.directory)
        return
    }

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

async function writeZipToFolder(zip: JSZip, root: FileSystemDirectoryHandle): Promise<void> {
    const files: JSZip.JSZipObject[] = []
    zip.forEach((_, file) => {
        if (!file.dir) files.push(file)
    })

    for (const file of files) {
        await writeFileToFolder(root, file.name, await file.async('blob'))
    }
}

export interface BuiltConversationFile {
    fileName: string
    content: string
    assets?: Map<string, string>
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
    let abortedByFatalError: string | undefined

    const isFolder = target.kind === 'folder'
    const session = isFolder ? (target.session ?? createFolderExportSession()) : null
    const usedNames = session ? session.usedFileNames : new Set<string>()
    const writtenIds = session ? session.writtenConversationIds : new Set<string>()
    const writtenAssets = session ? session.writtenAssets : new Set<string>()

    const zip = isFolder ? null : new JSZip()
    const zipAssets = new Map<string, string>()

    for (const conversation of conversations) {
        // Avoid rewriting a conversation already successfully written in this export run
        if (conversation.id && writtenIds.has(conversation.id)) {
            continue
        }

        try {
            const { fileName, content, assets } = await buildConversation(conversation)
            const uniqueFileName = ensureUniqueFileName(fileName, usedNames, extWithDot)

            if (isFolder) {
                if (assets && assets.size > 0) {
                    for (const [assetName, base64] of assets.entries()) {
                        if (writtenAssets.has(assetName)) continue
                        await writeFileToFolder(target.directory, `assets/${assetName}`, base64ToBlob(base64))
                        writtenAssets.add(assetName)
                    }
                }
                await writeFileToFolder(target.directory, uniqueFileName, content, {
                    fallbackId: conversation.id,
                    extWithDot,
                    usedNames,
                })
            }
            else {
                zip!.file(uniqueFileName, content)
                if (assets && assets.size > 0) {
                    assets.forEach((base64, assetName) => {
                        zipAssets.set(assetName, base64)
                    })
                }
            }

            if (conversation.id) writtenIds.add(conversation.id)
            succeeded.push(conversation)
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
        await saveZip(zip!, zipName, target)
    }

    return { succeeded, failed, abortedByFatalError }
}
