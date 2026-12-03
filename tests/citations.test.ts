import { describe, expect, it } from 'vitest'
import { transformContentReferences } from '../src/utils/citations'
import type { ConversationNodeMessage } from '../src/api'

// Shape of shopping answers: products carry `safe_urls: ['']` and links without a URL.
const productList = 'products{"selections":[["turn0product1","Product A"],["turn0product2","Product B"]]}'
const productA = 'product_entity["turn0product1","Product A"]'

const metadata = {
    content_references: [
        {
            type: 'products',
            matched_text: productList,
            start_idx: 0,
            end_idx: 0,
            safe_urls: [''],
            refs: [],
            alt: '### [Product A]()\n*$10.00*\n\n### [Product B]()\n*$20.00*',
        },
        {
            type: 'product_entity',
            matched_text: productA,
            start_idx: 0,
            end_idx: 0,
            safe_urls: [''],
            refs: [],
            alt: '[Product A]()',
        },
    ],
} as ConversationNodeMessage['metadata']

const input = `${productList}\n\n- **${productA}** - Reliable choice.`
const expected = '### Product A\n*$10.00*\n\n### Product B\n*$20.00*\n\n- **Product A** - Reliable choice.'

describe('transformContentReferences', () => {
    it('keeps product names in markdown', () => {
        expect(transformContentReferences(input, metadata)).toBe(expected)
    })

    it('keeps product names in text', () => {
        expect(transformContentReferences(input, metadata, { output: 'text', inlineReferenceMode: 'alt', includeSourceList: false }))
            .toBe(expected)
    })
})

describe('file citations', () => {
    const file = (line: string, name: string) => ({
        type: 'file',
        matched_text: `fileciteturn1file0${line}`,
        start_idx: 0,
        end_idx: 0,
        name,
    })
    const hidden = {
        type: 'hidden',
        matched_text: 'fileciteturn2file0L2-L2',
        start_idx: 0,
        end_idx: 0,
        invalid: true,
    }
    const metadata = {
        content_references: [file('L1-L4', 'notes.md'), file('L9-L12', 'notes.md'), file('L20-L21', 'cost$&.md'), hidden],
    } as unknown as ConversationNodeMessage['metadata']
    const [first, second, dollar] = metadata!.content_references!.map(ref => ref.matched_text)

    it('shows the file name once for adjacent citations of the same file', () => {
        expect(transformContentReferences(`A claim. ${first} ${second}\n\nNext.`, metadata))
            .toBe('A claim. (notes.md)\n\nNext.')
    })

    it('inserts file names verbatim and drops hidden citations', () => {
        expect(transformContentReferences(`A. ${dollar} B. ${hidden.matched_text}`, metadata))
            .toBe('A. (cost$&.md) B. ')
    })
})

describe('image search results', () => {
    const group = {
        type: 'image_group',
        matched_text: 'image_group{"query":["a"]}',
        start_idx: 0,
        end_idx: 0,
        safe_urls: ['https://cdn.example/a.jpg', 'https://cdn.example/b.jpg'],
        alt: '![Image](https://cdn.example/a.jpg)\n\n![Image](https://cdn.example/b.jpg)',
        images: [
            { image_result: { title: 'Page [A]', url: 'https://a.example/', content_url: 'https://cdn.example/a.jpg' } },
            { image_result: { title: 'Page B', content_url: 'https://cdn.example/b.jpg' } },
        ],
    }
    const single = {
        type: 'image_v2',
        matched_text: 'iturn0image0',
        start_idx: 0,
        end_idx: 0,
        safe_urls: ['https://cdn.example/c.jpg'],
        alt: '[![Page C](https://cdn.example/thumb.jpg)](https://c.example/)',
        images: [{ title: 'Page C', url: 'https://c.example/', content_url: 'https://cdn.example/c.jpg' }],
    }
    const withoutImages = { ...group, matched_text: 'image_group{"query":["b"]}', images: [] }
    const metadata = { content_references: [group, single, withoutImages] } as unknown as ConversationNodeMessage['metadata']

    it('links each image to its page, titled by the page', () => {
        expect(transformContentReferences(group.matched_text, metadata)).toBe(
            '[![Page \\[A\\]](<https://cdn.example/a.jpg>)](<https://a.example/>)\n\n![Page B](<https://cdn.example/b.jpg>)',
        )
        expect(transformContentReferences(single.matched_text, metadata))
            .toBe('[![Page C](<https://cdn.example/c.jpg>)](<https://c.example/>)')
    })

    it('falls back to the alt text', () => {
        expect(transformContentReferences(withoutImages.matched_text, metadata)).toBe(group.alt)
        expect(transformContentReferences(group.matched_text, metadata, { output: 'text', inlineReferenceMode: 'alt' })).toBe(group.alt)
    })
})

