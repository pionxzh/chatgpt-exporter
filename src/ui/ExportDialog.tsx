import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ChangeEvent } from 'preact/compat'
import i18n, { useTranslation } from '../i18n'
import { PROJECT_CONVERSATION_PAGE_SIZE, RateLimitError, archiveConversation, deleteConversation, fetchConversation, fetchConversationListPage, fetchConversationsPage, fetchHiddenProjectConversations, fetchProjects, probeApi, withImageAssets } from '../api'
import { EXPORT_OPERATION_BATCH, KEY_EXPORT_TO_FOLDER } from '../constants'
import { exportAllToHtml } from '../exporter/html'
import { exportAllToJson, exportAllToOfficialJson, exportAllToTavern } from '../exporter/json'
import { exportAllToMarkdown } from '../exporter/markdown'
import { refreshConversationList } from '../utils/conversationList'
import { useGMStorage } from '../hooks/useGMStorage'
import { downloadFile } from '../utils/download'
import { filterByExportStatus, markExported, toMs } from '../utils/exportHistory'
import { canSaveToFolder, createFolderExportSession, formatExportError, pickExportFolder, withChatId } from '../utils/exportTarget'
import { collectConversations } from '../utils/importFiles'
import { RequestQueue } from '../utils/queue'
import { sleep, timestamp } from '../utils/utils'
import type { ApiConversationItem, ApiConversationWithId, ApiProjectInfo, ConversationListPage, HiddenProjectScan, ProjectConversationList } from '../api'
import type { ExportStatus } from '../utils/exportHistory'
import type { SkippedFile } from '../utils/conversationFiles'
import type { BatchExportResult, ExportFailure, ExportTarget } from '../utils/exportTarget'
import type { FC } from '../type'
import { CheckBox } from './CheckBox'
import { Dialog } from './Dialog'
import { IconCross, IconLoading, IconUpload } from './Icons'
import { useSettingContext } from './SettingContext'

/**
 * Module-level flag shared between ExportDialog (parent) and DialogContent (child).
 * Lets the parent gate ESC / outside-click dismissal without lifting state.
 */
const exportingRef = { current: false }

/**
 * Raw conversations fetched by batch exports, kept for the page lifetime so
 * exporting the same selection again (e.g. in another format) skips the API.
 * An entry is reused only while the list's `update_time` still matches.
 */
const conversationCache = new Map<string, { updateTime: ApiConversationItem['update_time'], conversation: ApiConversationWithId }>()

/**
 * The main conversation list from the last load, shown right away when the
 * dialog reopens and then refreshed from the head. Project lists are not
 * cached: they page by cursor, so the head refresh does not apply as is.
 */
let listCache: (ConversationListPage & { limit: number }) | null = null

function dropFromListCache(ids: Set<string>) {
    if (listCache) listCache = { ...listCache, items: listCache.items.filter(c => !ids.has(c.id)) }
}

interface ExportReport {
    total: number
    succeeded: number
    failed: ExportFailure[]
    /** Files of exported conversations that could not be downloaded */
    skippedFiles: SkippedFile[]
    abortedReason?: string
    cancelled?: boolean
    format: string
    completedAt: string
}

function reportTitle(report: ExportReport): string {
    if (report.abortedReason) return i18n.t('Export Stopped')
    if (report.cancelled) return i18n.t('Export Cancelled')
    return i18n.t('Export Complete')
}

function buildFailureReportTxt(report: ExportReport): string {
    const lines = [
        reportTitle(report),
        ...(report.abortedReason ? [i18n.t('Export Stopped Reason', { error: report.abortedReason })] : []),
        '',
        i18n.t('Export Report Total', { n: report.total }),
        i18n.t('Export Report Succeeded', { n: report.succeeded }),
        i18n.t('Export Report Failed', { n: report.failed.length }),
        ...(report.skippedFiles.length > 0 ? [i18n.t('Export Report Files Skipped', { n: report.skippedFiles.length })] : []),
    ]
    if (report.failed.length > 0) {
        lines.push('', i18n.t('Export Report Failed Records'))
        for (const item of report.failed) {
            lines.push(
                `- ${i18n.t('Export Report Title Label')}: ${item.title}`,
                `  ${i18n.t('Export Report Id Label')}: ${item.id || '—'}`,
                `  ${i18n.t('Export Report Reason Label')}: ${item.reason}`,
            )
        }
    }
    if (report.skippedFiles.length > 0) {
        lines.push('', i18n.t('Export Report Files Skipped Records'))
        for (const item of report.skippedFiles) {
            lines.push(
                `- ${i18n.t('Export Report File Label')}: ${item.fileName}`,
                `  ${i18n.t('Export Report Title Label')}: ${item.title}`,
                `  ${i18n.t('Export Report Id Label')}: ${item.conversationId || '—'}`,
                `  ${i18n.t('Export Report Reason Label')}: ${item.reason}`,
            )
        }
    }
    return lines.join('\n')
}

function downloadFailureReport(report: ExportReport, format: 'json' | 'txt') {
    const stamp = timestamp()
    if (format === 'json') {
        const payload = {
            format: report.format,
            completedAt: report.completedAt,
            total: report.total,
            succeeded: report.succeeded,
            failedCount: report.failed.length,
            ...(report.abortedReason ? { abortedReason: report.abortedReason } : {}),
            ...(report.cancelled ? { cancelled: true } : {}),
            failures: report.failed,
            ...(report.skippedFiles.length > 0 ? { skippedFiles: report.skippedFiles } : {}),
        }
        downloadFile(`chatgpt-export-failures-${stamp}.json`, 'application/json', JSON.stringify(payload, null, 2))
        return
    }
    downloadFile(`chatgpt-export-failures-${stamp}.txt`, 'text/plain;charset=utf-8', buildFailureReportTxt(report))
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function chunkArray<T>(arr: T[], size: number): T[][] {
    const result: T[][] = []
    for (let i = 0; i < arr.length; i += size) {
        result.push(arr.slice(i, i + size))
    }
    return result
}

/** Compact date label — always includes year to avoid ambiguity */
function formatConvDate(time: number | string | undefined): string {
    if (!time) return '—'
    const ms = typeof time === 'number' ? time * 1000 : new Date(time).getTime()
    if (Number.isNaN(ms) || ms === 0) return '—'
    const d = new Date(ms)
    const diffDays = Math.floor((Date.now() - ms) / 86_400_000)
    // In the exporter's language, like the rest of the dialog.
    const locale = i18n.language
    if (diffDays === 0 || diffDays === 1) {
        // "today" and "yesterday", capitalized as a label
        const text = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffDays === 0 ? 0 : -1, 'day')
        return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
    }
    // Always show the year so "Jun 17" vs "Jun 17, 2025" confusion is impossible
    return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })
}

