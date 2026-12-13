import urlcatImport from 'urlcat'
import { EXPORT_OPERATION_BATCH, apiUrl, baseUrl } from './constants'
import { DOT_CHAT_ID_PREFIX, DotExportError, loadDotConversation } from './dot'
import { getChatIdFromUrl, getConversationFromSharePage, getDotIdFromUrl, isDotPage, isSharePage, isTemporaryChat } from './page'
import { loadShareConversation } from './share'
import { getTemporaryChatId } from './temporaryChat'
import { replayCanvases } from './utils/canvas'
import { blobToDataURL } from './utils/dom'
import { getCachedImage, setCachedImage } from './utils/imageCache'
import { memorize } from './utils/memorize'
import { getModelName } from './utils/model'
import type { CanvasLabels, CanvasToolMeta } from './utils/canvas'

// urlcat ships CommonJS with `exports.default`. Because this package is
// `"type": "module"`, vite 8 (rolldown) applies Node's interop and hands the
// default import the whole `module.exports` object, so unwrap either shape.
// Stay on urlcat 2.x. 3.x pulls in `qs` and bloats the bundle.
const urlcat: typeof urlcatImport = typeof urlcatImport === 'function'
    ? urlcatImport
    : (urlcatImport as unknown as { default: typeof urlcatImport }).default

interface ApiSession {
    accessToken: string
    authProvider: string
    expires: string
    user: {
        email: string
        groups: string[]
        // token's issued_at timestamp
        iat: number
        id: string
        // token's expiration timestamp
        idp: string
        image: string
        intercom_hash: string
        // whether the user has multi-factor authentication enabled
        mfa: boolean
        name: string
        picture: string
    }
}

export interface Citation {
    start_ix: number
    end_ix: number
    citation_format_type: 'tether_og' & (string & {})
    metadata?: {
        extra?: {
            cited_message_idx: number
            evidence_text: string
        }
        text: string
        title: string
        type: 'webpage' & (string & {})
        url: string
    }
}

export interface ContentReferenceSource {
    title?: string
    url?: string
    attribution?: string
    supporting_websites?: ContentReferenceSource[]
}

export interface ImageSearchResult {
    title?: string
    /** Page the image comes from */
    url?: string
    content_url?: string
}

export interface ContentReference {
    type: 'grouped_webpages' | 'sources_footnote' | 'nav_list' | 'alt_text' | 'webpage' | (string & {})
    /** The text that was matched in the content, e.g., "citeturn0search3" */
    matched_text?: string
    start_idx: number
    end_idx: number
    /** Pre-formatted markdown link, e.g., "([Title](url))" */
    alt?: string
    /** Array of actual reference items with URL and title */
    items?: ContentReferenceSource[]
    /** Sources shown in ChatGPT's end-of-answer source list */
    sources?: ContentReferenceSource[]
    fallback_items?: ContentReferenceSource[]
    safe_urls?: string[]
    refs?: string[]
    /** File name of an uploaded file, on `file` references */
    name?: string
    /** Image search results, wrapped in `image_result` on `image_group` references */
    images?: Array<ImageSearchResult & { image_result?: ImageSearchResult }>
    /** What a `client_defined_widget` reference draws in place of `matched_text` */
    data?: {
        widget_type?: 'code_block' | 'charts_widget_v2' | 'writing_block' | (string & {})
        content?: unknown
        /** Subject line of a `writing_block` email */
        subject?: string
    }
    // Legacy fields (may still be present in some responses)
    url?: string
    title?: string
    attribution?: string
}

interface CiteMetadata {
    citation_format: {
        name: 'tether_og' & (string & {})
    }
    metadata_list: Array<{
        title: string
        url: string
        text: string
    }>
}

export interface MessageAttachment {
    id: string
    name: string
    mime_type?: string
    size?: number
    /** Not from ChatGPT: where the export saved the file, see `src/utils/conversationFiles.ts` */
    export_path?: string
}

interface MessageMeta {
    aggregate_result?: {
        code: string
        final_expression_output?: string
        end_time: number
        jupyter_messages: unknown[]
        messages: Array<{
            image_url: string
            message_type: 'image'
            sender: 'server'
            time: number
            width: number
            height: number
        }>
        run_id: string
        start_time: number
        status: 'success' | 'error' & (string & {})
        update_time: number
    }
    args?: unknown
    /** `context_stuff` marks a tool message that holds the text of an uploaded file */
    command?: 'click' | 'search' | 'quote' | 'quote_lines' | 'scroll' | 'context_stuff' & (string & {})
    finish_details?: {
        // stop: string
        stop_tokens?: number[]
        type: 'stop' | 'interrupted' & (string & {})
    }
    is_complete?: boolean
    model_slug?: string
    parent_id?: string
    timestamp_?: 'absolute' & (string & {})
    citations?: Citation[]
    _cite_metadata?: CiteMetadata
    /** New-style content references for web search citations */
    content_references?: ContentReference[]
    /** Files the user uploaded with this message */
    attachments?: MessageAttachment[]
    /** Whether this message is hidden in the UI (e.g., internal system prompts) */
    is_visually_hidden_from_conversation?: boolean
    /** Whether this assistant message is a transient thinking preamble hidden from the final conversation */
    is_thinking_preamble_message?: boolean
    /** Duration of reasoning in seconds (from reasoning_recap messages) */
    finished_duration_sec?: number
    /** Reasoning activity title shown in the thinking panel */
    reasoning_title?: string
    /** Set on each run of a scheduled task. Runs follow each other with no user message in between. */
    automation_id?: string
    /** Canvas tool replies, see `src/utils/canvas.ts` */
    canvas?: CanvasToolMeta
    /** Set on the replies `replayCanvases` makes from Canvas tool replies */
    is_canvas_block?: boolean
    /** Interactive replies, whose `parts` hold widget markup only ChatGPT can render */
    model_dil_v2?: {
        /** ChatGPT's own Markdown version of the reply */
        fallbackMarkdown?: string
        appData?: {
            opGenui?: {
                /** What each widget loaded, keyed by widget id */
                componentResults?: Record<string, InteractiveComponentResult | null>
            }
        }
    }
}

export interface InteractiveComponentResult {
    /** Such as `AsyncImage`, `Link` or `Cite` */
    componentName?: string
    state?: {
        /** Images an `AsyncImage` found for its query */
        images?: Array<ImageSearchResult & { image_search_query?: string }>
    }
}

export type AuthorRole = 'system' | 'assistant' | 'user' | 'tool'

