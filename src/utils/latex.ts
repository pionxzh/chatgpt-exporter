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

    const text = input.split(CodeRegex).map((part, index) => {
        if (index % 2 === 1) return part

        return part.replace(MathRegex, (...args) => {
            const match: string = args[0]
            const groups: Record<string, string | undefined> = args.at(-1)
            if (groups.block != null) {
                const { blockStart = '', prefix = '' } = groups
                const start = `${blockStart}${prefix}`
                blocks.add(formulas.length)
                return `${start}${placeholder(`$$\n${removePrefix(groups.block, prefix).trim()}\n$$`, match.slice(start.length))}`
            }
            if (groups.display != null) return placeholder(`$$${groups.display.trim()}$$`, match)
            if (groups.inline != null) return placeholder(`$${groups.inline.trim()}$`, match)
            return placeholder(groups.dollarBlock ?? groups.dollarInline ?? '', match)
        })
    }).join('')

    return {
        text,
        restore: (output, escape = value => value) => output.replace(/(^[ \t>]*)?╬(\d+)╬/gm, (match, prefix = '', index: string) => {
            const formula = formulas[Number(index)]
            if (formula == null) return match
            const lines = blocks.has(Number(index)) ? formula.split('\n').join(`\n${prefix}`) : formula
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
 * Rewrite a formula from `protectMath` with `\( \)` or `\[ \]` delimiters.
 * The HTML export only renders those, so a `$` in plain text, such as a
 * price, is not taken for math.
 */
export function toBracketDelimiters(formula: string): string {
    const display = /^\$\$([\s\S]*)\$\$$/.exec(formula)
    if (display) return `\\[${display[1]}\\]`
    return `\\(${formula.slice(1, -1)}\\)`
}
