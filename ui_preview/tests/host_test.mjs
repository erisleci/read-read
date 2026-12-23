// Host checks that need no browser: `node ui_preview/tests/host_test.mjs [BUILD_DIR]`.
// With a directory made by `blood-ui-preview build`, it also opens that module and steps frames.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { EV, A11Y_ACT, A11Y_FLAG, EDIT_OP, FACE, ROLE, RUN, STRIDE } from '../host/abi.js'
import { layoutRun, wrapText, truncateText } from '../host/text.js'
import { labels, fontForFace, readRuns } from '../host/render.js'
import { HOST_KEY, keyCode, navKeyCode, createWindowKeyHandler, semantics } from '../host/host.js'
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

// Serif reading faces (`FACE.user`, `FACE.user + 1`, `FACE.user + 2`) resolve to serif stacks, never `system-ui`.
assert.equal(FACE.user, 16)
assert.equal(fontForFace(FACE.user, 19), '400 19px Charter, Georgia, "Iowan Old Style", "Liberation Serif", serif')
assert.equal(fontForFace(FACE.user + 1, 16), '600 16px Charter, Georgia, "Iowan Old Style", "Liberation Serif", serif')
assert.equal(fontForFace(FACE.user + 2, 19), 'italic 400 19px Charter, Georgia, "Iowan Old Style", "Liberation Serif", serif')
for (const face of [FACE.user, FACE.user + 1, FACE.user + 2]) {
  const font = fontForFace(face, 18)
  assert.ok(font.includes('serif') && !font.includes('system-ui'), `expected serif font for face ${face}, got: ${font}`)
}

const paintedFonts = []
const serifInk = new Proxy({
  font: '',
  measureText: s => ({ width: seven(s) }),
  fillText() { paintedFonts.push(this.font) },
}, {
  get: (t, k) => k in t ? t[k] : () => {},
  set: (t, k, v) => { t[k] = v; return true },
})
labels(serifInk, [
  { ...run, h: 16, size: 19, face: FACE.user, text: 'Regular serif' },
  { ...run, h: 16, size: 16, face: FACE.user + 1, text: 'Semibold serif' },
  { ...run, h: 16, size: 19, face: FACE.user + 2, text: 'Italic serif' },
], 400, 300, 1)
assert.deepEqual(paintedFonts, [
  '400 19px Charter, Georgia, "Iowan Old Style", "Liberation Serif", serif',
  '600 16px Charter, Georgia, "Iowan Old Style", "Liberation Serif", serif',
  'italic 400 19px Charter, Georgia, "Iowan Old Style", "Liberation Serif", serif',
])

// `readRuns` preserves face IDs and assigns semibold weight (600) to `FACE.user + 1`.
{
  const enc = new TextEncoder()
  const txt = enc.encode('abc')
  const runBase = 16
  const textOff = runBase + STRIDE.run * 3
  const buf = new ArrayBuffer(textOff + 16)
  const dv = new DataView(buf)
  new Uint8Array(buf, textOff, txt.length).set(txt)
  for (let i = 0; i < 3; i++) {
    const p = runBase + i * STRIDE.run
    dv.setFloat32(p + RUN.rect + 8, 40, true)
    dv.setFloat32(p + RUN.rect + 12, 20, true)
    dv.setUint32(p + RUN.byteOff, 0, true)
    dv.setUint32(p + RUN.byteLen, txt.length, true)
    dv.setUint16(p + RUN.sizeMilli, 19 * 16, true)
    dv.setUint8(p + RUN.face, FACE.user + i)
  }
  const decoded = readRuns(buf, runBase, 3, textOff, txt.length)
  assert.deepEqual(decoded.map(r => [r.face, r.weight]), [[16, 400], [17, 600], [18, 400]])
}
console.log('ok serif faces')