describe('interactive widgets', () => {
    const code = '```js\nconst total = a + b\n```'
    const chart = 'genui{"charts_widget_v2":{}}'
    const metadata = {
        content_references: [
            {
                type: 'client_defined_widget',
                matched_text: code,
                start_idx: 0,
                end_idx: 0,
                alt: null,
                data: { widget_type: 'code_block', language: 'js', content: 'const total = a + b' },
            },
            {
                type: 'client_defined_widget',
                matched_text: chart,
                start_idx: 0,
                end_idx: 0,
                alt: null,
                data: {
                    widget_type: 'charts_widget_v2',
                    content: {
                        meta: { description: 'Weekly visits.' },
                        xKey: 'day',
                        series: [{ dataKey: 'visits', label: 'Visits', valueSuffix: 'k' }, { dataKey: 'note' }],
                        data: [{ day: 'Mon', visits: 1.5, note: 'a|b' }, { day: 'Tue', visits: 2 }],
                        formattedData: [{ day: 'Mon', visits: '1.5k' }],
                    },
                },
            },
        ],
    } as unknown as ConversationNodeMessage['metadata']
    const table = 'Weekly visits.\n\n| day | Visits | note |\n| --- | --- | --- |\n| Mon | 1.5k | a\\|b |\n| Tue | 2k |  |'

    it('keeps code blocks', () => {
        expect(transformContentReferences(`Run:\n\n${code}`, metadata)).toBe(`Run:\n\n${code}`)
    })

    it('turns charts into a table', () => {
        expect(transformContentReferences(`Data:\n\n${chart}\n\nEnd.`, metadata)).toBe(`Data:\n\n${table}\n\nEnd.`)
        expect(transformContentReferences(chart, metadata, { output: 'text', inlineReferenceMode: 'alt' })).toBe(table)
    })
})

describe('writing blocks', () => {
    const body = 'Hello,\n\nThe review moves to **Monday**.\n\nBest'
    const email = `:::writing{variant="email" id="101" subject="Review [moved]"}\n${body}\n:::`
    const note = `:::writing{variant="document" id="102"}\nShort note.\n:::`
    const metadata = {
        content_references: [
            {
                type: 'client_defined_widget',
                category: 'writing_block',
                matched_text: email,
                start_idx: 0,
                end_idx: 0,
                alt: null,
                data: { widget_type: 'writing_block', id: '101', variant: 'email', subject: 'Review [moved]', content: body },
            },
            {
                type: 'client_defined_widget',
                category: 'writing_block',
                matched_text: note,
                start_idx: 0,
                end_idx: 0,
                alt: null,
                data: { widget_type: 'writing_block', id: '102', variant: 'document', content: 'Short note.' },
            },
        ],
    } as unknown as ConversationNodeMessage['metadata']

    it('keeps the draft with its subject', () => {
        expect(transformContentReferences(`${email}\n\nSend it today.`, metadata))
            .toBe(`**Review \\[moved\\]**\n\n${body}\n\nSend it today.`)
        expect(transformContentReferences(email, metadata, { output: 'text', inlineReferenceMode: 'alt' }))
            .toBe(`Review [moved]\n\n${body}`)
    })

    it('keeps a draft without a subject', () => {
        expect(transformContentReferences(note, metadata)).toBe('Short note.')
    })

    it('reads drafts written as directives, as official exports keep them', () => {
        const text = `Two options:\n\n${email}\n\n:::writing{variant="chat_message" id="103"}\nRunning late.\n:::\n\nPick one.`
        expect(transformContentReferences(text, {}))
            .toBe(`Two options:\n\n**Review \\[moved\\]**\n\n${body}\n\nRunning late.\n\nPick one.`)
        expect(transformContentReferences(email, {}, { output: 'text', inlineReferenceMode: 'alt' }))
            .toBe(`Review [moved]\n\n${body}`)
    })
})