interface MultiModalInputImage {
    /**
     * hack: this come from the api in the form of `sediment://file_xxx`, or
     * `file-service://file-xxx` in older conversations, but we replace it
     * automatically in the api wrapper with a data uri
     */
    asset_pointer: string
    content_type: 'image_asset_pointer' & (string & {})
    fovea: number
    height: number
    size_bytes: number
    width: number
    metadata?: {
        dalle?: {
            gen_id: string
            prompt: string
            seed: number
            serialization_title: string
        }
    }
}

interface MultiModalInputAudio {
    content_type: 'audio_asset_pointer'
    audio_asset_pointer: string
    expiry_datetime: string
    format: string
    metadata: {
        start_timestamp: number
        end_timestamp: number
        pretokenized_vq: null
    }
    size_bytes: number
}

interface MultiModalAudioVideoAssetPointer {
    content_type: 'real_time_user_audio_video_asset_pointer'
    expiry_datetime: string
    frames_asset_pointers: unknown[]
    video_container_asset_pointer: null
    audio_asset_pointer: {
        expiry_datetime: string
        content_type: 'audio_asset_pointer'
        asset_pointer: string
        size_bytes: number
        format: string
        metadata: {
            start_timestamp: null
            end_timestamp: null
            pretokenized_vq: null
            interruptions: null
            original_audio_source: null
            transcription: null
            word_transcription: null
            start: number
            end: number
        }
    }
    audio_start_timestamp: number
}

interface MultiModalAudioTranscription {
    content_type: 'audio_transcription'
    decoding_id: null
    direction: 'in' | 'out'
    text: string
}

export interface ConversationNodeMessage {
    author: {
        role: AuthorRole
        name?: 'browser' | 'python' | 'file_search' | (string & {})
        metadata: unknown
    }
    content: {
        // chat response
        content_type: 'text'
        parts: string[]
    } | {
        // plugin response
        content_type: 'code'
        language: 'unknown' & (string & {})
        text: string
    } | {
        content_type: 'execution_output'
        text: string
    } | {
        content_type: 'user_editable_context'
        user_profile: string
        user_instructions: string
    } | {
        content_type: 'tether_quote'
        domain?: string
        text: string
        title: string
        url?: string
    } | {
        content_type: 'tether_browsing_code'
        // unknown
    } | {
        content_type: 'tether_browsing_display'
        result: string
        summary?: string
    } | {
        // multi-modal input
        content_type: 'multimodal_text'
        parts: Array<MultiModalAudioVideoAssetPointer | MultiModalAudioTranscription | MultiModalInputImage | MultiModalInputAudio | string>
    } | {
        content_type: 'model_editable_context'
        model_set_context: string
    } | {
        // Thinking/reasoning content from thinking models (hidden in UI)
        content_type: 'thoughts'
        thoughts: Array<{
            summary: string
            content: string
            chunks: string[]
            finished: boolean
        }>
    } | {
        // Reasoning recap showing "Thought for Xs" (hidden in UI)
        content_type: 'reasoning_recap'
        content: string
    }
    create_time?: number
    update_time?: number
    // end_turn: boolean
    id: string
    metadata?: MessageMeta
    /** Missing in the official data export. */
    recipient?: 'all' | 'browser' | 'python' | 'dalle.text2im' & (string & {}) | null
    channel?: string | null
    status: string
    end_turn?: boolean
    weight: number
}

export interface ThinkingContent {
    thoughts: Array<{ summary: string, content: string }>
    activities?: string[]
    durationSeconds?: number
}

export interface ConversationNode {
    children: string[]
    id: string
    message?: ConversationNodeMessage
    parent?: string
    thinking?: ThinkingContent
}

export interface ApiConversation {
    create_time: number
    conversation_id?: string
    current_node: string
    mapping: {
        [key: string]: ConversationNode
    }
    moderation_results: unknown[]
    title: string
    is_archived: boolean
    update_time: number
    safe_urls?: string[]
    /** The messaging room that serves a Dot conversation's attachments. */
    dot_room_id?: string
}

export type ApiConversationWithId = ApiConversation & {
    id: string
}

export interface ApiConversationItem {
    id: string
    title: string
    /** ISO 8601 string from the list endpoint (e.g. "2025-07-10T14:53:58.103234Z") */
    create_time: number | string
    /** ISO 8601 string from the list endpoint */
    update_time?: number | string
    /** True when the user has starred/pinned this conversation */
    is_starred?: boolean | null
    /** True for temporary chats that are not saved to history */
    is_temporary_chat?: boolean
    /** Non-null when the conversation belongs to a custom GPT or project */
    gizmo_id?: string | null
    /** How the conversation was initiated, e.g. "apple" for Siri/iOS, null for web/app */
    conversation_origin?: string | null
    /** ISO 8601 timestamp if the conversation is pinned, null otherwise */
    pinned_time?: string | null
    /** True when this conversation is archived */
    is_archived?: boolean
    /** True when memory is disabled for this conversation */
    is_do_not_remember?: boolean | null
}

interface ApiConversations {
    items: ApiConversationItem[]
    total: number | null
}

export interface ConversationListPage {
    items: ApiConversationItem[]
    hasMore: boolean
}

export interface ProjectConversationList {
    id: string
    cursor: string | null
    seenCursors: Set<string>
}

export interface HiddenProjectScan {
    pending: ProjectConversationList[]
    loadedIds: Set<string>
}

export const PROJECT_CONVERSATION_PAGE_SIZE = 50

/// "Gizmos" are what OpenAI calls "projects" or other GPTs in the UI
export interface ApiGizmo {
    // weird nesting but ok
    gizmo: { gizmo: ApiProjectInfo }
    conversations: { itmes: ApiConversationItem[] }
}

export interface ApiProjectInfo {
    id: string
    organization_id: string
    display: { name: string, description: string }
    // todo: support exporting project context
}

interface ApiAccountsCheckAccountDetail {
    account_user_role: 'account-owner' | string
    account_user_id: string | null
    processor: Record<string, boolean>
    account_id: string | null
    organization_id?: string | null
    is_most_recent_expired_subscription_gratis: boolean
    has_previously_paid_subscription: boolean
    name?: string | null
    profile_picture_id?: string | null
    profile_picture_url?: string | null
    structure: 'workspace' | 'personal'
    plan_type: 'team' | 'free'
    is_deactivated: boolean
    promo_data: Record<string, unknown>
}

interface ApiAccountsCheckEntitlement {
    subscription_id?: string | null
    has_active_subscription?: boolean
    subscription_plan?: 'chatgptteamplan' | 'chatgptplusplan'
    expires_at?: string | null
    billing_period?: 'monthly' | string | null
}

interface ApiAccountsCheckAccount {
    account: ApiAccountsCheckAccountDetail
    features: string[]
    entitlement: ApiAccountsCheckEntitlement
    last_active_subscription?: Record<string, unknown> | null
    is_eligible_for_yearly_plus_subscription: boolean
}

