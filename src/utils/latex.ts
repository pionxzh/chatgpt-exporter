// Fenced code blocks and inline code keep their backslashes and dollar signs.
const CodeRegex = /(```[\s\S]*?(?:```|$)|`[^`\n]+`)/

// ChatGPT writes display math as `\[ ... \]` and inline math as `\( ... \)`.
// Display math on its own lines becomes a `$$` block, which every markdown
// editor supports; `$$` inside a sentence and `$` inline math are kept as is.
// `prefix` is what a list item or quote around the block puts before each line.
// With a `---` line right below, markdown reads the line as a heading, where a
// block would not fit.
const MathRegex = new RegExp([
    /(?<blockStart>^|\n)(?<prefix>[ \t>]*)\\\[(?<block>(?:(?!\\\])[\s\S])+?)\\\][ \t]*(?=\n(?![ \t>]*(?:-+|=+)[ \t]*(?:\n|$))|$)/.source,
    /\\\[(?<display>[\s\S]+?)\\\]/.source,
    /\\\((?<inline>[\s\S]+?)\\\)/.source,
    /(?<dollarBlock>\$\$[\s\S]+?\$\$)/.source,
    /(?<=^|\s)(?<dollarInline>\$[^\s$][^$\n]*\$)(?=\s|$)/.source,
].join('|'), 'g')

// Quote and list markers a line starts with
const LinePrefix = /^(?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*/

/**
 * Convert math to `$` delimiters and swap it for placeholders, so a markdown
 * round trip does not escape it. `restore` puts the formulas back, passed
 * through `escape` when the output is HTML.
 */
export function protectMath(input: string): {
    text: string
    restore: (text: string, escape?: (formula: string) => string) => string
    /** Puts the formulas back as they were written in `input`, without converting the delimiters */
    restoreSource: (text: string) => string
} {
    const formulas: string[] = []
    const sources: string[] = []
    // Formulas written as a `$$` block, where every line needs the prefix
    const blocks = new Set<number>()
    const placeholder = (formula: string, source: string) => {
        sources.push(source)
        return `╬${formulas.push(formula) - 1}╬`
    }

    let partStart = 0
    const text = input.split(CodeRegex).map((part, index) => {
        const start = partStart
        partStart += part.length
        if (index % 2 === 1) return part

        return part.replace(MathRegex, (...args) => {
            const match: string = args[0]
            const groups: Record<string, string | undefined> = args.at(-1)
            if (groups.block != null) {
                const { blockStart = '', prefix = '' } = groups
                const lineStart = `${blockStart}${prefix}`
                blocks.add(formulas.length)
                return `${lineStart}${placeholder(`$$\n${removePrefix(groups.block, prefix).trim()}\n$$`, match.slice(lineStart.length))}`
            }
            const offset = start + (args.at(-3) as number)
            if (groups.display != null) return placeholder(`$$${toOneLine(groups.display, input, offset)}$$`, match)
            if (groups.inline != null) return placeholder(`$${toOneLine(groups.inline, input, offset)}$`, match)
            return placeholder(groups.dollarBlock ?? groups.dollarInline ?? '', match)
        })
    }).join('')

    return {
        text,
        restore: (output, escape = value => value) => output.replace(new RegExp(`(${LinePrefix.source})?╬(\\d+)╬`, 'gm'), (match, prefix = '', index: string) => {
            const formula = formulas[Number(index)]
            if (formula == null) return match
            // Lines after a list marker are indented by its width
            const linePrefix = prefix.replace(/[^\s>]/g, ' ')
            const lines = blocks.has(Number(index)) ? formula.split('\n').join(`\n${linePrefix}`) : formula
            return `${prefix}${escape(lines)}`
        }),
        restoreSource: output => output.replace(/╬(\d+)╬/g, (match, index: string) => sources[Number(index)] ?? match),
    }
}

/** Removes the `prefix` of the first line from the lines after it, as far as they have it. */
function removePrefix(block: string, prefix: string): string {
    const quotes = prefix.split('>').length - 1
    const spaces = prefix.length - prefix.lastIndexOf('>') - 1
    return block.replace(new RegExp(`\\n(?:[ \\t]*>){0,${quotes}}[ \\t]{0,${spaces}}`, 'g'), '\n')
}

/**
 * Joins the lines of a formula that shares its line with text. Its other lines
 * would hold quote markers, and could read as markdown, such as a lone `=`.
 * `offset` is where the formula starts in `input`.
 */
function toOneLine(formula: string, input: string, offset: number): string {
    if (!formula.includes('\n')) return formula.trim()

    const line = input.slice(input.lastIndexOf('\n', offset - 1) + 1, offset)
    const prefix = LinePrefix.exec(line)?.[0] ?? ''
    return removePrefix(formula, prefix)
        .split('\n')
        // A `%` comment would take the lines joined after it along
        .map(part => part.replace(/(?<!\\)((?:\\\\)*)%.*/, '$1').trim())
        .filter(Boolean)
        .join(' ')
}

/**
 * Rewrite a formula from `protectMath` with `\( \)` or `\[ \]` delimiters.
 * The HTML export only renders those, so a `$` in plain text, such as a
 * price, is not taken for math.
 */
export function toBracketDelimiters(formula: string): string {
    const display = /^\$\$([\s\S]*)\$\$$/.exec(formula)
    if (display) return `\\[${display[1]}\\]`
    return `\\(${formula.slice(1, -1)}\\)`
}
