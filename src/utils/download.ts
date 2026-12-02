import { MAX_NAME_BYTES, MAX_NAME_LENGTH, nameSize, sanitizeFileName, sanitizeTitle, truncateName } from './filename'
import { dateStr, timestamp, unixTimestampToISOString } from './utils'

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
    // ISO timestamps contain `:`, which Windows and Chromium's folder export reject
    const _createTime = unixTimestampToISOString(createTime).replace(/:/g, '-')
    const _updateTime = unixTimestampToISOString(updateTime).replace(/:/g, '-')
    const _date = dateStr()
    const _timestamp = timestamp()
    const fill = (_title: string) => format
        .replaceAll('{title}', () => _title)
        .replaceAll('{date}', () => _date)
        .replaceAll('{timestamp}', () => _timestamp)
        .replaceAll('{chat_id}', () => chatId)
        .replaceAll('{create_time}', () => _createTime)
        .replaceAll('{update_time}', () => _updateTime)

    // Shorten the title rather than the whole name, so `{chat_id}` and the extension stay
    const extension = `.${ext}`
    const titleCount = format.split('{title}').length - 1
    const rest = nameSize(fill('') + extension)
    let _title = sanitizeTitle(title)
    if (titleCount > 0) {
        const maxLength = Math.floor((MAX_NAME_LENGTH - rest.length) / titleCount)
        const maxBytes = Math.floor((MAX_NAME_BYTES - rest.bytes) / titleCount)
        _title = truncateName(_title, Math.max(16, maxLength), Math.max(16, maxBytes))
    }

    const stem = truncateName(
        sanitizeFileName(fill(_title)),
        MAX_NAME_LENGTH - extension.length,
        MAX_NAME_BYTES - nameSize(extension).bytes,
    )
    // Cutting can leave a trailing dot or space, which Windows drops
    return `${sanitizeFileName(stem) || 'Untitled'}${extension}`
}
