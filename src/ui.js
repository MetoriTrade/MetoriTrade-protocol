import { register, caGate, linkOf, handleOf, explorerAddress } from './register.js'
import { store, subscribe } from './market.js'
import { $, $$, h, copyText, ICON, reduced, fmtPrice, fmtCompact, fmtPct } from './util.js'

/* ---------- social: icon only, present at every breakpoint ---------- */
export function initSocial() {
  const box = $('#social')
  const defs = [
    ['x', 'X', register.x],
    ['github', 'GitHub', register.github],
  ]
  for (const [key, name, rec] of defs) {
    const href = linkOf(rec)
    if (href) {
      const a = h('a', { class: 'icon', href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${name}: ${handleOf(rec)}` })
      a.innerHTML = ICON[key]
      box.append(a)
    } else {
      const s = h('span', { class: 'icon is-inert', role: 'img', 'aria-disabled': 'true', 'aria-label': `${name} — not linked yet` })
      s.innerHTML = ICON[key]
      box.append(s)
    }
  }
}

/* ---------- CA slot ---------- */
export function initCA() {
  const box = $('#ca')
  const gate = caGate()
  if (!gate.open) {
    box.innerHTML = ''
    box.append(
      h('div', { class: 'ca__in is-pending' },
        h('span', { class: 'ca__k' }, 'CA'),
        h('span', { class: 'ca__v', 'aria-label': 'Contract address not announced yet' }, '0x' + '·'.repeat(40)),
        h('span', { class: 'ca__s' }, 'Not announced'),
      ),
    )
    return
  }
  const status = h('span', { class: 'ca__s' }, 'Tap to copy')
  const btn = h('button', { class: 'ca__in ca__btn', type: 'button', 'aria-label': 'Copy contract address ' + gate.address },
    h('span', { class: 'ca__k' }, 'CA'),
    h('span', { class: 'ca__v' }, gate.address),
    status,
  )
  btn.addEventListener('click', async () => {
    if (!(await copyText(gate.address))) { status.textContent = 'Copy failed'; return }
    btn.classList.add('is-copied')
    status.textContent = 'Copied'
    clearTimeout(btn._t)
    btn._t = setTimeout(() => { btn.classList.remove('is-copied'); status.textContent = 'Tap to copy' }, 1600)
  })
  box.replaceChildren(btn)
}

/* ---------- chain tiles ---------- */
export function initChain() {
  const c = register.chain
  const grid = $('#chain-grid')
  const mk = (k, v, sub, copy, link) => {
    const t = h('div', { class: 'card spot', 'data-reveal': '' }, h('p', { class: 'card__k' }, k))
    t.append(link ? h('a', { class: 'card__v card__link', href: link, target: '_blank', rel: 'noopener noreferrer' }, v) : h('p', { class: 'card__v' }, v))
    if (sub) t.append(h('p', { class: 'card__s' }, sub))
    if (copy) {
      const b = h('button', { class: 'copy copy--card', type: 'button', 'aria-label': 'Copy ' + k })
      b.innerHTML = ICON.copy
      b.addEventListener('click', async () => {
        if (!(await copyText(copy))) return
        b.innerHTML = ICON.check; b.classList.add('is-done')
        clearTimeout(b._t); b._t = setTimeout(() => { b.innerHTML = ICON.copy; b.classList.remove('is-done') }, 1400)
      })
      t.append(b)
    }
    return t
  }
  grid.append(
    mk('Network', c.name, 'EVM · native currency ' + c.currency),
    mk('Chain id', String(c.chainId), c.chainIdHex, String(c.chainId)),
    mk('Currency', c.currency, 'Gas and settlement'),
    mk('RPC', c.rpc.replace('https://', ''), 'Paste into any wallet', c.rpc),
    mk('Explorer', c.explorer.replace('https://', ''), 'Opens separately', null, c.explorer),
  )
}

/* ---------- token gate: both branches are live ---------- */
export function initGate() {
  const box = $('#gate')
  const gate = caGate()
  if (!gate.open) {
    box.classList.add('gate--closed')
    box.append(
      h('div', { class: 'gate__main' },
        h('p', { class: 'gate__k' }, 'Status'),
        h('p', { class: 'gate__v' }, 'Address not announced yet'),
        h('p', { class: 'gate__p' }, 'The contract address will appear in the strip above this page as soon as one is deployed. Until then, treat any address seen elsewhere as unverified.'),
      ),
      h('ul', { class: 'gate__list' },
        h('li', {}, 'One source of truth: the bar at the top.'),
        h('li', {}, 'Check it against the explorer before you trade.'),
        h('li', {}, 'No address yet, so nothing to buy yet.'),
      ),
    )
    return
  }
  const stat = (k) => h('div', { class: 'gate__stat' }, h('p', { class: 'gate__k' }, k), h('p', { class: 'gate__sv', 'data-f': k }, '—'))
  box.classList.add('gate--open')
  const main = h('div', { class: 'gate__main' },
    h('p', { class: 'gate__k' }, 'Contract address'),
    h('p', { class: 'gate__v gate__addr' }, gate.address),
    h('p', { class: 'gate__p' }, h('a', { class: 'link', href: explorerAddress(gate.address), target: '_blank', rel: 'noopener noreferrer' }, 'View on explorer ↗')),
  )
  const stats = h('div', { class: 'gate__stats' }, stat('Price'), stat('24h'), stat('Volume'), stat('Liquidity'))
  box.append(main, stats)
  const paint = () => {
    const r = store.own.row
    if (!r) return
    const m = { Price: fmtPrice(r.price), '24h': fmtPct(r.change), Volume: fmtCompact(r.volume), Liquidity: fmtCompact(r.liquidity) }
    $$('[data-f]', stats).forEach((e) => (e.textContent = m[e.dataset.f]))
  }
  subscribe(paint)
  paint()
}

/* ---------- facts that come from the register ---------- */
export function initFacts() {
  const c = register.chain
  $('#st-chain').textContent = String(c.chainId)
  $('#foot-chain').textContent = c.name + ' · ' + c.currency
  const track = $('#close-track')
  const phrases = ['Your view', 'Your ceiling', 'Your move', c.name]
  for (let k = 0; k < 4; k++) phrases.forEach((p) => track.append(h('li', {}, p), h('li', { class: 'sep' })))
}

/* ---------- intro: skipped outright under reduced motion ---------- */
export function initIntro() {
  const el = $('#intro')
  if (!el) return
  if (reduced()) { el.remove(); return }
  const out = $('#intro-count')
  const t0 = performance.now(), ms = 1100
  const step = (t) => {
    const p = Math.min(1, (t - t0) / ms)
    out.textContent = String(Math.round((1 - Math.pow(1 - p, 3)) * 100)).padStart(3, '0') + '%'
    if (p < 1) requestAnimationFrame(step)
    else { el.classList.add('is-out'); setTimeout(() => el.remove(), 400) }
  }
  document.body.classList.add('lock')
  requestAnimationFrame(step)
  setTimeout(() => document.body.classList.remove('lock'), ms + 50)
}

/* ---------- motion & chrome ---------- */
export function initReveal() {
  $$('[data-stagger]').forEach((p) => $$(':scope > [data-reveal]', p).forEach((c, i) => c.style.setProperty('--i', String(i))))
  const items = $$('[data-reveal]')
  if (reduced() || !('IntersectionObserver' in window)) {
    items.forEach((e) => e.classList.add('in'))
    return
  }
  const io = new IntersectionObserver(
    (es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target) } }),
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  )
  items.forEach((e) => io.observe(e))
}

export function initSpotlight() {
  if (reduced() || !matchMedia('(hover: hover)').matches) return
  document.addEventListener('pointermove', (e) => {
    const t = e.target.closest?.('.spot')
    if (!t) return
    const r = t.getBoundingClientRect()
    t.style.setProperty('--mx', e.clientX - r.left + 'px')
    t.style.setProperty('--my', e.clientY - r.top + 'px')
  }, { passive: true })
}

export function initParallax() {
  if (reduced()) return
  const hero = $('#hero')
  const layers = $$('[data-depth]', hero)
  let px = 0, py = 0, tx = 0, ty = 0, raf = 0
  const frame = () => {
    raf = 0
    px += (tx - px) * 0.08
    py += (ty - py) * 0.08
    const sy = Math.min(scrollY, innerHeight)
    layers.forEach((l) => {
      const d = parseFloat(l.dataset.depth)
      l.style.transform = `translate3d(${(px * 28 * d).toFixed(2)}px, ${(py * 20 * d + sy * 0.18 * d).toFixed(2)}px, 0)`
    })
    if (Math.abs(tx - px) > 0.001 || Math.abs(ty - py) > 0.001) raf = requestAnimationFrame(frame)
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame) }
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect()
    tx = (e.clientX - r.left) / r.width - 0.5
    ty = (e.clientY - r.top) / r.height - 0.5
    kick()
  }, { passive: true })
  addEventListener('scroll', kick, { passive: true })
  kick()
}

export function initProgress() {
  const bar = $('#progress')
  const upd = () => {
    const max = document.documentElement.scrollHeight - innerHeight
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`
  }
  addEventListener('scroll', upd, { passive: true })
  addEventListener('resize', upd)
  upd()
}

export function initMenu() {
  const m = $('#menu'), btn = $('#menu-btn'), close = $('#menu-close')
  const set = (open) => {
    if (open) { m.hidden = false; requestAnimationFrame(() => m.classList.add('is-open')) }
    else { m.classList.remove('is-open'); setTimeout(() => (m.hidden = true), reduced() ? 0 : 250) }
    btn.setAttribute('aria-expanded', String(open))
    document.body.classList.toggle('lock', open)
    if (open) close.focus(); else btn.focus({ preventScroll: true })
  }
  btn.addEventListener('click', () => set(true))
  close.addEventListener('click', () => set(false))
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('a')) set(false) })
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !m.hidden) set(false) })
}

export function initSpy() {
  const links = $$('[data-spy]')
  if (!('IntersectionObserver' in window)) return
  const io = new IntersectionObserver((es) => {
    es.forEach((en) => {
      if (!en.isIntersecting) return
      links.forEach((l) => l.classList.toggle('is-on', l.dataset.spy === en.target.id))
    })
  }, { rootMargin: '-35% 0px -55% 0px' })
  links.forEach((l) => { const s = document.getElementById(l.dataset.spy); if (s) io.observe(s) })
}
