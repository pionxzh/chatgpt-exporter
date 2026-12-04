// ESLint handles formatting, import grouping, JSON and the few rules oxlint
// does not have. Everything else lives in .oxlintrc.json.
import stylistic from '@stylistic/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import antfu from 'eslint-plugin-antfu'
import jsonc from 'eslint-plugin-jsonc'
import perfectionist from 'eslint-plugin-perfectionist'
import * as jsoncParser from 'jsonc-eslint-parser'

const style = stylistic.configs.customize({
    pluginName: 'style',
    indent: 4,
    quotes: 'single',
    semi: false,
    jsx: true,
    braceStyle: 'stroustrup',
})

export default [
    {
        ignores: ['dist/**', '**/*.md', 'pnpm-lock.yaml', '.release-please-manifest.json'],
    },
    {
        linterOptions: { reportUnusedDisableDirectives: 'error' },
    },
    {
        files: ['**/*.{js,mjs,cjs,ts,tsx}'],
        languageOptions: {
            parser: tsParser,
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: {
            style: stylistic,
            antfu,
            perfectionist,
        },
        rules: {
            ...style.rules,
            // Keep the values we had before @stylistic 6 changed them
            'style/generator-star-spacing': ['error', { before: true, after: true }],
            'style/yield-star-spacing': ['error', 'both'],
            'style/lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true, exceptAfterOverload: true }],
            // Splitting JSX text into separate children changes the emitted
            // bundle for no runtime benefit.
            'style/jsx-one-expression-per-line': 'off',
            // antfu/consistent-list-newline below does this the way we are used to
            'style/list-style': 'off',
            'antfu/consistent-list-newline': 'error',
            'curly': ['error', 'multi-line'],
            // oxlint has no-debugger, no-labels and no-with but nothing for these
            'no-restricted-syntax': ['error', 'TSEnumDeclaration[const=true]', 'TSExportAssignment'],

            'antfu/import-dedupe': 'error',
            'antfu/no-import-dist': 'error',
            'antfu/no-import-node-modules-by-path': 'error',
            // Same as import/order before: keep the groups apart, no sorting inside them
            'perfectionist/sort-imports': ['error', {
                type: 'unsorted',
                groups: ['builtin', 'external', 'parent', 'sibling', 'index', 'unknown', ['side-effect', 'side-effect-style']],
                newlinesBetween: 'ignore',
            }],
        },
    },
    {
        files: ['**/*.json'],
        languageOptions: { parser: jsoncParser },
        plugins: { jsonc },
        rules: {
            'jsonc/no-dupe-keys': 'error',
            'jsonc/array-bracket-spacing': ['error', 'never'],
            'jsonc/comma-dangle': ['error', 'never'],
            'jsonc/comma-style': ['error', 'last'],
            'jsonc/indent': ['error', 2],
            'jsonc/key-spacing': ['error', { beforeColon: false, afterColon: true }],
            'jsonc/object-curly-newline': ['error', { consistent: true, multiline: true }],
            'jsonc/object-curly-spacing': ['error', 'always'],
            'jsonc/object-property-newline': ['error', { allowMultiplePropertiesPerLine: true }],
            'jsonc/quote-props': 'error',
            'jsonc/quotes': 'error',
        },
    },
    {
        files: ['package.json'],
        rules: {
            'jsonc/sort-keys': [
                'error',
                {
                    pathPattern: '^$',
                    order: [
                        'name',
                        'type',
                        'version',
                        'private',
                        'packageManager',
                        'description',
                        'author',
                        'license',
                        'homepage',
                        'repository',
                        'bugs',
                        'keywords',
                        'engines',
                        'scripts',
                        'dependencies',
                        'devDependencies',
                        'pnpm',
                        'overrides',
                        'resolutions',
                        'lint-staged',
                    ],
                },
                { pathPattern: '^(?:dev|peer|optional)?[Dd]ependencies$', order: { type: 'asc' } },
                { pathPattern: '^(?:resolutions|overrides|pnpm\\.overrides)$', order: { type: 'asc' } },
            ],
        },
    },
    {
        files: ['tsconfig*.json'],
        rules: {
            'jsonc/sort-keys': ['error', {
                pathPattern: '^$',
                order: ['extends', 'compilerOptions', 'references', 'files', 'include', 'exclude'],
            }],
        },
    },
]
