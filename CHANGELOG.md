# Changelog

## [2.44.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.44.0...userscript-v2.44.1) (2026-12-29)


### Bug Fixes

* keep display math inside its list item or quote in exports ([ecdc846](https://github.com/pionxzh/chatgpt-exporter/commit/ecdc8461b829147bcc440e70d4f6f0c50cb19a5b))
* keep multi-line math intact next to text and at the start of a list item ([0a3fb59](https://github.com/pionxzh/chatgpt-exporter/commit/0a3fb59762ab2bbb35a520d35921518a88046a2e))

## [2.44.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.43.0...userscript-v2.44.0) (2026-12-13)


### Features

* add four exporter locales ([5c93eec](https://github.com/pionxzh/chatgpt-exporter/commit/5c93eecbd40d1ee0fdadeb62dc2e0d5c72495f6c))


### Bug Fixes

* classify export api probe errors accurately ([48d70f0](https://github.com/pionxzh/chatgpt-exporter/commit/48d70f0f5026dff96c3281b65ecccbb78935eafb))
* honor HTTP-date retry delays in export all ([1c92aa4](https://github.com/pionxzh/chatgpt-exporter/commit/1c92aa4d33845ab080454d82816d25ac18e29ee6))
* keep bulk conversation pagination consistent ([b97328b](https://github.com/pionxzh/chatgpt-exporter/commit/b97328bbca65fb28bf16064db817626bc14aed5d))
* reload the list once after a cancelled archive or delete ([b868921](https://github.com/pionxzh/chatgpt-exporter/commit/b8689215731c3a305a903bf70241323b075bb2fc))
* resume hidden project pages in export all ([a1b6c47](https://github.com/pionxzh/chatgpt-exporter/commit/a1b6c4707b5f8e3fd8a6498d9e5747d104523447))

## [2.43.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.42.1...userscript-v2.43.0) (2026-12-12)


### Features

* export Dot conversations ([#438](https://github.com/pionxzh/chatgpt-exporter/issues/438)) ([263f8ec](https://github.com/pionxzh/chatgpt-exporter/commit/263f8ec08f9cf805f49124a8c2b36dc377726636))


### Bug Fixes

* disable Screenshot on Dot pages ([#438](https://github.com/pionxzh/chatgpt-exporter/issues/438)) ([e74eb17](https://github.com/pionxzh/chatgpt-exporter/commit/e74eb175e34e3fca372074685c61b3e34c3850ba))
* label Dot replies with the Dot's name ([#438](https://github.com/pionxzh/chatgpt-exporter/issues/438)) ([f6eb3df](https://github.com/pionxzh/chatgpt-exporter/commit/f6eb3dfeedfc78dbd2b4d40bf8e6d0033e97fb59))
* preserve Dot attachments and clipboard exports ([fd3816b](https://github.com/pionxzh/chatgpt-exporter/commit/fd3816b6527c7795a6ec815c36abfcc1d1e4dd48))
* translate the Dot export errors ([#438](https://github.com/pionxzh/chatgpt-exporter/issues/438)) ([59a7d88](https://github.com/pionxzh/chatgpt-exporter/commit/59a7d88a1e3ea273b0c32b1f93ecf1602fd3a9d7))


### Performance Improvements

* reuse loaded Dot history between exports ([#438](https://github.com/pionxzh/chatgpt-exporter/issues/438)) ([a530f0d](https://github.com/pionxzh/chatgpt-exporter/commit/a530f0d4e6c43fe4ebb465d818373bf04a611482))

## [2.42.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.42.0...userscript-v2.42.1) (2026-12-09)


### Bug Fixes

* keep the menu when the CDN libraries fail to load ([356977b](https://github.com/pionxzh/chatgpt-exporter/commit/356977b1c940fe0198d933baf3747fecd9ccd61b))

## [2.42.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.41.0...userscript-v2.42.0) (2026-12-08)


### Features

* add Arabic (ar) locale ([f61c088](https://github.com/pionxzh/chatgpt-exporter/commit/f61c0880ac577d8ebbf36e4ff9b486c1acbc1cb8)), closes [#91](https://github.com/pionxzh/chatgpt-exporter/issues/91)
* lay out the dialogs right to left in Arabic ([6343d34](https://github.com/pionxzh/chatgpt-exporter/commit/6343d34110f0bd846c4ff9a515e8acfb5783157d))


### Bug Fixes

* keep typed text in its own direction in right-to-left dialogs ([f4599f6](https://github.com/pionxzh/chatgpt-exporter/commit/f4599f6fdafcd7ca3c153fe8cab44ed780bcf295))
* lay out right-to-left messages in HTML exports ([530db5a](https://github.com/pionxzh/chatgpt-exporter/commit/530db5a8ef132d4ac4c8435c653281792cb1e143))
* open the menu beside the sidebar when ChatGPT is right to left ([543ca1d](https://github.com/pionxzh/chatgpt-exporter/commit/543ca1dbf468c1982ad8dc3b849ad64547b58bfa))
* translate the dialog labels that were still in English ([d1309a7](https://github.com/pionxzh/chatgpt-exporter/commit/d1309a70da3e24c96235de4406eb6d968175fd47))

## [2.41.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.40.3...userscript-v2.41.0) (2026-12-07)


### Features

* move the Save to Folder note into a help tooltip ([585d1cd](https://github.com/pionxzh/chatgpt-exporter/commit/585d1cdd28a7d3b8a4c5336140e258d5c8243a6b))
* report files that could not be saved ([#433](https://github.com/pionxzh/chatgpt-exporter/issues/433)) ([b2aa163](https://github.com/pionxzh/chatgpt-exporter/commit/b2aa1633576a86a0f96a8d61898a4c15a4696b35))
* save uploaded and generated files in exports ([#433](https://github.com/pionxzh/chatgpt-exporter/issues/433)) ([58374f4](https://github.com/pionxzh/chatgpt-exporter/commit/58374f410d7b376f1e08a72fd4e4080f3f594b5c))


### Bug Fixes

* keep the export report inside the Export All dialog ([7a82b16](https://github.com/pionxzh/chatgpt-exporter/commit/7a82b16366d89bfe0e32d3e3e06c26f359694122))
* leave out the text ChatGPT reads from an uploaded PDF ([ea743bc](https://github.com/pionxzh/chatgpt-exporter/commit/ea743bcab9ef48f10756cfab36677630af3f4493))
* show images that code interpreter generated ([#433](https://github.com/pionxzh/chatgpt-exporter/issues/433)) ([b7af77f](https://github.com/pionxzh/chatgpt-exporter/commit/b7af77f879fe675f388d7ba20234d1d9953a64cc))

## [2.40.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.40.2...userscript-v2.40.3) (2026-12-03)


### Bug Fixes

* embed images from older conversations that use file-service pointers ([#431](https://github.com/pionxzh/chatgpt-exporter/issues/431)) ([3cb8dbf](https://github.com/pionxzh/chatgpt-exporter/commit/3cb8dbf7ed8ec1ca48fb4c438f82a9ac9705000b))
* show image carousels in interactive replies ([#431](https://github.com/pionxzh/chatgpt-exporter/issues/431)) ([33b8e4e](https://github.com/pionxzh/chatgpt-exporter/commit/33b8e4e98c12dee4d7c3d2bc9e0abda49599311e))

## [2.40.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.40.1...userscript-v2.40.2) (2026-12-02)


### Bug Fixes

* keep batch exports going past failed conversations and show a report ([#430](https://github.com/pionxzh/chatgpt-exporter/issues/430)) ([4830858](https://github.com/pionxzh/chatgpt-exporter/commit/48308589c9c90ba69c8abcb9777a8e791aceb54e))
* restore width and theme the toggles in HTML export ([#428](https://github.com/pionxzh/chatgpt-exporter/issues/428)) ([8104dec](https://github.com/pionxzh/chatgpt-exporter/commit/8104dec48b99b02f0a4ca88916a5eeeabb17b12d))

## [2.40.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.40.0...userscript-v2.40.1) (2026-11-29)


### Bug Fixes

* format writing blocks in official exports ([0cf6b87](https://github.com/pionxzh/chatgpt-exporter/commit/0cf6b876619f38a05e5e0fa6d1cb4ed05b35827d))
* include chats of pinned projects in All conversations ([#426](https://github.com/pionxzh/chatgpt-exporter/issues/426)) ([b1f70cf](https://github.com/pionxzh/chatgpt-exporter/commit/b1f70cf8544507330218ade7f799c16b024fc285))

## [2.40.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.39.0...userscript-v2.40.0) (2026-11-28)


### Features

* export Canvas documents ([#260](https://github.com/pionxzh/chatgpt-exporter/issues/260)) ([907ec83](https://github.com/pionxzh/chatgpt-exporter/commit/907ec83010578efe3629cf7156c618556be2665d))
* save Export All straight into a folder ([#425](https://github.com/pionxzh/chatgpt-exporter/issues/425)) ([5d0b1f7](https://github.com/pionxzh/chatgpt-exporter/commit/5d0b1f7e2a8c99dc1f8398176815cea55821386f))
* track exports per format and select not exported or updated ([#425](https://github.com/pionxzh/chatgpt-exporter/issues/425)) ([55408e1](https://github.com/pionxzh/chatgpt-exporter/commit/55408e19ac0c04a0a1e8d785496b55b67864f47d))


### Bug Fixes

* explain Canvas edits that cannot be replayed ([9df0ce2](https://github.com/pionxzh/chatgpt-exporter/commit/9df0ce2e4f0aa64c604c9ff689ba3e544d06c5e5))
* keep math formulas visible in screenshots ([7fece4b](https://github.com/pionxzh/chatgpt-exporter/commit/7fece4b120133b30dd0f9b7e6505bbf577b3ad80))
* keep writing block drafts in exports ([416772e](https://github.com/pionxzh/chatgpt-exporter/commit/416772e09e97fe9e76c80de5758c1a0d1dcb046b))
* read Canvas calls stored as code ([f3833f7](https://github.com/pionxzh/chatgpt-exporter/commit/f3833f7428605c1e252e3b0608121f9d4e40ad12))

## [2.39.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.38.3...userscript-v2.39.0) (2026-11-20)


### Features

* add prompt headings to Markdown exports ([5879a14](https://github.com/pionxzh/chatgpt-exporter/commit/5879a142d3f5208a7f8e4b1e374012e568fe1ac4)), closes [#370](https://github.com/pionxzh/chatgpt-exporter/issues/370)
* import an official export split across several files ([023cf2b](https://github.com/pionxzh/chatgpt-exporter/commit/023cf2b1ece2d41d9be326c026f7ae6ae10c9ae5))
* use # prompt headings and title code-first prompts by their text ([e2eb460](https://github.com/pionxzh/chatgpt-exporter/commit/e2eb460b56b81b765bed0c3d6570a081a9a68958))


### Bug Fixes

* hide thinking preambles in official data exports ([8e5bd2a](https://github.com/pionxzh/chatgpt-exporter/commit/8e5bd2a4ad8e3f87a64f0abb7dd4090f86828145))
* keep prompt and thinking headings under the prompt heading ([ac320be](https://github.com/pionxzh/chatgpt-exporter/commit/ac320be62538d9dbbdb03886d1f3b06adf782815))
* keep scheduled task runs as separate replies ([8b924f5](https://github.com/pionxzh/chatgpt-exporter/commit/8b924f57f4e2ce0b5bffb55661f8b48ede3bc0b6))
* retain official JSON messages with missing recipient ([44affd4](https://github.com/pionxzh/chatgpt-exporter/commit/44affd4d68c88f73be59f8adda521da08ba95ba0))

## [2.38.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.38.2...userscript-v2.38.3) (2026-11-04)


### Bug Fixes

* go back to jszip 3.9.1 so zip exports finish in the userscript sandbox ([2e9b8e9](https://github.com/pionxzh/chatgpt-exporter/commit/2e9b8e9bdd4ddf6b19c6d407f22abd068f0f06a8)), closes [#419](https://github.com/pionxzh/chatgpt-exporter/issues/419)

## [2.38.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.38.1...userscript-v2.38.2) (2026-11-03)


### Bug Fixes

* check the highlight.js theme's integrity like the other CDN files ([35cd24d](https://github.com/pionxzh/chatgpt-exporter/commit/35cd24d3eff4864d1dab151dbd1315079d8249e8))
* don't wait on cancelling the temporary chat stream copy ([fa23073](https://github.com/pionxzh/chatgpt-exporter/commit/fa23073a428a6b36dc64ff284d06073757cd3671))
* keep entity names and drop image groups left in interactive replies ([7a7b447](https://github.com/pionxzh/chatgpt-exporter/commit/7a7b44760758a9f73c47af4da1958abfcb908d64))
* keep the user avatar in the HTML export's CSS ([f69361e](https://github.com/pionxzh/chatgpt-exporter/commit/f69361e066e9cc316687aa18742e22789caf7823))
* load every image in the HTML export up front ([85634cf](https://github.com/pionxzh/chatgpt-exporter/commit/85634cffebb9d7b8d3e4b1c6c8e98c4b29e3c59a))
* mark exported zips as made on Unix so macOS unzip keeps names ([cf44458](https://github.com/pionxzh/chatgpt-exporter/commit/cf44458b8bc6947dcc6deae2e78755581aa559a4))
* show the menu in the expanded sidebar of another layout variant ([6588bee](https://github.com/pionxzh/chatgpt-exporter/commit/6588bee706ef4130add8ebd7d461713ddc576c86)), closes [#397](https://github.com/pionxzh/chatgpt-exporter/issues/397)


### Performance Improvements

* reduce export polling and image processing overhead ([fa6662a](https://github.com/pionxzh/chatgpt-exporter/commit/fa6662a3cf09ddd6898bb8473e74d1ab2caebe53))

## [2.38.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.38.0...userscript-v2.38.1) (2026-10-30)


### Bug Fixes

* keep inline links that ChatGPT writes as url markers ([ba36a28](https://github.com/pionxzh/chatgpt-exporter/commit/ba36a289195288f97c81ff2f2af308fda11f319e)), closes [#413](https://github.com/pionxzh/chatgpt-exporter/issues/413)

## [2.38.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.37.1...userscript-v2.38.0) (2026-10-17)


### Features

* add TavernAI JSONL to bulk export ([c8bd69c](https://github.com/pionxzh/chatgpt-exporter/commit/c8bd69c36702b417aa20e2af3d35d77ea7c06d93)), closes [#404](https://github.com/pionxzh/chatgpt-exporter/issues/404)


### Bug Fixes

* keep the bulk export buttons together when the bar wraps ([9e8d822](https://github.com/pionxzh/chatgpt-exporter/commit/9e8d822280d150f8d87f1e3e42164805f6670a67))

## [2.37.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.37.0...userscript-v2.37.1) (2026-10-12)


### Bug Fixes

* export interactive replies from their Markdown version ([7076330](https://github.com/pionxzh/chatgpt-exporter/commit/70763307f0debb65dd7fbbb139d605dcea1f8246))
* highlight the export trigger while its menu is open ([ee812c6](https://github.com/pionxzh/chatgpt-exporter/commit/ee812c69b527ad4c7c9059714bc7f2c8767ff3ac))
* keep code blocks and charts that ChatGPT draws as widgets ([9a0ac68](https://github.com/pionxzh/chatgpt-exporter/commit/9a0ac6844459a81491b15c1e73c3daccf95c9e00))
* keep menu labels clear of the item edge ([f78692c](https://github.com/pionxzh/chatgpt-exporter/commit/f78692cbe8fe9dc86b5883a5a463075072b54159))
* keep the page's CJK font in screenshots when it already fits ([88e293f](https://github.com/pionxzh/chatgpt-exporter/commit/88e293f05775fccd662febabdebc88cbb3739a63))
* skip hidden cached conversations during export ([a14a5e9](https://github.com/pionxzh/chatgpt-exporter/commit/a14a5e9beb6bda277adb405a90b321f497d2c863))
* use PostScript names for CJK font faces in screenshots ([1fe8e1b](https://github.com/pionxzh/chatgpt-exporter/commit/1fe8e1b156f2f6ae26e0e73b873db4b18e2c9e59))

## [2.37.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.36.3...userscript-v2.37.0) (2026-10-11)


### Features

* choose how Markdown exports save images ([ec966c5](https://github.com/pionxzh/chatgpt-exporter/commit/ec966c51654c2726fec78b4b10f041be69999979)), closes [#405](https://github.com/pionxzh/chatgpt-exporter/issues/405)
* save JSON (ZIP) images as files too ([82ec4bc](https://github.com/pionxzh/chatgpt-exporter/commit/82ec4bcfea9f6c651393861dbdf7c8eae8330045)), closes [#295](https://github.com/pionxzh/chatgpt-exporter/issues/295)


### Bug Fixes

* keep assistant text as written in markdown and text exports ([4c8fe6e](https://github.com/pionxzh/chatgpt-exporter/commit/4c8fe6ea01d58a59bc59aea9ba1421fee7d80969))


### Performance Improvements

* compile markdown to HTML with micromark directly ([f9d9e4c](https://github.com/pionxzh/chatgpt-exporter/commit/f9d9e4c1b0d59f38b7b83dd65bb5967bfbd34609))

## [2.36.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.36.2...userscript-v2.36.3) (2026-09-26)


### Bug Fixes

* fetch message timestamps only when they are enabled ([5208543](https://github.com/pionxzh/chatgpt-exporter/commit/5208543cbf7798a46c26def2f54a58a6044da16b))
* keep a partial conversation list exportable after a list error ([c6f1588](https://github.com/pionxzh/chatgpt-exporter/commit/c6f158860a30be167508b343d50314a1db59ca73))
* line up the sidebar Export row with ChatGPT's own rows ([87b26a1](https://github.com/pionxzh/chatgpt-exporter/commit/87b26a158d4fffaa069d71b3ad164a55b0494a1f))
* load 200 conversations by default in Export All ([fd55afd](https://github.com/pionxzh/chatgpt-exporter/commit/fd55afd9d54838391924dcf50ebcb222b4bb0292))
* match ChatGPT's switch style for exporter toggles ([1757ece](https://github.com/pionxzh/chatgpt-exporter/commit/1757ece107b4785f824461c8095027b125048082))
* own the exporter UI styles instead of borrowing ChatGPT's classes ([1b309f7](https://github.com/pionxzh/chatgpt-exporter/commit/1b309f7e05dde04b7b3d5019c7a72756c1d68445))
* surface conversation-list errors in Export All ([1715ca7](https://github.com/pionxzh/chatgpt-exporter/commit/1715ca717e1779ef7352a3855f26736bfca30005))


### Performance Improvements

* replace i18next with a small built-in translator ([5cc7269](https://github.com/pionxzh/chatgpt-exporter/commit/5cc72693affc078599984f44e71584424b14fa2b))
* replace Radix and headlessui with native dialog and own hover card ([03ebb1d](https://github.com/pionxzh/chatgpt-exporter/commit/03ebb1dead6af850805570e1ee5be4aaeee4d051))

## [2.36.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.36.1...userscript-v2.36.2) (2026-09-26)


### Bug Fixes

* follow ChatGPT's accent color for checkboxes and toggles ([188ba3b](https://github.com/pionxzh/chatgpt-exporter/commit/188ba3b2b43bcb58ba77880408facfd84813076b))
* keep the exporter menu visible in the collapsible sidebar layout ([11de3cd](https://github.com/pionxzh/chatgpt-exporter/commit/11de3cdff577970ee121c65ead05158f518e1a2d))

## [2.36.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.36.0...userscript-v2.36.1) (2026-09-25)


### Bug Fixes

* escape non-assistant text in HTML export ([8be1e9a](https://github.com/pionxzh/chatgpt-exporter/commit/8be1e9af26dde8201a55cbcbe0faed5074adca3f))
* keep multi-line math intact in HTML export ([#264](https://github.com/pionxzh/chatgpt-exporter/issues/264)) ([932f9ea](https://github.com/pionxzh/chatgpt-exporter/commit/932f9eab2edd8c4f301618610a9fd32b81d91a5c))
* list uploaded files in HTML and Markdown exports ([a8682e6](https://github.com/pionxzh/chatgpt-exporter/commit/a8682e657178fae8e50cb88d736f2c3971001859))
* match ChatGPT's math and inline code styles in HTML export ([d7552bc](https://github.com/pionxzh/chatgpt-exporter/commit/d7552bc0eb3831aacb43717cfa9ac1a45f59bd71))
* pad code blocks in HTML export ([4c80341](https://github.com/pionxzh/chatgpt-exporter/commit/4c80341e95f39d8f06fda3a5c4fd56e5e926e0b0))
* render code messages as code blocks in markdown export ([0325599](https://github.com/pionxzh/chatgpt-exporter/commit/032559950c015b72adbc6c4469e41b8f8f9c2714))
* stop rendering prices as math in HTML export ([b6f9a0b](https://github.com/pionxzh/chatgpt-exporter/commit/b6f9a0b7b1fcb583f3549846d54130c63bfe71a2))

## [2.36.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.35.2...userscript-v2.36.0) (2026-09-25)


### Features

* cache conversations and images to skip refetching on export ([471e877](https://github.com/pionxzh/chatgpt-exporter/commit/471e877919c71d476369d15f4fcde7f34d7a6615))
* show the cached conversation list instantly in Export All ([816d9fe](https://github.com/pionxzh/chatgpt-exporter/commit/816d9fe7b929d63b254f806b380f814a0005358e))


### Bug Fixes

* alert which conversations were skipped in batch export ([75a2d4d](https://github.com/pionxzh/chatgpt-exporter/commit/75a2d4d9b153cbc41cfcc38e54c2bf1195f7db58))
* capture the full conversation in screenshots on the redesigned layout ([49a4c2b](https://github.com/pionxzh/chatgpt-exporter/commit/49a4c2bd3090817a22d0f41287c343c38930e628))
* expose exporter menu items as buttons ([061d81f](https://github.com/pionxzh/chatgpt-exporter/commit/061d81f0da9493bec86819ec62a0c9053900868e))
* place exporter above the help menu in the redesigned rail ([bdebb09](https://github.com/pionxzh/chatgpt-exporter/commit/bdebb095a18203aa6d3aa7e40e9d802d41994438))
* restore menu hover on the redesigned layout ([48178f4](https://github.com/pionxzh/chatgpt-exporter/commit/48178f40284b5fd1902d656c4dd80b30741c7b08))
* show message timestamps on the redesigned layout ([ca91cbf](https://github.com/pionxzh/chatgpt-exporter/commit/ca91cbf36e2b971615d7411eef15d7028d6211f8))
* support redesigned ChatGPT layout and theme attributes ([4a48c24](https://github.com/pionxzh/chatgpt-exporter/commit/4a48c244a9867b39a50c83120e893b468926892e))

## [2.35.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.35.1...userscript-v2.35.2) (2026-09-23)


### Bug Fixes

* derive model name from the slug ([bb9ea2c](https://github.com/pionxzh/chatgpt-exporter/commit/bb9ea2cee9239625df4d7c78ea8c7aa0c60125b4))
* escape title and metadata in HTML export ([7787cdc](https://github.com/pionxzh/chatgpt-exporter/commit/7787cdc6cb51eb5b9af3d6b9fa21445b430ddd86))
* keep display math and `$` in HTML export ([4662547](https://github.com/pionxzh/chatgpt-exporter/commit/46625473249655894d475021d27fad26a34c8bcc))
* keep formulas intact in text export ([6376c96](https://github.com/pionxzh/chatgpt-exporter/commit/6376c9680e02f8f1030a644292ab9077ff64781d))
* keep product names in shopping answers ([4ffda29](https://github.com/pionxzh/chatgpt-exporter/commit/4ffda29ad3afdc9790c0efa4d0a28e78b870562e))
* keep raw conversation intact when processing ([fc910b5](https://github.com/pionxzh/chatgpt-exporter/commit/fc910b5ef3a5750eba331f37f693aa773a1068fd))
* keep thinking order and include preambles in thinking export ([c9877f2](https://github.com/pionxzh/chatgpt-exporter/commit/c9877f20aaa57df48d780f00f5d3340d315c2712))
* label generated images as ChatGPT ([ba8bea2](https://github.com/pionxzh/chatgpt-exporter/commit/ba8bea204c75621f9465c5ed43c4e673025aeb8e))
* preserve all text parts in Ooba exports ([3244bf1](https://github.com/pionxzh/chatgpt-exporter/commit/3244bf161bbc34ed5e62c945ee17b330748c7821))
* preserve raw conversations in JSON exports ([b06d472](https://github.com/pionxzh/chatgpt-exporter/commit/b06d472352a6a8677ce9259686630ad1cde4b330))
* replace every metadata variable occurrence ([f71c1ca](https://github.com/pionxzh/chatgpt-exporter/commit/f71c1cafece8311041809d58b2837e0e31f96887))
* replace model_name metadata variable in HTML ([d7841a2](https://github.com/pionxzh/chatgpt-exporter/commit/d7841a22161280301770aa2648b8a838d0fcbde9))
* show file names for citations of uploaded files ([15368f9](https://github.com/pionxzh/chatgpt-exporter/commit/15368f963792b6dd5cabad612441855df1b750a3))
* show image search results as images ([56bb8ae](https://github.com/pionxzh/chatgpt-exporter/commit/56bb8ae67747fec4d85f950f6a9cfa3f96eac19a))
* skip empty assistant replies in exports ([82ff6c8](https://github.com/pionxzh/chatgpt-exporter/commit/82ff6c8e2cb5b0e874accb481afd4a4ce6eb65c1))
* skip thinking preamble messages in exports ([16fd74d](https://github.com/pionxzh/chatgpt-exporter/commit/16fd74d8ce9abd8f9798914f65ac0c027aeb78c8))
* use one avatar style for assistant messages in HTML export ([439c727](https://github.com/pionxzh/chatgpt-exporter/commit/439c727897a4bde5f669c0036f610d2bacbe2425))
* write display math as `$$` blocks in markdown export ([64132e6](https://github.com/pionxzh/chatgpt-exporter/commit/64132e63a7a05aa3d5888e5336df04afd12eb1e2)), closes [#281](https://github.com/pionxzh/chatgpt-exporter/issues/281)

## [2.35.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.35.0...userscript-v2.35.1) (2026-09-22)


### Bug Fixes

* export chats from nested share URLs ([c1dddad](https://github.com/pionxzh/chatgpt-exporter/commit/c1dddadf06a788a4c9581cd33bbe800671f0dd6c))
* honor shouldReplaceAssets for shared conversations ([62963b8](https://github.com/pionxzh/chatgpt-exporter/commit/62963b83c73af501d77f9f6194cde8a58197bbed))
* skip timestamp injection on share pages ([39dc8bd](https://github.com/pionxzh/chatgpt-exporter/commit/39dc8bdf6551ece62fc0ca3a843ca8d1478c2d5a))
* support new ChatGPT sidebar layout ([e7f25fc](https://github.com/pionxzh/chatgpt-exporter/commit/e7f25fc4b0a87d667cf0c5562dc992299cc95f56))
* throw instead of exporting __share__null when share id is missing ([f0c0ffb](https://github.com/pionxzh/chatgpt-exporter/commit/f0c0ffb78c1dd13e359fcd2a78809ea1c050906e))

## [2.35.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.34.1...userscript-v2.35.0) (2026-08-28)


### Features

* replace screenshot renderer with SnapDOM ([f6c38b2](https://github.com/pionxzh/chatgpt-exporter/commit/f6c38b2bb09052ad6a205df88b3e1ab04cd172a2))


### Bug Fixes

* export temporary chat response callbacks on Firefox ([66aeac8](https://github.com/pionxzh/chatgpt-exporter/commit/66aeac8008dd8b5d66c0fb3be21657c2a71d3bc8))
* permission denied on Firefox ([87dbdf0](https://github.com/pionxzh/chatgpt-exporter/commit/87dbdf0c59c30027f959c3dc2d080efc5f21bc94))

## [2.34.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.34.0...userscript-v2.34.1) (2026-08-20)


### Bug Fixes

* paint the menu background in light mode ([1388cdf](https://github.com/pionxzh/chatgpt-exporter/commit/1388cdf31aea0bfd7dbd37e57af890cff262a384))
* pin the settings Save button below the scrollable body ([25264ad](https://github.com/pionxzh/chatgpt-exporter/commit/25264ad249315d18ddbd16d94f2cc0dc9485f174))
* raise the export menu above ChatGPT's main column ([20e6b2e](https://github.com/pionxzh/chatgpt-exporter/commit/20e6b2ebc5f35abe5dd3719c7dbec57a9154a0cc))

## [2.34.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.33.0...userscript-v2.34.0) (2026-08-20)


### Features

* **export:** select not-exported or updated conversations ([68eee3a](https://github.com/pionxzh/chatgpt-exporter/commit/68eee3a91c53a0bad818c219efe3494d342ab804))
* replace Last 100 and offset-resume controls with a shift-select hint ([43fb9f7](https://github.com/pionxzh/chatgpt-exporter/commit/43fb9f741e3f3f56e3a52173d479c19d6e08f240))


### Bug Fixes

* add missing translations and drop unused locale keys ([a476616](https://github.com/pionxzh/chatgpt-exporter/commit/a476616ffcf3064a0e0375157e49de8cb0f710ed))
* keep the select toolbar on one line at any width ([cc04675](https://github.com/pionxzh/chatgpt-exporter/commit/cc04675365cdd81473e021ae0ceef4c4cac59dad))
* natural translations for the batch-select options ([25358f8](https://github.com/pionxzh/chatgpt-exporter/commit/25358f8ea9ac8c2654aaa972cba2a7ef9c37f661))
* shorten Screenshot menu label in es/fr/id so it fits on one line ([2b7ad45](https://github.com/pionxzh/chatgpt-exporter/commit/2b7ad4511ed3b541d84c98e406eee6443e0be4da))
* show the real selected total in the export progress instead of batches x 100 ([918e3a3](https://github.com/pionxzh/chatgpt-exporter/commit/918e3a35e108bf88ea9276fd0200f2adff2390e2))
* stop idle queues silently on cancel and translate the Cancel button ([6136a9b](https://github.com/pionxzh/chatgpt-exporter/commit/6136a9b0a1a997ab6fa30ce2692aa017797a4c23))

## [2.33.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.32.3...userscript-v2.33.0) (2026-08-18)


### Features

* export currently open temporary chats ([#375](https://github.com/pionxzh/chatgpt-exporter/issues/375)) ([c397f0d](https://github.com/pionxzh/chatgpt-exporter/commit/c397f0df530ed3ad30c7939c0febd683fc5242dd))


### Bug Fixes

* use capped exponential backoff on 429s instead of aborting mid-batch ([#367](https://github.com/pionxzh/chatgpt-exporter/issues/367)) ([544b85d](https://github.com/pionxzh/chatgpt-exporter/commit/544b85d58a51038164d6c2e6cb12714d6a343440))

## [2.32.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.32.2...userscript-v2.32.3) (2026-07-05)


### Bug Fixes

* export answer source lists ([5b56f35](https://github.com/pionxzh/chatgpt-exporter/commit/5b56f354c7fa49d814928cbd0b4f1d48b9ec21e2)), closes [#361](https://github.com/pionxzh/chatgpt-exporter/issues/361)
* improve collapsed sidebar exporter UX ([6b36cbb](https://github.com/pionxzh/chatgpt-exporter/commit/6b36cbb90ae8117647e74cea49356054ec835a6e))
* retire access to __NEXT_DATA__ and __remixContext ([f5ef7fe](https://github.com/pionxzh/chatgpt-exporter/commit/f5ef7fe30152dc92ffd4c119a954f8e900dd9e97)), closes [#362](https://github.com/pionxzh/chatgpt-exporter/issues/362)

## [2.32.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.32.1...userscript-v2.32.2) (2026-05-28)


### Bug Fixes

* drop oaifree.com support and update description ([c3e2d11](https://github.com/pionxzh/chatgpt-exporter/commit/c3e2d11c963b5222cfd71d5adf29f5d4534cb5e2))
* improve batch export dialog mobile responsiveness ([25339e6](https://github.com/pionxzh/chatgpt-exporter/commit/25339e67b4b2ffea1246378e50d43f153c8ab97d))
* improve menu popup and select styling ([73f91a2](https://github.com/pionxzh/chatgpt-exporter/commit/73f91a2a728ed36023fdc11f7374176429ea45d9)), closes [#357](https://github.com/pionxzh/chatgpt-exporter/issues/357)

## [2.32.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.32.0...userscript-v2.32.1) (2026-05-12)


### Bug Fixes

* add scrolling to settings dialog ([a106e8b](https://github.com/pionxzh/chatgpt-exporter/commit/a106e8bac27d6545afb723331519747db454a107))

## [2.32.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.31.0...userscript-v2.32.0) (2026-05-10)


### Features

* add optional export of thinking/reasoning process ([4df6676](https://github.com/pionxzh/chatgpt-exporter/commit/4df6676826591e7770d6d121c77f1214f19178eb))
* restore project filter in export dialog and improve layout ([e03f32b](https://github.com/pionxzh/chatgpt-exporter/commit/e03f32b2a26c9c75df5b07014d1d818be3102f79))


### Bug Fixes

* improve the UI and missing bg ([8460531](https://github.com/pionxzh/chatgpt-exporter/commit/84605316a95da5f5d9d6b3a8027e591aa65c05a4))
* preserve citations and content references when merging continuation nodes ([5cd8986](https://github.com/pionxzh/chatgpt-exporter/commit/5cd8986e42cb69c7b346d9c4dcf5864d1ac432f4))

## [2.31.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.30.0...userscript-v2.31.0) (2026-05-03)


### Features

* batched export, smart rate-limit backoff, filter chips, and dialog UX improvements ([#348](https://github.com/pionxzh/chatgpt-exporter/issues/348)) ([462836d](https://github.com/pionxzh/chatgpt-exporter/commit/462836d1b22a8002cf8bc9d9d1f1c6de820624e4))


### Bug Fixes

* adapt to chatgpt new sidebar ([fa68986](https://github.com/pionxzh/chatgpt-exporter/commit/fa68986831e36a35ab4a8f9fbd472f4a1db99c8e)), closes [#352](https://github.com/pionxzh/chatgpt-exporter/issues/352)
* disable the chip system ([e3a54a3](https://github.com/pionxzh/chatgpt-exporter/commit/e3a54a3bd2e1bde60ef60ff71c40c135912bd2d4))
* preserve multimodal tool image exports ([7998a4f](https://github.com/pionxzh/chatgpt-exporter/commit/7998a4fcc52a6ad16d9e7607a124d43143e95b7b))
* skip file search tool exports ([986e053](https://github.com/pionxzh/chatgpt-exporter/commit/986e0538717adb31954d00e580a1c01a492495d3))
* skip hidden tool messages in exports ([3d49174](https://github.com/pionxzh/chatgpt-exporter/commit/3d491744f49824e79198b77d6b8b745fc6a5ad32))

## [2.30.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.29.5...userscript-v2.30.0) (2026-03-01)


### Features

* include project name in export all zip filenames ([9c1ad6f](https://github.com/pionxzh/chatgpt-exporter/commit/9c1ad6f6c0edd10fc72b3ff4238e49e33dce9c11))


### Bug Fixes

* add explicit ApiConversations type annotation to resolve TS7022 ([b31d5cd](https://github.com/pionxzh/chatgpt-exporter/commit/b31d5cd565d74b502d06b14883b22b8ab105b82d))
* handle alphanumeric cursor pagination for project conversations ([0e17703](https://github.com/pionxzh/chatgpt-exporter/commit/0e1770356ecc7ef5321c05297fbcd4a90baf0688)), closes [#341](https://github.com/pionxzh/chatgpt-exporter/issues/341)
* improve shift select user experience ([df1af4b](https://github.com/pionxzh/chatgpt-exporter/commit/df1af4bdf874a4cbbbb288ffc1e8a18221184edc))
* set a hard cap 100 on export conversations to avoid OOM ([2fd3516](https://github.com/pionxzh/chatgpt-exporter/commit/2fd3516993e06cff58e7394c9cbe257961d3fcc7))
* stream conversation pages progressively to unblock Export All UI ([e927de3](https://github.com/pionxzh/chatgpt-exporter/commit/e927de365872384ccae915c34861fa9bc592afaf))
* user need to select project first to load the conversation list ([9ce72c0](https://github.com/pionxzh/chatgpt-exporter/commit/9ce72c0f058be361a4edc3af0fc2227e03bc8f90))

## [2.29.5](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.29.4...userscript-v2.29.5) (2026-02-24)


### Bug Fixes

* update script match for better coverage ([4300f4e](https://github.com/pionxzh/chatgpt-exporter/commit/4300f4e81c9bbd3904422beb6cf1e13f4226ddf6)), closes [#335](https://github.com/pionxzh/chatgpt-exporter/issues/335)

## [2.29.4](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.29.3...userscript-v2.29.4) (2026-02-19)


### Bug Fixes

* add log on script startup for better debugging ([87e5679](https://github.com/pionxzh/chatgpt-exporter/commit/87e56790ee7395df50a8bd563450d7b930c4d32c))
* chatgpt changed from file service to sediment ([ab01af1](https://github.com/pionxzh/chatgpt-exporter/commit/ab01af10afad4747965b11b6d42d9130364687d7)), closes [#333](https://github.com/pionxzh/chatgpt-exporter/issues/333)
* handle skipping thought/reasoning message ([d659b9d](https://github.com/pionxzh/chatgpt-exporter/commit/d659b9db838c0d3b0539e41f67d6e4f79bcc67ff))
* improve model name mapping ([c7ee677](https://github.com/pionxzh/chatgpt-exporter/commit/c7ee6776feda3f58e1aba62667791f28cf91596b))
* load all projects  with cursor ([9452700](https://github.com/pionxzh/chatgpt-exporter/commit/9452700c2b44f1b66a6756cc73c8796628c6667e)), closes [#336](https://github.com/pionxzh/chatgpt-exporter/issues/336)

## [2.29.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.29.2...userscript-v2.29.3) (2026-02-05)


### Bug Fixes

* improve content reference handling for citations and entities ([5f08862](https://github.com/pionxzh/chatgpt-exporter/commit/5f08862f3852ce970d663c0990d3877e599b5e7c))

## [2.29.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.29.1...userscript-v2.29.2) (2026-01-18)


### Bug Fixes

* parse citations and suppress 'thoughts' ([748e1b9](https://github.com/pionxzh/chatgpt-exporter/commit/748e1b9703ab6fb0d09fad9ea779be4572852cd8))
* support navlist and handle content reference in text and html ([54d4b6b](https://github.com/pionxzh/chatgpt-exporter/commit/54d4b6b15b8a99d1cad598d2de20189aeade46df))

## [2.29.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.29.0...userscript-v2.29.1) (2025-07-25)


### Bug Fixes

* **api:** fix project-level chat export stuck at "Loading" ([f4c4a7f](https://github.com/pionxzh/chatgpt-exporter/commit/f4c4a7f1324b7d3506dc6cdf1db1a69ae43e0028)), closes [#305](https://github.com/pionxzh/chatgpt-exporter/issues/305)

## [2.29.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.28.1...userscript-v2.29.0) (2025-07-03)


### Features

* **export:** make max-message-export configurable ([832732b](https://github.com/pionxzh/chatgpt-exporter/commit/832732b90c65e9c4bb57d4276a66323ab39ad540))
* support audio chat ([e1d1a2f](https://github.com/pionxzh/chatgpt-exporter/commit/e1d1a2f6457a881c5ba88aa89c33e5983ca74f05)), closes [#298](https://github.com/pionxzh/chatgpt-exporter/issues/298)


### Bug Fixes

* correct timestamp default ([0b1109b](https://github.com/pionxzh/chatgpt-exporter/commit/0b1109b0d18470e4d1a8f188b63467d80e82f3a4))

## [2.28.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.28.0...userscript-v2.28.1) (2025-06-08)


### Bug Fixes

* fix exporting markdown with timestamp ([87c2cb7](https://github.com/pionxzh/chatgpt-exporter/commit/87c2cb74bafc3594f7bb7272cf3f0f57795a9ab8)), closes [#296](https://github.com/pionxzh/chatgpt-exporter/issues/296)
* fix toggle style ([103b617](https://github.com/pionxzh/chatgpt-exporter/commit/103b6170ff3feaac87cb94e94bfb7c19c688964c))

## [2.28.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.27.2...userscript-v2.28.0) (2025-05-11)


### Features

* add project support ([9ddd11f](https://github.com/pionxzh/chatgpt-exporter/commit/9ddd11f715b267ecd10f8b1a641287e0ae7bb0b2))


### Bug Fixes

* fix button position disappeared on new sidebar layout ([d3b73cb](https://github.com/pionxzh/chatgpt-exporter/commit/d3b73cb4dd4727788d9dd4697b358562c99a293b)), closes [#290](https://github.com/pionxzh/chatgpt-exporter/issues/290)

## [2.27.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.27.1...userscript-v2.27.2) (2025-05-04)


### Bug Fixes

* fix screenshot not work in latest layout ([f62bbbd](https://github.com/pionxzh/chatgpt-exporter/commit/f62bbbd5e6e6a18c49bc1c233685fc18608ea7dd)), closes [#287](https://github.com/pionxzh/chatgpt-exporter/issues/287)

## [2.27.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.27.0...userscript-v2.27.1) (2025-02-02)


### Bug Fixes

* fixed user conversations disappearing when exporting screenshots ([eaf7c76](https://github.com/pionxzh/chatgpt-exporter/commit/eaf7c76af99fb78516732ab3f68f62a9f67d588c))

## [2.27.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.26.0...userscript-v2.27.0) (2024-12-08)


### Features

* add width toggle ([3cfe3e2](https://github.com/pionxzh/chatgpt-exporter/commit/3cfe3e249b2c5f209ae8425e4f8cfdb2b9b8c4db))
* latex rendering with katex ([972175e](https://github.com/pionxzh/chatgpt-exporter/commit/972175e362c015ab67e402675ac653883e30348e))


### Bug Fixes

* skip user custom instructions to avoid showing unsupported content ([b0b9916](https://github.com/pionxzh/chatgpt-exporter/commit/b0b99165bdb4373237a6e8d2716271db81c4ad5a)), closes [#269](https://github.com/pionxzh/chatgpt-exporter/issues/269)

## [2.26.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.25.0...userscript-v2.26.0) (2024-11-29)


### Features

* **i18n:** add french translation ([#266](https://github.com/pionxzh/chatgpt-exporter/issues/266)) ([a71cad4](https://github.com/pionxzh/chatgpt-exporter/commit/a71cad4cb0b1fdbb2fea193f225c3c57cca9318b))


### Bug Fixes

* avoid hang when exporting voice chat ([#262](https://github.com/pionxzh/chatgpt-exporter/issues/262)) ([9924c09](https://github.com/pionxzh/chatgpt-exporter/commit/9924c0986945233cbf5d1b2b32d90c97a49ec516))

## [2.25.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.6...userscript-v2.25.0) (2024-09-12)


### Features

* add russian lang support ([#255](https://github.com/pionxzh/chatgpt-exporter/issues/255)) ([2562d4a](https://github.com/pionxzh/chatgpt-exporter/commit/2562d4a36042d025f3d7fc1190618461fa0127ae))


### Bug Fixes

* handle hydration missing menu and style ([bf687da](https://github.com/pionxzh/chatgpt-exporter/commit/bf687da24ca62cb4146aac4aa7e4482c51ca5aa4))

## [2.24.6](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.5...userscript-v2.24.6) (2024-09-08)


### Bug Fixes

* fix unexpected latex formula escape ([30f0b62](https://github.com/pionxzh/chatgpt-exporter/commit/30f0b623b306aff6ec5a2278207cf2481a609b85))

## [2.24.5](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.4...userscript-v2.24.5) (2024-09-07)


### Bug Fixes

* adapt remix version and try to reduce call to session api ([950c8fc](https://github.com/pionxzh/chatgpt-exporter/commit/950c8fc7cf8c9c626ace90bee4a82b482c42a40c))
* fix the script not working on share page ([64849a6](https://github.com/pionxzh/chatgpt-exporter/commit/64849a63161571316e54a3eb3034130b9a3ab736))
* improve menu injection ([542c23d](https://github.com/pionxzh/chatgpt-exporter/commit/542c23da68672af507d8b17b8a5c452b33690cee))

## [2.24.4](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.3...userscript-v2.24.4) (2024-06-29)


### Bug Fixes

* fix missing toggle style ([69d0deb](https://github.com/pionxzh/chatgpt-exporter/commit/69d0debbd1316f6219fc2b863649aaab0269b4fe))
* improve language detection by respecting oai language setting ([6189cc0](https://github.com/pionxzh/chatgpt-exporter/commit/6189cc065c4242c40af6dab5d431de1361744f3b))
* let html export's max width adapt to the screen size intead of the fixed 800px ([9249279](https://github.com/pionxzh/chatgpt-exporter/commit/92492792513b7a47e880c521e13ae9161f9528c3)), closes [#247](https://github.com/pionxzh/chatgpt-exporter/issues/247)

## [2.24.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.2...userscript-v2.24.3) (2024-06-17)


### Bug Fixes

* handle empty dataUrl ([6c89be9](https://github.com/pionxzh/chatgpt-exporter/commit/6c89be9c1b97da0179f4595689fddfa587bc2509))
* lint ([6cafb3c](https://github.com/pionxzh/chatgpt-exporter/commit/6cafb3ccd5d95cb849093f8a20292a691c876ea3))
* lint ([722c752](https://github.com/pionxzh/chatgpt-exporter/commit/722c752bb9e52a59fde012ed90967b7df927b2ad))

## [2.24.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.1...userscript-v2.24.2) (2024-06-17)


### Bug Fixes

* handle oversized screenshot on firefox ([ce2356e](https://github.com/pionxzh/chatgpt-exporter/commit/ce2356e17f280b5217ca5277ee1bbf07e8148638))

## [2.24.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.24.0...userscript-v2.24.1) (2024-05-21)


### Bug Fixes

* add [@match](https://github.com/match) for new ChatGPT domain with query parameter ([e48c902](https://github.com/pionxzh/chatgpt-exporter/commit/e48c9020214e6f573959c5bbedceed62c7b37840))
* support model name mapping for gpt-4o ([346e08f](https://github.com/pionxzh/chatgpt-exporter/commit/346e08fbfe09cf87ccf5f0d56719c59954621294))

## [2.24.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.23.0...userscript-v2.24.0) (2024-05-18)


### Features

* support new.oaifree.com ([6bf6ae0](https://github.com/pionxzh/chatgpt-exporter/commit/6bf6ae0b928a91c9af30be21c3aea16fe19a6816)), closes [#236](https://github.com/pionxzh/chatgpt-exporter/issues/236)

## [2.23.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.22.1...userscript-v2.23.0) (2024-05-04)


### Features

* support chatgpt.com ([07bcf0b](https://github.com/pionxzh/chatgpt-exporter/commit/07bcf0b30f96d4157915eb88d220ddf11923f21c)), closes [#232](https://github.com/pionxzh/chatgpt-exporter/issues/232)

## [2.22.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.22.0...userscript-v2.22.1) (2024-04-23)


### Bug Fixes

* try fix team workspace authentication issue ([1b9d3c1](https://github.com/pionxzh/chatgpt-exporter/commit/1b9d3c13566a8c768990028229ef5082cb1b3a2d))

## [2.22.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.21.2...userscript-v2.22.0) (2024-04-04)


### Features

* try support team account ([7937b05](https://github.com/pionxzh/chatgpt-exporter/commit/7937b051bb7cca94053ee2f34054989ad7e4bb24))


### Bug Fixes

* fix characters overlap in screenshot ([aef813c](https://github.com/pionxzh/chatgpt-exporter/commit/aef813c2a0bfff66e8c37fdbfb08a6536446dd34)), closes [#216](https://github.com/pionxzh/chatgpt-exporter/issues/216)
* hide feedback bar in screenshot ([3763ad7](https://github.com/pionxzh/chatgpt-exporter/commit/3763ad71ac90f0a1e0a35bd0a6a0d7f038cf843e))

## [2.21.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.21.1...userscript-v2.21.2) (2024-03-30)


### Bug Fixes

* filter model memory context message ([a99c9f1](https://github.com/pionxzh/chatgpt-exporter/commit/a99c9f127b3bbdfc3b7d2b1e302a27af4bdaa39d))
* remove HTML export odd child highlighting ([c3cd253](https://github.com/pionxzh/chatgpt-exporter/commit/c3cd2538f2c1c081783c325bcddcf17ac48ebbb7))
* update HTML export colors to match ChatGPT UI ([646b3f5](https://github.com/pionxzh/chatgpt-exporter/commit/646b3f5a919330a43b9fba32d847347b80a34d6f))
* update image export colors to match ChatGPT UI ([dbb7022](https://github.com/pionxzh/chatgpt-exporter/commit/dbb70228e4caf74bc32915207b071a205686c878))

## [2.21.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.21.0...userscript-v2.21.1) (2024-03-13)


### Bug Fixes

* conversion problems listed in [#222](https://github.com/pionxzh/chatgpt-exporter/issues/222) ([56e6cef](https://github.com/pionxzh/chatgpt-exporter/commit/56e6cef513d8782ec11e1382f0b1a2204b8f77a1))
* improve release ci ([0fd4af8](https://github.com/pionxzh/chatgpt-exporter/commit/0fd4af89959492791e8a05a65bad82a9bad1e4eb))

## [2.21.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.20.0...userscript-v2.21.0) (2024-02-24)


### Features

* add getOobaString and getTavernString for conversion to other formats ([214111b](https://github.com/pionxzh/chatgpt-exporter/commit/214111bc6ce73cbf6ad0f8af9aa577b9eebe9798))
* remove pandora ([115687d](https://github.com/pionxzh/chatgpt-exporter/commit/115687dbad7f48b3204025b244eb64187fb9ae9f))
* support export to tavern and ooba format ([a28f9fd](https://github.com/pionxzh/chatgpt-exporter/commit/a28f9fdc353464d32d92a5d977272de324628e3a))


### Bug Fixes

* correct model names from 'GTP' to 'GPT' ([43f29e4](https://github.com/pionxzh/chatgpt-exporter/commit/43f29e41fbe95903a23a3763c6f3ba11768f6f9e))
* **i18n:** use `contohnya` instead of `mis.` in Bahasa translation to avoid confusion ([02909ec](https://github.com/pionxzh/chatgpt-exporter/commit/02909ec0b1ccd3294a67496763d2cd9ba2a5ca4b))
* update style to follow chatgpt updates ([8ee62f5](https://github.com/pionxzh/chatgpt-exporter/commit/8ee62f52cf2279fb1d06630a77f034bdf4271dd8))

## [2.20.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.19.0...userscript-v2.20.0) (2024-02-13)


### Features

* support /gpts paths ([efbd662](https://github.com/pionxzh/chatgpt-exporter/commit/efbd662c772c6e6188b93c166397f1a98cb9baaf))


### Bug Fixes

* fix broken style becasue of the updates and improve light style ([ab246ac](https://github.com/pionxzh/chatgpt-exporter/commit/ab246acf905cdb1a550adaeefc90ffc612d03549))
* improve timestamp injection ([e0eaa65](https://github.com/pionxzh/chatgpt-exporter/commit/e0eaa656f8bdf410e6c3ec78116c427a7fbd57b7))
* remove weird white rect from the bottom of screenshot export ([fdcf86d](https://github.com/pionxzh/chatgpt-exporter/commit/fdcf86d5d25a3e5cc44fb9db9f5366617bbf0e55))

## [2.19.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.18.1...userscript-v2.19.0) (2024-01-07)


### Features

* support "archive conversation" in Export Conversations dialog ([706cef2](https://github.com/pionxzh/chatgpt-exporter/commit/706cef2b5a45a0fa5fe853d0cc889502f60027a0)), closes [#199](https://github.com/pionxzh/chatgpt-exporter/issues/199)


### Bug Fixes

* fix conversation started detection ([c5bbb82](https://github.com/pionxzh/chatgpt-exporter/commit/c5bbb82f2861294c9f2f6cd56da18c0fa20728a6))
* fix upload button style ([2960a92](https://github.com/pionxzh/chatgpt-exporter/commit/2960a92ae47eab5b88b05be19223b98ea32ca3e6))
* **i18n:** improve minor issues in translation ([e35bb3a](https://github.com/pionxzh/chatgpt-exporter/commit/e35bb3aed92f03cde20a561d829be5a9b47060f7))
* support pandoar-next ([2d8a6ce](https://github.com/pionxzh/chatgpt-exporter/commit/2d8a6ce5c1d3988af709b2ca59efb08305cbb3a3)), closes [#194](https://github.com/pionxzh/chatgpt-exporter/issues/194)

## [2.18.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.18.0...userscript-v2.18.1) (2023-12-24)


### Bug Fixes

* build conversation list with bottom-up method ([#193](https://github.com/pionxzh/chatgpt-exporter/issues/193)) ([dc157f7](https://github.com/pionxzh/chatgpt-exporter/commit/dc157f7dc29af6b5eded46287bf75e219197f694))
* fix broken timestamp ([613247f](https://github.com/pionxzh/chatgpt-exporter/commit/613247f2a914fc4c1f6459d8e922b09d5b2c57ef))
* fix screenshot export ([b65515c](https://github.com/pionxzh/chatgpt-exporter/commit/b65515c899aee813560ad76c016dcd2dfb366ed5))
* gizmo mode is now the detaul mode ([7d83072](https://github.com/pionxzh/chatgpt-exporter/commit/7d830723dba87e46b278831aad16acce72c418e5))
* port continuation merging back and remove conversation choice ([b1ff972](https://github.com/pionxzh/chatgpt-exporter/commit/b1ff97235d41204937c12b28cb59d50387ee9984))
* remove localstorage legacy migrator ([00ad390](https://github.com/pionxzh/chatgpt-exporter/commit/00ad3902f2044dfe05a918a3671f81abe6e35cd3))
* remove unsplash related workarounds ([ba6f2f7](https://github.com/pionxzh/chatgpt-exporter/commit/ba6f2f7e57bb0c7b73a39e401a9343f954da978e))

## [2.18.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.17.2...userscript-v2.18.0) (2023-11-22)


### Features

* support image in execution output ([38c65b9](https://github.com/pionxzh/chatgpt-exporter/commit/38c65b910db0ef8c38e1465df1e643cccbfad4bb)), closes [#191](https://github.com/pionxzh/chatgpt-exporter/issues/191)


### Bug Fixes

* should not output \[image] ([5478d65](https://github.com/pionxzh/chatgpt-exporter/commit/5478d6586cb143aa03548aedff375177ced614e7))

## [2.17.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.17.1...userscript-v2.17.2) (2023-11-14)


### Bug Fixes

* fix conversation choice selector ([355e07d](https://github.com/pionxzh/chatgpt-exporter/commit/355e07d4efe8b7b3dc597ca1576d65874f7a8734))

## [2.17.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.17.0...userscript-v2.17.1) (2023-11-12)


### Bug Fixes

* fix screenshot and conversation choice ([4bb56f8](https://github.com/pionxzh/chatgpt-exporter/commit/4bb56f8fc2adab3c62c6ef25a8022fc5cb0b76a4))
* replace latex annotation `\[ \] \( \)` with $ for better compatibility ([6e72297](https://github.com/pionxzh/chatgpt-exporter/commit/6e72297a065722947eae2afd6635ac27a1c95abb)), closes [#187](https://github.com/pionxzh/chatgpt-exporter/issues/187)

## [2.17.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.16.1...userscript-v2.17.0) (2023-11-08)


### Features

* support running on gizmo page ([#182](https://github.com/pionxzh/chatgpt-exporter/issues/182)) ([d278210](https://github.com/pionxzh/chatgpt-exporter/commit/d27821027863f7efaf7ef1e4bb4e2f765d57252a))


### Bug Fixes

* support extract id from gizmo path ([0bf3115](https://github.com/pionxzh/chatgpt-exporter/commit/0bf3115948d85e2a639f269d6ca01b71c4fb853e))

## [2.16.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.16.0...userscript-v2.16.1) (2023-11-07)


### Bug Fixes

* messages from tool shouldn't use conversation choice ([aff5ce1](https://github.com/pionxzh/chatgpt-exporter/commit/aff5ce18fe309e3eff2f0eb3ebdee1818745db79)), closes [#173](https://github.com/pionxzh/chatgpt-exporter/issues/173)

## [2.16.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.15.0...userscript-v2.16.0) (2023-11-05)


### Features

* support multi-modal ([#179](https://github.com/pionxzh/chatgpt-exporter/issues/179)) ([c5ed341](https://github.com/pionxzh/chatgpt-exporter/commit/c5ed3413d52a1122775fdc2fc872c719c651d2a2))


### Bug Fixes

* do not render export dialog until needed ([#178](https://github.com/pionxzh/chatgpt-exporter/issues/178)) ([1e7f0fa](https://github.com/pionxzh/chatgpt-exporter/commit/1e7f0fa0b56963272969a72904d2ce9760e785ef))
* show `[image]` for multi-modal in text export ([ddfbee7](https://github.com/pionxzh/chatgpt-exporter/commit/ddfbee7ae632085f765e1bf8996136bd660132ed))

## [2.15.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.14.5...userscript-v2.15.0) (2023-10-16)


### Features

* partially support `multimodal_text` ([7d5c7de](https://github.com/pionxzh/chatgpt-exporter/commit/7d5c7de30b7b9f7f9ec88fb1fb45f52e7b3b3a69))
* support footnote ([35d74e0](https://github.com/pionxzh/chatgpt-exporter/commit/35d74e0f9e02cd81a2a705bed47cafc26243c98f))


### Bug Fixes

* conversationChoices should only applied to node with recipient all ([bd36162](https://github.com/pionxzh/chatgpt-exporter/commit/bd3616282ea570e31d2a91f801aeec45d9699dab))
* should not output response from plugins ([8d4ee37](https://github.com/pionxzh/chatgpt-exporter/commit/8d4ee3752a240e8252a68d06d8b0144fcbdf13c1))

## [2.14.5](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.14.4...userscript-v2.14.5) (2023-09-25)


### Bug Fixes

* further improve the code and execution result's output format ([49cfd6e](https://github.com/pionxzh/chatgpt-exporter/commit/49cfd6e2b036240bafd690bc49fd7ac233515b39))
* handle canvas size might exceed browser's limit ([3e6629d](https://github.com/pionxzh/chatgpt-exporter/commit/3e6629d2b5117f8471eb1ba30f6a5337e477f993))
* handle frozen page props ([75b5f9d](https://github.com/pionxzh/chatgpt-exporter/commit/75b5f9d51a9e5c4de74e5ce51b891d56f86c5878))
* support message content type `execution_output` from plugin ([78e4ecf](https://github.com/pionxzh/chatgpt-exporter/commit/78e4ecfd5d8ec16e52abf10208f868c74d44e234))

## [2.14.4](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.14.3...userscript-v2.14.4) (2023-09-19)


### Bug Fixes

* fix popup position on mobile (esp sharing page) ([3b39746](https://github.com/pionxzh/chatgpt-exporter/commit/3b397468e17683c09aa312b12504d66654f33f9f))

## [2.14.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.14.2...userscript-v2.14.3) (2023-08-29)


### Bug Fixes

* zIndex should not overlap on setting menu ([39d13da](https://github.com/pionxzh/chatgpt-exporter/commit/39d13da3465bdf4cc0b14344fcd345f063ecbb4a)), closes [#166](https://github.com/pionxzh/chatgpt-exporter/issues/166)

## [2.14.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.14.1...userscript-v2.14.2) (2023-08-21)


### Bug Fixes

* z-index collision with history list ([c1faca9](https://github.com/pionxzh/chatgpt-exporter/commit/c1faca9dee9efea4d8d23e38add1cc85236ea4a3)), closes [#164](https://github.com/pionxzh/chatgpt-exporter/issues/164)

## [2.14.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.14.0...userscript-v2.14.1) (2023-08-20)


### Bug Fixes

* toggle should not shrink on small screen ([b152f44](https://github.com/pionxzh/chatgpt-exporter/commit/b152f4493927fbaebe47327dc347e76c18ca1d61))

## [2.14.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.13.0...userscript-v2.14.0) (2023-08-20)


### Features

* support OpenAI official JSON format ([66d8f90](https://github.com/pionxzh/chatgpt-exporter/commit/66d8f90cb22ff46e45ccd18c17ed3dd269244d46)), closes [#162](https://github.com/pionxzh/chatgpt-exporter/issues/162)


### Bug Fixes

* adopt latest sentinel-js, no more patch ([631332d](https://github.com/pionxzh/chatgpt-exporter/commit/631332dac23406189ce44929fc1aec9c4b273e67))

## [2.13.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.12.1...userscript-v2.13.0) (2023-07-09)


### Features

* support conversation timestamp in markdown export ([38f4a97](https://github.com/pionxzh/chatgpt-exporter/commit/38f4a97a9d1d7ab32190f1100a370429baf4b34e)), closes [#155](https://github.com/pionxzh/chatgpt-exporter/issues/155)

## [2.12.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.12.0...userscript-v2.12.1) (2023-06-15)


### Bug Fixes

* fix checkbox style ([e1b41c9](https://github.com/pionxzh/chatgpt-exporter/commit/e1b41c9cd73333f1123049a4d5d3e1c359cf0f9c))
* update zhile.io API to fakegpt ([2723554](https://github.com/pionxzh/chatgpt-exporter/commit/27235544637e4fb8835b6958b8dc7d7bee70a2da))

## [2.12.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.11.0...userscript-v2.12.0) (2023-06-08)


### Features

* added support for create_time and update_time metadata parameters per [#94](https://github.com/pionxzh/chatgpt-exporter/issues/94) ([#114](https://github.com/pionxzh/chatgpt-exporter/issues/114)) ([5df4ba6](https://github.com/pionxzh/chatgpt-exporter/commit/5df4ba6050292db1f88a12a77dcd1f46eeccba55))
* support sharing page ([50462cd](https://github.com/pionxzh/chatgpt-exporter/commit/50462cd0ba9adea279b5b16c7445a6214424d2d1)), closes [#147](https://github.com/pionxzh/chatgpt-exporter/issues/147)

## [2.11.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.10.0...userscript-v2.11.0) (2023-05-30)


### Features

* concat the output of official "Continue generating" ([b191ec2](https://github.com/pionxzh/chatgpt-exporter/commit/b191ec25cc33cd7ff1dc96ef65d1f8fe60d74cfb)), closes [#146](https://github.com/pionxzh/chatgpt-exporter/issues/146)

## [2.10.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.9.2...userscript-v2.10.0) (2023-05-08)


### Features

* support `chat.zhile.io` ([4331bd8](https://github.com/pionxzh/chatgpt-exporter/commit/4331bd8f936b935ae47839a56e989481ca97f13f)), closes [#143](https://github.com/pionxzh/chatgpt-exporter/issues/143)
* support exporting from official export ([ac59789](https://github.com/pionxzh/chatgpt-exporter/commit/ac59789f508433675bfd9a492e6887035c588067)), closes [#121](https://github.com/pionxzh/chatgpt-exporter/issues/121)


### Bug Fixes

* **i18n:** update `Invalid File Format` in Turkish ([5cbb2e9](https://github.com/pionxzh/chatgpt-exporter/commit/5cbb2e94eebb28797f94322c0e4b0136f8883d89))
* update API interface and detect chat history disabled ([0fcb3d7](https://github.com/pionxzh/chatgpt-exporter/commit/0fcb3d7efe0501736629d9c45695dff6df30e1ae))

## [2.9.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.9.1...userscript-v2.9.2) (2023-05-01)


### Bug Fixes

* export all should enable compression ([ca9d5c5](https://github.com/pionxzh/chatgpt-exporter/commit/ca9d5c512f92bb423aabc3b6ab25befd1d52e591)), closes [#141](https://github.com/pionxzh/chatgpt-exporter/issues/141)

## [2.9.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.9.0...userscript-v2.9.1) (2023-04-24)


### Bug Fixes

* reduce the blurriness of screenshot export ([42a1d75](https://github.com/pionxzh/chatgpt-exporter/commit/42a1d75ca735ff5cf449758425a13a0fba959eb3)), closes [#129](https://github.com/pionxzh/chatgpt-exporter/issues/129)
* remove revison and buttons from screenshot ([ba41b79](https://github.com/pionxzh/chatgpt-exporter/commit/ba41b7951675f87a934f438bc69e343cf8743b07))

## [2.9.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.8.0...userscript-v2.9.0) (2023-04-23)


### Features

* basic support for response from plugin ([c45fdbe](https://github.com/pionxzh/chatgpt-exporter/commit/c45fdbe4a48ec90947d03c2fb3c5ad67e9bff5e6))
* **i18n:** add spanish to lanaguage list ([2b2f75c](https://github.com/pionxzh/chatgpt-exporter/commit/2b2f75ca0579b723beda03e42c8790931cebd6c1))
* **i18n:** add spanish translation ([#137](https://github.com/pionxzh/chatgpt-exporter/issues/137)) ([08a6930](https://github.com/pionxzh/chatgpt-exporter/commit/08a693005e19360c15d2577b914bbdd754adeac4))


### Bug Fixes

* **i18n:** fix Malaysia should use `ZH_Hans` ([9e2b748](https://github.com/pionxzh/chatgpt-exporter/commit/9e2b7485b340430729cea4819b5c345394129c11))
* support url with model ([a50d580](https://github.com/pionxzh/chatgpt-exporter/commit/a50d5802be2656450e25d66df8ad10d696ba5d43))

## [2.8.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.7.1...userscript-v2.8.0) (2023-04-21)


### Features

* remove copy button in chat in favor of the built-in copy button ([66dbaa6](https://github.com/pionxzh/chatgpt-exporter/commit/66dbaa669fe0379b0137b67648716e9782cf087e))


### Bug Fixes

* fix export twice ([38c6be3](https://github.com/pionxzh/chatgpt-exporter/commit/38c6be3a1589d1d6c4245bc8a0d30ed086986f4b))
* layout overlap with menu on mobile ([705afe5](https://github.com/pionxzh/chatgpt-exporter/commit/705afe5bef153fe0f3af53b2eb26633c386d23fe)), closes [#134](https://github.com/pionxzh/chatgpt-exporter/issues/134)

## [2.7.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.7.0...userscript-v2.7.1) (2023-04-20)


### Bug Fixes

* some chats cannot be exported because of missing message parts ([2e7ece8](https://github.com/pionxzh/chatgpt-exporter/commit/2e7ece886ef0c4cc7d6a3d5016ebce8799acb6b1))
* thread might not exist ([d18bf3f](https://github.com/pionxzh/chatgpt-exporter/commit/d18bf3f0620566e86369b6e16e2adeed544f2266))

## [2.7.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.6.5...userscript-v2.7.0) (2023-04-15)


### Features

* **i18n:** add turkish to language list ([b05776f](https://github.com/pionxzh/chatgpt-exporter/commit/b05776fe4f85bd4c4cca9a80cff808c3be4042b2))
* **i18n:** add turkish translation ([#128](https://github.com/pionxzh/chatgpt-exporter/issues/128)) ([9ad8e0a](https://github.com/pionxzh/chatgpt-exporter/commit/9ad8e0a3c6fa0cfec5ced00b04caaf6f8441c162))
* support i18n ([918ff41](https://github.com/pionxzh/chatgpt-exporter/commit/918ff41dc459d228e0c5e09dead41b1abc1c2f4e)), closes [#91](https://github.com/pionxzh/chatgpt-exporter/issues/91)
* use the same Toggle as ChatGPT's setting ([0f91b56](https://github.com/pionxzh/chatgpt-exporter/commit/0f91b5698bd0e01c9f5d1008062fb48a3e93e7cc))

## [2.6.5](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.6.4...userscript-v2.6.5) (2023-04-14)


### Bug Fixes

* [@match](https://github.com/match) url should have a tralling `/` at the end ([f0f64d4](https://github.com/pionxzh/chatgpt-exporter/commit/f0f64d49963946bd8aab3a6f213cfa5df980139c))

## [2.6.4](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.6.3...userscript-v2.6.4) (2023-04-14)


### Bug Fixes

* update chat url to /c/* ([96ec23e](https://github.com/pionxzh/chatgpt-exporter/commit/96ec23e7bd63c8b8e92d5c4e6e7527bb6420f2c3))

## [2.6.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.6.2...userscript-v2.6.3) (2023-04-13)


### Bug Fixes

* add missing css `ml-4` ([f5974d4](https://github.com/pionxzh/chatgpt-exporter/commit/f5974d4bd8bd63c2df18387ac4401d64f4b256ba))
* handling same chat name in export all ([aa513b1](https://github.com/pionxzh/chatgpt-exporter/commit/aa513b1bdde84a12d96d92956501ceec2c270a26)), closes [#117](https://github.com/pionxzh/chatgpt-exporter/issues/117)

## [2.6.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.6.1...userscript-v2.6.2) (2023-04-12)


### Bug Fixes

* handle `GM_*` function might be `undefined` ([77b52b1](https://github.com/pionxzh/chatgpt-exporter/commit/77b52b12fb52ab05c8ea7c49c65c965c99e6281b)), closes [#112](https://github.com/pionxzh/chatgpt-exporter/issues/112)

## [2.6.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.6.0...userscript-v2.6.1) (2023-04-08)


### Bug Fixes

* fix toggle style in mobile view ([dcd9c97](https://github.com/pionxzh/chatgpt-exporter/commit/dcd9c970adefa6aaea699148b62b49274218e31a))

## [2.6.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.5.4...userscript-v2.6.0) (2023-04-07)


### Features

* add conversation timestamp on page and HTML, revamp setting UI ([531a766](https://github.com/pionxzh/chatgpt-exporter/commit/531a766bc89fde5b141efc80ea090f00380e1b42))
* support delete conversations ([554b26d](https://github.com/pionxzh/chatgpt-exporter/commit/554b26dbe9ca6566a864670dd8c337834f266139)), closes [#85](https://github.com/pionxzh/chatgpt-exporter/issues/85)


### Bug Fixes

* update closeDelay 300ms ([388a3ea](https://github.com/pionxzh/chatgpt-exporter/commit/388a3ea718c6d916b818eb197b641a3930d473ba))

## [2.5.4](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.5.3...userscript-v2.5.4) (2023-04-05)


### Bug Fixes

* add missing {chat_id} in Export All ([c8e52aa](https://github.com/pionxzh/chatgpt-exporter/commit/c8e52aaf0d3678ade1c6da01b8171eb9d666423f)), closes [#106](https://github.com/pionxzh/chatgpt-exporter/issues/106)
* export all is not openable ([ea69a4f](https://github.com/pionxzh/chatgpt-exporter/commit/ea69a4fe65bcd9cdeac8799f553f8cae422a6e3e))

## [2.5.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.5.2...userscript-v2.5.3) (2023-04-05)


### Bug Fixes

* fix menu is not working after OpenAI page update ([9632818](https://github.com/pionxzh/chatgpt-exporter/commit/9632818845ad6d92df00c53e91211eb448b33b47))

## [2.5.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.5.1...userscript-v2.5.2) (2023-04-04)


### Bug Fixes

* handling screenshot spacing on MacOS Firefox ([dea099d](https://github.com/pionxzh/chatgpt-exporter/commit/dea099dd21b16d2f766e0e30546ebaac50d4a72b)), closes [#78](https://github.com/pionxzh/chatgpt-exporter/issues/78)
* model bar should be hide correctly ([8b8844b](https://github.com/pionxzh/chatgpt-exporter/commit/8b8844b2d3a5e764f32ec57562eb57537375db07))

## [2.5.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.5.0...userscript-v2.5.1) (2023-04-01)


### Bug Fixes

* storage should not throw error when not found ([3de59f8](https://github.com/pionxzh/chatgpt-exporter/commit/3de59f8aae1e84c96879ebe9660a99be18ce1dbd)), closes [#101](https://github.com/pionxzh/chatgpt-exporter/issues/101)

## [2.5.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.4.1...userscript-v2.5.0) (2023-04-01)


### Features

* add `{chat_id}` to filename varaible ([d27e225](https://github.com/pionxzh/chatgpt-exporter/commit/d27e2258d55261a14c08d1255c131d4463caef2d))
* add `{model}` and `{model_name}` to variable ([057fe9f](https://github.com/pionxzh/chatgpt-exporter/commit/057fe9fcfd0ef8e3e9fe834a976d56b3134b86b3))


### Bug Fixes

* load plugin on page with model query string ([5d64f04](https://github.com/pionxzh/chatgpt-exporter/commit/5d64f045ba9bba28af468b34c40989c5655b4cdc)), closes [#100](https://github.com/pionxzh/chatgpt-exporter/issues/100)

## [2.4.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.4.0...userscript-v2.4.1) (2023-03-29)


### Bug Fixes

* fix close button position in Export Dialog ([2498d55](https://github.com/pionxzh/chatgpt-exporter/commit/2498d55fde57c80d87aec8ac80738ce09d87d511))
* setting dialog should allow scroll when overflow ([cd3340d](https://github.com/pionxzh/chatgpt-exporter/commit/cd3340dabf4fe6907a21e641c3d7a08e8518dcdc))
* user's input should respect line break and be escaped ([46b5369](https://github.com/pionxzh/chatgpt-exporter/commit/46b53692548880abb410af07c31585730fa74666)), closes [#95](https://github.com/pionxzh/chatgpt-exporter/issues/95)

## [2.4.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.3.3...userscript-v2.4.0) (2023-03-27)


### Features

* export metadata ([4b92e53](https://github.com/pionxzh/chatgpt-exporter/commit/4b92e53b106ca49bec67e683ce8bd19280147700))

## [2.3.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.3.2...userscript-v2.3.3) (2023-03-25)


### Bug Fixes

* handle rate limiting in export all ([ba739e0](https://github.com/pionxzh/chatgpt-exporter/commit/ba739e017bf4c596a74a9a4db85270c450313b43)), closes [#88](https://github.com/pionxzh/chatgpt-exporter/issues/88)

## [2.3.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.3.1...userscript-v2.3.2) (2023-03-24)


### Bug Fixes

* export all should load all of chats ([770f129](https://github.com/pionxzh/chatgpt-exporter/commit/770f1299818309df46a85593ac5789b167977b72)), closes [#86](https://github.com/pionxzh/chatgpt-exporter/issues/86)

## [2.3.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.3.0...userscript-v2.3.1) (2023-03-21)


### Bug Fixes

* copy button shows in code block incorrectly ([b43dbc8](https://github.com/pionxzh/chatgpt-exporter/commit/b43dbc88727a7d2ba66ac5ce1c4e8f19306819eb)), closes [#83](https://github.com/pionxzh/chatgpt-exporter/issues/83)

## [2.3.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.2.1...userscript-v2.3.0) (2023-03-18)


### Features

* support copy text of single response from ChatGPT ([0a78d2e](https://github.com/pionxzh/chatgpt-exporter/commit/0a78d2e17ae96a9182e289cbb7b9ade465f740b9)), closes [#63](https://github.com/pionxzh/chatgpt-exporter/issues/63)
* support GPT-4 avatar in HTML export ([890f10d](https://github.com/pionxzh/chatgpt-exporter/commit/890f10d56ac0b8df15e6b5bad48f5e56a73c142a)), closes [#81](https://github.com/pionxzh/chatgpt-exporter/issues/81)

## [2.2.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.2.0...userscript-v2.2.1) (2023-03-16)


### Bug Fixes

* jszip is not defined in prod build ([8b57e16](https://github.com/pionxzh/chatgpt-exporter/commit/8b57e164eab9fef1ae8bea1610ff639ece680f37)), closes [#75](https://github.com/pionxzh/chatgpt-exporter/issues/75)

## [2.2.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.1.2...userscript-v2.2.0) (2023-03-15)


### Features

* support JSON export and export All ([ce0d895](https://github.com/pionxzh/chatgpt-exporter/commit/ce0d895bacb269f00f757dbab7a165123ba6a239))


### Bug Fixes

* error handling for avatar fetching ([d8af0ec](https://github.com/pionxzh/chatgpt-exporter/commit/d8af0ecbba3ee6666d5a000853e0779c69bab135)), closes [#73](https://github.com/pionxzh/chatgpt-exporter/issues/73)
* hide GPT-4 model text ([796899e](https://github.com/pionxzh/chatgpt-exporter/commit/796899e0a811044bbbb65031246b26210aed506f))

## [2.1.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.1.0...userscript-v2.1.2) (2023-03-10)


### Bug Fixes

* fix wrong dimensions of user pfp in screenshot export ([ad679cd](https://github.com/pionxzh/chatgpt-exporter/commit/ad679cd107bead80c865eca74efe232673aa200e)), closes [#53](https://github.com/pionxzh/chatgpt-exporter/issues/53)
* improve layout and style ([0c801cb](https://github.com/pionxzh/chatgpt-exporter/commit/0c801cbf26563dfcf858039ea42f3c8065d8ba65))
* reduce bundle size by externalizing and dropping modules ([c59faab](https://github.com/pionxzh/chatgpt-exporter/commit/c59faab9a7c9f5e8bdcc4d5d3c75eb1b2ba03680))
* update API interface (follow what OpenAI updated) ([922cb36](https://github.com/pionxzh/chatgpt-exporter/commit/922cb36018473665f96a073e3e577bb61dc48e1a))
* use title from API in markdown and html export ([1f6f4d7](https://github.com/pionxzh/chatgpt-exporter/commit/1f6f4d7219aa9ec599e3ebc94a6af250112e5293))

## [2.1.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v2.0.0...userscript-v2.1.0) (2023-03-08)


### Features

* show message to user when history api disabeld ([9025934](https://github.com/pionxzh/chatgpt-exporter/commit/9025934ced76b0d0b2c71e3c6247c5d233ccb178))


### Bug Fixes

* error handling on menu onclick ([f0b7c7f](https://github.com/pionxzh/chatgpt-exporter/commit/f0b7c7f7dc365102e4d25ae246fce6afda3ca876))
* get accessToken from unsafeWindow and provide a fallback to session API ([0accd66](https://github.com/pionxzh/chatgpt-exporter/commit/0accd66beb740d1b02b2fda392c7d6c20fe5b8dc))

## [2.0.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.9.1...userscript-v2.0.0) (2023-03-07)


### ⚠ BREAKING CHANGES

* rewrite the plugin with API based data source

### Features

* add loading effect on menu button ([6e5bc12](https://github.com/pionxzh/chatgpt-exporter/commit/6e5bc125bfd239e4e26d18565956bc22cb2cea3a))
* add setting dialog/ support `{date}` in filename ([f219def](https://github.com/pionxzh/chatgpt-exporter/commit/f219deff6462d6c691778fa5251e7afa4c94999d))
* rewrite the plugin with API based data source ([4ecf34a](https://github.com/pionxzh/chatgpt-exporter/commit/4ecf34ab726ec6c38efd213a7a4bfb8b28d67bad))
* show timestamp on each chat post ([e602c7b](https://github.com/pionxzh/chatgpt-exporter/commit/e602c7b73f5b0e6594af0c55de2569c1c572acf7))


### Bug Fixes

* check if conversation started ([a60bedc](https://github.com/pionxzh/chatgpt-exporter/commit/a60bedc6dbb4819f02e9617861c74934e49cb40b))
* handle failed callback ([6739500](https://github.com/pionxzh/chatgpt-exporter/commit/6739500aa55c37bf093d5de18ef9b84e1b58b6f6))
* respect line break and improve text style ([c9e60bc](https://github.com/pionxzh/chatgpt-exporter/commit/c9e60bc613f9cc394a09850196d40d8decdf81bf))

## [1.9.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.9.0...userscript-v1.9.1) (2023-02-27)


### Miscellaneous Chores

* script title and description support chinese ([2147a91](https://github.com/pionxzh/chatgpt-exporter/commit/2147a91740e8dd8b7ebae655cfbbf05ed9b7b93b))

## [1.9.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.8.1...userscript-v1.9.0) (2023-02-27)


### Features

* make title of html align with the conversation title ([88804e0](https://github.com/pionxzh/chatgpt-exporter/commit/88804e0c814cf43f9f85a4dfd7ca1961fbcca466)), closes [#46](https://github.com/pionxzh/chatgpt-exporter/issues/46)
* support image in chat ([8be8add](https://github.com/pionxzh/chatgpt-exporter/commit/8be8add7ddc4c0b1951340cb12f3878adacd0874)), closes [#58](https://github.com/pionxzh/chatgpt-exporter/issues/58)


### Bug Fixes

* hide redundent model bar in screenshot export ([f79f3f6](https://github.com/pionxzh/chatgpt-exporter/commit/f79f3f692f2b0f9d9c431758b413aeddaa0e7d7a))
* improve shrinked avatar in exported html ([f8e09bc](https://github.com/pionxzh/chatgpt-exporter/commit/f8e09bc57fc82db2e3c764ff7b149f50d34e79b2))
* rework metadata appearence in HTML export ([#56](https://github.com/pionxzh/chatgpt-exporter/issues/56)) ([bcf4e9d](https://github.com/pionxzh/chatgpt-exporter/commit/bcf4e9d19eae575e208ca37838b95723ba79f0f4))
* try fix [#53](https://github.com/pionxzh/chatgpt-exporter/issues/53) with specific scale in html2canvas ([fefda82](https://github.com/pionxzh/chatgpt-exporter/commit/fefda8245a8d5f8750ca06ccbda4797d72dccf68))

## [1.8.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.8.0...userscript-v1.8.1) (2023-02-21)


### Bug Fixes

* missing menu on firefox ([c397e8f](https://github.com/pionxzh/chatgpt-exporter/commit/c397e8f755feadd24a3b9609752c16c1b4197e61)), closes [#51](https://github.com/pionxzh/chatgpt-exporter/issues/51)

## [1.8.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.7.2...userscript-v1.8.0) (2023-02-17)


### Features

* support mobile ([d7f7d0a](https://github.com/pionxzh/chatgpt-exporter/commit/d7f7d0adb8ae47b57c5272c22ed9afed0b133ac9)), closes [#45](https://github.com/pionxzh/chatgpt-exporter/issues/45)
* support passing theme to exported html ([c9ad754](https://github.com/pionxzh/chatgpt-exporter/commit/c9ad754bbae981a20c3dcb05345833664f17fe44)), closes [#47](https://github.com/pionxzh/chatgpt-exporter/issues/47)


### Bug Fixes

* fix content parsing inside list ([c09bbcc](https://github.com/pionxzh/chatgpt-exporter/commit/c09bbccadc8e3694aaf7180ca11186341bd9b7d7)), closes [#48](https://github.com/pionxzh/chatgpt-exporter/issues/48)
* unify line break to \n ([cd5e7a4](https://github.com/pionxzh/chatgpt-exporter/commit/cd5e7a4b519f47a0ccce9f9cf94277bcc05399ad)), closes [#49](https://github.com/pionxzh/chatgpt-exporter/issues/49)

## [1.7.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.7.1...userscript-v1.7.2) (2023-02-10)


### Bug Fixes

* fix content parsing and rendering in list ([4fdc916](https://github.com/pionxzh/chatgpt-exporter/commit/4fdc9166ff902c747464612465f443df6705288b)), closes [#43](https://github.com/pionxzh/chatgpt-exporter/issues/43)
* improve the style of list ([1049a77](https://github.com/pionxzh/chatgpt-exporter/commit/1049a7743e22fdedfb46338c4b1c222b204ea934))
* respect `start` attribute on ordered-list ([35ef064](https://github.com/pionxzh/chatgpt-exporter/commit/35ef0645750c722ceaa0cbe9e70f40df7878a752))

## [1.7.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.7.0...userscript-v1.7.1) (2023-01-27)


### Bug Fixes

* tweak file name field styles to look nicer when light theme is active ([cc757de](https://github.com/pionxzh/chatgpt-exporter/commit/cc757de0cc00188f09d539c3a6922eddac600917))

## [1.7.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.6.0...userscript-v1.7.0) (2023-01-14)


### Features

* support heading, quote, bold, italic and separator ([3083135](https://github.com/pionxzh/chatgpt-exporter/commit/3083135ace99509b046024039a3a1b19c0cd8693)), closes [#37](https://github.com/pionxzh/chatgpt-exporter/issues/37)

## [1.6.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.5.0...userscript-v1.6.0) (2023-01-11)


### Features

* support menu injection on mobile view ([90c4001](https://github.com/pionxzh/chatgpt-exporter/commit/90c4001dd50db88456e80d3a479b30b1799da0f1))
* support to customize the filename ([85b64b0](https://github.com/pionxzh/chatgpt-exporter/commit/85b64b07de5db51dd6158cdc5b24abb62d57b876))


### Bug Fixes

* filter out content policy danger ([7881d89](https://github.com/pionxzh/chatgpt-exporter/commit/7881d89c20e9aad46604deecab4f9f72769d1c79)), closes [#33](https://github.com/pionxzh/chatgpt-exporter/issues/33)

## [1.5.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.4.0...userscript-v1.5.0) (2023-01-08)


### Features

* adopt dropdown layout ([92b713b](https://github.com/pionxzh/chatgpt-exporter/commit/92b713ba21ed7663d00ba02ebc6ab7f5995897df)), closes [#31](https://github.com/pionxzh/chatgpt-exporter/issues/31)
* support table parsing and exporting ([dd3bd49](https://github.com/pionxzh/chatgpt-exporter/commit/dd3bd49e9eb06c02ad179272ce39991c8721e861)), closes [#32](https://github.com/pionxzh/chatgpt-exporter/issues/32)


### Bug Fixes

* filter out content policy warning ([15b2e54](https://github.com/pionxzh/chatgpt-exporter/commit/15b2e54d3a433a5f6739d6e6ee4ffa3a4c2d3849)), closes [#33](https://github.com/pionxzh/chatgpt-exporter/issues/33)
* fix missing closing of ordered-list ([1ef646e](https://github.com/pionxzh/chatgpt-exporter/commit/1ef646e442fd8c5f7da9183238ec09f63dd9107b))

## [1.4.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.3.3...userscript-v1.4.0) (2022-12-28)


### Features

* support markdown export ([306ed2b](https://github.com/pionxzh/chatgpt-exporter/commit/306ed2b5edf6635f281707f030b80eb2683d3770))

## [1.3.3](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.3.2...userscript-v1.3.3) (2022-12-22)


### Bug Fixes

* improve menu injection ([b822e5b](https://github.com/pionxzh/chatgpt-exporter/commit/b822e5b9a7ce73ddfd8ec6167c6a78f53c4ae3f4)), closes [#24](https://github.com/pionxzh/chatgpt-exporter/issues/24)

## [1.3.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.3.1...userscript-v1.3.2) (2022-12-21)


### Bug Fixes

* stabilize menu injection ([224a51f](https://github.com/pionxzh/chatgpt-exporter/commit/224a51f79020778d78d116fe0de0221f80d19a2b))

## [1.3.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.3.0...userscript-v1.3.1) (2022-12-17)


### Bug Fixes

* prevent alert on cf-protection page ([d40ac3e](https://github.com/pionxzh/chatgpt-exporter/commit/d40ac3e728394a0ff2723c2e3cf86a1ef51c7cea))

## [1.3.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.2.0...userscript-v1.3.0) (2022-12-17)


### Features

* improve the code block style with hightligh.js ([5101b41](https://github.com/pionxzh/chatgpt-exporter/commit/5101b4159ce0f314afa28772b1fe4f6d02900021))
* support ordered-list and unordered-list ([ce87909](https://github.com/pionxzh/chatgpt-exporter/commit/ce87909e7bc50ee5653b8478e0c96c7688c1332d))
* support syntax highlight for HTML output ([5a1b518](https://github.com/pionxzh/chatgpt-exporter/commit/5a1b51895e529eebbf43bbf83c3d83eb52f12935))


### Bug Fixes

* update menu layout to follow chatgpt layout changes ([aa0abec](https://github.com/pionxzh/chatgpt-exporter/commit/aa0abec06f4ec2c2e3c859e7d569373f5ae9b46c))
* update user input selector to follow chatgpt layout changes ([cbb3483](https://github.com/pionxzh/chatgpt-exporter/commit/cbb348334aba53450a62f4013291145db09360a9))

## [1.2.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.1.2...userscript-v1.2.0) (2022-12-10)


### Features

* fix the unstable menu injection ([8fef5ae](https://github.com/pionxzh/chatgpt-exporter/commit/8fef5ae7cd1466c243cb92e17ebebba46dc2c309))

## [1.1.2](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.1.1...userscript-v1.1.2) (2022-12-07)


### Bug Fixes

* escape text content ([76d4082](https://github.com/pionxzh/chatgpt-exporter/commit/76d408287c8faae57be4a726ca34fdfddf8c537f))
* preserve line break in html requestion ([b6e4baf](https://github.com/pionxzh/chatgpt-exporter/commit/b6e4bafabe6ef5c3e5a4aca0a721a27e7d612450))

## [1.1.1](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.1.0...userscript-v1.1.1) (2022-12-06)


### Bug Fixes

* follow the layout changes on chatgpt side ([5b42412](https://github.com/pionxzh/chatgpt-exporter/commit/5b424128af8442b731833f31d55273e555174f5e))

## [1.1.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.0.0...userscript-v1.1.0) (2022-12-05)


### Features

* show copied status ([fdc0109](https://github.com/pionxzh/chatgpt-exporter/commit/fdc0109cfe89e226e9f6862b81e33656061de492))
* support export png (screenshot) ([7aa7c0f](https://github.com/pionxzh/chatgpt-exporter/commit/7aa7c0f4fdae9e1c258b82224ad4e4fe5848d376))

## [1.0.0](https://github.com/pionxzh/chatgpt-exporter/compare/userscript-v1.0.0...userscript-v1.0.0) (2022-12-05)


### Bug Fixes

* clean up the code ([a8aa1ed](https://github.com/pionxzh/chatgpt-exporter/commit/a8aa1ed5bbb5c3262150e5353163b7a871820648))
* remove base64ed chatgpt icon ([e42aa95](https://github.com/pionxzh/chatgpt-exporter/commit/e42aa95dbde0ec4f75dd5751b31f08ab21e4b2f2))


### Continuous Integration

* fix release ([771c435](https://github.com/pionxzh/chatgpt-exporter/commit/771c435ebc69bd2fa8a6e60f96ffe041bee155bf))