// Navigation key codes match `ui.engine.HOST_KEY_*` in `pkg/ui`.
assert.equal(HOST_KEY.ArrowLeft, 63234)
assert.equal(HOST_KEY.ArrowRight, 63235)
assert.equal(HOST_KEY.ArrowUp, 63232)
assert.equal(HOST_KEY.ArrowDown, 63233)
assert.equal(HOST_KEY.PageUp, 63276)
assert.equal(HOST_KEY.PageDown, 63277)
assert.equal(HOST_KEY.Home, 63273)
assert.equal(HOST_KEY.End, 63275)
assert.equal(HOST_KEY[' '], 32)
assert.equal(HOST_KEY.Escape, 27)
assert.equal(HOST_KEY.Enter, 13)
assert.equal(keyCode('ArrowLeft'), 63234)
assert.equal(keyCode('ArrowRight'), 63235)
assert.equal(keyCode('PageUp'), 63276)
assert.equal(keyCode('PageDown'), 63277)
assert.equal(keyCode('Home'), 63273)
assert.equal(keyCode('End'), 63275)
assert.equal(keyCode(' '), 32)
assert.equal(keyCode('Escape'), 27)
assert.equal(keyCode('Tab'), 0)
assert.equal(navKeyCode('Tab'), 0)
assert.equal(navKeyCode('ArrowLeft'), 63234)
assert.equal(navKeyCode(' '), 32)

