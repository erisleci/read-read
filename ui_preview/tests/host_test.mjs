// Host checks that need no browser: `node ui_preview/tests/host_test.mjs [BUILD_DIR]`.
// With a directory made by `blood-ui-preview build`, it also opens that module and steps frames.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { layoutRun, wrapText, truncateText } from '../host/text.js'
import { labels } from '../host/render.js'
import { openWindow } from '../host/window.js'

const mono = adv => s => Array.from(s).length * adv
const texts = r => r.lines.map(l => l.text)
const seven = mono(7)

// Single lines stay whole and centered on the box.
assert.deepEqual(layoutRun({ text: 'Hello', size: 13, w: 35, h: 16 }, seven), { lines: [{ text: 'Hello', dy: 8 }], clipBox: false })
// A hugging box whose text only measures wider in the browser's font is drawn whole.
assert.deepEqual(texts(layoutRun({ text: 'WWWWW', size: 13, w: 35, h: 16 }, mono(11))), ['WWWWW'])
// A box the layout really squeezed gets an ellipsis.
assert.deepEqual(texts(layoutRun({ text: 'abcdefghij', size: 13, w: 35, h: 16 }, seven)), ['abcd…'])
assert.equal(layoutRun({ text: 'abcdefghij', size: 13, w: 14, h: 16 }, seven).clipBox, true)
// `trimCap` text never wraps, however tall its box is.
assert.deepEqual(texts(layoutRun({ text: 'ab cd', size: 13, w: 35, h: 200, trimCap: true }, seven)), ['ab cd'])

// Tall runs wrap from the top at the layout's 16 pt line.
assert.deepEqual(layoutRun({ text: 'one\ntwo', size: 13, w: 200, h: 32 }, seven).lines, [{ text: 'one', dy: 8 }, { text: 'two', dy: 24 }])
assert.deepEqual(wrapText('the quick brown fox', 70, seven), ['the quick', 'brown fox'])
assert.deepEqual(wrapText('a\n\nb', 70, seven), ['a', '', 'b'])
assert.deepEqual(wrapText('hi abcdefghijkl', 35, seven), ['hi', 'abcde', 'fghij', 'kl'])
assert.deepEqual(wrapText('x', 0, seven), ['x'])
assert.deepEqual(texts(layoutRun({ text: 'aaaa bbbb cccc dddd', size: 13, w: 35, h: 48 }, seven)), ['aaaa', 'bbbb', 'cccc'])
assert.equal(truncateText('👩‍👩‍👧👩‍👩‍👧', 10, s => (s.match(/👧/g)?.length ?? 0) * 8 + (s.includes('…') ? 2 : 0)), '👩‍👩‍👧…')

// The painter never passes a squeezing `maxWidth` and draws one call per line.
const calls = []
const ink = new Proxy({ font: '', measureText: s => ({ width: seven(s) }), fillText: (...a) => calls.push(a) }, {
  get: (t, k) => k in t ? t[k] : () => {},
  set: (t, k, v) => { t[k] = v; return true },
})
const run = { x: 10, y: 20, w: 70, h: 32, size: 13, face: 0, align: 1, ink: '#fff', bounds: [0, 0, 0, 0], radii: null, band: 0, overlay: false, text: 'the quick brown fox' }
labels(ink, [run], 400, 300, 2)
assert.deepEqual(calls, [['the quick', 45, 28], ['brown fox', 45, 44]])
console.log('ok text layout')

const dir = process.argv[2]
if (dir) {
  const bytes = await readFile(join(dir, 'app.wasm'))
  const module = await WebAssembly.compile(bytes)
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  const names = WebAssembly.Module.exports(module).map(e => e.name)
  for (const need of ['memory', 'blood_alloc', 'blood_free', 'open_surface', 'close_surface', 'step_surface', 'edit_surface',
    ...['quads', 'tris', 'icons', 'runs', 'glyphs', 'strokes', 'images', 'clips', 'text', 'controls', 'names', 'surfaces'].map(p => `read_surface_${p}`)]) {
    assert.ok(names.includes(need), `missing export ${need}`)
  }
  const ui = await openWindow(bytes, 1100, 760, true)
  let frame = ui.step(1)
  assert.equal(frame.quit, false)
  frame = ui.step(2, 2, 0, 800 * 16, 600 * 16) // EV_RESIZE, in sixteenths of a point
  for (let t = 18; t < 200 && frame.wakeup.kind === 'now'; t += 16) frame = ui.step(t)
  assert.ok(frame.count + frame.runs.length > 0, 'the app drew nothing')
  console.log(`ok wasm: abi ${frame.abi}, ${frame.count} quads, ${frame.controls.length} controls, wakeup ${frame.wakeup.kind}`)
  console.log(`   exports: ${names.join(' ')}`)
  console.log(`   labels: ${JSON.stringify(frame.runs.slice(0, 5).map(r => r.text))}`)
  ui.close()
  assert.equal(ui.dead, true)
}
