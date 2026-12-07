const API_MAPPING: Record<string, string> = {
    'https://chat.openai.com': 'https://chat.openai.com/backend-api',
    'https://chatgpt.com': 'https://chatgpt.com/backend-api',
}

export const baseUrl = new URL(location.href).origin
export const apiUrl = API_MAPPING[baseUrl]

export const KEY_LANGUAGE = 'exporter:language'
export const KEY_FILENAME_FORMAT = 'exporter:filename_format'
export const KEY_TIMESTAMP_ENABLED = 'exporter:enable_timestamp'
export const KEY_TIMESTAMP_24H = 'exporter:timestamp_24h'
export const KEY_TIMESTAMP_MARKDOWN = 'exporter:timestamp_markdown'
export const KEY_TIMESTAMP_HTML = 'exporter:timestamp_html'
export const KEY_META_ENABLED = 'exporter:enable_meta'
export const KEY_META_LIST = 'exporter:meta_list'
export const KEY_THINKING_ENABLED = 'exporter:enable_thinking'
export const KEY_SOURCES_ENABLED = 'exporter:enable_sources'
export const KEY_PROMPT_HEADINGS_ENABLED = 'exporter:enable_prompt_headings'
export const KEY_IMAGE_MODE = 'exporter:image_mode'
export const KEY_FILES_ENABLED = 'exporter:enable_files'
export const KEY_EXPORT_ALL_LIMIT = 'exporter:export_all_limit'
/** Records from before exports were tracked per format. Read only, as a starting point. */
export const KEY_EXPORTED_UPDATE_TIMES = 'exporter:exported_update_times'
export const KEY_EXPORTED_UPDATE_TIMES_BY_FORMAT = 'exporter:exported_update_times_by_format'
export const KEY_EXPORT_TO_FOLDER = 'exporter:export_to_folder'

export const KEY_OAI_LOCALE = 'oai/apps/locale'

/**
 * Fixed batch size for both the per-conversation API fetch loop and each
 * generated download archive.  Not user-configurable—kept at 100 to stay
 * well within ChatGPT web-session rate limits.
 */
export const EXPORT_OPERATION_BATCH = 100
