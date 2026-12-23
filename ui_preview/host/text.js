// Text layout for Canvas 2D runs. Upstream `render.js` painted every run with
// `fillText(text, x, y, w)`, which squeezes text wider than its box and puts wrapped paragraphs
// on one line. This follows the native text backends (`pkg/ui/mac/metal_mac.m`) instead:
//
// - A run taller than 2.2 times its font size wraps inside its box, from the top.
// - Any other run is one centered line, cut with "…" when the layout gave it too little room.
//
// Blood lays the preview out with `ui.OutlineText`, not browser fonts: 7 pt per scalar and 16 pt
// per line at 13 pt. Text can therefore measure wider here than the box that was sized to hug it.
// Such text is drawn whole, not cut, because a native host would have sized the box to fit.

const BODY_PT = 13
const OUTLINE_ADVANCE = 7 / BODY_PT
const OUTLINE_LINE = 16 / BODY_PT
const WRAP_ABOVE = 2.2
// How far a wrap may widen to keep the line count the layout reserved (mono text needs about 1.12).
const WRAP_SLACK = [1, 1.06, 1.12, 1.18, 1.25]
const ELLIPSIS = '…'

const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null
const split = s => graphemes ? Array.from(graphemes.segment(s), g => g.segment) : Array.from(s)

// Longest grapheme prefix (at least `min` graphemes) that measures within `width`.
function fitPrefix(parts, width, measure, min) {
  let lo = min, hi = parts.length
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (measure(parts.slice(0, mid).join('')) <= width) lo = mid
    else hi = mid - 1
  }
  return lo
}

// Greedy wrap: hard breaks at newlines, soft breaks at spaces, and mid-word only for a word wider
// than the line. Spaces at a soft break hang, so they never start or widen a line.
export function wrapText(text, width, measure) {
  const lines = []
  for (const para of text.split(/\r\n|\r|\n/)) {
    if (measure(para) <= width) { lines.push(para); continue }
    let line = ''
    for (const token of para.match(/ +|[^ ]+/g) ?? []) {
      if (token[0] === ' ' || measure(line + token) <= width) { line += token; continue }
      if (line.trimEnd()) { lines.push(line.trimEnd()); line = '' }
      let rest = line + token
      if (measure(rest) > width) {
        const parts = split(rest)
        let pos = 0
        while (pos < parts.length) {
          const tail = parts.slice(pos)
          if (measure(tail.join('')) <= width) {
            line = tail.join('')
            pos = parts.length
            break
          }
          const n = fitPrefix(tail, width, measure, 1)
          if (n >= tail.length) {
            line = tail.join('')
            break
          }
          lines.push(tail.slice(0, n).join(''))
          pos += n
          line = ''
        }
      } else {
        line = rest
      }
    }
    lines.push(line.trimEnd())
  }
  return lines
}

export function truncateText(text, width, measure) {
  const parts = split(text)
  const n = fitPrefix(parts, width - measure(ELLIPSIS), measure, 0)
  return parts.slice(0, n).join('').trimEnd() + ELLIPSIS
}

// Splits a run into lines. Each line's `dy` is its vertical middle, from the top of the run.
// `clipBox` asks the painter to clip to the run's own box.
export function layoutRun({ text, size, w, h, trimCap = false }, measure) {
  if (!trimCap && h > size * WRAP_ABOVE) {
    const lineH = size * OUTLINE_LINE
    const room = Math.max(1, Math.floor(h / lineH + 0.01))
    let lines = []
    for (const slack of WRAP_SLACK) {
      lines = wrapText(text, w * slack + 0.5, measure)
      if (lines.length <= room) break
    }
    return { lines: lines.slice(0, room).map((t, i) => ({ text: t, dy: (i + 0.5) * lineH })), clipBox: false }
  }
  const flat = text.replace(/\r\n|[\r\n\t]/g, ' ')
  const tight = w < Array.from(flat).length * size * OUTLINE_ADVANCE - 0.5
  if (!tight || measure(flat) <= w + 1) return { lines: [{ text: flat, dy: h / 2 }], clipBox: false }
  if (w > 20) return { lines: [{ text: truncateText(flat, w, measure), dy: h / 2 }], clipBox: false }
  return { lines: [{ text: flat, dy: h / 2 }], clipBox: true }
}

const CACHE_MAX = 4096
const cache = new Map()

// `layoutRun` memoized across frames; `ink.font` must already be the run's font.
export function cachedLayout(ink, run) {
  const key = `${ink.font}|${run.w}|${run.h}|${run.trimCap ? 1 : 0}|${run.text}`
  let hit = cache.get(key)
  if (!hit) {
    if (cache.size >= CACHE_MAX) cache.clear()
    hit = layoutRun(run, s => ink.measureText(s).width)
    cache.set(key, hit)
  }
  return hit
}