interface ApiAccountsCheck {
    accounts: {
        [key: string]: ApiAccountsCheckAccount
    }
    account_ordering: string[]
}

type ApiFileDownload = {
    status: 'success'
    /** signed download url */
    download_url: string
    metadata: {} | null
    file_name: string | null
    file_size_bytes: number | null
    mimedata: string | null
    mime_type: string | null
    /** iso8601 datetime string */
    creation_time: string | null
} | {
    status: 'error'
    error_code: string
    error_message: string | null
}

// eslint-disable-next-line no-restricted-syntax
const enum ChatGPTCookie {
    AgeVerification = 'oai-av-seen',
    AllowNonessential = 'oai-allow-ne',
    DeviceId = 'oai-did',
    DomainMigrationSourceCompleted = 'oai-dm-src-c-240329',
    DomainMigrationTargetCompleted = 'oai-dm-tgt-c-240329',
    HasClickedOnTryItFirstLink = 'oai-tif-20240402',
    HasLoggedInBefore = 'oai-hlib',
    HideLoggedOutBanner = 'hide-logged-out-banner',
    IntercomDeviceIdDev = 'intercom-device-id-izw1u7l7',
    IntercomDeviceIdProd = 'intercom-device-id-dgkjq2bp',
    IpOverride = 'oai-ip-country',
    IsEmployee = '_oaiauth',
    IsPaidUser = '_puid',
    LastLocation = 'oai-ll',
    SegmentUserId = 'ajs_user_id',
    SegmentUserTraits = 'ajs_user_traits',
    ShowPaymentModal = 'ui-show-payment-modal',
    TempEnableUnauthedCompliance = 'temp-oai-compliance',
    Workspace = '_account',
}

const sessionApi = urlcat(baseUrl, '/api/auth/session')
const conversationApi = (id: string) => urlcat(apiUrl, '/conversation/:id', { id })
const shareConversationApi = (id: string) => urlcat(apiUrl, '/share/:id', { id })
const conversationsApi = (offset: number, limit: number) => urlcat(apiUrl, '/conversations', { offset, limit })
const fileDownloadApi = (id: string) => urlcat(apiUrl, '/files/download/:id', { id, post_id: '', inline: false })
const interpreterDownloadApi = (id: string, messageId: string, path: string) => urlcat(apiUrl, '/conversation/:id/interpreter/download', { id, message_id: messageId, sandbox_path: path })
const projectsApi = (cursor: number | null) => urlcat(apiUrl, '/gizmos/snorlax/sidebar', { conversations_per_gizmo: 0, cursor })
const projectConversationsApi = (gizmo: string, cursor: string | number, limit: number) => urlcat(apiUrl, '/gizmos/:gizmo/conversations', { gizmo, cursor, limit })
const accountsCheckApi = urlcat(apiUrl, '/accounts/check/v4-2023-04-27')

export async function getCurrentChatId(): Promise<string> {
    if (isDotPage()) {
        const dotId = getDotIdFromUrl()
        if (!dotId) throw new DotExportError('Please start a conversation first')
        return `${DOT_CHAT_ID_PREFIX}${dotId}`
    }

    if (isSharePage()) {
        const shareId = getChatIdFromUrl()
        if (!shareId) throw new Error('No share id found.')
        return `__share__${shareId}`
    }

    // A temporary chat is absent from the history list and never puts its id in
    // the URL, so without this the lookup below would fall through to the most
    // recent conversation and export the wrong chat. Guarded by
    // `checkIfTemporaryChatIsExportable` at every export entry point.
    if (isTemporaryChat()) {
        const temporaryChatId = getTemporaryChatId()
        if (!temporaryChatId) throw new Error('No temporary chat id found.')
        return temporaryChatId
    }

    const chatId = getChatIdFromUrl()
    if (chatId) return chatId

    const conversations = await fetchConversations()
    if (conversations && conversations.items.length > 0) {
        return conversations.items[0].id
    }

    throw new Error('No chat id found.')
}

/**
 * Image asset pointers. Conversations from before ChatGPT moved to sediment
 * (early 2026) still carry `file-service://`.
 */
const ImagePointerRegex = /^(?:sediment|file-service):\/\/(.+)$/

/**
 * Files that code interpreter wrote. Replies link them as
 * `sandbox:/mnt/data/<name>`. ChatGPT copies them to file storage, so they
 * stay downloadable after the sandbox is gone.
 */
const SandboxLinkRegex = /^sandbox:(\/mnt\/data\/.+)$/

export interface DownloadedFile {
    blob: Blob
    /** The name ChatGPT stored, which generated files often lack */
    fileName: string | null
    /** The `file_...` id in file storage, the same for every link to one file */
    fileId: string | null
    contentType: string | null
}

/**
 * Downloads a file through one of the endpoints that return a signed
 * `download_url`. Throws when the file is gone or the download fails.
 *
 * A wrong sandbox path fails with `ace_pod_expired` or a 500, so neither
 * proves that the file expired.
 */
async function downloadApiFile(url: string): Promise<DownloadedFile> {
    const details = await fetchApi<ApiFileDownload>(url)
    if (details.status === 'error') {
        throw new Error(details.error_message || details.error_code)
    }

    return downloadFileContents(details.download_url, details.file_name)
}

