import { MAX_FILENAME_BYTES, sanitizeFilename, sanitizeTitleSegment, truncateUtf8Bytes, utf8ByteLength } from './filename'
import { dateStr, timestamp, unixTimestampToISOString } from './utils'

export { ensureUniqueFileName, sanitizeFilename, sanitizeTitleSegment, strictSanitizeFilename } from './filename'

export function downloadFile(filename: string, type: string, content: string | Blob) {
    const blob = content instanceof Blob ? content : new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadUrl(filename: string, url: string) {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
}

export function normalizeProjectName(projectName: string) {
    return projectName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

export interface PartInfo {
    part: number
    total: number
}

function partSuffix(partInfo?: PartInfo): string {
    if (!partInfo || partInfo.total <= 1) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `-part-${pad(partInfo.part)}-of-${pad(partInfo.total)}`
}

export function buildZipFileName(format: string, projectName?: string, partInfo?: PartInfo) {
    const suffix = partSuffix(partInfo)
    if (projectName) {
        return `chatgpt-export-${format}-project-${normalizeProjectName(projectName)}${suffix}.zip`
    }
    return `chatgpt-export-${format}${suffix}.zip`
}

export function buildJsonBatchFileName(projectName?: string, partInfo?: PartInfo) {
    const suffix = partSuffix(partInfo)
    if (projectName) {
        return `chatgpt-export-project-${normalizeProjectName(projectName)}${suffix}.json`
    }
    return `chatgpt-export${suffix}.json`
}

export function getFileNameWithFormat(format: string, ext: string, {
    title = document.title,
    // chatId will be empty when exporting all conversations
    chatId = '',
    // convert to seconds for unixTimestampToISOString which expects a unix
    // timestamp (in seconds). using Date.now() directly would pass
    // milliseconds which results in an invalid far future date.
    createTime = Math.floor(Date.now() / 1000),
    updateTime = Math.floor(Date.now() / 1000),
} = {}) {
    const _rawTitle = sanitizeTitleSegment(title)
    // ISO timestamps contain `:` which is rejected by Windows and Chromium's File System Access API
    const _createTime = unixTimestampToISOString(createTime).replace(/:/g, '-')
    const _updateTime = unixTimestampToISOString(updateTime).replace(/:/g, '-')
    const _chatId = chatId ? sanitizeTitleSegment(chatId, '') : ''
    const _date = dateStr()
    const _timestamp = timestamp()

    const applyTemplate = (titleValue: string) => format
        .replaceAll('{title}', () => titleValue)
        .replaceAll('{date}', () => _date)
        .replaceAll('{timestamp}', () => _timestamp)
        .replaceAll('{chat_id}', () => _chatId)
        .replaceAll('{create_time}', () => _createTime)
        .replaceAll('{update_time}', () => _updateTime)

    // Reserve UTF-8 byte budget for non-title parts (prefix, {chat_id}, .{ext})
    // so long titles are trimmed without cutting off {chat_id} or the extension.
    const extBytes = ext ? utf8ByteLength(`.${ext}`) : 0
    let _title = _rawTitle
    const titleOccurrences = format.split('{title}').length - 1
    if (titleOccurrences > 0) {
        const skeletonBytes = utf8ByteLength(applyTemplate('')) + extBytes
        const titleBudget = Math.max(16, Math.floor((MAX_FILENAME_BYTES - skeletonBytes) / titleOccurrences))
        if (utf8ByteLength(_title) > titleBudget) {
            _title = truncateUtf8Bytes(_title, titleBudget).replace(/[\s.]+$/, '') || 'Untitled'
        }
    }

    return sanitizeFilename(applyTemplate(_title), {
        extension: ext,
        preserveSpaces: true,
        maxBytes: MAX_FILENAME_BYTES,
    })
}
