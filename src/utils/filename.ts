import sanitize from 'sanitize-filename'

/**
 * Chromium's File System Access API rejects more names than the OS does.
 * sanitize-filename keeps these: `~` anywhere, DEL, format characters such
 * as zero-width spaces and the ZWJ inside emoji sequences, lone surrogates
 * and a leading space. Measured on Chrome 157 for Windows.
 */
const TILDE_RE = /~/g
const INVISIBLE_RE = /[\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}]/gu

/**
 * Windows limits the whole path to 260 UTF-16 units, and the page cannot see
 * where the picked folder is. 150 leaves about 100 for the folder. macOS and
 * Linux limit a name to 255 bytes, and 240 leaves room for ` (1)`.
 */
export const MAX_NAME_LENGTH = 150
export const MAX_NAME_BYTES = 240

function utf8Bytes(codePoint: number): number {
    return codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4
}

export function nameSize(text: string): { length: number, bytes: number } {
    let bytes = 0
    for (const char of text) bytes += utf8Bytes(char.codePointAt(0)!)
    return { length: text.length, bytes }
}

/** Cuts `text` to the limits without splitting a code point */
export function truncateName(text: string, maxLength: number, maxBytes: number): string {
    let length = 0
    let bytes = 0
    let result = ''
    for (const char of text) {
        length += char.length
        bytes += utf8Bytes(char.codePointAt(0)!)
        if (length > maxLength || bytes > maxBytes) break
        result += char
    }
    return result
}

/** Makes `name` safe as one path component on every OS and in Chromium's File System Access API */
export function sanitizeFileName(name: string): string {
    const cleaned = name
        .replace(/[\t\n\v\f\r]/g, ' ')
        .replace(INVISIBLE_RE, '')
        .replace(/\s+/g, ' ')
        .replace(TILDE_RE, '-')
    return sanitize(cleaned).trimStart()
}

/** Sanitizes the `{title}` of a file name format */
export function sanitizeTitle(title: string): string {
    return sanitizeFileName(title).replace(/\s+/g, '_')
}

/**
 * Returns `fileName`, or `name (1).ext`, `name (2).ext`, ... when it is taken.
 * Compares case-insensitively, as Windows and macOS do.
 */
export function ensureUniqueFileName(fileName: string, usedNames: Set<string>, extWithDot: string): string {
    const stem = fileName.endsWith(extWithDot) ? fileName.slice(0, fileName.length - extWithDot.length) : fileName
    let name = fileName
    for (let count = 1; usedNames.has(name.toLowerCase()); count++) {
        name = `${stem} (${count})${extWithDot}`
    }
    usedNames.add(name.toLowerCase())
    return name
}
