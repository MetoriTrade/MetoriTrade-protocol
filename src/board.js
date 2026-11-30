import { register, caGate } from './register.js'
import { store, subscribe } from './market.js'
import { $, $$, h, fmtPrice, fmtCompact, fmtPct, copyText, tween, flash, ICON, reduced } from './util.js'

const PAL = ['var(--ink)', 'var(--navy)', 'var(--sky-deep)']
let sort = 'volume'
let sig = ''
let ownSig = ''
const rowsEl = () => $('#rows')

const sorters = {
  volume: (a, b) => b.volume - a.volume,
  change: (a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity),
  liquidity: (a, b) => (b.liquidity ?? -Infinity) - (a.liquidity ?? -Infinity),
}

function tile(symbol, i = 0) {
  const ch = (symbol || '?').trim().charAt(0).toUpperCase() || '?'
  let hash = 0
  for (const c of symbol || '') hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  const t = h('span', { class: 'logo logo--tile', 'aria-hidden': 'true' }, ch)
  t.style.background = PAL[(hash + i) % PAL.length]
  return t
}

function logo(row, own = false) {
  const wrap = h('span', { class: 'logo-wrap' })
  const fallback = () => wrap.replaceChildren(tile(row.symbol))
  if (!row.logo) {
    fallback()
    return wrap
  }
  const img = h('img', {
    class: own ? 'logo logo--brand' : 'logo',
    src: row.logo,
    alt: '',
    width: 36,
    height: 36,
    loading: 'lazy',
    referrerpolicy: 'no-referrer',
  })
  img.addEventListener('error', fallback, { once: true })
  wrap.append(img)
  return wrap
}

function copyBtn(addr, label) {
  const b = h('button', { class: 'copy', type: 'button', 'aria-label': 'Copy address of ' + label, title: 'Copy address' })
  b.innerHTML = ICON.copy
  b.addEventListener('click', async (e) => {
    e.stopPropagation()
    if (!(await copyText(addr))) return
    b.innerHTML = ICON.check
    b.classList.add('is-done')
    clearTimeout(b._t)
    b._t = setTimeout(() => { b.innerHTML = ICON.copy; b.classList.remove('is-done') }, 1400)
  })
  return b
}

const FMT = { price: fmtPrice, volume: fmtCompact, liquidity: fmtCompact, change: fmtPct }

function setVal(cell, field, v) {
  const prev = cell._v
  cell._v = v
  cell.classList.remove('sk')
  if (field === 'change') {
    cell.classList.toggle('is-up', v > 0)
    cell.classList.toggle('is-down', v < 0)
    cell.dataset.arrow = v > 0 ? '▲' : v < 0 ? '▼' : ''
  }
  if (v == null) { cell.textContent = '—'; return }
  if (prev === undefined) {
    cell.textContent = FMT[field](v)
    return
  }
  if (prev !== v) {
    tween(cell, prev, v, FMT[field])
    flash(cell, v > prev ? 1 : -1)
  }
}

function dataCell(label, cls) {
  return h('span', { class: 'c ' + cls + ' sk', 'data-label': label, role: 'cell' }, '')
}

function buildRow(data, rank, { own = false, skeleton = false, placeholder = false } = {}) {
  const row = h('div', { class: 'row spot' + (own ? ' row--own' : ''), role: 'row' })
  const rk = h('span', { class: 'c rank', role: 'cell' }, String(rank).padStart(2, '0'))
  const tok = h('div', { class: 'c tok', role: 'cell' })
  const price = dataCell('Price', 'r price')
  const chg = dataCell('24h', 'r chg')
  const vol = dataCell('Volume', 'r vol')
  const liq = dataCell('Liquidity', 'r liq')
  row._cells = { price, change: chg, volume: vol, liquidity: liq }
  row.append(rk, tok)

  if (placeholder) {
    row.classList.add('row--ph')
    row.setAttribute('aria-disabled', 'true')
    tok.append(
      h('span', { class: 'logo-wrap' }, h('img', { class: 'logo logo--brand', src: register.brand.logo, alt: '', width: 36, height: 36 })),
      h('div', { class: 'tok__t' }, h('b', {}, register.brand.name.toUpperCase()), h('small', {}, 'Address pending')),
    )
    const dots = h('span', { class: 'c ph', role: 'cell', 'aria-label': 'No data yet' }, '· · · · ·')
    row.append(dots, h('span', { class: 'c copy-slot' }))
    return row
  }
  if (skeleton) {
    tok.append(h('span', { class: 'logo logo--sk sk' }), h('div', { class: 'tok__t' }, h('b', { class: 'sk sk--w' }, ''), h('small', { class: 'sk sk--n' }, '')))
    row.append(price, chg, vol, liq, h('span', { class: 'c copy-slot' }))
    return row
  }
  if (data) {
    tok.append(
      logo(data, own),
      h('div', { class: 'tok__t' }, h('b', {}, data.symbol), h('small', {}, data.pair || data.name)),
    )
    row.append(price, chg, vol, liq, h('span', { class: 'c copy-slot' }, copyBtn(data.token || data.pool, data.symbol)))
    for (const f of ['price', 'change', 'volume', 'liquidity']) setVal(row._cells[f], f, data[f])
  }
  return row
}

