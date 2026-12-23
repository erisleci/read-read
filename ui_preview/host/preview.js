// Dev page around `host.js`: opens the app, follows builds over `/events`, and shows errors.
import { start } from './host.js'

const $ = id => document.getElementById(id)
const live = $('live'), surface = $('surface'), size = $('size')
const params = new URLSearchParams(location.search)

function setLive(state, text) {
  live.dataset.state = state
  live.textContent = text
}

function showBuildError(text) {
  $('build-error').hidden = !text
  $('build-error').textContent = text || ''
}

function showRuntimeError(err) {
  $('error').hidden = false
  $('error').textContent = err?.message ?? String(err)
}

// The surface's ResizeObserver tells Blood about the new size.
function applySize(value) {
  const m = /^([1-9]\d{0,4})x([1-9]\d{0,4})$/.exec(value ?? '')
  document.body.classList.toggle('sized', !!m)
  surface.style.width = m ? `${m[1]}px` : ''
  surface.style.height = m ? `${m[2]}px` : ''
  const chosen = m ? m[0] : 'fit'
  if (![...size.options].some(o => o.value === chosen)) size.add(new Option(chosen, chosen))
  size.value = chosen
}

size.onchange = () => {
  applySize(size.value)
  params.set('size', size.value)
  history.replaceState(null, '', `?${params}`)
}

async function boot() {
  const r = await fetch('preview.json', { cache: 'no-store' })
  if (!r.ok) throw Error(`preview.json: HTTP ${r.status}`)
  const info = await r.json()
  document.title = `${info.app} · Blood preview`
  $('app').textContent = info.app
  applySize(params.get('size') ?? info.size)

  if (info.live) follow(info.version)
  else setLive('ok', 'Static build')
  // `render.js` picks WebGPU whenever the browser has it; `?renderer=2d` hides it.
  if (params.get('renderer') === '2d') Object.defineProperty(navigator, 'gpu', { value: undefined })
  if (info.version > 0) await start({ wasmUrl: `app.wasm?v=${info.version}` })
}

// `EventSource` reconnects by itself. The server resends its current state each time, so a page
// that slept through a rebuild still reloads. `session` covers a restarted server, whose build
// numbers start over.
function follow(loaded) {
  let session = null
  const events = new EventSource('events')
  events.onerror = () => setLive('off', 'Disconnected, retrying')
  events.onmessage = e => {
    const s = JSON.parse(e.data)
    session ??= s.session
    if (s.session !== session || (s.status === 'ok' && s.version !== loaded)) {
      setLive('building', 'Reloading')
      location.reload()
      return
    }
    showBuildError(s.status === 'error' ? s.error : '')
    if (s.status === 'ok') setLive('ok', s.watch ? `Live · build ${s.version}` : `Build ${s.version}`)
    else if (s.status === 'building') setLive('building', 'Building')
    else setLive('error', 'Build failed')
  }
}

boot().catch(showRuntimeError)
