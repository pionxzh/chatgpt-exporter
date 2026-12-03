#!/usr/bin/env node
/**
 * Turn a real ChatGPT conversation into a test fixture with no real content.
 *
 *   node scripts/sanitize-conversation.mjs <export.json> <fixture.json> [index]
 *
 * The input is an API conversation, or a batch `JSON` export (an array),
 * where `index` picks the conversation (default 0).
 *
 * Keeps the tree, roles, content types, channels, recipients and the
 * metadata the exporter reads. Every text is replaced by a placeholder
 * numbered in order of appearance, and identical originals share one, so
 * dedup behavior is preserved. Node and message ids are renumbered, image
 * pointers become `sediment://file_N` (or `file-service://file_N`), and tool
 * names that are not well known become `internal_tool`.
 *
 * Markers such as `\uE200cite\uE202turn0search1\uE201` stay in the text, with the text
 * around them replaced. Content references, legacy citations and the
 * Markdown and component results of interactive replies keep their shape:
 * strings become placeholders, URLs become `https://example.com/url-N`,
 * numbers are renumbered, and a marker and the reference that matches it
 * stay equal.
 *
 * Only the fixture may be committed. The input is someone's private chat.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'

const KNOWN_TOOLS = ['web.run', 'web', 'python', 'api_tool', 'api_tool.call_tool', 'container.exec', 'container.download', 'canmore']
const KEEP_META = ['model_slug', 'is_thinking_preamble_message', 'is_visually_hidden_from_conversation', 'finished_duration_sec', 'reasoning_title', 'is_canvas_block']

const [input, output, index = '0'] = process.argv.slice(2)
if (!input || !output) {
    console.error('Usage: node scripts/sanitize-conversation.mjs <export.json> <fixture.json> [index]')
    process.exit(1)
}

const data = JSON.parse(readFileSync(input, 'utf8'))
const conversation = Array.isArray(data) ? data[Number(index)] : data
const { mapping } = conversation

// Number nodes breadth-first from the root, so ids follow the tree.
const root = Object.keys(mapping).find(id => !mapping[id].parent)
const order = []
for (const queue = [root]; queue.length > 0;) {
    const id = queue.shift()
    order.push(id)
    queue.push(...(mapping[id].children ?? []))
}
const ids = new Map(order.map((id, i) => [id, `n${i}`]))

const placeholders = new Map()
const counts = new Map()
function placeholder(kind, text) {
    if (!text) return text
    const key = `${kind}\0${text}`
    if (!placeholders.has(key)) {
        const count = (counts.get(kind) ?? 0) + 1
        counts.set(kind, count)
        placeholders.set(key, `${kind} ${count}`)
    }
    return placeholders.get(key)
}

const isKnownTool = name => KNOWN_TOOLS.some(tool => name === tool || name.startsWith(`${tool}.`))

/** U+E200, a name, fields each after U+E202, then U+E201 */
const MarkerRegex = /\uE200([^\uE200\uE201\uE202]*)((?:\uE202[^\uE200\uE201]*)*)\uE201/gu
/** Ids that tie markers to references and sources, such as `turn0search1` */
const RefIdRegex = /^turn\d+[a-z_]*\d*$/
const UrlRegex = /^(?:https?:)?\/\//
/** String values that name a kind of thing rather than hold content */
const ENUM_KEYS = new Set(['type', 'widget_type', 'hidden_reason', 'componentName', 'content_type', 'aspect_ratio', 'layout', 'status', 'presentation', 'image_fit', 'citation_format_type', 'textdoc_type', 'mime_type', 'message_type'])
const CHART_KEYS = new Set(['xKey', 'dataKey'])
/** Placeholder kind for a string under this key */
const KEY_KINDS = { title: 'title', image_search_query: 'query', query: 'query', code: 'code' }

/**
 * Replace the text in a string and keep its markers. Whitespace around each
 * run stays, since merging and code fences depend on it.
 */
function cleanText(kind, text) {
    if (typeof text !== 'string') return text
    let result = ''
    let last = 0
    for (const match of text.matchAll(MarkerRegex)) {
        result += cleanRun(kind, text.slice(last, match.index))
        result += cleanMarker(match[1], match[2])
        last = match.index + match[0].length
    }
    return result + cleanRun(kind, text.slice(last))
}

/** Placeholder of every text run, so a reference matching a run gets the same one */
const runs = new Map()

/** With no kind, reuse the placeholder of an identical run in the text */
function cleanRun(kind, run) {
    const body = run.trim()
    if (!body) return run
    const start = run.indexOf(body)
    const clean = kind ? placeholder(kind, body) : runs.get(body) ?? placeholder('ref text', body)
    if (kind && !runs.has(body)) runs.set(body, clean)
    return run.slice(0, start) + clean + run.slice(start + body.length)
}

