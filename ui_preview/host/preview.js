// Dev page around `host.js`: opens the app, follows builds over `/events`, and shows errors.
import { start } from './host.js'

const $ = id => document.getElementById(id)
const live = $('live'), surface = $('surface'), size = $('size'), stage = $('stage')
const openFileBtn = $('open-file'), fileInput = $('file-input'), dropHint = $('drop-hint')
const params = new URLSearchParams(location.search)
let appHandle = null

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

function triggerFilePicker() {
  if (!appHandle?.hasFileImport || !fileInput) return
  fileInput.value = ''
  fileInput.click()
}

async function importFiles(fileList) {
  if (!appHandle?.hasFileImport || !fileList?.length) return
  const statusEl = $('status')
  for (const file of fileList) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const ok = appHandle.importFile(file.name, bytes)
      if (statusEl) statusEl.textContent = ok ? `Opened ${file.name}` : `Could not open ${file.name}`
    } catch (err) {
      if (statusEl) statusEl.textContent = err?.message ?? `Could not open ${file.name}`
    }
  }
}

if (openFileBtn) openFileBtn.onclick = triggerFilePicker
if (fileInput) {
  fileInput.onchange = () => {
    const files = fileInput.files ? [...fileInput.files] : []
    fileInput.value = ''
    if (files.length) importFiles(files)
  }
}
if (stage) {
  let dragDepth = 0
  stage.addEventListener('dragenter', e => {
    if (!appHandle?.hasFileImport || !e.dataTransfer?.types?.includes('Files')) return
    e.preventDefault()
    dragDepth++
    if (dropHint) dropHint.hidden = false
  })
  stage.addEventListener('dragover', e => {
    if (!appHandle?.hasFileImport || !e.dataTransfer?.types?.includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  })
  stage.addEventListener('dragleave', e => {
    if (!appHandle?.hasFileImport) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0 && dropHint) dropHint.hidden = true
  })
  stage.addEventListener('drop', e => {
    if (!appHandle?.hasFileImport) return
    e.preventDefault()
    dragDepth = 0
    if (dropHint) dropHint.hidden = true
    const files = e.dataTransfer?.files ? [...e.dataTransfer.files] : []
    if (files.length) importFiles(files)
  })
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
  if (info.version > 0) {
    appHandle = await start({
      wasmUrl: `app.wasm?v=${info.version}`,
      onFilePickerRequest: triggerFilePicker,
    })
    if (openFileBtn) openFileBtn.hidden = !appHandle.hasFileImport
  }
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