function patchRow(row, data) {
  for (const f of ['price', 'change', 'volume', 'liquidity']) setVal(row._cells[f], f, data[f])
}

function trendingList() {
  const t = store.trending.rows
  if (!t) return null
  const own = caGate().open ? caGate().address.toLowerCase() : null
  const list = t.filter((r) => r.token !== own).sort(sorters[sort])
  return list.slice(0, 9) // rows 2–10; own token is removed above, so the count stays 9
}

function ownRowData() {
  return caGate().open ? store.own : null
}

function render() {
  const el = rowsEl()
  const list = trendingList()
  const gate = caGate()
  const status = store.trending.status

  // Row 1 — Metori.
  let own = el.querySelector('.row--own')
  const nextOwnSig = !gate.open ? 'ph' : store.own.row ? 'live' : 'sk'
  if (!own || ownSig !== nextOwnSig) {
    const fresh = !gate.open
      ? buildRow(null, 1, { own: true, placeholder: true })
      : store.own.row
        ? buildRow(store.own.row, 1, { own: true })
        : buildRow(null, 1, { own: true, skeleton: true })
    if (store.own.status === 'error' && gate.open && !store.own.row) {
      for (const f of ['price', 'change', 'volume', 'liquidity']) { fresh._cells[f].classList.remove('sk'); fresh._cells[f].textContent = '—' }
    }
    if (own) own.replaceWith(fresh)
    else el.prepend(fresh)
    own = fresh
    ownSig = nextOwnSig
    reveal([own], 0)
  } else if (gate.open && store.own.row) {
    patchRow(own, store.own.row)
  }

  // Rows 2+.
  const nextSig = list ? sort + '|' + list.map((r) => r.key).join(',') : status === 'error' ? 'err' : 'sk'
  const existing = $$('.row:not(.row--own)', el)
  if (nextSig !== sig) {
    sig = nextSig
    existing.forEach((r) => r.remove())
    const frag = document.createDocumentFragment()
    const made = []
    if (list) {
      list.forEach((d, i) => { const r = buildRow(d, i + 2); r._key = d.key; made.push(r) })
    } else {
      for (let i = 0; i < 9; i++) {
        const r = buildRow(null, i + 2, { skeleton: true })
        if (status === 'error') {
          for (const f of ['price', 'change', 'volume', 'liquidity']) { r._cells[f].classList.remove('sk'); r._cells[f].textContent = '—' }
          r.classList.add('row--dash')
          r.querySelector('.tok__t b').classList.remove('sk', 'sk--w')
          r.querySelector('.tok__t b').textContent = '—'
          r.querySelector('.tok__t small').classList.remove('sk', 'sk--n')
          r.querySelector('.logo--sk').classList.remove('sk')
        }
        made.push(r)
      }
    }
    made.forEach((r) => frag.append(r))
    el.append(frag)
    reveal(made, 1)
  } else if (list) {
    const byKey = new Map(list.map((d) => [d.key, d]))
    existing.forEach((r) => { const d = byKey.get(r._key); if (d) patchRow(r, d) })
  }

  renderNote(status)
  renderPills(status)
  renderTiles(list)
  renderTickers(list)
}

function reveal(rows, base) {
  rows.forEach((r, i) => {
    r.style.setProperty('--i', String(i + base))
    r.classList.remove('row--in')
    void r.offsetWidth
    r.classList.add('row--in')
  })
}