function cleanMarker(name, fields) {
    const cleanName = /^[a-z_\d]+$/.test(name) ? name : placeholder('ref text', name)
    const cleanFields = fields.split('\uE202').slice(1).map((field) => {
        if (RefIdRegex.test(field)) return field
        try {
            return JSON.stringify(cleanJson(JSON.parse(field)))
        }
        catch {
            return cleanString('', field)
        }
    })
    return `\uE200${[cleanName, ...cleanFields].join('\uE202')}\uE201`
}

/** A Markdown link, as in the `alt` of a reference: `([Title](url))` */
const MarkdownLinkRegex = /\[([^\]]*)\]\(([^)\s]*)\)/g
/** Text between links that holds no content, such as `(`, `)` or `, ` */
const LinkPunctuationRegex = /^[\s(),.;:]*$/

const hasLinks = text => new RegExp(MarkdownLinkRegex.source).test(text)
const cleanUrl = url => `https://example.com/${placeholder('url', url).replace(' ', '-')}`

/** Keep the links, so the exporter still draws them */
function cleanLinks(text) {
    const cleanPart = part => LinkPunctuationRegex.test(part) ? part : placeholder('ref text', part.trim())
    let result = ''
    let last = 0
    for (const match of text.matchAll(MarkdownLinkRegex)) {
        result += cleanPart(text.slice(last, match.index))
        result += `[${placeholder('title', match[1])}](${UrlRegex.test(match[2]) ? cleanUrl(match[2]) : placeholder('ref text', match[2])})`
        last = match.index + match[0].length
    }
    return result + cleanPart(text.slice(last))
}

function cleanString(key, value) {
    if (ENUM_KEYS.has(key) || RefIdRegex.test(value)) return value
    if (key === 'matched_text') return cleanText(null, value)
    if (UrlRegex.test(value)) return cleanUrl(value)
    if (hasLinks(value)) return cleanLinks(value)
    return placeholder(KEY_KINDS[key] ?? 'ref text', value)
}

/**
 * Numbers in references and widgets can be real data, such as the
 * coordinates and ratings of a place or the values of a chart. Number them
 * in order of appearance instead, the same number for the same original.
 */
const numbers = new Map()
function cleanNumber(value) {
    if (!numbers.has(value)) numbers.set(value, numbers.size + 1)
    return numbers.get(value)
}

/**
 * Keep the shape of any JSON and replace its strings and numbers. An array
 * element is cleaned with the key of its array. A chart names its columns in
 * `xKey` and `dataKey` and uses those names as keys of its rows, so such
 * keys get the same placeholder as the name.
 */
function cleanJson(value, key = '') {
    const strings = new Map()
    const walk = (value, key) => {
        if (typeof value === 'string') {
            const clean = cleanString(key, value)
            if (CHART_KEYS.has(key)) strings.set(value, clean)
            return clean
        }
        if (typeof value === 'number') return cleanNumber(value)
        if (Array.isArray(value)) return value.map(item => walk(item, key))
        if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]))
        return value
    }
    const rename = (value) => {
        if (Array.isArray(value)) return value.map(rename)
        if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [strings.get(k) ?? k, rename(v)]))
        return value
    }
    return rename(walk(value, key))
}

/** References into the text. Their indices point into the original text, so drop them. */
function cleanReferences(refs) {
    return cleanJson(refs.map(({ start_idx, end_idx, ...ref }) => ref))
}

/** Interactive replies: the exporter reads the Markdown version and the component results */
function cleanInteractive(dil, kind) {
    const result = {}
    if (typeof dil.fallbackMarkdown === 'string') result.fallbackMarkdown = cleanText(kind, dil.fallbackMarkdown)
    const components = dil.appData?.opGenui?.componentResults
    if (components) {
        // Keys are ids, renumber them
        const entries = Object.values(components).map((component, i) => [`component_${i}`, cleanJson(component)])
        result.appData = { opGenui: { componentResults: Object.fromEntries(entries) } }
    }
    return result
}