// Window key routing: real key forwarding, opt-in Next/Prev buttons, scroll consumption, and text guards.
{
  const makeNode = (tagName, parent = null) => {
    const node = {
      tagName,
      parentNode: parent,
      children: [],
      classList: { remove() {}, add() {}, toggle() {} },
      addEventListener() {},
      contains(target) {
        for (let cur = target; cur; cur = cur.parentNode) if (cur === node) return true
        return false
      },
    }
    if (parent) parent.children.push(node)
    return node
  }
  const doc = { body: makeNode('BODY'), documentElement: makeNode('HTML') }
  const win = {}
  const surface = makeNode('DIV', doc.body)
  const access = makeNode('DIV', surface)
  const accessOverlay = makeNode('DIV', surface)
  const focusedBtn = makeNode('BUTTON', access)
  const textInput = makeNode('INPUT', access)
  const outsideBtn = makeNode('BUTTON', doc.body)

  let active = surface
  let lastFrame = { controls: [], focus: 0n, focusValue: null }
  let scrollConsumes = false
  let scrollRequireChanges = []
  const sent = []

  const makeHandler = (opts = {}) => createWindowKeyHandler({
    ...opts,
    surface,
    access,
    accessOverlay,
    captureScroll: true,
    getLastFrame: () => lastFrame,
    getSize: () => [1100, 760],
    getActiveElement: () => active,
    getWindow: () => win,
    getDocument: () => doc,
    send: (...args) => sent.push(args),
    dispatchScroll: (_pt, _sx, _sy, requireChange) => {
      scrollRequireChanges.push(requireChange)
      return scrollConsumes
    },
  })
  const handler = makeHandler()
  const legacyHandler = makeHandler({ legacyPageButtons: true })

  // `listeners` get the event in the order it would bubble through them.
  const fire = (key, opts = {}, listeners = [handler]) => {
    const e = {
      key,
      target: opts.target ?? active,
      shiftKey: !!opts.shiftKey,
      ctrlKey: !!opts.ctrlKey,
      metaKey: !!opts.metaKey,
      altKey: !!opts.altKey,
      keyCode: opts.keyCode ?? 0,
      isComposing: !!opts.isComposing,
      repeat: !!opts.repeat,
      defaultPrevented: !!opts.defaultPrevented,
      preventDefault() { this.defaultPrevented = true },
    }
    for (const listener of listeners) listener(e)
    return e
  }

  // 1. Paginated reader mode (no Next/Prev button, no scrollable container): real nav keys forward.
  for (const [key, expectedMods, expectedCode, shiftKey = false] of [
    ['ArrowLeft', 0, 63234],
    ['ArrowRight', 0, 63235],
    ['ArrowUp', 0, 63232],
    ['ArrowDown', 0, 63233],
    ['PageUp', 0, 63276],
    ['PageDown', 0, 63277],
    ['Home', 0, 63273],
    ['End', 0, 63275],
    [' ', 0, 32, false],
    [' ', 2, 32, true],
    ['ArrowRight', 2, 63235, true],
    ['Escape', 0, 27],
  ]) {
    sent.length = 0
    const e = fire(key, { shiftKey })
    assert.equal(e.defaultPrevented, true, `expected preventDefault for ${key}`)
    assert.deepEqual(sent, [[EV.key, expectedMods, expectedCode]], `expected EV.key for ${key}`)
  }
  assert.ok(scrollRequireChanges.length > 0 && scrollRequireChanges.every(v => v === true), 'scroll keys must require actual frame change')

  // 2. Focused button inside `#access` still receives Arrow/Page/Home/End without double-firing Space or intercepting Tab.
  active = focusedBtn
  sent.length = 0
  let evRes = fire('ArrowLeft')
  assert.equal(evRes.defaultPrevented, true)
  assert.deepEqual(sent, [[EV.key, 0, 63234]])
  sent.length = 0
  evRes = fire('Tab')
  assert.equal(evRes.defaultPrevented, false)
  assert.deepEqual(sent, [])

  // 3. Scrollable view consumes PageDown without double-firing EV.key.
  active = surface
  scrollConsumes = true
  sent.length = 0
  evRes = fire('PageDown')
  assert.equal(evRes.defaultPrevented, true)
  assert.deepEqual(sent, [])
  scrollConsumes = false

  // 4. A control that happens to be called "Next" or "Prev", such as a chapter in the contents, is
  // not pressed by a paging key. The app gets the key itself.
  lastFrame = {
    focus: 0n,
    focusValue: null,
    controls: [
      { id: 101n, name: 'Prev', role: ROLE.button, flags: 0 },
      { id: 102n, name: 'Next', role: ROLE.button, flags: 0 },
    ],
  }
  for (const [key, code, shiftKey = false] of [
    ['ArrowRight', 63235], ['ArrowLeft', 63234], ['PageDown', 63277], ['PageUp', 63276], [' ', 32], [' ', 32, true],
  ]) {
    sent.length = 0
    assert.equal(fire(key, { shiftKey }).defaultPrevented, true)
    assert.deepEqual(sent, [[EV.key, shiftKey ? 2 : 0, code]], `expected a real key for ${key}`)
  }

  // With `legacyPageButtons` the enabled button is pressed instead, with zero double-firing.
  sent.length = 0
  evRes = fire('ArrowRight', {}, [legacyHandler])
  assert.equal(evRes.defaultPrevented, true)
  assert.deepEqual(sent, [[EV.a11yAction, A11Y_ACT.press, 102, 0]])
  sent.length = 0
  evRes = fire(' ', { shiftKey: true }, [legacyHandler])
  assert.equal(evRes.defaultPrevented, true)
  assert.deepEqual(sent, [[EV.a11yAction, A11Y_ACT.press, 101, 0]])

  // Disabled Next button falls through to real EV.key.
  lastFrame = {
    focus: 0n,
    focusValue: null,
    controls: [{ id: 102n, name: 'Next', role: ROLE.button, flags: A11Y_FLAG.disabled }],
  }
  sent.length = 0
  evRes = fire('ArrowRight', {}, [legacyHandler])
  assert.equal(evRes.defaultPrevented, true)
  assert.deepEqual(sent, [[EV.key, 0, 63235]])

  // 5. Text input / focused Blood textField / IME / modifiers / external controls are never stolen.
  lastFrame = { controls: [], focus: 0n, focusValue: null }
  active = textInput
  for (const key of ['ArrowLeft', 'ArrowRight', ' ', 'PageDown', 'Home', 'End']) {
    sent.length = 0
    evRes = fire(key, { target: textInput })
    assert.equal(evRes.defaultPrevented, false, `must not steal ${key} from <input>`)
    assert.deepEqual(sent, [])
  }
  // Even if event targets surface while Blood reports FLAG_HAS_FOCUS_VALUE (`focusValue !== null`), never steal nav keys.
  active = surface
  lastFrame = { controls: [], focus: 55n, focusValue: 'typing' }
  sent.length = 0
  evRes = fire('ArrowLeft', { target: surface })
  assert.equal(evRes.defaultPrevented, false)
  assert.deepEqual(sent, [])
  // Same when focused control has `ROLE.textField`.
  lastFrame = { controls: [{ id: 55n, name: 'Ask', role: ROLE.textField, flags: 0 }], focus: 55n, focusValue: null }
  sent.length = 0
  evRes = fire(' ', { target: surface })
  assert.equal(evRes.defaultPrevented, false)
  assert.deepEqual(sent, [])

  // IME composing, ctrl/meta/alt modifiers, and external interactive button are never stolen.
  lastFrame = { controls: [], focus: 0n, focusValue: null }
  sent.length = 0
  assert.equal(fire('ArrowRight', { isComposing: true }).defaultPrevented, false)
  assert.equal(fire('ArrowRight', { ctrlKey: true }).defaultPrevented, false)
  assert.equal(fire('ArrowRight', { metaKey: true }).defaultPrevented, false)
  assert.equal(fire('ArrowLeft', { altKey: true }).defaultPrevented, false)
  active = outsideBtn
  assert.equal(fire('ArrowRight', { target: outsideBtn }).defaultPrevented, false)
  assert.equal(fire(' ', { target: outsideBtn }).defaultPrevented, false)
  assert.deepEqual(sent, [])

  // 6. Enter in a field Blood owns goes to the app, once, however many listeners see the event.
  const accessKeys = []
  semantics(access, accessOverlay, (...args) => accessKeys.push(args), () => null)
  const overlayInput = makeNode('INPUT', accessOverlay)
  const outsideInput = makeNode('INPUT', doc.body)
  const bubble = [e => access.onkeydown(e), handler]
  const windowOnly = [handler]
  const taken = () => { const all = [...accessKeys, ...sent]; accessKeys.length = 0; sent.length = 0; return all }
  for (const [name, listeners] of [['bubbling', bubble], ['window only', windowOnly]]) {
    for (const input of [textInput, overlayInput]) {
      active = input
      lastFrame = { controls: [{ id: 55n, name: 'Ask', role: ROLE.textField, flags: 0 }], focus: 55n, focusValue: 'why?' }
      const at = `${name}, ${input === textInput ? 'base' : 'overlay'}`
      evRes = fire('Enter', {}, listeners)
      assert.equal(evRes.defaultPrevented, true, at)
      assert.deepEqual(taken(), [[EV.key, 0, 13]], at)
      // Holding the key down does not submit again and again.
      assert.equal(fire('Enter', { repeat: true }, listeners).defaultPrevented, true, at)
      assert.deepEqual(taken(), [], at)
      // Everything else is the browser's: line breaks, IME, caret movement and typing.
      for (const [key, opts] of [
        ['Enter', { shiftKey: true }], ['Enter', { ctrlKey: true }], ['Enter', { metaKey: true }], ['Enter', { altKey: true }],
        ['Enter', { isComposing: true }], ['Enter', { keyCode: 229 }],
        ['ArrowLeft', {}], ['ArrowRight', {}], ['ArrowRight', { shiftKey: true }], ['Home', {}], ['End', {}], [' ', {}], ['a', {}],
      ]) {
        evRes = fire(key, opts, listeners)
        assert.equal(evRes.defaultPrevented, false, `${at}: must leave ${key} ${JSON.stringify(opts)} to the field`)
        assert.deepEqual(taken(), [], `${at}: ${key}`)
      }
    }
  }
  // An IME that the editor knows about, but the event does not.
  textInput.isComposing = () => true
  assert.equal(fire('Enter', { target: textInput }, bubble).defaultPrevented, false)
  textInput.isComposing = () => false
  // A field of the page around the preview keeps its Enter.
  active = outsideInput
  assert.equal(fire('Enter', { target: outsideInput }, windowOnly).defaultPrevented, false)
  assert.deepEqual(taken(), [])
}
console.log('ok navigation and submit key forwarding')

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
  const visible = f => f.runs.map(r => r.text).join(' ')
  const control = (f, name) => {
    const c = f.controls.find(c => c.name === name)
    assert.ok(c, `expected a control named ${name}, got: ${f.controls.map(c => c.name).join(', ')}`)
    return c
  }
  const act = (win, t, f, name, action) => {
    const { id } = control(f, name)
    return win.step(t, EV.a11yAction, action, Number(id & 0xffffffffn), Number(id >> 32n))
  }
  const press = (win, t, f, name) => act(win, t, f, name, A11Y_ACT.press)

  // The reader has the keyboard from the first frame, before any click.
  if (names.includes('import_file')) {
    for (const [name, code] of [['Right', HOST_KEY.ArrowRight], ['PageDown', HOST_KEY.PageDown], ['Space', HOST_KEY[' ']]]) {
      const fresh = await openWindow(bytes, 1100, 760, true)
      const first = fresh.step(1)
      assert.notEqual(first.focus, 0n, 'expected a focused control on the first frame')
      assert.ok(/· 1 \/ /.test(visible(first)), `expected page 1, got: ${visible(first)}`)
      const second = fresh.step(20, EV.key, 0, code)
      assert.ok(/· 2 \/ /.test(visible(second)), `expected ${name} to turn the page without a click, got: ${visible(second)}`)
      assert.equal(second.focus, first.focus)
      fresh.close()
    }

    // The same goes for a book imported from the library, where the page has only just come back.
    const win = await openWindow(bytes, 1100, 760, true)
    let f = press(win, 20, win.step(1), 'Contents and marks')
    f = press(win, 40, f, 'Library')
    assert.ok(!f.controls.some(c => c.name === 'Next page'), 'expected the library')
    const long = Array.from({ length: 60 }, (_, i) => `Paragraph ${i} of a book that is much longer than one page.`).join('\n\n')
    assert.equal(win.importFile('long.txt', new TextEncoder().encode(`# A Long Book\n\n${long}`)), true)
    f = win.step(60)
    assert.ok(visible(f).includes('A Long Book') && /· 1 \/ /.test(visible(f)), `expected page 1 of the import, got: ${visible(f)}`)
    assert.notEqual(f.focus, 0n, 'expected a focused control after an import')
    f = win.step(80, EV.key, 0, HOST_KEY.ArrowRight)
    assert.ok(/· 2 \/ /.test(visible(f)), `expected Right to turn the page after an import, got: ${visible(f)}`)

    // On a narrow window each of these lies over the page and holds the keyboard. A file dropped
    // on it opens a book, which has to be left with a clear page and the keyboard on it.
    for (const overlay of ['Contents and marks', 'Reading settings', 'Companion']) {
      const narrow = await openWindow(bytes, 390, 760, true)
      let g = narrow.step(1)
      const page = control(g, 'Page').id
      assert.equal(g.focus, page)
      g = press(narrow, 20, g, overlay)
      assert.notEqual(g.focus, page, `expected ${overlay} to take the keyboard`)
      assert.equal(narrow.importFile('long.txt', new TextEncoder().encode(`# A Long Book\n\n${long}`)), true)
      g = narrow.step(40)
      assert.ok(/· 1 \/ /.test(visible(g)), `expected page 1 of the import over ${overlay}, got: ${visible(g)}`)
      for (const gone of ['Close contents', 'Close settings', 'Close companion']) {
        assert.ok(!g.controls.some(c => c.name === gone), `expected ${overlay} to be closed by the import`)
      }
      assert.notEqual(g.focus, 0n, `expected a focused control after an import over ${overlay}`)
      assert.equal(g.focus, page)
      g = narrow.step(60, EV.key, 0, HOST_KEY.ArrowRight)
      assert.ok(/· 2 \/ /.test(visible(g)), `expected Right to turn the page after an import over ${overlay}, got: ${visible(g)}`)
      narrow.close()
    }
    console.log('ok wasm keyboard focus without a click')

    // A page confirmed with the pointer is the one that was there when it went down, also when
    // the window grew before it came up. Points travel in sixteenths.
    const held = await openWindow(bytes, 1100, 550, true)
    let h = press(held, 20, held.step(1), 'Companion')
    const [x, y, w, hgt] = control(h, 'Mark read to end of this page').rect
    const at = [Math.round((x + w / 2) * 16), Math.round((y + hgt / 2) * 16)]
    held.step(40, EV.down, 0, ...at)
    held.step(60, EV.resize, 0, 1100 * 16, 910 * 16)
    h = held.step(80, EV.up, 0, ...at)
    assert.ok(visible(h).includes('Nothing confirmed yet'), `expected the resized page to stay unconfirmed, got: ${visible(h)}`)
    assert.ok(visible(h).includes('Page layout changed'), `expected a notice, got: ${visible(h)}`)
    held.step(100, EV.down, 0, ...at)
    h = held.step(120, EV.up, 0, ...at)
    assert.ok(visible(h).includes('Marked read to'), `expected a second press to confirm, got: ${visible(h)}`)
    held.close()

    // Wide letters of another script end inside the page. A browser cuts off a run that does not
    // fit, and what it cuts off would still be confirmed.
    const wide = await openWindow(bytes, 390, 760, true)
    assert.equal(wide.importFile('wide.txt', new TextEncoder().encode('Ш'.repeat(28))), true)
    const rows = wide.step(20).runs.filter(r => r.text.includes('Ш') && r.size === 19).map(r => r.text.length)
    assert.equal(rows.reduce((sum, n) => sum + n, 0), 28)
    assert.ok(rows.length > 1 && rows.every(n => n <= 18), `expected short lines, got: ${rows}`)
    wide.close()
    console.log('ok wasm confirms only what was seen')

    // The Enter the host forwards from a text field submits what was typed there.
    f = press(win, 100, f, 'Companion')
    f = act(win, 120, f, 'Ask about the book', A11Y_ACT.focus)
    const field = control(f, 'Ask about the book')
    assert.equal(f.focus, field.id)
    assert.equal(win.edit(130, field.id, EDIT_OP.type, 0, 0, 'Who is there?'), true)
    f = win.step(140)
    assert.equal(control(f, 'Ask about the book').value, 'Who is there?')
    f = win.step(160, EV.key, 0, HOST_KEY.Enter)
    assert.ok(f.runs.some(r => r.text === 'Who is there?'), `expected the question in the chat, got: ${visible(f)}`)
    assert.equal(control(f, 'Ask about the book').value, '')
    win.close()
    console.log('ok wasm text field submit')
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

    // Clicking Contents and marks -> Library -> Open book inside the Blood UI sets takeFilePickerRequest().
    const navBtn = frame.controls.find(c => c.name === 'Contents and marks')
    assert.ok(navBtn, 'expected Contents and marks button control in the reader header')
    frame = ui.step(270, 17, 1, Number(navBtn.id & 0xffffffffn), Number(navBtn.id >> 32n))
    const libBtn = frame.controls.find(c => c.name === 'Library')
    assert.ok(libBtn, 'expected Library button control in the contents panel')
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
