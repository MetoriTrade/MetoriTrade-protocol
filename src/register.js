// Register: every external fact lives in exactly one record.
// state: 'stated' | 'absent' | 'unconfirmed'. Nothing else in the code base
// carries these values; flip a record here and every surface follows.

export const register = {
  chain: {
    state: 'stated',
    name: 'Elysium',
    rpc: 'https://rpc.elysium.kinetiq.xyz',
    chainId: 99901,
    chainIdHex: '0x1863d',
    currency: 'HYPE',
    explorer: 'https://explorer.elysium.kinetiq.xyz',
  },
  // Contract address. Absent until stated. Set state:'stated' and value:'0x…'.
  ca: { state: 'absent', value: '' },
  // Socials: store the URL, derive the handle. No href unless stated.
  x: { state: 'absent', url: '' },
  github: { state: 'absent', url: '' },
  // Market source record. Independent of the CA record by design.
  market: {
    state: 'stated',
    trending:
      'https://api.geckoterminal.com/api/v2/networks/elysium/trending_pools?include=base_token,quote_token,dex',
    pairsBase: 'https://api.dexscreener.com/token-pairs/v1/elysium/',
    pollMs: 60000,
  },
  brand: { name: 'Metori', logo: '/brand/metori-mark-192.png' },
}

// 0x + 40 hex. Accepts any case; checksum is not enforced here.
const ADDRESS = /^0x[0-9a-fA-F]{40}$/

export function isAddress(v) {
  return typeof v === 'string' && ADDRESS.test(v.trim())
}

// Gate: two live branches. Open only when the record is stated AND well-formed.
export function caGate() {
  const r = register.ca
  const v = (r.value || '').trim()
  if (r.state === 'stated' && isAddress(v)) return { open: true, address: v }
  return { open: false, address: '', reason: r.state === 'stated' ? 'malformed' : r.state }
}

// Link rule: href exists only for a stated record with a usable URL.
export function linkOf(rec) {
  if (!rec || rec.state !== 'stated') return null
  try {
    const u = new URL(rec.url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

// Handle is derived from the stored URL, never stored on its own.
export function handleOf(rec) {
  const href = linkOf(rec)
  if (!href) return ''
  const seg = new URL(href).pathname.split('/').filter(Boolean)
  return seg.length ? seg.join('/') : ''
}

export function explorerAddress(addr) {
  return `${register.chain.explorer}/address/${addr}`
}