function cleanContent(message) {
    const { content, author } = message
    const metadata = message.metadata ?? {}
    const type = content.content_type

    switch (type) {
        case 'thoughts':
            return {
                content_type: type,
                thoughts: content.thoughts.map(thought => ({
                    summary: placeholder('summary', thought.summary ?? ''),
                    content: placeholder('thought', thought.content ?? ''),
                })),
            }
        case 'reasoning_recap':
            return { content_type: type, content: `Thought for ${metadata.finished_duration_sec ?? 0}s` }
        case 'text': {
            if (message.recipient?.startsWith('canmore.')) return { content_type: type, parts: [cleanCanvasCall(content.parts.join(''))] }
            const kind = textKind(message)
            return { content_type: type, parts: content.parts.map(part => cleanText(kind, part)) }
        }
        case 'multimodal_text': {
            const kind = author.role === 'user' ? 'question' : `${author.role} text`
            const parts = content.parts.flatMap((part) => {
                if (typeof part === 'string') return [cleanText(kind, part)]
                if (part.content_type !== 'image_asset_pointer') return []
                return [{
                    content_type: part.content_type,
                    asset_pointer: cleanPointer(part.asset_pointer),
                    width: part.width,
                    height: part.height,
                }]
            })
            return { content_type: type, parts }
        }
        case 'code':
            // Canvas calls from 2026 come as code
            if (message.recipient?.startsWith('canmore.')) return { content_type: type, language: content.language ?? 'unknown', text: cleanCanvasCall(content.text ?? '') }
            return { content_type: type, language: content.language ?? 'unknown', text: placeholder('code', content.text ?? '') }
        case 'execution_output':
            return { content_type: type, text: placeholder('output', content.text ?? '') }
        case 'model_editable_context':
            return { content_type: type, model_set_context: placeholder('memory', content.model_set_context ?? '') }
        default:
            throw new Error(`Unhandled content_type: ${type}`)
    }
}

/**
 * A Canvas call is JSON. Keep its shape and replace the texts. Patterns made
 * only of regex syntax, like `.*` or `$`, hold no content and stay, so the
 * fixture keeps full rewrites and appends.
 */
function cleanCanvasCall(text) {
    let body
    try {
        body = JSON.parse(text)
    }
    catch {
        return placeholder('canvas call', text)
    }
    const keepPattern = pattern => /^[\s.*+?^$()[\]{}|\\sS]*$/.test(pattern) ? pattern : placeholder('pattern', pattern)
    const result = {}
    if ('name' in body) result.name = placeholder('canvas title', body.name)
    if ('type' in body) result.type = body.type
    if ('content' in body) result.content = placeholder('canvas', body.content)
    if (Array.isArray(body.updates)) {
        result.updates = body.updates.map(update => ({
            pattern: keepPattern(update.pattern ?? ''),
            ...('multiple' in update ? { multiple: update.multiple } : {}),
            replacement: placeholder('canvas', update.replacement ?? ''),
        }))
    }
    if (Array.isArray(body.comments)) {
        result.comments = body.comments.map(comment => ({
            pattern: keepPattern(comment.pattern ?? ''),
            comment: placeholder('comment', comment.comment ?? ''),
        }))
    }
    return JSON.stringify(result)
}

/** Ids and versions drive the Canvas replay, the title is the user's */
function cleanCanvasMeta(canvas) {
    const keep = ['textdoc_type', 'version', 'from_version', 'create_source', 'is_failure', 'error_type']
    const result = Object.fromEntries(keep.filter(key => key in canvas).map(key => [key, canvas[key]]))
    if (canvas.textdoc_id) result.textdoc_id = placeholder('textdoc', canvas.textdoc_id).replace(' ', '_')
    if (canvas.title) result.title = placeholder('canvas title', canvas.title)
    return result
}

/** Older uploads use file-service, which the exporter resolves too */
function cleanPointer(pointer) {
    const scheme = pointer.startsWith('file-service://') ? 'file-service' : 'sediment'
    return `${scheme}://${placeholder('file', pointer).replace(' ', '_')}`
}

/** Code execution output, with the images it drew */
function cleanAggregateResult(result) {
    return {
        code: placeholder('code', result.code ?? ''),
        messages: (result.messages ?? []).map(msg => msg.message_type === 'image'
            ? { message_type: 'image', image_url: cleanPointer(msg.image_url), width: msg.width, height: msg.height }
            : { message_type: msg.message_type }),
    }
}

function textKind(message) {
    if (message.metadata?.is_thinking_preamble_message) return 'preamble'
    if (message.author.role === 'user') return 'question'
    return message.channel === 'final' ? 'answer' : `${message.author.role} text`
}

