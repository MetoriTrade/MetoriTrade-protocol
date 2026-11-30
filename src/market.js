import { register, caGate } from './register.js'
import { num } from './util.js'

// Poller: runs a task on an interval, backs off exponentially on failure,
// sleeps while the tab is hidden and fires immediately when it is visible again.
export function createPoller(task, { interval = 60000, base = 2000 } = {}) {
  let timer = null
  let fails = 0
  let running = false
  let stopped = false

  const schedule = (ms) => {
    clearTimeout(timer)
    if (stopped || document.hidden) return
    timer = setTimeout(run, ms)
  }
  async function run() {
    if (running || stopped) return
    running = true
    try {
      await task()
      fails = 0
      running = false
      schedule(interval)
    } catch {
      fails += 1
      running = false
      schedule(Math.min(interval, base * 2 ** (fails - 1)))
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer)
    else run()
  })
  return {
    start: run,
    stop() { stopped = true; clearTimeout(timer) },
    get fails() { return fails },
  }
}

async function getJson(url, headers = {}) {
  const ctl = new AbortController()
  const to = setTimeout(() => ctl.abort(), 12000)
  try {
    const r = await fetch(url, { headers, signal: ctl.signal, cache: 'no-store' })
    if (!r.ok) throw new Error('http ' + r.status)
    return await r.json()
  } finally {
    clearTimeout(to)
  }
}

export const store = {
  trending: { rows: null, status: 'loading' }, // status: loading | ok | stale | error
  own: { row: null, status: 'idle' },
}
const listeners = new Set()
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn))
const emit = () => listeners.forEach((fn) => fn(store))

function parseTrending(json) {
  const tokens = new Map()
  for (const inc of json.included || [])
    if (inc.type === 'token') tokens.set(inc.id, inc.attributes)
  const rows = (json.data || []).map((d) => {
    const a = d.attributes || {}
    const bt = tokens.get(d.relationships?.base_token?.data?.id) || {}
    const [pairBase, pairQuote] = String(a.name || '').split(' / ')
    return {
      key: d.attributes?.address || d.id,
      pool: a.address || '',
      token: (bt.address || '').toLowerCase(),
      symbol: bt.symbol || pairBase || '?',
      name: bt.name || pairBase || 'Unknown',
      pair: a.name || '',
      quote: pairQuote || '',
      logo: bt.image_url && !/missing/i.test(bt.image_url) ? bt.image_url : '',
      price: num(a.base_token_price_usd),
      change: num(a.price_change_percentage?.h24),
      volume: num(a.volume_usd?.h24),
      liquidity: num(a.reserve_in_usd),
    }
  })
  return rows.filter((r) => r.volume != null).sort((x, y) => y.volume - x.volume)
}

async function loadTrending() {
  try {
    const json = await getJson(register.market.trending, {
      accept: 'application/json;version=20230302',
    })
    store.trending = { rows: parseTrending(json), status: 'ok' }
    emit()
  } catch (e) {
    // keep last good data on a failed refresh
    store.trending = store.trending.rows
      ? { rows: store.trending.rows, status: 'stale' }
      : { rows: null, status: 'error' }
    emit()
    throw e
  }
}

async function loadOwn() {
  const gate = caGate()
  if (!gate.open) return
  try {
    const json = await getJson(register.market.pairsBase + gate.address)
    const p = Array.isArray(json) ? json[0] : json?.pairs?.[0]
    if (!p) throw new Error('no pair')
    store.own = {
      status: 'ok',
      row: {
        key: 'own',
        pool: p.pairAddress || '',
        token: gate.address.toLowerCase(),
        symbol: p.baseToken?.symbol || register.brand.name.toUpperCase(),
        name: p.baseToken?.name || register.brand.name,
        pair: p.baseToken && p.quoteToken ? `${p.baseToken.symbol} / ${p.quoteToken.symbol}` : '',
        logo: register.brand.logo,
        price: num(p.priceUsd),
        change: num(p.priceChange?.h24),
        volume: num(p.volume?.h24),
        liquidity: num(p.liquidity?.usd),
      },
    }
    emit()
  } catch (e) {
    store.own = store.own.row ? { ...store.own, status: 'stale' } : { row: null, status: 'error' }
    emit()
    throw e
  }
}

export function startMarket() {
  const interval = register.market.pollMs
  createPoller(loadTrending, { interval }).start()
  // The own-token poll depends on the CA record only; the trending poll never reads it.
  if (caGate().open) {
    store.own = { row: null, status: 'loading' }
    createPoller(loadOwn, { interval }).start()
  }
}
