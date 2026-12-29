import { describe, expect, it } from 'vitest'
import { protectMath, toBracketDelimiters } from '../src/utils/latex'
import { fromMarkdown, toHtml, toMarkdown } from '../src/utils/markdown'
import { escapeHtml } from '../src/exporter/htmlTemplate'

// Same steps as the markdown exporter
function format(input: string) {
    const { text, restore } = protectMath(input)
    return restore(toMarkdown(fromMarkdown(text), text))
}

describe('math in markdown export', () => {
    it('puts display math between `$$` lines (#281)', () => {
        expect(format('Softmax:\n\n\\[\np_i = \\frac{e^{z_i}}{\\sum_j e^{z_j}}\n\\]\n\nDone.'))
            .toBe('Softmax:\n\n$$\np_i = \\frac{e^{z_i}}{\\sum_j e^{z_j}}\n$$\n\nDone.\n')
        expect(format('\\[ a_1 * b_1 \\]'))
            .toBe('$$\na_1 * b_1\n$$\n')
    })

    it('keeps display math inside its list item', () => {
        expect(format('1. **Mean:**\n   \\[\n   m = \\frac{S}{n}\n   \\]\n2. Next step'))
            .toBe('1. **Mean:**\n   $$\n   m = \\frac{S}{n}\n   $$\n2. Next step\n')
        // The list is written with less indentation, and the formula keeps its own
        expect(format('1. Solve:\n    - Both equations\n\n        \\[\n        \\begin{aligned}\n          a &= 1 \\\\\n          b &= 2\n        \\end{aligned}\n        \\]'))
            .toBe('1. Solve:\n   - Both equations\n\n     $$\n     \\begin{aligned}\n       a &= 1 \\\\\n       b &= 2\n     \\end{aligned}\n     $$\n')
        // Not indented in the reply, but part of the list item
        expect(format('- Area:\n\\[\nA = \\pi r^2\n\\]'))
            .toBe('- Area:\n  $$\n  A = \\pi r^2\n  $$\n')
    })

    it('keeps display math inside its quote', () => {
        expect(format('> Area:\n> \\[\n> A = \\pi r^2\n> \\]\n>\n> Done.'))
            .toBe('> Area:\n> $$\n> A = \\pi r^2\n> $$\n>\n> Done.\n')
        // The rule makes the line above a heading
        expect(format('> \\[ a = 1 \\]\n> ---'))
            .toBe('> ## $$a = 1$$\n')
    })

    it('keeps display math inside a list item that starts with it', () => {
        expect(format('-\n  \\[\n  a\n  \\]\n- b'))
            .toBe('- $$\n  a\n  $$\n- b\n')
        expect(format('> 10.\n>     \\[\n>     a\n>     \\]'))
            .toBe('> 10. $$\n>     a\n>     $$\n')
    })

    it('writes math next to text on one line', () => {
        expect(format('> Area:\n> \\[\n> A\n> = \\pi r^2\n> \\] (given)'))
            .toBe('> Area:\n> $$A = \\pi r^2$$ (given)\n')
        expect(format('- > With `r` as \\(a\n  > > b\\).'))
            .toBe('- > With `r` as $a > b$.\n')
        // The rule makes the line above a heading, which has to stay on one line
        expect(format('\\[\na\n=\nb\n\\]\n---'))
            .toBe('## $$a = b$$\n')
        expect(format('\\[\na % first\n+ 5\\% \\\\% second\n+ b\n\\].'))
            .toBe('$$a + 5\\% \\\\ + b$$.\n')
    })

    it('does not join two formulas and the text between them', () => {
        expect(format('\\[x = 1\\] and \\[x = 2\\]'))
            .toBe('$$x = 1$$ and $$x = 2$$\n')
        expect(format('\\[ a = 1 \\] (given)\n\nSo:\n\n\\[ b = 2 \\]'))
            .toBe('$$a = 1$$ (given)\n\nSo:\n\n$$\nb = 2\n$$\n')
    })

    it('keeps inline math intact', () => {
        expect(format('Here \\(h_1\\) and \\( z * 2 \\) are vectors, and $$x_1$$ too.'))
            .toBe('Here $h_1$ and $z * 2$ are vectors, and $$x_1$$ too.\n')
    })

    it('can put formulas back as written, without converting delimiters', () => {
        const input = 'Text\n  \\[\n  a_1\n  \\]\nand \\(b\\), $c$, $$d$$.'
        const { text, restoreSource } = protectMath(input)
        expect(text).not.toContain('a_1')
        expect(restoreSource(text)).toBe(input)
    })

    it('leaves code untouched', () => {
        const input = 'Match brackets:\n\n```js\nconst re = /\\[(\\d+)\\]/\n```\n\nor `\\(x\\)` inline, then \\(y_1\\).'
        expect(format(input))
            .toBe('Match brackets:\n\n```js\nconst re = /\\[(\\d+)\\]/\n```\n\nor `\\(x\\)` inline, then $y_1$.\n')
    })

    it('leaves prices alone', () => {
        expect(format('| NT$1,000 | **NT$2,500** |\n| --- | --- |\n| a | b |'))
            .toBe('| NT$1,000 | **NT$2,500** |\n| -------- | ------------ |\n| a        | b            |\n')
    })
})

// Same steps as the HTML exporter
function formatHtml(input: string) {
    const { text, restore } = protectMath(input)
    return restore(toHtml(text), formula => escapeHtml(toBracketDelimiters(formula)))
}

describe('math in HTML export', () => {
    it('keeps multi-line display math intact (#264)', () => {
        expect(formatHtml('Sum:\n\n\\[\n\\begin{aligned}\nS\n&= a\\,b \\\\\n=\nc\n\\end{aligned}\n\\]\n\nDone.'))
            .toBe('<p>Sum:</p>\n<p>\\[\n\\begin{aligned}\nS\n&amp;= a\\,b \\\\\n=\nc\n\\end{aligned}\n\\]</p>\n<p>Done.</p>')
    })

    it('leaves the quote marker out of the formula', () => {
        expect(formatHtml('> \\[\n> a\n> > b\n> \\]'))
            .toBe('<blockquote>\n<p>\\[\na\n&gt; b\n\\]</p>\n</blockquote>')
        expect(formatHtml('> \\[\n> a\n> \\] (given)'))
            .toBe('<blockquote>\n<p>\\[a\\] (given)</p>\n</blockquote>')
    })

    it('keeps math outside code in a message that has code', () => {
        expect(formatHtml('Then \\(x_1\\):\n\n```\n\\[a\\]\n```'))
            .toBe('<p>Then \\(x_1\\):</p>\n<pre><code>\\[a\\]\n</code></pre>')
    })

    it('escapes HTML inside formulas', () => {
        expect(formatHtml('\\(a<b\\)')).toBe('<p>\\(a&lt;b\\)</p>')
    })

    it('marks only recognized math for KaTeX', () => {
        expect(formatHtml('Plans cost $5 and $10, and $x^2$ grows.'))
            .toBe('<p>Plans cost $5 and $10, and \\(x^2\\) grows.</p>')
        expect(formatHtml('Also $$E = mc^2$$ here.'))
            .toBe('<p>Also \\[E = mc^2\\] here.</p>')
    })
})
