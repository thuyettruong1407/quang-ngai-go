import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/slideshow.ts', import.meta.url), 'utf8')
const compiled = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 })
const { slideshowImages, editableSlideshowImages, validateSlideshow, slideUrl } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
const slide = (url, durationSec = 5) => ({ url, caption: ' Caption ', durationSec })
const old = { name: 'Place', coverUrl: '/guides/cover.webp', cues: [{ imageUrl: '/guides/one.webp', caption: 'One', atSec: 0 }, { imageUrl: '/guides/two.webp', caption: 'Two', atSec: 12 }] }
assert.deepEqual(slideshowImages(old).map(s => s.durationSec), [5, 5])
assert.deepEqual(slideshowImages({ ...old, slideshowImages: [slide('https://example.test/1.jpg', 2), slide('/guides/2.webp', 8)] }).map(s => s.durationSec), [2, 8])
assert.equal(slideshowImages({ ...old, slideshowImages: [] })[0].url, old.coverUrl)
assert.deepEqual(editableSlideshowImages({ ...old, slideshowImages: [] }), [])
assert.equal(editableSlideshowImages(old)[0].url, '/guides/one.webp')
assert.equal(slideshowImages({ coverUrl: null, cues: null }).length, 0)
assert.equal(slideshowImages(null).length, 0)
assert.equal(slideshowImages({ slideshowImages: [null, slide('javascript:bad'), slide('/a', Infinity)] })[0].durationSec, 5)
for (const url of ['javascript:bad', 'data:image/png;base64,a', 'http://example.test/a', '//example.test/a', '/\\example.test/a', 'https://user:password@example.test/a', '', null]) assert.equal(slideUrl(url), null)
for (const duration of [null, '5', 0, -1, 1.9, 30.1, NaN, Infinity]) assert.throws(() => validateSlideshow([slide('/a', duration)]))
for (const duration of [2, 5, 8.5, 30]) assert.equal(validateSlideshow([slide('/a', duration)])[0].durationSec, duration)
assert.equal(validateSlideshow([slide('/a')])[0].caption, 'Caption')
assert.throws(() => validateSlideshow([slide('')]))
assert.throws(() => validateSlideshow([null]))
assert.throws(() => validateSlideshow([{ ...slide('/a'), caption: 'a'.repeat(501) }]))
assert.deepEqual(validateSlideshow([]), [])
console.log('PASS slideshow: legacy fallback, explicit empty list, order, per-image duration, malformed data, URL and save validation.')