async function downloadFileContents(url: string, fileName: string | null, fileId: string | null = null): Promise<DownloadedFile> {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Download failed with status ${response.status}`)

    if (!fileId) {
        try {
            fileId = new URL(url, baseUrl).searchParams.get('id')
        }
        catch {}
    }

    return {
        blob: await response.blob(),
        fileName,
        fileId,
        contentType: response.headers.get('content-type'),
    }
}

/** Downloads a file the user uploaded, by the id in `metadata.attachments` */
export async function fetchAttachmentFile(fileId: string, dotRoomId?: string): Promise<DownloadedFile> {
    if (!dotRoomId) return downloadApiFile(fileDownloadApi(fileId))

    const url = urlcat(apiUrl, '/messaging/rooms/:roomId/files/:fileId', { roomId: dotRoomId, fileId })
    const file = await fetchApi<{ download_url: string, name: string, file_id: string }>(url)
    if (!file.download_url) throw new Error('The Dot attachment has no download URL.')
    return downloadFileContents(file.download_url, file.name, file.file_id)
}

/**
 * Downloads a file a reply links as `sandbox:/mnt/data/<name>`. The same
 * path can hold another file in a later reply, so the reply's id is needed.
 */
export function fetchSandboxFile(conversationId: string, messageId: string, link: string): Promise<DownloadedFile> {
    const path = SandboxLinkRegex.exec(link)?.[1]
    if (!path) return Promise.reject(new Error(`Not a sandbox link: ${link}`))
    return downloadApiFile(interpreterDownloadApi(conversationId, messageId, decodeLinkPath(path)))
}

/** Replies usually percent-encode spaces and other characters in the path */
function decodeLinkPath(path: string): string {
    try {
        return decodeURIComponent(path)
    }
    catch {
        return path
    }
}

export function isSandboxLink(src: string): boolean {
    return SandboxLinkRegex.test(src)
}

function getConversationId(conversation: ApiConversation): string | undefined {
    return (conversation as Partial<ApiConversationWithId>).id ?? conversation.conversation_id
}

async function fetchImage(src: string, conversationId: string | undefined, messageId: string | undefined, dotRoomId?: string) {
    const pointer = ImagePointerRegex.exec(src)?.[1]
    const isSandbox = isSandboxLink(src)
    if (!pointer && !isSandbox) return null
    if (isSandbox && (!conversationId || !messageId)) return null

    const cacheKey = isSandbox
        ? `${conversationId}/${messageId}/${src}`
        : dotRoomId ? `${dotRoomId}/${src}` : src
    const cached = await getCachedImage(cacheKey)
    if (cached) return cached

    let file: DownloadedFile
    try {
        file = pointer
            ? await fetchAttachmentFile(pointer, dotRoomId)
            : await fetchSandboxFile(conversationId!, messageId!, src)
    }
    catch (error) {
        console.error('Failed to fetch image asset', error)
        return null
    }

    const mimeType = await sniffImageType(file.blob) ?? file.contentType ?? 'application/octet-stream'
    const base64 = await blobToDataURL(file.blob)
    const dataUrl = base64.replace(/^data:.*?;/, `data:${mimeType};`)
    await setCachedImage(cacheKey, dataUrl)
    return dataUrl
}

const ImageSignatures: Array<[mimeType: string, signature: Array<number | null>]> = [
    ['image/png', [0x89, 0x50, 0x4E, 0x47]],
    ['image/jpeg', [0xFF, 0xD8, 0xFF]],
    ['image/gif', [0x47, 0x49, 0x46, 0x38]],
    // RIFF....WEBP
    ['image/webp', [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50]],
]

/**
 * Some downloads, older uploads in particular, come back as
 * `application/octet-stream`. Read the type from the file itself so the
 * data uri, and the file name in a zip, say what the image is.
 */
async function sniffImageType(blob: Blob): Promise<string | null> {
    const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
    const match = ImageSignatures.find(([, signature]) => signature.every((byte, i) => byte === null || bytes[i] === byte))
    return match?.[0] ?? null
}

/**
 * Returns a copy of the conversation with image asset pointers
 * replaced by data uris. The input is left untouched so a raw conversation
 * can be cached and reused for exports that want the original pointers.
 */
export async function withImageAssets<T extends ApiConversation>(conversation: T): Promise<T> {
    const copy = structuredClone(conversation)
    await replaceImageAssets(copy)
    return copy
}

/**
 * Image sources a conversation carries: uploaded and generated images in
 * multimodal parts, images from code execution output, and images that a
 * reply's Markdown shows from the code interpreter sandbox.
 */
export interface ImageSource {
    src: string
    /** For a `sandbox:` link, the reply that links it */
    messageId?: string
    replace: (src: string) => void
}

/**
 * `![alt](url)` or `![alt](url "title")`, where url is a sandbox file, or
 * the data uri that replaced one. Like Markdown, the url can hold balanced
 * parentheses, as in `report (1).png`.
 */
const MarkdownImageRegex = /!\[[^\]\n]*\]\((sandbox:\/mnt\/data\/(?:[^()\s]|\([^()\s]*\))+|data:image\/[\w.+-]+;base64,[\w+/=]+)(?:\s+"[^"\n]*")?\)/g

function replaceMarkdownImageUrl(text: string, url: string, newUrl: string): string {
    return text.replace(MarkdownImageRegex, (match, matchedUrl: string) => {
        if (matchedUrl !== url) return match
        // The alt text cannot hold `](`, so the url starts right after it
        const start = match.indexOf('](') + 2
        return match.slice(0, start) + newUrl + match.slice(start + url.length)
    })
}

/** Only replies link sandbox files. A prompt can quote such a link as text. */
function collectMarkdownImages(message: ConversationNodeMessage, parts: unknown[]): ImageSource[] {
    if (message.author.role !== 'assistant') return []
    return parts.flatMap((part, index): ImageSource[] => {
        if (typeof part !== 'string') return []
        return Array.from(part.matchAll(MarkdownImageRegex), ([, url]) => ({
            src: url,
            messageId: isSandboxLink(url) ? message.id : undefined,
            replace: (src) => { parts[index] = replaceMarkdownImageUrl(parts[index] as string, url, src) },
        }))
    })
}

function collectImageSources(conversation: ApiConversation): ImageSource[] {
    const isImagePart = (part: any): part is MultiModalInputImage => {
        return typeof part === 'object'
            && part !== null
            && part.content_type === 'image_asset_pointer'
            && typeof part.asset_pointer === 'string'
    }

    return Object.values(conversation.mapping).flatMap((node): ImageSource[] => {
        const message = node.message
        if (!message) return []

        if (message.content.content_type === 'text') {
            const parts = Array.isArray(message.content.parts) ? message.content.parts : []
            return collectMarkdownImages(message, parts)
        }

        if (message.content.content_type === 'multimodal_text') {
            const parts = Array.isArray(message.content.parts) ? message.content.parts : []
            const imageParts = parts.filter(isImagePart).map((part): ImageSource => ({
                src: part.asset_pointer,
                replace: (src) => { part.asset_pointer = src },
            }))
            return [...imageParts, ...collectMarkdownImages(message, parts)]
        }

        if (message.content.content_type === 'execution_output') {
            const messages = message.metadata?.aggregate_result?.messages ?? []
            return messages
                .filter(msg => msg.message_type === 'image')
                .map(msg => ({
                    src: msg.image_url,
                    replace: (src) => { msg.image_url = src },
                }))
        }

        return []
    })
}

const IMAGE_SOURCE_CONCURRENCY = 4

/**
 * Runs `task` on every item, a few at a time
 */
export async function runConcurrently<T>(items: T[], concurrency: number, task: (item: T) => Promise<void>): Promise<void> {
    let nextIndex = 0
    const worker = async () => {
        while (nextIndex < items.length) {
            await task(items[nextIndex++])
        }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker))
}

/**
 * Replaces every image source in place with what `resolve` returns for it.
 * A source is kept when `resolve` returns null or throws.
 */
export async function replaceImageSources(
    conversation: ApiConversation,
    resolve: (src: string, source: ImageSource) => Promise<string | null>,
): Promise<void> {
    // A sandbox path can hold another file in a later reply
    const keyOf = (image: ImageSource) => image.messageId ? `${image.messageId}\n${image.src}` : image.src
    const imagesByKey = new Map<string, ImageSource[]>()
    for (const image of collectImageSources(conversation)) {
        const images = imagesByKey.get(keyOf(image))
        if (images) images.push(image)
        else imagesByKey.set(keyOf(image), [image])
    }

    await runConcurrently(Array.from(imagesByKey.values()), IMAGE_SOURCE_CONCURRENCY, async (images) => {
        try {
            const newSrc = await resolve(images[0].src, images[0])
            if (newSrc) images.forEach(image => image.replace(newSrc))
        }
        catch (error) {
            console.error('Failed to fetch image asset', error)
        }
    })
}

/** avoid errors in parsing multimodal parts we don't understand */
function replaceImageAssets(conversation: ApiConversation): Promise<void> {
    const conversationId = getConversationId(conversation)
    return replaceImageSources(conversation, (src, { messageId }) => fetchImage(src, conversationId, messageId, conversation.dot_room_id))
}

export async function fetchConversation(chatId: string): Promise<ApiConversationWithId> {
    if (chatId.startsWith(DOT_CHAT_ID_PREFIX)) {
        return loadDotConversation(chatId.slice(DOT_CHAT_ID_PREFIX.length), path => fetchApi(`${apiUrl}${path}`))
    }

    if (chatId.startsWith('__share__')) {
        const id = chatId.replace('__share__', '')
        const shareConversation = await loadShareConversation(
            getConversationFromSharePage(),
            () => fetchApi<ApiConversation>(shareConversationApi(id)),
        )

        return {
            id,
            ...shareConversation,
        }
    }

    const url = conversationApi(chatId)
    const conversation = await fetchApi<ApiConversation>(url)

    return {
        id: chatId,
        ...conversation,
    }
}

export async function fetchProjects(signal?: AbortSignal): Promise<ApiProjectInfo[]> {
    let cursor: number | null = null
    const seen = new Set<number>()
    const projects = new Map<string, ApiProjectInfo>()
    while (true) {
        const url = projectsApi(cursor)
        signal?.throwIfAborted()
        const { items, cursor: nextCursor = null } = await fetchApi<{ cursor: number | null, items: ApiGizmo[] }>(url, { signal })
        signal?.throwIfAborted()
        cursor = nextCursor
        for (const { gizmo: { gizmo } } of items) projects.set(gizmo.id, gizmo)
        if (nextCursor === null) break
        if (seen.has(nextCursor)) throw new Error('Repeated project list cursor')
        seen.add(nextCursor)
    }

    return [...projects.values()]
}

function validateConversationItems(items: unknown) {
    if (!Array.isArray(items) || items.some(item => !item || typeof item.id !== 'string' || !item.id)) {
        throw new Error('Invalid conversation list items')
    }
}

function fetchConversations(offset = 0, limit = 20, signal?: AbortSignal): Promise<ApiConversations> {
    return fetchApi(conversationsApi(offset, limit), { signal })
}

export async function fetchConversationsPage(offset: number, limit: number, signal?: AbortSignal): Promise<ConversationListPage> {
    const page = await fetchConversations(offset, limit, signal)
    signal?.throwIfAborted()
    validateConversationItems(page?.items)
    if (page.total !== null && (!Number.isSafeInteger(page.total) || page.total < 0)) {
        throw new Error('Invalid conversation list total')
    }
    // The API adds one to the end of this page when another page exists.
    const hasMore = page.items.length > 0 && page.total !== null && page.total > offset + page.items.length
    return { items: page.items, hasMore }
}

async function fetchProjectConversationsPage(project: string, cursor: string | null, limit: number, signal?: AbortSignal) {
    const url = projectConversationsApi(project, cursor ?? 0, Math.min(limit, PROJECT_CONVERSATION_PAGE_SIZE))
    const page = await fetchApi<{ items: ApiConversationItem[], cursor?: string | null }>(url, { signal })
    signal?.throwIfAborted()
    validateConversationItems(page?.items)
    if (page.cursor != null && typeof page.cursor !== 'string') throw new Error('Invalid project conversation cursor')
    return { items: page.items, cursor: page.items.length > 0 ? page.cursor ?? null : null }
}

function newConversations(items: ApiConversationItem[], loadedIds: Set<string>, limit = Infinity) {
    const batch: ApiConversationItem[] = []
    for (const item of items) {
        if (loadedIds.has(item.id)) continue
        if (batch.length === limit) return { items: batch, truncated: true }
        loadedIds.add(item.id)
        batch.push(item)
    }
    return { items: batch, truncated: false }
}

function advanceProjectCursor(project: ProjectConversationList, cursor: string | null): Error | undefined {
    if (cursor !== null && project.seenCursors.has(cursor)) {
        project.cursor = null
        return new Error('Repeated project conversation cursor')
    }
    project.cursor = cursor
    if (cursor !== null) project.seenCursors.add(cursor)
    return undefined
}

export async function fetchConversationListPage(
    project: ProjectConversationList | null,
    loadedIds: Set<string>,
    limit: number,
    signal?: AbortSignal,
): Promise<ConversationListPage & { error?: Error }> {
    if (project === null) {
        // A full page can get past overlapping rows even when the initial budget has one slot left.
        const page = await fetchConversationsPage(loadedIds.size, EXPORT_OPERATION_BATCH, signal)
        const { items, truncated } = newConversations(page.items, loadedIds, limit)
        if (page.hasMore && items.length === 0) {
            return { items, hasMore: true, error: new Error('Conversation list did not advance') }
        }
        return { items, hasMore: page.hasMore || truncated }
    }

    const page = await fetchProjectConversationsPage(project.id, project.cursor, limit, signal)
    const { items } = newConversations(page.items, loadedIds)
    const error = advanceProjectCursor(project, page.cursor)
    return { items, hasMore: project.cursor !== null, error }
}

/**
 * Projects with conversations absent from the loaded main list may be pinned.
 * Scan their pages in order and keep unfinished project cursors for Load More.
 * A fetched page stays intact so no rows are skipped when resuming a cursor.
 */
export async function fetchHiddenProjectConversations(
    scan: HiddenProjectScan,
    mainIds: ReadonlySet<string>,
    maxConversations: number,
    onBatch: (batch: ApiConversationItem[]) => void,
    signal: AbortSignal,
): Promise<void> {
    let loaded = 0
    while (loaded < maxConversations && scan.pending.length > 0) {
        const project = scan.pending[0]
        const page = await fetchProjectConversationsPage(project.id, project.cursor, PROJECT_CONVERSATION_PAGE_SIZE, signal)
        const missing = page.items.filter(({ id }) => !mainIds.has(id))
        // A first page already present in the main list is enough to skip this project.
        if (project.cursor === null && missing.length === 0) {
            scan.pending.shift()
            continue
        }

        const { items } = newConversations(missing, scan.loadedIds)
        if (items.length > 0) {
            loaded += items.length
            onBatch(items)
        }
        const error = advanceProjectCursor(project, page.cursor)
        if (project.cursor === null) scan.pending.shift()
        if (error) throw error
    }
}

export async function archiveConversation(chatId: string, signal?: AbortSignal): Promise<boolean> {
    const url = conversationApi(chatId)
    const { success } = await fetchApi<{ success: boolean }>(url, {
        method: 'PATCH',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_archived: true }),
    })
    return success
}

export async function deleteConversation(chatId: string, signal?: AbortSignal): Promise<boolean> {
    const url = conversationApi(chatId)
    const { success } = await fetchApi<{ success: boolean }>(url, {
        method: 'PATCH',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_visible: false }),
    })
    return success
}

/**
 * Thrown when the API responds with 429 Too Many Requests.
 * Carries the wait time from the `Retry-After` header (or a safe default).
 */
export class RateLimitError extends Error {
    /** Milliseconds to wait before retrying */
    readonly retryAfterMs: number
    /** Whether `retryAfterMs` came from `Retry-After` rather than the fallback */
    readonly retryAfterFromServer: boolean
    constructor(retryAfterHeader: string | null) {
        super('Too Many Requests (429)')
        this.name = 'RateLimitError'
        const header = retryAfterHeader?.trim() ?? ''
        const wait = /^\d+$/.test(header)
            ? Number(header) * 1000
            : /^[a-z]{3}, /i.test(header) ? Date.parse(header) - Date.now() : Number.NaN
        this.retryAfterFromServer = Number.isFinite(wait) && wait > 0
        // Default to 30 s if the header is missing, expired or unparseable
        this.retryAfterMs = this.retryAfterFromServer ? wait : 30_000
    }
}

/** Header names ChatGPT might use for rate-limit signalling */
const RATE_LIMIT_HEADERS = [
    'retry-after',
    'x-ratelimit-limit-requests',
    'x-ratelimit-remaining-requests',
    'x-ratelimit-reset-requests',
    'x-ratelimit-limit-tokens',
    'x-ratelimit-remaining-tokens',
    'x-ratelimit-reset-tokens',
]

function logRateLimitHeaders(response: Response) {
    const found: Record<string, string> = {}
    for (const h of RATE_LIMIT_HEADERS) {
        const val = response.headers.get(h)
        if (val != null) found[h] = val
    }
    if (Object.keys(found).length > 0) {
        // oxlint-disable-next-line no-console
        console.info('[Exporter] Rate-limit headers:', found)
    }
}

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
    const accessToken = await getAccessToken()
    const accountId = await getTeamAccountId()
    options?.signal?.throwIfAborted()

    const response = await fetch(url, {
        ...options,
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'X-Authorization': `Bearer ${accessToken}`,
            ...(accountId ? { 'Chatgpt-Account-Id': accountId } : {}),
            ...options?.headers,
        },
    })

    logRateLimitHeaders(response)

    if (!response.ok) {
        if (response.status === 429) {
            throw new RateLimitError(response.headers.get('Retry-After'))
        }
        throw new Error(response.statusText)
    }
    return response.json()
}

/**
 * Lightweight probe: fetch exactly 1 conversation to check whether the API
 * is currently accepting requests. Returns a status object that the UI can
 * display before the user starts a large export.
 */
export async function probeApi(): Promise<{
    ok: boolean
    retryAfterMs?: number
    rateLimitHeaders: Record<string, string>
}> {
    const accessToken = await getAccessToken()
    const accountId = await getTeamAccountId()
    const url = conversationsApi(0, 1)

    const response = await fetch(url, {
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'X-Authorization': `Bearer ${accessToken}`,
            ...(accountId ? { 'Chatgpt-Account-Id': accountId } : {}),
        },
    })

    const rateLimitHeaders: Record<string, string> = {}
    for (const h of RATE_LIMIT_HEADERS) {
        const val = response.headers.get(h)
        if (val != null) rateLimitHeaders[h] = val
    }

    if (!response.ok) {
        if (response.status === 429) {
            const error = new RateLimitError(response.headers.get('Retry-After'))
            const retryAfterMs = error.retryAfterFromServer ? error.retryAfterMs : undefined
            return { ok: false, retryAfterMs, rateLimitHeaders }
        }
        return { ok: false, rateLimitHeaders }
    }

    return { ok: true, rateLimitHeaders }
}

async function _fetchSession(): Promise<ApiSession> {
    const response = await fetch(sessionApi)
    if (!response.ok) {
        throw new Error(response.statusText)
    }
    return response.json()
}

const fetchSession = memorize(_fetchSession)

async function getAccessToken(): Promise<string> {
    const session = await fetchSession()
    return session.accessToken
}

async function _fetchAccountsCheck(): Promise<ApiAccountsCheck> {
    const accessToken = await getAccessToken()

    const response = await fetch(accountsCheckApi, {
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'X-Authorization': `Bearer ${accessToken}`,
        },
    })
    if (!response.ok) {
        throw new Error(response.statusText)
    }
    return response.json()
}

const fetchAccountsCheck = memorize(_fetchAccountsCheck)

const getCookie = (key: string) => document.cookie.match(`(^|;)\\s*${key}\\s*=\\s*([^;]+)`)?.pop() || ''

export async function getTeamAccountId(): Promise<string | null> {
    const accountsCheck = await fetchAccountsCheck()
    const workspaceId = getCookie(ChatGPTCookie.Workspace)
    if (workspaceId) {
        const account = accountsCheck.accounts[workspaceId]
        if (account) {
            return account.account.account_id
        }
    }

    return null
}

export interface ConversationResult {
    id: string
    title: string
    modelSlug: string
    model: string
    createTime: number
    updateTime: number
    conversationNodes: ConversationNode[]
    projectName?: string
    projectId?: string
}

/**
 * Files uploaded with a message. Their content lives in hidden tool
 * messages, which exports skip. Images are left out, they already show as
 * image parts of the message.
 */
export function getFileAttachments(message: ConversationNodeMessage): MessageAttachment[] {
    return (message.metadata?.attachments ?? [])
        .filter(attachment => attachment.name && !attachment.mime_type?.startsWith('image/'))
}

export function getFileAttachmentNames(message: ConversationNodeMessage): string[] {
    return getFileAttachments(message).map(attachment => attachment.name)
}

export function shouldSkipMessageInExport(message?: ConversationNodeMessage): boolean {
    if (!message || !message.content) return true

    // ChatGPT is talking to tool
    if (message.recipient != null && message.recipient !== 'all') return true

    // Skip "thinking" content (hidden reasoning steps from thinking models)
    if (message.content.content_type === 'thoughts') return true
    if (message.content.content_type === 'reasoning_recap') return true

    // Skip messages marked as visually hidden (e.g., internal system prompts)
    if (message.metadata?.is_visually_hidden_from_conversation) return true

    // Skip transient assistant preambles shown while a thinking response is being prepared.
    if (message.metadata?.is_thinking_preamble_message) return true

    // Skip empty replies, such as the answer after an image generation.
    if (
        message.author.role === 'assistant'
        && message.content.content_type === 'text'
        && !message.content.parts.join('').trim()
    ) return true

    // Skip tool's intermediate message.
    if (message.author.role === 'tool') {
        if (message.author.name === 'file_search') return true
        // The text ChatGPT read from an uploaded file, for the model only. A
        // PDF also comes with an image of each page, which would otherwise
        // pass the image check below.
        if (message.metadata?.command === 'context_stuff') return true

        const hasExecutionImages = message.content.content_type === 'execution_output'
            && !!message.metadata?.aggregate_result?.messages?.some(msg => msg.message_type === 'image')

        const hasMultimodalImage = message.content.content_type === 'multimodal_text'
            && message.content.parts.some((part) => {
                return typeof part !== 'string'
                    && part.content_type === 'image_asset_pointer'
            })

        if (!hasExecutionImages && !hasMultimodalImage) {
            return true
        }
    }

    return false
}

export interface ProcessConversationOptions {
    enableThinking?: boolean
    /** Show each Canvas version where it appeared, labeled in the export's language. The JSON exports leave it out and keep the raw messages. */
    canvasLabels?: CanvasLabels
}

export function processConversation(conversation: ApiConversationWithId, options?: ProcessConversationOptions): ConversationResult {
    const title = conversation.title || 'ChatGPT Conversation'
    const createTime = conversation.create_time
    const updateTime = conversation.update_time
    const startNodeId = conversation.current_node
        || Object.values(conversation.mapping).find(node => !node.children || node.children.length === 0)?.id
    if (!startNodeId) throw new Error('Failed to find start node.')

    const flagged = flagOfficialExportPreambles(conversation.mapping, startNodeId)
    const mapping = options?.canvasLabels ? replayCanvases(flagged, startNodeId, options.canvasLabels) : flagged
    const conversationNodes = extractConversationResult(mapping, startNodeId)
    const { model, modelSlug } = extractModel(mapping, conversationNodes)
    const mergedConversationNodes = mergeContinuationNodes(conversationNodes)

    if (options?.enableThinking) {
        attachThinkingToNodes(mapping, mergedConversationNodes, startNodeId)
    }

    return {
        id: conversation.id,
        title,
        model,
        modelSlug,
        createTime,
        updateTime,
        conversationNodes: mergedConversationNodes,
    }
}

/**
 * The official data export (`conversations-*.json`) leaves out tool and
 * system messages, and drops `recipient`, `channel` and
 * `is_thinking_preamble_message`. The preambles themselves stay. Flag them
 * again so they are hidden and moved into the thinking block like in API
 * conversations. A reply followed by a thinking step is a preamble.
 *
 * Progress notes before a tool call are missed, since the tool call is gone.
 * Flagging every reply but the last in a turn would catch them, but it would
 * also hide the runs of a scheduled task, which follow each other the same way.
 *
 * Returns the mapping unchanged when nothing needs a flag. Flagged nodes are
 * copies, the raw mapping is left intact.
 */
function flagOfficialExportPreambles(mapping: Record<string, ConversationNode>, startNodeId: string): Record<string, ConversationNode> {
    let result = mapping
    let childMessage: ConversationNodeMessage | undefined
    let currentNodeId: string | undefined = startNodeId

    while (currentNodeId) {
        const node: ConversationNode | undefined = mapping[currentNodeId]
        if (!node) break

        const { message } = node
        const childType = childMessage?.content.content_type
        if (
            message
            && message.recipient == null
            && message.author.role === 'assistant'
            && message.content.content_type === 'text'
            && (childType === 'thoughts' || childType === 'reasoning_recap')
        ) {
            if (result === mapping) result = { ...mapping }
            result[currentNodeId] = {
                ...node,
                message: { ...message, metadata: { ...message.metadata, is_thinking_preamble_message: true } },
            }
        }

        childMessage = message
        currentNodeId = node.parent
    }

    return result
}

function extractModel(conversationMapping: Record<string, ConversationNode>, conversationNodes: ConversationNode[]) {
    // Prefer the latest reply on the current branch, the model can change mid-conversation.
    const node = conversationNodes.findLast(node => node.message?.metadata?.model_slug)
        ?? Object.values(conversationMapping).find(node => node.message?.metadata?.model_slug)
    const modelSlug = node?.message?.metadata?.model_slug ?? ''

    return {
        model: getModelName(modelSlug),
        modelSlug,
    }
}

function extractConversationResult(conversationMapping: Record<string, ConversationNode>, startNodeId: string): ConversationNode[] {
    const result: ConversationNode[] = []
    let currentNodeId: string | undefined = startNodeId

    while (currentNodeId) {
        const node: ConversationNode = conversationMapping[currentNodeId]
        if (!node) {
            break // Node not found
        }

        if (node.parent === undefined) {
            break // Stop at root message.
        }

        if (
            // Skip system messages
            node.message?.author.role !== 'system'
            // Skip model memory context
            && node.message?.content.content_type !== 'model_editable_context'
            // Skip user custom instructions
            && node.message?.content.content_type !== 'user_editable_context'
            // Skip hidden/tool-only messages that should not appear in exported output
            && !shouldSkipMessageInExport(node.message)
        ) {
            result.unshift(copyNode(node))
        }

        currentNodeId = node.parent
    }

    return result
}

/**
 * Merge continuation nodes generated by official continuation
 * to improve the readability of the conversation. (#146)
 */
/**
 * Copy the parts of a node that `mergeContinuationNodes` and
 * `attachThinkingToNodes` write to, so processing leaves the raw mapping
 * intact. The same raw conversation can be exported more than once.
 */
function copyNode(node: ConversationNode): ConversationNode {
    const { message } = node
    if (!message) return { ...node }

    const content = message.content.content_type === 'text'
        ? { ...message.content, parts: getInteractiveFallbackParts(message) ?? [...message.content.parts] }
        : message.content

    return {
        ...node,
        message: {
            ...message,
            content,
            metadata: message.metadata && { ...message.metadata },
        },
    }
}

/**
 * Interactive replies keep a JSX-like widget markup in `parts`, such as
 * `<box>` and `DIL.useState(...)`. Export the Markdown version ChatGPT
 * stores next to it instead.
 */
function getInteractiveFallbackParts(message: ConversationNodeMessage): string[] | null {
    const markdown = message.metadata?.model_dil_v2?.fallbackMarkdown
    if (typeof markdown !== 'string' || !markdown.trim() || message.content.content_type !== 'text') return null

    // The markup ends with the blank line that separates this reply from the
    // next one when they are merged, but the Markdown is trimmed.
    const markup = message.content.parts.join('')
    const leading = markup.slice(0, markup.length - markup.trimStart().length)
    const trailing = markup.slice(markup.trimEnd().length)

    // `<escape>` wraps a literal character, such as `<` in inline code.
    return [leading + markdown.replaceAll(/<escape>([\s\S]*?)<\/escape>/g, '$1') + trailing]
}

function mergeContinuationNodes(nodes: ConversationNode[]): ConversationNode[] {
    const result: ConversationNode[] = []
    // Merged nodes whose text ends with a Canvas block
    const endsWithCanvas = new Set<ConversationNode>()
    for (const node of nodes) {
        const prevNode = result[result.length - 1]
        if (
            prevNode?.message?.author.role === 'assistant' && node.message?.author.role === 'assistant'
            // Official exports have no `recipient` or `channel`, so a continuation
            // looks the same as separate replies, such as the runs of a scheduled
            // task. Those stay unmerged.
            && prevNode.message.recipient === 'all' && node.message.recipient === 'all'
            && prevNode.message.content.content_type === 'text' && node.message.content.content_type === 'text'
            // Each run of a scheduled task is its own reply.
            && !node.message.metadata?.automation_id
        ) {
            const isCanvas = !!node.message.metadata?.is_canvas_block
            // A Canvas block is its own paragraph, never a continuation of the text around it
            const separator = prevNode.message.channel !== node.message.channel || isCanvas || endsWithCanvas.has(prevNode) ? '\n\n' : ''
            if (isCanvas) endsWithCanvas.add(prevNode)
            else endsWithCanvas.delete(prevNode)
            prevNode.message.content.parts[prevNode.message.content.parts.length - 1] += separator + node.message.content.parts[0]
            prevNode.message.content.parts.push(...node.message.content.parts.slice(1))

            if (node.message.metadata) {
                const prevMeta = (prevNode.message.metadata ??= {} as any)
                if (node.message.metadata.citations?.length) {
                    prevMeta.citations = [
                        ...(prevMeta.citations || []),
                        ...node.message.metadata.citations,
                    ]
                }
                if (node.message.metadata.content_references?.length) {
                    prevMeta.content_references = [
                        ...(prevMeta.content_references || []),
                        ...node.message.metadata.content_references,
                    ]
                }
                // Image groups in the merged text look up their images here
                const componentResults = node.message.metadata.model_dil_v2?.appData?.opGenui?.componentResults
                if (componentResults) {
                    const prevResults = prevMeta.model_dil_v2?.appData?.opGenui?.componentResults
                    prevMeta.model_dil_v2 = {
                        ...prevMeta.model_dil_v2,
                        appData: { opGenui: { componentResults: { ...prevResults, ...componentResults } } },
                    }
                }
            }
        }
        else {
            result.push(node)
            if (node.message?.metadata?.is_canvas_block) endsWithCanvas.add(node)
        }
    }
    return result
}

/**
 * Walk the raw conversation mapping and attach thinking/reasoning content
 * to the corresponding assistant response nodes.
 */
function hasThinkingContent(thinking: ThinkingContent): boolean {
    return thinking.thoughts.length > 0
        || (thinking.activities != null && thinking.activities.length > 0)
}

function attachThinkingToNodes(
    mapping: Record<string, ConversationNode>,
    resultNodes: ConversationNode[],
    startNodeId: string,
): void {
    const resultNodeIds = new Set(resultNodes.map(n => n.id))

    let currentNodeId: string | undefined = startNodeId
    let targetNodeId: string | null = null
    let thinking: ThinkingContent = { thoughts: [] }

    while (currentNodeId) {
        const node: ConversationNode = mapping[currentNodeId]
        if (!node || node.parent === undefined) break

        const message = node.message
        if (message?.content) {
            const ct = message.content.content_type

            if (resultNodeIds.has(node.id) && message.author.role !== 'user') {
                if (hasThinkingContent(thinking)) {
                    const saveToId = targetNodeId ?? node.id
                    const target = resultNodes.find(n => n.id === saveToId)
                    if (target) target.thinking = thinking
                }
                targetNodeId = node.id
                thinking = { thoughts: [] }
            }
            else if (ct === 'reasoning_recap') {
                const duration = message.metadata?.finished_duration_sec
                if (typeof duration === 'number') {
                    thinking.durationSeconds = duration
                }
                else {
                    const match = message.content.content.match(/(\d+)/)
                    if (match) thinking.durationSeconds = Number.parseInt(match[1])
                }
            }
            else if (ct === 'thoughts') {
                // The walk goes from leaf to root, so prepend each message's thoughts as a batch to keep their order.
                thinking.thoughts.unshift(...message.content.thoughts
                    .filter(thought => thought.content || thought.summary)
                    .map(thought => ({ summary: thought.summary, content: thought.content })))
            }
            else if (ct === 'text' && message.metadata?.is_thinking_preamble_message) {
                // Progress notes the model writes between reasoning steps, shown in ChatGPT's thinking panel.
                const content = message.content.parts.join('\n')
                if (content) thinking.thoughts.unshift({ summary: '', content })
            }
            else if (message.metadata?.reasoning_title) {
                if (!thinking.activities) thinking.activities = []
                // Repeated titles keep their first position, the walk sees them last.
                const title = message.metadata.reasoning_title
                const index = thinking.activities.indexOf(title)
                if (index !== -1) thinking.activities.splice(index, 1)
                thinking.activities.unshift(title)
            }
            else if (message.author.role === 'user' && !message.metadata?.is_visually_hidden_from_conversation) {
                if (targetNodeId && hasThinkingContent(thinking)) {
                    const target = resultNodes.find(n => n.id === targetNodeId)
                    if (target) target.thinking = thinking
                }
                targetNodeId = null
                thinking = { thoughts: [] }
            }
        }

        currentNodeId = node.parent
    }

    if (targetNodeId && hasThinkingContent(thinking)) {
        const target = resultNodes.find(n => n.id === targetNodeId)
        if (target) target.thinking = thinking
    }
}
