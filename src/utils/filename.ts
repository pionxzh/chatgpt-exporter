/**
 * Maximum safe UTF-8 byte length for a single filename component across macOS
 * (APFS/HFS+ 255 bytes), Linux (ext4 255 bytes), Windows (255 UTF-16 units),
 * and Chromium's File System Access API.
 * Leaves room for deduplication suffixes like ` (1)` without exceeding 255 bytes.
 */
export const MAX_FILENAME_BYTES = 240
export const MAX_FS_NAME_BYTES = 255
export const DEFAULT_FALLBACK_NAME = 'Untitled'

const ILLEGAL_FILENAME_CHARS_RE = /[\/\\:*?"<>|]+/g
const TILDE_RE = /~/g
const LINE_BREAK_WHITESPACE_RE = /[\r\n\t\v\f\u2028\u2029]+/g
// All Unicode "Other" categories: Control (Cc), Format (Cf), Surrogate (Cs), Private Use (Co), Unassigned (Cn)
const UNICODE_OTHER_RE = /\p{C}/gu
// Additional invisible/ignorable code points outside \p{C} (e.g. Hangul fillers, variation selectors)
const DEFAULT_IGNORABLE_RE = /\p{Default_Ignorable_Code_Point}/gu
const WINDOWS_RESERVED_RE = /^(?:con|prn|aux|nul|com[0-9\u00B9\u00B2\u00B3]|lpt[0-9\u00B9\u00B2\u00B3]|conin\$|conout\$|clock\$)(?:\.|$)/i
const COMPOUND_EXT_RE = /\.(tavern\.jsonl|ooba\.json)$/i
const SIMPLE_EXT_RE = /\.([A-Za-z][A-Za-z0-9]{0,9})$/
// Strict allowlist: Chinese (Han), English letters, digits, hyphen, underscore, and space
const STRICT_DISALLOWED_CHARS_RE = /[^\p{Script=Han}A-Za-z0-9\-_ ]+/gu

export interface SanitizeFilenameOptions {
    /** Fallback stem when input sanitizes to empty. Defaults to `'Untitled'`. */
    fallback?: string
    /** Maximum total UTF-8 bytes for the returned filename. Defaults to `MAX_FILENAME_BYTES`. */
    maxBytes?: number
    /** Keep internal spaces instead of replacing them with `_`. Defaults to `false`. */
    preserveSpaces?: boolean
    /**
     * Explicit extension (without leading dot, e.g. `'json'`, `'md'`, `'tavern.jsonl'`).
     * Pass `''` to treat the entire input as a stem with no extension.
     * Omit to auto-detect a standard trailing extension.
     */
    extension?: string
}

/** Counts the UTF-8 byte length of `str` without splitting surrogate pairs. */
export function utf8ByteLength(str: string): number {
    let bytes = 0
    for (const ch of str) {
        const cp = ch.codePointAt(0)!
        if (cp <= 0x7F) bytes += 1
        else if (cp <= 0x7FF) bytes += 2
        else if (cp <= 0xFFFF) bytes += 3
        else bytes += 4
    }
    return bytes
}

/**
 * Truncates `str` to at most `maxBytes` UTF-8 bytes on a Unicode code-point
 * boundary so multi-byte characters and emoji surrogate pairs are never split.
 */
export function truncateUtf8Bytes(str: string, maxBytes: number): string {
    if (maxBytes <= 0) return ''
    let bytes = 0
    let result = ''
    for (const ch of str) {
        const cp = ch.codePointAt(0)!
        const charBytes = cp <= 0x7F ? 1 : cp <= 0x7FF ? 2 : cp <= 0xFFFF ? 3 : 4
        if (bytes + charBytes > maxBytes) break
        bytes += charBytes
        result += ch
    }
    return result
}

function stripUnsafeChars(input: string, preserveSpaces: boolean): string {
    let s = String(input ?? '')
        .replace(LINE_BREAK_WHITESPACE_RE, ' ')
        .replace(UNICODE_OTHER_RE, '')
        .replace(DEFAULT_IGNORABLE_RE, '')
        .replace(ILLEGAL_FILENAME_CHARS_RE, ' ')
        .replace(TILDE_RE, '-')
        .replace(/^[\s.]+|[\s.]+$/g, '')

    s = preserveSpaces ? s.replace(/\s+/g, ' ') : s.replace(/\s+/g, '_')
    // Re-strip leading dots (avoids `.` / `..` / hidden dotfiles) and trailing dots/spaces
    s = s.replace(/^[\s.]+|[\s.]+$/g, '')
    return s
}

function sanitizeExtension(ext: string): string {
    return String(ext ?? '')
        .replace(/^\.+/, '')
        .replace(UNICODE_OTHER_RE, '')
        .replace(DEFAULT_IGNORABLE_RE, '')
        .replace(/[\/\\:*?"<>|~\s]+/g, '')
        .replace(/\.{2,}/g, '.')
        .replace(/\.+$/, '')
}

function splitAutoExtension(input: string): { stem: string, ext: string } {
    const trimmed = String(input ?? '').trim()
    const compound = COMPOUND_EXT_RE.exec(trimmed)
    if (compound) {
        return {
            stem: trimmed.slice(0, compound.index),
            ext: compound[1],
        }
    }
    const simple = SIMPLE_EXT_RE.exec(trimmed)
    if (simple) {
        return {
            stem: trimmed.slice(0, simple.index),
            ext: simple[1],
        }
    }
    return { stem: trimmed, ext: '' }
}

/**
 * Splits a filename into `{ stem, ext }` (with `ext` without leading dot).
 * When `extWithDot` is given (e.g. `'.json'` or `'.tavern.jsonl'`), strips it
 * case-insensitively if present instead of auto-detecting.
 */
export function splitFileNameExtension(fileName: string, extWithDot?: string): { stem: string, ext: string } {
    const raw = String(fileName ?? '')
    if (extWithDot === undefined) {
        return splitAutoExtension(raw)
    }
    const normalizedExt = extWithDot ? (extWithDot.startsWith('.') ? extWithDot : `.${extWithDot}`) : ''
    if (normalizedExt && raw.toLowerCase().endsWith(normalizedExt.toLowerCase())) {
        return {
            stem: raw.slice(0, -normalizedExt.length),
            ext: sanitizeExtension(normalizedExt),
        }
    }
    return {
        stem: raw,
        ext: sanitizeExtension(normalizedExt),
    }
}

export interface StrictSanitizeFilenameOptions {
    /**
     * Explicit extension (without leading dot, e.g. `'json'`, `'md'`, `'tavern.jsonl'`).
     * Pass `''` to treat the entire input as a stem with no extension.
     * Omit to auto-detect a standard trailing extension.
     */
    extension?: string
    /** Maximum total UTF-8 bytes for the returned filename. Defaults to `MAX_FILENAME_BYTES`. */
    maxBytes?: number
}

/**
 * Strictly sanitizes a filename stem by keeping ONLY Chinese (Han), English
 * letters, ASCII digits, `-`, `_`, and spaces while preserving the extension.
 * Returns `null` when the cleaned stem is empty so callers can fall back to a
 * guaranteed-safe identifier such as the conversation ID.
 */
export function strictSanitizeFilename(
    input: string,
    options: StrictSanitizeFilenameOptions = {},
): string | null {
    const maxBytes = Math.max(16, Math.min(options.maxBytes ?? MAX_FILENAME_BYTES, MAX_FS_NAME_BYTES))

    let rawStem: string
    let rawExt: string
    if (options.extension !== undefined) {
        rawStem = String(input ?? '')
        rawExt = options.extension
    }
    else {
        const split = splitAutoExtension(input)
        rawStem = split.stem
        rawExt = split.ext
    }

    const safeExt = sanitizeExtension(rawExt)
    const extSuffix = safeExt ? `.${safeExt}` : ''

    let stem = rawStem
        .replace(LINE_BREAK_WHITESPACE_RE, ' ')
        .replace(UNICODE_OTHER_RE, '')
        .replace(DEFAULT_IGNORABLE_RE, '')
        .replace(STRICT_DISALLOWED_CHARS_RE, '')
        .replace(/\s+/g, ' ')
        .trim()

    if (!stem) return null

    if (WINDOWS_RESERVED_RE.test(stem)) {
        stem = `_${stem}`
    }

    const extBytes = utf8ByteLength(extSuffix)
    const stemBudget = Math.max(1, maxBytes - extBytes)
    if (utf8ByteLength(stem) > stemBudget) {
        stem = truncateUtf8Bytes(stem, stemBudget).replace(/^[\s.]+|[\s.]+$/g, '')
        if (!stem) return null
        if (WINDOWS_RESERVED_RE.test(stem)) {
            stem = truncateUtf8Bytes(`_${stem}`, stemBudget).replace(/^[\s.]+|[\s.]+$/g, '')
            if (!stem) return null
        }
    }

    const result = `${stem}${extSuffix}`
    if (!result || result === '.' || result === '..') {
        return null
    }
    return result
}

/**
 * Builds a guaranteed-safe fallback filename from a conversation ID (or
 * `DEFAULT_FALLBACK_NAME` if the ID is missing or sanitizes to empty).
 */
export function buildIdFallbackFileName(
    conversationId: string | undefined,
    extension = '',
    maxBytes = MAX_FILENAME_BYTES,
): string {
    const safeExt = sanitizeExtension(extension)
    const extSuffix = safeExt ? `.${safeExt}` : ''
    const cleanedId = String(conversationId ?? '')
        .replace(LINE_BREAK_WHITESPACE_RE, '_')
        .replace(UNICODE_OTHER_RE, '')
        .replace(DEFAULT_IGNORABLE_RE, '')
        .replace(/[^A-Za-z0-9\-_]+/g, '_')
        .replace(/^_+|_+$/g, '')

    const strictFromId = cleanedId
        ? strictSanitizeFilename(cleanedId, { extension: safeExt, maxBytes })
        : null
    if (strictFromId) return strictFromId

    return `${DEFAULT_FALLBACK_NAME}${extSuffix}`
}

/**
 * Sanitizes a raw title/variable segment for inclusion in a filename template.
 * Returns `fallback` when the cleaned segment would otherwise be empty.
 */
export function sanitizeTitleSegment(title: string, fallback = DEFAULT_FALLBACK_NAME): string {
    const cleaned = stripUnsafeChars(title, false)
    return cleaned || fallback
}

/**
 * Sanitizes a single-level filename so it is accepted by Chromium's File System
 * Access API (`getFileHandle` / `getDirectoryHandle`) as well as macOS, Linux,
 * and Windows filesystems.
 */
export function sanitizeFilename(input: string, options: SanitizeFilenameOptions = {}): string {
    const fallback = options.fallback || DEFAULT_FALLBACK_NAME
    const maxBytes = Math.max(16, Math.min(options.maxBytes ?? MAX_FILENAME_BYTES, MAX_FS_NAME_BYTES))
    const preserveSpaces = options.preserveSpaces ?? false

    let rawStem: string
    let rawExt: string
    if (options.extension !== undefined) {
        rawStem = String(input ?? '')
        rawExt = options.extension
    }
    else {
        const split = splitAutoExtension(input)
        rawStem = split.stem
        rawExt = split.ext
    }

    const safeExt = sanitizeExtension(rawExt)
    const extSuffix = safeExt ? `.${safeExt}` : ''

    let stem = stripUnsafeChars(rawStem, preserveSpaces)
    if (!stem) stem = stripUnsafeChars(fallback, preserveSpaces) || DEFAULT_FALLBACK_NAME

    if (WINDOWS_RESERVED_RE.test(stem)) {
        stem = `_${stem}`
    }

    const extBytes = utf8ByteLength(extSuffix)
    const stemBudget = Math.max(1, maxBytes - extBytes)
    if (utf8ByteLength(stem) > stemBudget) {
        stem = truncateUtf8Bytes(stem, stemBudget).replace(/^[\s.]+|[\s.]+$/g, '')
        if (!stem) stem = stripUnsafeChars(fallback, preserveSpaces) || DEFAULT_FALLBACK_NAME
        if (WINDOWS_RESERVED_RE.test(stem)) {
            stem = truncateUtf8Bytes(`_${stem}`, stemBudget).replace(/^[\s.]+|[\s.]+$/g, '') || `_${DEFAULT_FALLBACK_NAME}`
        }
    }

    const result = `${stem}${extSuffix}`
    if (!result || result === '.' || result === '..') {
        return `${DEFAULT_FALLBACK_NAME}${extSuffix}`
    }
    return result
}

/**
 * Sanitizes a single directory name for `FileSystemDirectoryHandle.getDirectoryHandle()`.
 */
export function sanitizeDirectoryName(name: string, fallback = 'folder'): string {
    return sanitizeFilename(name, {
        fallback,
        preserveSpaces: true,
        extension: '',
        maxBytes: MAX_FILENAME_BYTES,
    })
}

/**
 * Splits a relative path into sanitized directory segments plus a sanitized
 * single-level filename, discarding empty / `.` / `..` segments.
 */
export function sanitizeRelativePath(rawPath: string): { dirs: string[], fileName: string } {
    const rawParts = String(rawPath ?? '')
        .replace(/\\/g, '/')
        .split('/')
        .map(part => part.replace(UNICODE_OTHER_RE, '').replace(DEFAULT_IGNORABLE_RE, '').trim())
        .filter(part => part !== '' && part !== '.' && part !== '..')

    if (rawParts.length === 0) {
        return { dirs: [], fileName: sanitizeFilename(DEFAULT_FALLBACK_NAME) }
    }

    const rawFile = rawParts.pop()!
    const dirs = rawParts.map(dir => sanitizeDirectoryName(dir))
    const fileName = sanitizeFilename(rawFile, { preserveSpaces: true, maxBytes: MAX_FS_NAME_BYTES })
    return { dirs, fileName }
}

/**
 * Ensures `fileName` is unique (case-insensitively, matching macOS APFS and
 * Windows NTFS) within `usedNames`, appending ` (1)`, ` (2)`, ... before
 * `extWithDot` while staying within `MAX_FS_NAME_BYTES`.
 */
export function ensureUniqueFileName(fileName: string, usedNames: Set<string>, extWithDot: string): string {
    const normalizedExt = extWithDot ? (extWithDot.startsWith('.') ? extWithDot : `.${extWithDot}`) : ''
    const hasInputExt = Boolean(normalizedExt && fileName.toLowerCase().endsWith(normalizedExt.toLowerCase()))
    const rawBase = hasInputExt ? fileName.slice(0, -normalizedExt.length) : fileName
    const safeName = sanitizeFilename(rawBase, {
        preserveSpaces: true,
        extension: normalizedExt ? normalizedExt.slice(1) : '',
    })

    const lower = safeName.toLowerCase()
    if (!usedNames.has(lower)) {
        usedNames.add(lower)
        return safeName
    }

    const hasExt = Boolean(normalizedExt && safeName.toLowerCase().endsWith(normalizedExt.toLowerCase()))
    const base = hasExt ? safeName.slice(0, -normalizedExt.length) : safeName
    const ext = hasExt ? safeName.slice(safeName.length - normalizedExt.length) : ''

    let count = 1
    while (true) {
        const suffix = ` (${count})`
        const budget = MAX_FS_NAME_BYTES - utf8ByteLength(suffix) - utf8ByteLength(ext)
        const trimmedBase = truncateUtf8Bytes(base, Math.max(1, budget)).replace(/[\s.]+$/, '').trim() || DEFAULT_FALLBACK_NAME
        const candidate = `${trimmedBase}${suffix}${ext}`
        const candidateLower = candidate.toLowerCase()
        if (!usedNames.has(candidateLower)) {
            usedNames.add(candidateLower)
            return candidate
        }
        count++
    }
}
