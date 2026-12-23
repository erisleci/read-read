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

  if (ui.hasFileImport) {
    const enc = new TextEncoder()
    // Rejecting a PDF surfaces the Milestone 4 notice inside Wasm.
    assert.equal(ui.importFile('manual.pdf', enc.encode('%PDF-1.7\nhello')), false)
    frame = ui.step(220)
    const pdfTexts = frame.runs.map(r => r.text).join(' ')
    assert.ok(pdfTexts.includes('Milestone 4'), `expected Milestone 4 notice in Wasm frame, got: ${pdfTexts}`)

    // Importing a TXT file parses in Wasm and switches the reader to the new book.
    assert.equal(ui.importFile('browser-novel.txt', enc.encode('# Browser Imported Novel\n\nFirst paragraph from browser.\n\nSecond paragraph.')), true)
    frame = ui.step(240)
    const novelTexts = frame.runs.map(r => r.text).join(' ')
    assert.ok(novelTexts.includes('Browser Imported Novel'), `expected imported book title in Wasm frame, got: ${novelTexts}`)
    assert.ok(novelTexts.includes('First paragraph from browser.'), `expected imported paragraph in Wasm frame`)

    // Importing a real EPUB (Stored ZIP) parses via Blood's zip+xml inside Wasm.
    const crcTable = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let c = i
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
      crcTable[i] = c >>> 0
    }
    const crc32 = buf => {
      let c = 0xffffffff
      for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
      return (c ^ 0xffffffff) >>> 0
    }
    const makeStoredZip = files => {
      const locals = [], centrals = []
      let offset = 0
      for (const [name, content] of files) {
        const nb = enc.encode(name), db = enc.encode(content), crc = crc32(db)
        const lh = new Uint8Array(30 + nb.length)
        const lv = new DataView(lh.buffer)
        lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true)
        lv.setUint32(14, crc, true); lv.setUint32(18, db.length, true); lv.setUint32(22, db.length, true)
        lv.setUint16(26, nb.length, true); lh.set(nb, 30)
        locals.push(lh, db)
        const ch = new Uint8Array(46 + nb.length)
        const cv = new DataView(ch.buffer)
        cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true)
        cv.setUint32(16, crc, true); cv.setUint32(20, db.length, true); cv.setUint32(24, db.length, true)
        cv.setUint16(28, nb.length, true); cv.setUint32(42, offset, true); ch.set(nb, 46)
        centrals.push(ch)
        offset += lh.length + db.length
      }
      const cdSize = centrals.reduce((a, b) => a + b.length, 0)
      const eocd = new Uint8Array(22)
      const ev = new DataView(eocd.buffer)
      ev.setUint32(0, 0x06054b50, true)
      ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true)
      ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true)
      const out = new Uint8Array(offset + cdSize + 22)
      let at = 0
      for (const p of [...locals, ...centrals, eocd]) { out.set(p, at); at += p.length }
      return out
    }
    const epubBytes = makeStoredZip([
      ['mimetype', 'application/epub+zip'],
      ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
      ['OEBPS/content.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Wasm EPUB Voyage</dc:title><dc:creator>Ada</dc:creator></metadata><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>'],
      ['OEBPS/c1.xhtml', '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Ch 1</title></head><body><h1>Launch Day</h1><p>Parsed cleanly in WebAssembly.</p></body></html>'],
    ])
    assert.equal(ui.importFile('voyage.epub', epubBytes), true)
    frame = ui.step(260)
    const epubTexts = frame.runs.map(r => r.text).join(' ')
    assert.ok(epubTexts.includes('Wasm EPUB Voyage'), `expected EPUB title in Wasm frame, got: ${epubTexts}`)
    assert.ok(epubTexts.includes('Parsed cleanly in WebAssembly.'), `expected EPUB paragraph in Wasm frame`)

    // Clicking Library -> Open book inside the Blood UI sets takeFilePickerRequest().
    const libBtn = frame.controls.find(c => c.name === 'Library')
    assert.ok(libBtn, 'expected Library button control')
    frame = ui.step(280, 17, 1, Number(libBtn.id & 0xffffffffn), Number(libBtn.id >> 32n))
    const openBtn = frame.controls.find(c => c.name === 'Open book')
    assert.ok(openBtn, 'expected Open book button control in Library view')
    frame = ui.step(300, 17, 1, Number(openBtn.id & 0xffffffffn), Number(openBtn.id >> 32n))
    assert.equal(ui.takeFilePickerRequest(), true)
    assert.equal(ui.takeFilePickerRequest(), false)
    console.log('ok wasm file import (TXT + EPUB + PDF guard + Library picker request)')
  }

  ui.close()
  assert.equal(ui.dead, true)
}
