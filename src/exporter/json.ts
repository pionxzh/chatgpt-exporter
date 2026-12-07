import { fetchConversation, getCurrentChatId, processConversation } from '../api'
import i18n from '../i18n'
import { checkIfConversationStarted } from '../page'
import { checkIfTemporaryChatIsExportable } from '../temporaryChat'
import { convertToOoba, convertToTavern } from '../utils/conversion'
import { buildJsonBatchFileName, buildZipFileName, downloadFile, getFileNameWithFormat } from '../utils/download'
import { runBatchExport } from '../utils/exportTarget'
import { getFilesEnabled, saveConversationFiles } from '../utils/conversationFiles'
import { extractImageFiles, getImageMode } from '../utils/imageFiles'
import type { ConversationFiles, SkippedFile } from '../utils/conversationFiles'
import type { ApiConversationWithId } from '../api'
import type { BatchExportResult, ExportTarget } from '../utils/exportTarget'
import type { ExportMeta } from '../ui/SettingContext'
import type { PartInfo } from '../utils/download'

export async function exportToJson(fileNameFormat: string) {
    if (!checkIfConversationStarted()) {
        alert(i18n.t('Please start a conversation first'))
        return false
    }

    if (!checkIfTemporaryChatIsExportable()) {
        alert(i18n.t('Temporary chat could not be captured'))
        return false
    }

    const chatId = await getCurrentChatId()
    const rawConversation = await fetchConversation(chatId)

    const fileName = getFileNameWithFormat(fileNameFormat, 'json', {
        title: rawConversation.title || 'ChatGPT Conversation',
        chatId,
    })
    /**
     * The official format is just an array of the API response.
     */
    const content = conversationToJson([rawConversation])
    downloadFile(fileName, 'application/json', content)

    return true
}

export async function exportToTavern(fileNameFormat: string) {
    if (!checkIfConversationStarted()) {
        alert(i18n.t('Please start a conversation first'))
        return false
    }

    if (!checkIfTemporaryChatIsExportable()) {
        alert(i18n.t('Temporary chat could not be captured'))
        return false
    }

    const chatId = await getCurrentChatId()
    const rawConversation = await fetchConversation(chatId)
    const conversation = processConversation(rawConversation)

    const fileName = getFileNameWithFormat(`${fileNameFormat}.tavern`, 'jsonl', { title: conversation.title, chatId })
    const content = convertToTavern(conversation)
    downloadFile(fileName, 'application/json-lines', content)

    return true
}

export async function exportAllToTavern(fileNameFormat: string, apiConversations: ApiConversationWithId[], _metaList?: ExportMeta[], projectName?: string, partIndex?: number, totalParts?: number, target?: ExportTarget): Promise<BatchExportResult> {
    const partInfo: PartInfo | undefined = (partIndex != null && totalParts != null)
        ? { part: partIndex, total: totalParts }
        : undefined

    return runBatchExport({
        conversations: apiConversations,
        extWithDot: '.tavern.jsonl',
        zipName: buildZipFileName('tavern', projectName, partInfo),
        target,
        buildConversation: (rawConversation) => {
            const conversation = processConversation(rawConversation)
            const fileName = getFileNameWithFormat(`${fileNameFormat}.tavern`, 'jsonl', {
                title: conversation.title,
                chatId: conversation.id,
                createTime: conversation.createTime,
                updateTime: conversation.updateTime,
            })
            return {
                fileName,
                content: convertToTavern(conversation),
            }
        },
    })
}

export async function exportToOoba(fileNameFormat: string) {
    if (!checkIfConversationStarted()) {
        alert(i18n.t('Please start a conversation first'))
        return false
    }

    if (!checkIfTemporaryChatIsExportable()) {
        alert(i18n.t('Temporary chat could not be captured'))
        return false
    }

    const chatId = await getCurrentChatId()
    const rawConversation = await fetchConversation(chatId)
    const conversation = processConversation(rawConversation)

    const fileName = getFileNameWithFormat(`${fileNameFormat}.ooba`, 'json', { title: conversation.title, chatId })
    const content = convertToOoba(conversation)
    downloadFile(fileName, 'application/json', content)

    return true
}

// One file holds the whole batch, so it cannot go into a folder: a partial batch would replace a full one.
export async function exportAllToOfficialJson(_fileNameFormat: string, apiConversations: ApiConversationWithId[], _metaList?: ExportMeta[], projectName?: string, partIndex?: number, totalParts?: number, _target?: ExportTarget): Promise<BatchExportResult> {
    const partInfo: PartInfo | undefined = (partIndex != null && totalParts != null)
        ? { part: partIndex, total: totalParts }
        : undefined
    const content = conversationToJson(apiConversations)
    downloadFile(buildJsonBatchFileName(projectName, partInfo), 'application/json', content)

    return { succeeded: apiConversations, failed: [] }
}

export async function exportAllToJson(fileNameFormat: string, apiConversations: ApiConversationWithId[], _metaList?: ExportMeta[], projectName?: string, partIndex?: number, totalParts?: number, target?: ExportTarget): Promise<BatchExportResult> {
    const extractImages = getImageMode() === 'files'
    const filesEnabled = getFilesEnabled()
    const partInfo: PartInfo | undefined = (partIndex != null && totalParts != null)
        ? { part: partIndex, total: totalParts }
        : undefined

    return runBatchExport({
        conversations: apiConversations,
        extWithDot: '.json',
        zipName: buildZipFileName('json', projectName, partInfo),
        target,
        buildConversation: async (rawConversation) => {
            const assets = new Map<string, string>()
            const files: ConversationFiles = new Map()
            const skippedFiles: SkippedFile[] = []
            let prepared = extractImages
                ? await extractImageFiles(rawConversation, assets)
                : rawConversation
            if (filesEnabled) prepared = await saveConversationFiles(prepared, files, skippedFiles)
            const fileName = getFileNameWithFormat(fileNameFormat, 'json', {
                title: prepared.title || 'ChatGPT Conversation',
                chatId: prepared.id,
                createTime: prepared.create_time,
                updateTime: prepared.update_time,
            })
            return {
                fileName,
                content: conversationToJson(prepared),
                assets,
                files,
                skippedFiles,
            }
        },
    })
}

function conversationToJson(conversation: ApiConversationWithId | ApiConversationWithId[]) {
    return JSON.stringify(conversation)
}