/** Text search supporting * and ? wildcards. Falls back to substring. */
function textSearch(title: string, query: string): boolean {
    const q = query.trim()
    if (!q) return true
    const lower = q.toLowerCase()
    if (!lower.includes('*') && !lower.includes('?')) {
        return title.toLowerCase().includes(lower)
    }
    const regexStr = lower
        .replace(/[\\\^$.|+()[\]{}]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.')
    try {
        return new RegExp(regexStr).test(title.toLowerCase())
    }
    catch {
        return title.toLowerCase().includes(lower)
    }
}

/** Name a wait only when the server sent `Retry-After`, not our own fallback. */
function describeListLoadError(error: unknown): string {
    if (error instanceof RateLimitError) {
        return error.retryAfterFromServer
            ? i18n.t('List Rate Limited Wait', { n: Math.ceil(error.retryAfterMs / 1000) })
            : i18n.t('List Rate Limited')
    }
    return i18n.t('List Load Failed')
}

// ---------------------------------------------------------------------------
// ProjectSelect component
// ---------------------------------------------------------------------------

interface ProjectSelectProps {
    projects: ApiProjectInfo[]
    selected: string | null
    setSelected: (projectId: string | null) => void
    disabled: boolean
    loading: boolean
}

const ProjectSelect: FC<ProjectSelectProps> = ({ projects, selected, setSelected, disabled, loading }) => {
    const { t } = useTranslation()

    return (
        <div className="ce-project-select">
            {t('Select Project')}
            <div className="ce-hstack">
                {loading && <IconLoading className="ce-icon-sm" />}
                <select
                    disabled={disabled}
                    className="ce-select"
                    value={selected ?? ''}
                    onChange={(e) => {
                        const val = e.currentTarget.value
                        setSelected(val || null)
                    }}
                >
                    <option value="">{t('All conversations')}</option>
                    {projects.map(project => (
                        <option key={project.id} value={project.id}>{project.display.name}</option>
                    ))}
                </select>
            </div>
        </div>
    )
}

// ---------------------------------------------------------------------------
// ConversationSelect component
// ---------------------------------------------------------------------------

interface ConversationSelectProps {
    conversations: ApiConversationItem[]
    selected: ApiConversationItem[]
    setSelected: (selected: ApiConversationItem[]) => void
    disabled: boolean
    loading: boolean
    error: string
    /** The chosen export format. Export status is tracked per format. */
    exportType: string
}

const ConversationSelect: FC<ConversationSelectProps> = ({
    conversations,
    selected,
    setSelected,
    disabled,
    loading,
    error,
    exportType,
}) => {
    const { t } = useTranslation()
    const [query, setQuery] = useState('')
    const lastClickedIndex = useRef<number>(-1)
    const [sortField, setSortField] = useState<'title' | 'create_time' | 'update_time'>('create_time')
    const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

    // ── Filtering ──

    const filtered = useMemo(() => {
        let result = conversations
        const q = query.trim()
        if (q) result = result.filter(c => textSearch(c.title, q))
        const dir = sortDir === 'asc' ? 1 : -1
        return [...result].sort((a, b) => {
            if (sortField === 'title') {
                return dir * (a.title ?? '').localeCompare(b.title ?? '')
            }
            const aMs = toMs(sortField === 'update_time' ? a.update_time : a.create_time)
            const bMs = toMs(sortField === 'update_time' ? b.update_time : b.create_time)
            return dir * (aMs - bMs)
        })
    }, [conversations, query, sortField, sortDir])

    const allFilteredSelected = filtered.length > 0 && filtered.every(c => selected.some(x => x.id === c.id))

    const selectByExportStatus = useCallback((status: ExportStatus) => {
        lastClickedIndex.current = -1
        setSelected(filterByExportStatus(filtered, status, exportType))
    }, [filtered, setSelected, exportType])

    return (
        <>
            {/* ── Search input ── */}
            <input
                type="search"
                className="ce-select-search"
                placeholder={t('Search')}
                value={query}
                disabled={disabled}
                onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value
                    lastClickedIndex.current = -1
                    setQuery(val)
                }}
            />

            {/* ── Toolbar: select-all + status select + hint + counter ── */}
            <div className="ce-select-toolbar">
                <CheckBox
                    label={t('Select All')}
                    disabled={disabled}
                    checked={allFilteredSelected}
                    onCheckedChange={(checked) => {
                        lastClickedIndex.current = -1
                        setSelected(checked ? filtered : [])
                    }}
                />
                {/* min-width: 0 lets the shrinkable items (hint first, then the
                    loading indicator) truncate instead of the whole row wrapping */}
                <div className="ce-select-toolbar-end">
                    {loading && conversations.length > 0 && (
                        <span className="ce-toolbar-loading">
                            <IconLoading className="ce-icon-sm" />
                            {t('Loading')}... ({conversations.length})
                        </span>
                    )}
                    <select
                        // Fixed width: only the placeholder is ever shown collapsed, and
                        // without it the control sizes itself to the longest option,
                        // which overflows the toolbar in verbose locales. The 2rem right
                        // padding keeps the placeholder off the dropdown chevron.
                        className="ce-select ce-toolbar-status"
                        disabled={disabled || filtered.length === 0}
                        value=""
                        title={t('Select by Export Status')}
                        onChange={(e) => {
                            const val = e.currentTarget.value
                            if (val) selectByExportStatus(val as ExportStatus)
                        }}
                    >
                        <option value="" disabled>{t('Select...')}</option>
                        <option value="all">{t('Select All')}</option>
                        <option value="not_exported">{t('Select Not Exported')}</option>
                        <option value="updated">{t('Select Updated')}</option>
                        <option value="not_exported_or_updated">{t('Select Not Exported or Updated')}</option>
                    </select>
                    <span className="ce-toolbar-hint">
                        {t('Shift Select Hint')}
                    </span>
                    <span className="ce-toolbar-count">
                        {selected.length} / {filtered.length}
                    </span>
                </div>
            </div>

            {/* ── Column headers with sort controls ── */}
            <div className="ce-list-header">
                <button
                    className={`ce-list-header-cell ce-list-header-cell-title${sortField === 'title' ? ' ce-list-header-cell-active' : ''}`}
                    onClick={() => {
                        if (sortField === 'title') {
                            setSortDir(d => d === 'asc' ? 'desc' : 'asc')
                        }
                        else {
                            setSortField('title')
                            setSortDir('asc')
                        }
                    }}
                >
                    {t('List Column Title')} {sortField === 'title' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
                </button>
                <button
                    className={`ce-list-header-cell${sortField === 'create_time' ? ' ce-list-header-cell-active' : ''}`}
                    onClick={() => {
                        if (sortField === 'create_time') {
                            setSortDir(d => d === 'asc' ? 'desc' : 'asc')
                        }
                        else {
                            setSortField('create_time')
                            setSortDir('desc')
                        }
                    }}
                >
                    {t('List Column Created')} {sortField === 'create_time' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
                </button>
                <button
                    className={`ce-list-header-cell${sortField === 'update_time' ? ' ce-list-header-cell-active' : ''}`}
                    onClick={() => {
                        if (sortField === 'update_time') {
                            setSortDir(d => d === 'asc' ? 'desc' : 'asc')
                        }
                        else {
                            setSortField('update_time')
                            setSortDir('desc')
                        }
                    }}
                >
                    {t('List Column Updated')} {sortField === 'update_time' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
                </button>
            </div>

            {/* ── Conversation list ── */}
            <ul className="ce-select-list">
                {loading && conversations.length === 0 && <li className="ce-select-item">{t('Loading')}...</li>}
                {error && <li className="ce-select-item">{t('Error')}: {error}</li>}
                {filtered.map((c, index) => {
                    const isSelected = selected.some(x => x.id === c.id)
                    return (
                        <li
                            className="ce-select-item"
                            key={c.id}
                            onClickCapture={(e: MouseEvent) => {
                                if (disabled) return
                                if (e.shiftKey && lastClickedIndex.current !== -1) {
                                    e.preventDefault()
                                    const start = Math.min(lastClickedIndex.current, index)
                                    const end = Math.max(lastClickedIndex.current, index)
                                    const rangeItems = filtered.slice(start, end + 1)
                                    const newSelected = [...selected]
                                    for (const item of rangeItems) {
                                        if (!newSelected.some(x => x.id === item.id)) newSelected.push(item)
                                    }
                                    setSelected(newSelected)
                                    return
                                }
                                lastClickedIndex.current = index
                            }}
                        >
                            <CheckBox
                                label={c.title}
                                // A title can be in another script than the UI. Without this a
                                // Latin title in the Arabic UI loses its start to the ellipsis.
                                labelDir="auto"
                                disabled={disabled}
                                checked={isSelected}
                                onCheckedChange={(checked) => {
                                    setSelected(checked ? [...selected, c] : selected.filter(x => x.id !== c.id))
                                }}
                            />
                            {c.is_starred && <span className="ce-starred" title={t('Starred')}>★</span>}
                            <span
                                className={`ce-select-item-meta${sortField === 'create_time' ? ' ce-select-item-meta-active' : ''}`}
                                title={t('Created Time', { time: c.create_time ?? '—' })}
                            >
                                {formatConvDate(c.create_time)}
                            </span>
                            <span
                                className={`ce-select-item-meta${sortField === 'update_time' ? ' ce-select-item-meta-active' : ''}`}
                                title={t('Updated Time', { time: c.update_time ?? '—' })}
                            >
                                {formatConvDate(c.update_time)}
                            </span>
                        </li>
                    )
                })}
                {!loading && !error && filtered.length === 0 && conversations.length > 0 && (
                    <li className="ce-select-item ce-select-item-empty">{t('No results')}</li>
                )}
            </ul>
        </>
    )
}

// ---------------------------------------------------------------------------
// DialogContent component
// ---------------------------------------------------------------------------

type ExportSource = 'API' | 'Local'

interface DialogContentProps {
    format: string
    onClose: () => void
}

const DialogContent: FC<DialogContentProps> = ({ format, onClose }) => {
    const { t } = useTranslation()
    const { enableMeta, exportMetaList, exportAllLimit, imageMode } = useSettingContext()
    const metaList = useMemo(() => enableMeta ? exportMetaList : [], [enableMeta, exportMetaList])

    const exportAllOptions = useMemo(() => [
        { label: 'Markdown', callback: exportAllToMarkdown, folder: true },
        { label: 'HTML', callback: exportAllToHtml, folder: true },
        { label: 'JSON', callback: exportAllToOfficialJson, folder: false },
        { label: 'JSON (ZIP)', callback: exportAllToJson, folder: true },
        { label: 'TavernAI JSONL (ZIP)', callback: exportAllToTavern, folder: true },
    ], [])

    const fileInputRef = useRef<HTMLInputElement>(null)
    const [exportSource, setExportSource] = useState<ExportSource>('API')
    const [apiConversations, setApiConversations] = useState<ApiConversationItem[]>([])
    const [localConversations, setLocalConversations] = useState<ApiConversationWithId[]>([])
    // Project chats the main list leaves out, such as those of pinned projects
    const [hiddenConversations, setHiddenConversations] = useState<ApiConversationItem[]>([])
    const allApiConversations = useMemo(() => {
        if (hiddenConversations.length === 0) return apiConversations
        const ids = new Set(apiConversations.map(c => c.id))
        return [...apiConversations, ...hiddenConversations.filter(c => !ids.has(c.id))]
    }, [apiConversations, hiddenConversations])
    const conversations = exportSource === 'API' ? allApiConversations : localConversations

    const [projects, setProjects] = useState<ApiProjectInfo[]>([])
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
    const [projectsLoading, setProjectsLoading] = useState(false)
    const projectsRequestRef = useRef<Promise<ApiProjectInfo[]> | null>(null)
    const selectedProject = projects.find(p => p.id === selectedProjectId) ?? null

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [processing, setProcessing] = useState(false)

    const [selected, setSelected] = useState<ApiConversationItem[]>([])
    const [exportType, setExportType] = useState(exportAllOptions[0].label)
    const [saveToFolder, setSaveToFolder] = useGMStorage(KEY_EXPORT_TO_FOLDER, false)
    const folderSupported = useMemo(() => canSaveToFolder(), [])
    const folderAvailable = folderSupported && !!exportAllOptions.find(o => o.label === exportType)?.folder
    const toFolder = folderAvailable && saveToFolder
    // Picked when Export is clicked, read by every batch of that export
    const targetRef = useRef<ExportTarget>({ kind: 'zip' })
    // A list error leaves the loaded part exportable.
    const disabled = processing || selected.length === 0

    // "Load more" state
    const [hasMore, setHasMore] = useState(false)
    const [hasMoreHidden, setHasMoreHidden] = useState(false)
    const [loadingMore, setLoadingMore] = useState(false)
    const loadMoreRequestRef = useRef<AbortSignal | null>(null)
    const projectListRef = useRef<ProjectConversationList | null>(null)
    const hiddenProjectScanRef = useRef<HiddenProjectScan | null>(null)
    const listAbortRef = useRef<AbortController | null>(null)
    const [listRevision, setListRevision] = useState(0)
    const pendingRemovalRef = useRef<{ promise: Promise<string | null>, controller: AbortController } | null>(null)

    const requestQueue = useMemo(() => new RequestQueue<ApiConversationWithId>(200, 1600), [])
    const archiveQueue = useMemo(() => new RequestQueue<string | null>(200, 1600), [])
    const deleteQueue = useMemo(() => new RequestQueue<string | null>(200, 1600), [])

    const [progress, setProgress] = useState({
        total: 0,
        completed: 0,
        currentName: '',
        currentStatus: '' as '' | 'processing' | 'retrying' | 'rate_limited',
        rateLimitWaitSecs: undefined as number | undefined,
        batchIndex: 0,
        totalBatches: 0,
    })

    const pendingBatchesRef = useRef<ApiConversationItem[][]>([])
    const batchIndexRef = useRef(0)
    const totalBatchesRef = useRef(0)
    /** Set to true when the user clicks Cancel — prevents the 'done' handler from starting the next batch */
    const cancelledRef = useRef(false)
    /** Export counters and failure details accumulated across every batch of the current export */
    const exportStatsRef = useRef<{ total: number, succeeded: number, failed: ExportFailure[], skippedFiles: SkippedFile[], abortedReason?: string }>({
        total: 0,
        succeeded: 0,
        failed: [],
        skippedFiles: [],
    })
    const [exportReport, setExportReport] = useState<ExportReport | null>(null)
    /** Incremented on each new fetch; callbacks check this to discard stale results after remount */
    const fetchGenRef = useRef(0)

    const onUpload = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
        const input = e.target as HTMLInputElement
        const files = Array.from(input.files ?? []).sort((a, b) => a.name.localeCompare(b.name))
        // Let the same files be picked again.
        input.value = ''
        if (!files.length) return

        const parsed = await Promise.all(files.map(async (file) => {
            try {
                return JSON.parse(await file.text()) as unknown
            }
            catch {
                return null
            }
        }))
        const conversations = collectConversations(parsed)
        if (!conversations.length) {
            alert(t('Invalid File Format'))
            return
        }
        setSelected([])
        setExportSource('Local')
        setLocalConversations(conversations)
    }, [t])

    const startApiBatch = useCallback((chunk: ApiConversationItem[]) => {
        requestQueue.clear()
        chunk.forEach(({ id, title, update_time }) => {
            const entry = conversationCache.get(id)
            const cached = entry && entry.updateTime === update_time ? entry.conversation : undefined
            requestQueue.add({
                id,
                name: title,
                cached: !!cached,
                request: async () => {
                    let conversation = cached
                    if (!conversation) {
                        conversation = await fetchConversation(id)
                        conversationCache.set(id, { updateTime: update_time, conversation })
                    }
                    const leaveOutImages = imageMode === 'omit' && (exportType === 'Markdown' || exportType === 'JSON (ZIP)')
                    const skipImages = exportType === 'JSON' || exportType === 'TavernAI JSONL (ZIP)' || leaveOutImages
                    return skipImages ? conversation : withImageAssets(conversation)
                },
            })
        })
        requestQueue.start()
    }, [requestQueue, exportType, imageMode])

    useEffect(() => {
        const off = requestQueue.on('progress', (prog) => {
            setProcessing(true)
            setProgress({
                ...prog,
                rateLimitWaitSecs: prog.rateLimitWaitSecs,
                batchIndex: batchIndexRef.current,
                totalBatches: totalBatchesRef.current,
                completed: batchIndexRef.current * EXPORT_OPERATION_BATCH + prog.completed,
                // Every batch except the last is full, so sum the real sizes
                // instead of assuming totalBatches * 100
                total: pendingBatchesRef.current.reduce((n, batch) => n + batch.length, 0),
            })
        })
        return () => off()
    }, [requestQueue])

    useEffect(() => {
        const off = archiveQueue.on('progress', (prog) => {
            setProcessing(true)
            setProgress({ ...prog, rateLimitWaitSecs: prog.rateLimitWaitSecs, batchIndex: 0, totalBatches: 0 })
        })
        return () => off()
    }, [archiveQueue])

    useEffect(() => {
        const off = deleteQueue.on('progress', (prog) => {
            setProcessing(true)
            setProgress({ ...prog, rateLimitWaitSecs: prog.rateLimitWaitSecs, batchIndex: 0, totalBatches: 0 })
        })
        return () => off()
    }, [deleteQueue])

    /** Exports one batch with per-conversation isolation. Only global/fatal errors stop remaining batches. */
    const exportBatch = useCallback(async (conversations: ApiConversationWithId[], partIndex: number, totalParts: number): Promise<BatchExportResult> => {
        const callback = exportAllOptions.find(o => o.label === exportType)?.callback
        if (!callback || conversations.length === 0) return { succeeded: [], failed: [] }
        const target = targetRef.current
        const fileNameFormat = target.kind === 'folder' ? withChatId(format) : format
        let result: BatchExportResult
        try {
            result = await callback(fileNameFormat, conversations, metaList, selectedProject?.display.name, partIndex, totalParts, target)
        }
        catch (err) {
            const reason = formatExportError(err)
            console.error('Export batch failed:', err)
            return {
                succeeded: [],
                failed: conversations.map(c => ({
                    id: c.id || '',
                    title: c.title || 'Untitled',
                    reason,
                })),
                abortedByFatalError: reason,
            }
        }
        // Only conversations that were actually exported successfully get recorded
        if (result.succeeded.length > 0) {
            markExported(exportType, result.succeeded)
        }
        return result
    }, [exportAllOptions, exportType, format, metaList, selectedProject])

    /** Ends the export, whether it finished, stopped on an error or was cancelled, and shows the report */
    const finishExport = useCallback((cancelled = false) => {
        cancelledRef.current = false
        setProcessing(false)
        exportingRef.current = false
        const stats = exportStatsRef.current
        const report: ExportReport = {
            total: stats.total,
            succeeded: stats.succeeded,
            failed: [...stats.failed],
            skippedFiles: [...stats.skippedFiles],
            abortedReason: stats.abortedReason,
            cancelled,
            format: exportType,
            completedAt: new Date().toISOString(),
        }
        setExportReport(report)
        if (report.failed.length > 0 || report.skippedFiles.length > 0 || report.abortedReason) {
            console.warn('[Exporter] Export finished with issues:', report)
        }
    }, [exportType])

    useEffect(() => {
        const off = requestQueue.on('done', async (results) => {
            // If the user cancelled, just stop — don't download or start the next batch
            if (cancelledRef.current) {
                finishExport(true)
                return
            }
            const batchIdx = batchIndexRef.current
            const totalBatches = totalBatchesRef.current
            const partIndex = batchIdx + 1

            const fetchFailures: ExportFailure[] = requestQueue.getSkipped().map(item => ({
                id: item.id ?? '',
                title: item.name || 'Untitled',
                reason: item.reason,
            }))
            exportStatsRef.current.failed.push(...fetchFailures)

            const batchResult = await exportBatch(results, partIndex, totalBatches)
            exportStatsRef.current.succeeded += batchResult.succeeded.length
            exportStatsRef.current.failed.push(...batchResult.failed)
            exportStatsRef.current.skippedFiles.push(...batchResult.skippedFiles ?? [])

            if (batchResult.abortedByFatalError) {
                exportStatsRef.current.abortedReason = batchResult.abortedByFatalError
                finishExport()
                return
            }

            if (cancelledRef.current) {
                finishExport(true)
                return
            }

            if (partIndex < totalBatches) {
                await sleep(400)
                if (cancelledRef.current) {
                    finishExport(true)
                    return
                }
                batchIndexRef.current++
                const nextChunk = pendingBatchesRef.current[batchIndexRef.current]
                if (nextChunk) startApiBatch(nextChunk)
            }
            else {
                finishExport()
            }
        })
        return () => off()
    }, [requestQueue, exportBatch, startApiBatch, finishExport])

    const runRemoval = useCallback((id: string, action: (id: string, signal: AbortSignal) => Promise<boolean>) => {
        const controller = new AbortController()
        const promise = action(id, controller.signal).then(success => success ? id : null)
        const pending = { promise, controller }
        pendingRemovalRef.current = pending
        const clear = () => {
            if (pendingRemovalRef.current === pending) pendingRemovalRef.current = null
        }
        void promise.then(clear, clear)
        return promise
    }, [])

    const refreshAfterCancelledRemoval = useCallback(() => {
        listCache = null
        const gen = fetchGenRef.current
        const finish = () => {
            listCache = null
            if (gen !== fetchGenRef.current) return
            setLoading(true)
            setHasMore(false)
            setProcessing(false)
            setListRevision(revision => revision + 1)
        }
        const pending = pendingRemovalRef.current
        if (!pending) {
            finish()
            return
        }
        // The server may already have accepted the mutation. Wait briefly for
        // confirmation, then release the UI and force a fresh list even if the
        // transport never settles. Do not retry the cancelled mutation.
        let finished = false
        let timer: ReturnType<typeof setTimeout>
        const complete = () => {
            if (finished) return
            finished = true
            clearTimeout(timer)
            finish()
        }
        timer = setTimeout(() => {
            pending.controller.abort()
            complete()
        }, 5000)
        void pending.promise.then((id) => {
            if (!finished) {
                complete()
                return
            }
            // A transport that ignores abort can still confirm success later.
            // Invalidate the cache, and refresh again only if still in this
            // scope and no new operation is running.
            if (id !== null) {
                listCache = null
                if (fetchGenRef.current === gen + 1 && !exportingRef.current) {
                    setLoading(true)
                    setHasMore(false)
                    setListRevision(revision => revision + 1)
                }
            }
        }, complete)
    }, [])

    const removeConversations = useCallback((results: (string | null)[]) => {
        const ids = new Set(results.filter(id => id !== null))
        setApiConversations(prev => prev.filter(c => !ids.has(c.id)))
        setHiddenConversations(prev => prev.filter(c => !ids.has(c.id)))
        dropFromListCache(ids)
        setSelected([])
    }, [])

    useEffect(() => {
        const off = archiveQueue.on('done', (results) => {
            if (cancelledRef.current) {
                refreshAfterCancelledRemoval()
                return
            }
            setProcessing(false)
            removeConversations(results)
            if (!cancelledRef.current) {
                alert(results.length === selected.length && results.every(id => id !== null)
                    ? t('Conversation Archived Message')
                    : t('Error'))
            }
        })
        return () => off()
    }, [archiveQueue, refreshAfterCancelledRemoval, removeConversations, selected, t])

    useEffect(() => {
        const off = deleteQueue.on('done', (results) => {
            if (cancelledRef.current) {
                refreshAfterCancelledRemoval()
                return
            }
            setProcessing(false)
            removeConversations(results)
            if (!cancelledRef.current) {
                alert(results.length === selected.length && results.every(id => id !== null)
                    ? t('Conversation Deleted Message')
                    : t('Error'))
            }
        })
        return () => off()
    }, [deleteQueue, refreshAfterCancelledRemoval, removeConversations, selected, t])

    const cancelExport = useCallback(() => {
        cancelledRef.current = true
        requestQueue.stop()
        archiveQueue.stop()
        deleteQueue.stop()
    }, [requestQueue, archiveQueue, deleteQueue])

    const exportAllFromApi = useCallback(() => {
        if (disabled) return
        cancelledRef.current = false
        setExportReport(null)
        exportStatsRef.current = {
            total: selected.length,
            succeeded: 0,
            failed: [],
            skippedFiles: [],
        }
        const chunks = chunkArray(selected, EXPORT_OPERATION_BATCH)
        pendingBatchesRef.current = chunks
        batchIndexRef.current = 0
        totalBatchesRef.current = chunks.length
        setProcessing(true)
        setProgress({
            total: selected.length,
            completed: 0,
            currentName: '',
            currentStatus: 'processing',
            rateLimitWaitSecs: undefined,
            batchIndex: 0,
            totalBatches: chunks.length,
        })
        startApiBatch(chunks[0])
    }, [disabled, selected, startApiBatch])

    const exportAllFromLocal = useCallback(async () => {
        if (disabled) return
        cancelledRef.current = false
        setExportReport(null)
        const results = localConversations.filter(c => selected.some(s => s.id === c.id))
        exportStatsRef.current = {
            total: results.length,
            succeeded: 0,
            failed: [],
            skippedFiles: [],
        }
        const chunks = chunkArray(results, EXPORT_OPERATION_BATCH)
        setProcessing(true)
        let processedCount = 0
        for (let i = 0; i < chunks.length; i++) {
            if (cancelledRef.current) {
                finishExport(true)
                return
            }
            setProgress({
                total: results.length,
                completed: processedCount,
                currentName: chunks[i][0]?.title || '',
                currentStatus: 'processing',
                rateLimitWaitSecs: undefined,
                batchIndex: i,
                totalBatches: chunks.length,
            })
            const batchResult = await exportBatch(chunks[i], i + 1, chunks.length)
            exportStatsRef.current.succeeded += batchResult.succeeded.length
            exportStatsRef.current.failed.push(...batchResult.failed)
            exportStatsRef.current.skippedFiles.push(...batchResult.skippedFiles ?? [])
            processedCount += chunks[i].length
            setProgress({
                total: results.length,
                completed: processedCount,
                currentName: chunks[i][chunks[i].length - 1]?.title || '',
                currentStatus: 'processing',
                rateLimitWaitSecs: undefined,
                batchIndex: i,
                totalBatches: chunks.length,
            })
            if (batchResult.abortedByFatalError) {
                exportStatsRef.current.abortedReason = batchResult.abortedByFatalError
                break
            }
            if (i < chunks.length - 1) await sleep(400)
        }
        finishExport()
    }, [disabled, selected, localConversations, exportBatch, finishExport])

    const exportAll = useCallback(async () => {
        if (disabled) return
        targetRef.current = { kind: 'zip' }
        if (toFolder) {
            // The picker needs the click, so it opens before anything is fetched
            let directory: FileSystemDirectoryHandle | null
            try {
                directory = await pickExportFolder()
            }
            catch (err) {
                console.error('Folder picker failed:', err)
                alert(t('Export Failed', { error: err instanceof Error ? err.message : String(err) }))
                return
            }
            if (!directory) return
            targetRef.current = { kind: 'folder', directory, session: createFolderExportSession() }
        }
        if (exportSource === 'API') exportAllFromApi()
        else await exportAllFromLocal()
    }, [disabled, toFolder, exportSource, exportAllFromApi, exportAllFromLocal, t])

    const deleteAll = useCallback(() => {
        if (disabled || loading || loadingMore) return
        if (!confirm(t('Conversation Delete Alert'))) return
        cancelledRef.current = false
        deleteQueue.clear()
        selected.forEach(({ id, title }) => {
            deleteQueue.add({ name: title, request: () => runRemoval(id, deleteConversation) })
        })
        deleteQueue.start()
    }, [disabled, loading, loadingMore, selected, deleteQueue, runRemoval, t])

    const archiveAll = useCallback(() => {
        if (disabled || loading || loadingMore) return
        if (!confirm(t('Conversation Archive Alert'))) return
        cancelledRef.current = false
        archiveQueue.clear()
        selected.forEach(({ id, title }) => {
            archiveQueue.add({ name: title, request: () => runRemoval(id, archiveConversation) })
        })
        archiveQueue.start()
    }, [disabled, loading, loadingMore, selected, archiveQueue, runRemoval, t])

    // Cancel any in-flight work when the dialog unmounts to avoid stale-state errors
    useEffect(() => {
        const genRef = fetchGenRef
        return () => {
            exportingRef.current = false
            genRef.current++
            listAbortRef.current?.abort()
            if (pendingRemovalRef.current) {
                listCache = null
                pendingRemovalRef.current.controller.abort()
            }
            requestQueue.clear()
            archiveQueue.clear()
            deleteQueue.clear()
        }
    }, [requestQueue, archiveQueue, deleteQueue])

    // Sync processing flag so ExportDialog can gate ESC / outside-click
    useEffect(() => {
        exportingRef.current = processing
    }, [processing])

    // Fetch projects on mount
    useEffect(() => {
        const controller = new AbortController()
        setProjectsLoading(true)
        const request = fetchProjects(controller.signal)
        projectsRequestRef.current = request
        void request
            .then((items) => {
                if (!controller.signal.aborted) setProjects(items)
            })
            .catch((err) => {
                if (!controller.signal.aborted) console.error('Error fetching projects:', err)
            })
            .finally(() => {
                if (!controller.signal.aborted) setProjectsLoading(false)
            })
        return () => controller.abort()
    }, [])

    const loadHiddenProjects = useCallback(async (mainItems: ApiConversationItem[], limit: number, signal: AbortSignal) => {
        if (!hiddenProjectScanRef.current) {
            const projects = await projectsRequestRef.current
            if (!projects || signal.aborted) return
            hiddenProjectScanRef.current = {
                pending: projects.map(({ id }) => ({ id, cursor: null, seenCursors: new Set<string>() })),
                loadedIds: new Set<string>(),
            }
        }

        const scan = hiddenProjectScanRef.current
        const mainIds = new Set(mainItems.map(({ id }) => id))
        try {
            await fetchHiddenProjectConversations(scan, mainIds, limit, (batch) => {
                if (!signal.aborted) setHiddenConversations(previous => [...previous, ...batch])
            }, signal)
        }
        finally {
            if (!signal.aborted) setHasMoreHidden(scan.pending.length > 0)
        }
    }, [])

    // Auto-load conversations on dialog open (or when project changes)
    useEffect(() => {
        const gen = ++fetchGenRef.current
        const controller = new AbortController()
        listAbortRef.current = controller
        const { signal } = controller
        const alive = () => gen === fetchGenRef.current && !signal.aborted
        const project = selectedProjectId === null
            ? null
            : { id: selectedProjectId, cursor: null, seenCursors: new Set<string>() }
        projectListRef.current = project
        hiddenProjectScanRef.current = null
        const cache = project === null && listCache?.limit === exportAllLimit ? listCache : null
        setSelected([])
        setHiddenConversations([])
        setLoadingMore(false)
        setApiConversations(cache?.items ?? [])
        setHasMore(cache?.hasMore ?? false)
        setHasMoreHidden(false)
        setError('')
        setLoading(true)

        const load = async () => {
            let items: ApiConversationItem[] = []
            let hasMore = false
            if (cache) {
                const refreshed = await refreshConversationList(
                    cache,
                    (offset, limit) => fetchConversationsPage(offset, limit, signal),
                    EXPORT_OPERATION_BATCH,
                    exportAllLimit,
                )
                if (!alive()) return
                items = refreshed.items
                hasMore = refreshed.hasMore
                setApiConversations(items)
                setHasMore(hasMore)
                // Selections made while the refresh was in flight use the refreshed metadata.
                const byId = new Map(items.map(item => [item.id, item]))
                setSelected(previous => previous.flatMap(({ id }) => {
                    const refreshedItem = byId.get(id)
                    return refreshedItem ? [refreshedItem] : []
                }))
            }
            else {
                const loadedIds = new Set<string>()
                while (items.length < exportAllLimit) {
                    const page = await fetchConversationListPage(project, loadedIds, exportAllLimit - items.length, signal)
                    if (!alive()) return
                    items.push(...page.items)
                    hasMore = page.hasMore
                    if (page.items.length > 0) setApiConversations(prev => [...prev, ...page.items])
                    setHasMore(hasMore)
                    if (page.error) throw page.error
                    if (!hasMore) break
                }
            }

            if (project !== null) return
            if (!cache || listCache === cache) listCache = { limit: exportAllLimit, items, hasMore }
            await loadHiddenProjects(items, exportAllLimit, signal)
        }

        void load()
            .catch((err) => {
                if (!alive()) return
                console.error('Error loading conversation list:', err)
                setError(describeListLoadError(err))
            })
            .finally(() => { if (alive()) setLoading(false) })
        return () => controller.abort()
    }, [exportAllLimit, selectedProjectId, listRevision, loadHiddenProjects])

    const loadMore = useCallback(async () => {
        const signal = listAbortRef.current?.signal
        if (!signal || signal.aborted || loadMoreRequestRef.current === signal || (!hasMore && !hasMoreHidden)) return
        loadMoreRequestRef.current = signal
        const gen = fetchGenRef.current
        const alive = () => gen === fetchGenRef.current && !signal.aborted
        const project = projectListRef.current
        setLoadingMore(true)
        setError('')
        try {
            if (!hasMore) {
                await loadHiddenProjects(apiConversations, EXPORT_OPERATION_BATCH, signal)
                return
            }

            const loadedIds = new Set(apiConversations.map(c => c.id))
            const page = await fetchConversationListPage(project, loadedIds, EXPORT_OPERATION_BATCH, signal)
            if (!alive()) return
            const items = [...apiConversations, ...page.items]
            setApiConversations(items)
            setHasMore(page.hasMore)
            if (page.error) throw page.error
            if (project !== null) return
            listCache = { limit: exportAllLimit, items, hasMore: page.hasMore }
            // A failed initial main page may have prevented the first project scan.
            if (!hiddenProjectScanRef.current) await loadHiddenProjects(items, exportAllLimit, signal)
        }
        catch (err) {
            if (alive()) {
                console.error('Error loading more conversations:', err)
                setError(describeListLoadError(err))
            }
        }
        finally {
            if (loadMoreRequestRef.current === signal) loadMoreRequestRef.current = null
            if (alive()) setLoadingMore(false)
        }
    }, [apiConversations, exportAllLimit, hasMore, hasMoreHidden, loadHiddenProjects])

    const totalBatches = Math.ceil(selected.length / EXPORT_OPERATION_BATCH) || 1

    // ── API health probe ──────────────────────────────────────────────────────
    type ProbeStatus = null | 'testing' | 'ok' | 'rate_limited' | 'error'
    const [probeStatus, setProbeStatus] = useState<ProbeStatus>(null)
    const [probeRetryAfterSecs, setProbeRetryAfterSecs] = useState<number | undefined>()
    const [probeHeaders, setProbeHeaders] = useState<Record<string, string>>({})

    const runProbe = useCallback(async () => {
        setProbeStatus('testing')
        try {
            const result = await probeApi()
            setProbeHeaders(result.rateLimitHeaders)
            if (result.ok) {
                setProbeStatus('ok')
            }
            else {
                setProbeStatus('rate_limited')
                setProbeRetryAfterSecs(result.retryAfterMs != null ? Math.round(result.retryAfterMs / 1000) : undefined)
            }
        }
        catch {
            setProbeStatus('error')
        }
    }, [])

    const probeLabel = probeStatus === 'testing'
        ? `⏳ ${t('Test API Testing')}`
        : probeStatus === 'ok'
            ? `✅ ${t('Test API Ready')}`
            : probeStatus === 'rate_limited'
                ? `🚫 ${probeRetryAfterSecs != null ? t('Test API Rate Limited Wait', { n: probeRetryAfterSecs }) : t('Test API Rate Limited')}`
                : probeStatus === 'error'
                    ? `⚠️ ${t('Error')}`
                    : null

    return (
        <>
            <div className="ce-export-source">
                {t('Export from official export file')} (conversations*.json)&nbsp;
                <div className="ce-hstack">
                    {exportSource === 'API' && (
                        <button
                            className="ce-button ce-button-neutral"
                            style={{ fontSize: '0.72rem', padding: '2px 8px', whiteSpace: 'nowrap' }}
                            disabled={probeStatus === 'testing' || processing}
                            title={Object.keys(probeHeaders).length > 0
                                ? t('Test API Headers', { headers: JSON.stringify(probeHeaders) })
                                : t('Test API Description')}
                            onClick={runProbe}
                        >
                            {probeLabel ?? t('Test API')}
                        </button>
                    )}
                    {exportSource === 'API' && (
                        <button className="ce-icon-button" aria-label={t('Export from official export file')} disabled={processing} onClick={() => fileInputRef.current?.click()}>
                            <IconUpload className="ce-icon" />
                        </button>
                    )}
                </div>
            </div>
            <input
                type="file"
                accept="application/json"
                multiple
                hidden
                ref={fileInputRef}
                onChange={onUpload}
            />
            {exportSource === 'API' && (
                <ProjectSelect
                    projects={projects}
                    selected={selectedProjectId}
                    setSelected={setSelectedProjectId}
                    disabled={processing}
                    loading={projectsLoading}
                />
            )}
            <ConversationSelect
                conversations={conversations}
                selected={selected}
                setSelected={setSelected}
                disabled={processing}
                loading={loading}
                error={error}
                exportType={exportType}
            />

            {exportSource === 'API' && !loading && !processing && (hasMore || hasMoreHidden) && (
                <div className="ce-load-more">
                    <button
                        className="ce-button ce-button-neutral"
                        style={{ fontSize: '0.8rem', padding: '4px 14px' }}
                        disabled={loadingMore}
                        onClick={loadMore}
                    >
                        {loadingMore
                            ? `${t('Loading')}...`
                            : t('Load more conversations', { n: selectedProjectId === null ? EXPORT_OPERATION_BATCH : PROJECT_CONVERSATION_PAGE_SIZE })}
                    </button>
                </div>
            )}

            <div className="ce-action-bar">
                <select
                    className="ce-select"
                    disabled={processing}
                    value={exportType}
                    onChange={e => setExportType(e.currentTarget.value)}
                >
                    {exportAllOptions.map(({ label }) => (
                        <option key={t(label)} value={label}>{label}</option>
                    ))}
                </select>
                <div className="ce-action-buttons">
                    <button className="ce-button ce-button-red" disabled={disabled || loading || loadingMore || exportSource === 'Local'} onClick={archiveAll}>
                        {t('Archive')}
                    </button>
                    <button className="ce-button ce-button-red" disabled={disabled || loading || loadingMore || exportSource === 'Local'} onClick={deleteAll}>
                        {t('Delete')}
                    </button>
                    <button className="ce-button ce-button-green" disabled={disabled} onClick={exportAll}>
                        {t('Export')}
                    </button>
                </div>
            </div>
            {folderAvailable && (
                <div className="ce-folder-option">
                    <CheckBox
                        label={t('Save to Folder')}
                        checked={saveToFolder}
                        disabled={processing}
                        onCheckedChange={setSaveToFolder}
                    />
                    {/* Shown on hover and on focus, so a tap on touch screens opens it too */}
                    <span className="ce-help">
                        <button
                            type="button"
                            className="ce-help-trigger"
                            aria-label={t('Save to Folder')}
                            aria-describedby="ce-folder-option-help"
                        >
                            ?
                        </button>
                        <span id="ce-folder-option-help" role="tooltip" className="ce-help-tooltip">
                            {t('Save to Folder Description')}
                        </span>
                    </span>
                </div>
            )}
            {totalBatches > 1 && !processing && !toFolder && (
                <p className="ce-batch-note">
                    {t('Batch Note', { n: totalBatches, size: EXPORT_OPERATION_BATCH })}
                </p>
            )}
            {processing && (
                <>
                    <div className="ce-progress-header">
                        <span className="ce-progress-name">
                            {progress.currentStatus === 'rate_limited'
                                ? `⏳ ${t('Export Rate Limited Wait', { n: progress.rateLimitWaitSecs ?? '…' })}`
                                : progress.currentName}
                        </span>
                        <span className="ce-progress-count">
                            {progress.totalBatches > 1
                                ? `${t('Batch progress').replace('{{current}}', String(progress.batchIndex + 1)).replace('{{total}}', String(progress.totalBatches))} \u00B7 ${progress.completed}/${progress.total}`
                                : `${progress.completed}/${progress.total}`}
                        </span>
                        <button
                            className="ce-button ce-button-red"
                            style={{ fontSize: '0.75rem', padding: '3px 10px', height: 'auto' }}
                            title={t('Stop Export Hint')}
                            onClick={cancelExport}
                        >
                            {t('Cancel')}
                        </button>
                    </div>
                    <div className="ce-progress">
                        <div
                            className={`ce-progress-bar${progress.currentStatus === 'rate_limited' ? ' ce-progress-bar-waiting' : ''}`}
                            style={{ width: `${progress.total > 0 ? (progress.completed / progress.total) * 100 : 0}%` }}
                        />
                    </div>
                </>
            )}
            {!processing && exportReport && (
                <div className="ce-export-report" role="status">
                    <div className="ce-export-report-header">
                        <span className="ce-export-report-title">{reportTitle(exportReport)}</span>
                        <button
                            className="ce-icon-button"
                            aria-label={t('Close')}
                            onClick={() => setExportReport(null)}
                        >
                            <IconCross />
                        </button>
                    </div>
                    {exportReport.abortedReason && (
                        <div className="ce-export-report-warning">
                            {t('Export Stopped Reason', { error: exportReport.abortedReason })}
                        </div>
                    )}
                    <div className="ce-export-report-stats">
                        <span>{t('Export Report Total', { n: exportReport.total })}</span>
                        <span>{t('Export Report Succeeded', { n: exportReport.succeeded })}</span>
                        <span>{t('Export Report Failed', { n: exportReport.failed.length })}</span>
                        {exportReport.skippedFiles.length > 0 && (
                            <span>{t('Export Report Files Skipped', { n: exportReport.skippedFiles.length })}</span>
                        )}
                    </div>
                    {exportReport.failed.length === 0 && !exportReport.abortedReason && !exportReport.cancelled && (
                        <div className="ce-export-report-ok">
                            {t('Export Report All Succeeded', { n: exportReport.succeeded })}
                        </div>
                    )}
                    {exportReport.failed.length > 0 && (
                        <>
                            <div className="ce-export-report-failures-title">
                                {t('Export Report Failed Records')}
                            </div>
                            <ul className="ce-export-report-list">
                                {exportReport.failed.map(item => (
                                    <li className="ce-export-report-item" key={`${item.id}|${item.title}|${item.reason}`}>
                                        <div>{t('Export Report Title Label')}: {item.title}</div>
                                        <div>{t('Export Report Id Label')}: {item.id || '—'}</div>
                                        <div>{t('Export Report Reason Label')}: {item.reason}</div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    {exportReport.skippedFiles.length > 0 && (
                        <>
                            <div className="ce-export-report-failures-title">
                                {t('Export Report Files Skipped Records')}
                            </div>
                            <ul className="ce-export-report-list">
                                {exportReport.skippedFiles.map(item => (
                                    <li className="ce-export-report-item" key={`${item.conversationId}|${item.fileName}|${item.reason}`}>
                                        <div>{t('Export Report File Label')}: {item.fileName}</div>
                                        <div>{t('Export Report Title Label')}: {item.title}</div>
                                        <div>{t('Export Report Reason Label')}: {item.reason}</div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    {(exportReport.failed.length > 0 || exportReport.skippedFiles.length > 0) && (
                        <div className="ce-export-report-actions">
                            <button
                                className="ce-button ce-button-neutral"
                                onClick={() => downloadFailureReport(exportReport, 'json')}
                            >
                                {t('Download Failures JSON')}
                            </button>
                            <button
                                className="ce-button ce-button-neutral"
                                onClick={() => downloadFailureReport(exportReport, 'txt')}
                            >
                                {t('Download Failures TXT')}
                            </button>
                        </div>
                    )}
                </div>
            )}
            {processing
                ? (
                        <button
                            className="ce-icon-button ce-close-button"
                            aria-label={t('Export In Progress')}
                            title={t('Close During Export Hint')}
                            style={{ cursor: 'not-allowed', opacity: 0.25 }}
                        >
                            <IconCross />
                        </button>
                    )
                : (
                        <button className="ce-icon-button ce-close-button" aria-label={t('Close')} onClick={onClose}>
                            <IconCross />
                        </button>
                    )}
        </>
    )
}

// ---------------------------------------------------------------------------
// ExportDialog (root)
// ---------------------------------------------------------------------------

interface ExportDialogProps {
    format: string
    open: boolean
    onOpenChange: (value: boolean) => void
}

export function ExportDialog({ format, open, onOpenChange }: ExportDialogProps) {
    const { t } = useTranslation()
    const onChange = (value: boolean) => {
        if (!value && exportingRef.current) return // block close while exporting
        onOpenChange(value)
    }

    return (
        <Dialog
            open={open}
            onOpenChange={onChange}
            title={t('Export Dialog Title')}
            className="ce-dialog-plain"
        >
            <DialogContent format={format} onClose={() => onChange(false)} />
        </Dialog>
    )
}
