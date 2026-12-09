import { snapdom } from '@zumer/snapdom'
import JSZip from 'jszip'
import i18n from '../i18n'

/**
 * JSZip and SnapDOM come from a CDN through `@require`. When the network
 * blocks the CDN, the userscript manager can still run the script without
 * them, so check before use instead of letting the export fail on an
 * undefined value.
 */
export class LibraryLoadError extends Error {
    constructor(library: string) {
        super(i18n.t('Library Load Failed', { library }))
        this.name = 'LibraryLoadError'
    }
}

export function createZip(): JSZip {
    if (typeof JSZip !== 'function') throw new LibraryLoadError('JSZip')
    return new JSZip()
}

export function getSnapdom(): typeof snapdom {
    if (typeof snapdom !== 'function') throw new LibraryLoadError('SnapDOM')
    return snapdom
}