describe('inline links', () => {
    const link = 'urlRelease [notes]https://example.com/release'
    // Shape of ChatGPT's reference: the URL is in `safe_urls` and `item`, not on the reference
    const metadata = {
        content_references: [{
            type: 'url',
            matched_text: link,
            start_idx: 0,
            end_idx: 0,
            safe_urls: ['https://example.com/release', 'https://example.com/release?utm_source=chatgpt.com'],
            refs: [],
            alt: '[Release [notes]](https://example.com/release?utm_source=chatgpt.com)',
            title: 'Release [notes]',
            item: { title: 'Release | Example', url: 'https://example.com/release?utm_source=chatgpt.com' },
        }],
    } as unknown as ConversationNodeMessage['metadata']
    const expected = 'See [Release \\[notes\\]](<https://example.com/release>) now.'

    it('keeps the link of a referenced marker', () => {
        expect(transformContentReferences(`See ${link} now.`, metadata)).toBe(expected)
    })

    it('reads the link from a marker without a reference', () => {
        expect(transformContentReferences(`See ${link} now.`, { content_references: [] } as unknown as ConversationNodeMessage['metadata']))
            .toBe(expected)
    })

    it('keeps the link in text', () => {
        expect(transformContentReferences(`See ${link} now.`, metadata, { output: 'text', inlineReferenceMode: 'alt', includeSourceList: false }))
            .toBe(expected)
        expect(transformContentReferences(`See ${link} now.`, metadata, { output: 'text' }))
            .toBe('See Release [notes]: https://example.com/release now.')
    })
})

describe('entity and image group markers without references', () => {
    const entity = '\uE200entity\uE202["turn0business0","Cafe [One]"]\uE201'
    const imageGroup = '\uE200image_group\uE202{"query":["a quiet cafe"],"layout":"carousel"}\uE201'

    it('keeps only the entity name', () => {
        expect(transformContentReferences(`## 1. ${entity}`, undefined)).toBe('## 1. Cafe \\[One\\]')
        expect(transformContentReferences(`Visit ${entity}.`, undefined, { output: 'text' })).toBe('Visit Cafe [One].')
    })

    it('drops image groups with no images', () => {
        expect(transformContentReferences(`Intro\n\n${imageGroup}\n\nNext`, undefined)).toBe('Intro\n\n\n\nNext')
    })
})

describe('image groups in interactive replies', () => {
    const marker = (query: string[]) => `\uE200image_group\uE202${JSON.stringify({ query, aspect_ratio: '4:5', layout: 'carousel', num_per_query: 1 })}\uE201`
    const image = (query: string, n: number) => ({
        image_search_query: query,
        title: `Photo ${n}`,
        url: `https://example.com/page-${n}`,
        content_url: `https://images.example.com/${n}.jpg`,
        thumbnail_url: `https://images.example.com/${n}-small.jpg`,
    })
    // Widget ids are not in the Markdown, and their order need not follow it
    const metadata = {
        content_references: [],
        model_dil_v2: {
            appData: {
                opGenui: {
                    componentResults: {
                        'id-b': { componentName: 'AsyncImage', state: { images: [image('second place', 2)] } },
                        'id-link': { componentName: 'Link', state: {} },
                        'id-a': { componentName: 'AsyncImage', state: { images: [image('first place', 1)] } },
                    },
                },
            },
        },
    } as unknown as ConversationNodeMessage['metadata']

    it('shows the images the widget found for the query', () => {
        expect(transformContentReferences(`A\n\n${marker(['first place'])}\n\nB\n\n${marker(['second place'])}`, metadata)).toBe([
            'A',
            '[![Photo 1](<https://images.example.com/1.jpg>)](<https://example.com/page-1>)',
            'B',
            '[![Photo 2](<https://images.example.com/2.jpg>)](<https://example.com/page-2>)',
        ].join('\n\n'))
    })

    it('drops a group whose query no widget answered', () => {
        expect(transformContentReferences(`A ${marker(['somewhere else'])}`, metadata)).toBe('A ')
    })

    it('leaves images out of text and alt output', () => {
        const input = `A ${marker(['first place'])}`
        expect(transformContentReferences(input, metadata, { output: 'text' })).toBe('A ')
        expect(transformContentReferences(input, metadata, { inlineReferenceMode: 'alt' })).toBe('A ')
    })
})

describe('residual OpenAI markers', () => {
    it('removes unknown private-use control characters after citation processing', () => {
        expect(transformContentReferences('before \uE20A marker \uE20F after', undefined, {
            includeSourceList: false,
        })).toBe('before  marker  after')
    })
})