function renderNote(status) {
  const n = $('#board-note')
  const own = ownRowData()
  let msg = ''
  if (status === 'error') msg = 'Market source did not answer. Retrying after a growing pause.'
  else if (status === 'stale') msg = 'Refresh failed. Showing the last data received.'
  else if (own && own.status === 'error' && !own.row) msg = 'Metori pair data is unavailable right now. Retrying.'
  n.hidden = !msg
  n.textContent = msg
}

function renderPills(status) {
  const map = {
    ok: ['live', 'Market live'],
    loading: ['sync', 'Syncing'],
    stale: ['warn', 'Retrying · showing last data'],
    error: ['bad', 'Source unreachable'],
  }
  const [state, text] = map[status] || map.loading
  $$('.pill').forEach((p) => { p.dataset.state = state; p.lastElementChild.textContent = text })
}

function renderTiles(list) {
  const set = (id, v, fmt) => {
    const el = $(id)
    if (v == null) { el.textContent = '—'; return }
    const prev = el._v
    el._v = v
    if (prev === v) return
    tween(el, prev ?? null, v, fmt, 900)
    if (prev != null) flash(el, v > prev ? 1 : -1)
  }
  if (!list) return
  set('#st-count', list.length, (n) => String(Math.round(n)))
  set('#st-vol', list.reduce((s, r) => s + (r.volume || 0), 0), fmtCompact)
  set('#st-liq', list.reduce((s, r) => s + (r.liquidity || 0), 0), fmtCompact)
}

let tickSig = ''
function tickerHtml(d) {
  const arrow = d.change > 0 ? '▲' : d.change < 0 ? '▼' : ''
  return `<b>${d.symbol.replace(/[<>&]/g, '')}</b> ${fmtPrice(d.price)} <em class="${d.change > 0 ? 'is-up' : d.change < 0 ? 'is-down' : ''}">${arrow} ${fmtPct(d.change)}</em>`
}
function renderTickers(list) {
  const tracks = $$('.ticker__track:not(.ticker__track--static)')
  const top = list ? [...store.trending.rows].sort(sorters.volume).slice(0, 10) : null
  const next = top ? top.map((r) => r.key).join(',') : 'sk'
  if (next === tickSig) {
    if (top) tracks.forEach((t) => $$('li[data-k]', t).forEach((li) => {
      const d = top.find((r) => r.key === li.dataset.k)
      if (d) li.innerHTML = tickerHtml(d)
    }))
    return
  }
  tickSig = next
  tracks.forEach((t, ti) => {
    t.replaceChildren()
    const mk = (d, copyIdx) => {
      const li = d
        ? h('li', { 'data-k': d.key, html: tickerHtml(d) })
        : h('li', { class: 'sk sk--tick' })
      if (copyIdx) li.setAttribute('aria-hidden', 'true')
      return li
    }
    const items = top || Array.from({ length: 8 }, () => null)
    for (let c = 0; c < 2; c++) {
      items.forEach((d) => {
        t.append(mk(d, c), h('li', { class: 'sep', 'aria-hidden': 'true' }))
      })
    }
    t.dataset.ready = top ? '1' : ''
    if (ti === 0) t.parentElement.classList.toggle('is-ready', !!top)
  })
}

function tabs() {
  const box = $('#tabs')
  const ink = $('.tabs__ink', box)
  const place = () => {
    const a = $('[aria-selected="true"]', box)
    if (!a) return
    ink.style.width = a.offsetWidth + 'px'
    ink.style.transform = `translateX(${a.offsetLeft}px)`
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sort]')
    if (!b || b.dataset.sort === sort) return
    sort = b.dataset.sort
    $$('[data-sort]', box).forEach((x) => x.setAttribute('aria-selected', String(x === b)))
    place()
    render()
  })
  box.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const all = $$('[data-sort]', box)
    const i = all.indexOf(document.activeElement)
    if (i < 0) return
    const n = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]
    n.focus(); n.click()
  })
  place()
  addEventListener('resize', place)
  document.fonts?.ready.then(place)
}

export function initBoard() {
  tabs()
  render()
  subscribe(render)
  if (reduced()) $('#board').classList.add('no-motion')
}
