import { GM_setClipboard } from 'vite-plugin-monkey/dist/client'

export function copyToClipboard(text: string) {
    // Long exports can finish after the browser's click activation expires.
    if (typeof GM_setClipboard === 'function') {
        GM_setClipboard(text, 'text')
        return
    }

    try {
        // for modern browsers
        navigator.clipboard.writeText(text)
    }
    catch {
        const textarea = document.createElement('textarea')
        textarea.value = text
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
    }
}