function cleanMessage(message, nodeId) {
    // Content first, so references can reuse the placeholders of its text
    const content = cleanContent(message)
    const source = message.metadata ?? {}
    const metadata = Object.fromEntries(KEEP_META.filter(key => key in source).map(key => [key, source[key]]))
    if (metadata.reasoning_title) metadata.reasoning_title = placeholder('activity', metadata.reasoning_title)
    if (source.canvas) metadata.canvas = cleanCanvasMeta(source.canvas)
    if (source.content_references?.length) metadata.content_references = cleanReferences(source.content_references)
    if (source.citations?.length) metadata.citations = cleanJson(source.citations)
    if (source._cite_metadata) metadata._cite_metadata = cleanJson(source._cite_metadata)
    if (source.model_dil_v2) metadata.model_dil_v2 = cleanInteractive(source.model_dil_v2, textKind(message))
    // Each run of a scheduled task stays its own reply
    if (source.automation_id) metadata.automation_id = placeholder('automation', source.automation_id).replace(' ', '_')
    if (source.attachments?.length) metadata.attachments = cleanJson(source.attachments)
    if (source.aggregate_result) metadata.aggregate_result = cleanAggregateResult(source.aggregate_result)

    const recipient = message.recipient === 'all' || isKnownTool(message.recipient) ? message.recipient : 'internal_tool'
    const result = {
        id: `m-${nodeId}`,
        author: { role: message.author.role },
        content,
        recipient,
    }
    // Tool names can be obfuscated per account
    if (message.author.name) result.author.name = isKnownTool(message.author.name) ? message.author.name : 'internal_tool'
    if (message.channel) result.channel = message.channel
    if (Object.keys(metadata).length > 0) result.metadata = metadata
    return result
}

const fixtureMapping = {}
for (const id of order) {
    const node = mapping[id]
    const nodeId = ids.get(id)
    fixtureMapping[nodeId] = {
        id: nodeId,
        children: (node.children ?? []).map(child => ids.get(child)),
        ...(node.parent ? { parent: ids.get(node.parent) } : {}),
        ...(node.message ? { message: cleanMessage(node.message, nodeId) } : {}),
    }
}

const fixture = {
    id: 'fixture',
    title: 'Fixture',
    create_time: 1,
    update_time: 2,
    current_node: ids.get(conversation.current_node),
    mapping: fixtureMapping,
}
writeFileSync(output, `${JSON.stringify(fixture, null, 2)}\n`)

// Report every string that is not a placeholder or a known value, for a last manual check.
const allowed = /^(?:question|answer|preamble|summary|thought|activity|code|output|user text|assistant text|tool text|canvas|canvas title|canvas call|pattern|comment|memory|ref text|title|query) \d+$|^Thought for \d+s$|^(?:sediment|file-service):\/\/file_\d+$|^https:\/\/example\.com\/url-\d+$|^(?:textdoc|component|automation)_\d+$|^m?-?n\d+$/
const known = new Set(['fixture', 'Fixture', 'all', 'internal_tool', 'unknown', 'final', 'commentary', 'user', 'assistant', 'tool', 'system', ...KNOWN_TOOLS])
const leftovers = new Set()
const skipKeys = new Set(['model_slug', 'language', 'create_source', 'error_type', ...ENUM_KEYS])
/** Check each text run and marker field on its own */
function checkText(text) {
    let last = 0
    for (const match of text.matchAll(MarkerRegex)) {
        checkValue(text.slice(last, match.index))
        // Marker names, such as `cite` or `image_group`, are ChatGPT's
        if (!/^[a-z_\d]+$/.test(match[1])) checkValue(match[1])
        for (const field of match[2].split('\uE202').slice(1)) checkValue(field)
        last = match.index + match[0].length
    }
    if (last > 0) checkValue(text.slice(last))
    return last > 0
}
function checkValue(raw) {
    // Text runs keep the whitespace around them
    const value = raw.trim()
    if (!value) return
    if (value.startsWith('{') || value.startsWith('[')) {
        try {
            JSON.stringify(JSON.parse(value), check)
            return
        }
        catch {}
    }
    if (checkText(value)) return
    if (hasLinks(value)) {
        for (const part of value.split(MarkdownLinkRegex)) {
            if (!LinkPunctuationRegex.test(part)) checkValue(part)
        }
        return
    }
    if (!allowed.test(value) && !known.has(value) && !isKnownTool(value) && !RefIdRegex.test(value)) leftovers.add(value)
}
function check(key, value) {
    // Keys can hold content too, like the series of a chart
    if (key && !/^[\w$-]+$/.test(key)) checkValue(key)
    if (typeof value !== 'string' || !value || skipKeys.has(key)) return value
    if (key === 'pattern' && /^[\s.*+?^$()[\]{}|\\sS]*$/.test(value)) return value
    // A Canvas call is JSON in a string, so this checks the strings inside it
    checkValue(value)
    return value
}
JSON.stringify(fixture, check)
if (leftovers.size > 0) {
    console.warn(`Check these strings before committing:\n${[...leftovers].map(s => `  ${JSON.stringify(s)}`).join('\n')}`)
}
console.log(`Wrote ${output} (${order.length} nodes)`)
